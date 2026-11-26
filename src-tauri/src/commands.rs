//! Tauri commands exposed to the UI.

use crate::db::now;
use crate::images;
use crate::launcher;
use crate::metadata;
use crate::models::*;
use crate::platforms;
use crate::AppState;
use serde_json::Value;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager, State};

type R<T> = Result<T, String>;

fn e<E: std::fmt::Display>(err: E) -> String {
    err.to_string()
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StartupInfo {
    minimized: bool,
    portable: bool,
    data_dir: String,
    version: String,
}

#[tauri::command]
pub fn startup_info(app: AppHandle, state: State<'_, AppState>) -> StartupInfo {
    StartupInfo {
        minimized: state.start_minimized,
        portable: state.portable,
        data_dir: state.data_dir.to_string_lossy().to_string(),
        version: app.package_info().version.to_string(),
    }
}

// ---------------- games ----------------

#[tauri::command]
pub fn games_list(state: State<'_, AppState>) -> R<Vec<Game>> {
    state.db.games_all().map_err(e)
}

fn removed_ids(state: &AppState) -> HashSet<String> {
    state
        .db
        .kv_json("removed_ids")
        .as_array()
        .map(|a| a.iter().filter_map(|x| x.as_str().map(String::from)).collect())
        .unwrap_or_default()
}

fn save_removed(state: &AppState, set: &HashSet<String>) -> R<()> {
    let v: Vec<&String> = set.iter().collect();
    state.db.kv_set("removed_ids", &serde_json::to_string(&v).map_err(e)?).map_err(e)
}

/// Merges scanner results into the library. User-edited fields are preserved.
/// Games of `scanned_platforms` that were not found are marked as not installed.
#[tauri::command]
pub fn games_import(
    state: State<'_, AppState>,
    detected: Vec<Detected>,
    scanned_platforms: Vec<String>,
    force: bool,
) -> R<ImportResult> {
    let mut removed = removed_ids(&state);
    let existing = state.db.games_all().map_err(e)?;
    let mut by_id: std::collections::HashMap<String, Game> = existing.into_iter().map(|g| (g.id.clone(), g)).collect();
    let mut added = Vec::new();
    let mut updated = 0;
    let mut touched = Vec::new();
    let mut found_ids = HashSet::new();
    let t = now();
    for d in detected {
        found_ids.insert(d.id.clone());
        if removed.contains(&d.id) {
            if !force {
                continue;
            }
            removed.remove(&d.id);
        }
        match by_id.get_mut(&d.id) {
            Some(g) => {
                g.installed = d.installed;
                if !g.user_edited {
                    g.install_dir = d.install_dir.or(g.install_dir.take());
                    g.exe_path = d.exe_path.or(g.exe_path.take());
                    g.working_dir = d.working_dir.or(g.working_dir.take());
                    g.launch_args = d.launch_args.or(g.launch_args.take());
                    g.launch_uri = d.launch_uri.or(g.launch_uri.take());
                }
                if g.steam_appid.is_none() {
                    g.steam_appid = d.steam_appid;
                }
                g.platform_playtime = g.platform_playtime.max(d.platform_playtime);
                g.last_played = match (g.last_played, d.last_played) {
                    (Some(a), Some(b)) => Some(a.max(b)),
                    (a, b) => a.or(b),
                };
                touched.push(g.clone());
                updated += 1;
            }
            None => {
                let g = Game {
                    id: d.id.clone(),
                    name: d.name,
                    platform: d.platform,
                    source_id: d.source_id,
                    install_dir: d.install_dir,
                    exe_path: d.exe_path,
                    working_dir: d.working_dir,
                    launch_args: d.launch_args,
                    launch_uri: d.launch_uri,
                    installed: d.installed,
                    steam_appid: d.steam_appid,
                    platform_playtime: d.platform_playtime,
                    last_played: d.last_played,
                    added_at: t,
                    meta_status: "none".into(),
                    ..Default::default()
                };
                added.push(g.id.clone());
                by_id.insert(g.id.clone(), g.clone());
                touched.push(g);
            }
        }
    }
    for p in &scanned_platforms {
        for g in by_id.values_mut() {
            if &g.platform == p && g.installed && !found_ids.contains(&g.id) {
                g.installed = false;
                touched.push(g.clone());
            }
        }
    }
    state.db.games_put_many(&touched).map_err(e)?;
    if force {
        save_removed(&state, &removed)?;
    }
    for id in &added {
        let _ = state.db.history_add("game_added", Some(id), None);
    }
    state.tracker.invalidate();
    Ok(ImportResult { added, updated })
}

#[tauri::command]
pub fn game_save(state: State<'_, AppState>, mut game: Game) -> R<Game> {
    if game.name.trim().is_empty() {
        return Err("NAME_REQUIRED".into());
    }
    let is_new = game.id.is_empty();
    if is_new {
        game.id = format!("manual:{}", images::hash_hex(&format!("{}{}", game.name, now()), 8));
        game.platform = if game.platform.is_empty() { "manual".into() } else { game.platform };
        game.added_at = now();
        game.installed = game.exe_path.as_deref().map(|p| Path::new(p).exists()).unwrap_or(false)
            || game.launch_uri.is_some();
    }
    if let Some(uri) = game.launch_uri.as_deref().filter(|u| !u.is_empty()) {
        if !launcher::uri_allowed(uri) {
            return Err("URI_NOT_ALLOWED".into());
        }
    }
    state.db.game_put(&game).map_err(e)?;
    if is_new {
        let _ = state.db.history_add("game_added", Some(&game.id), None);
    }
    state.tracker.invalidate();
    Ok(game)
}

#[tauri::command]
pub fn game_patch(state: State<'_, AppState>, id: String, patch: Value) -> R<Game> {
    let g = state.db.game_get(&id).map_err(e)?.ok_or("NOT_FOUND")?;
    let mut v = serde_json::to_value(&g).map_err(e)?;
    if let (Some(obj), Some(p)) = (v.as_object_mut(), patch.as_object()) {
        for (k, val) in p {
            if k != "id" {
                obj.insert(k.clone(), val.clone());
            }
        }
    }
    let g: Game = serde_json::from_value(v).map_err(e)?;
    if let Some(uri) = g.launch_uri.as_deref().filter(|u| !u.is_empty()) {
        if !launcher::uri_allowed(uri) {
            return Err("URI_NOT_ALLOWED".into());
        }
    }
    state.db.game_put(&g).map_err(e)?;
    state.tracker.invalidate();
    Ok(g)
}

/// Removes the game from the library only; files on disk are never touched.
#[tauri::command]
pub fn game_remove(state: State<'_, AppState>, id: String) -> R<()> {
    state.db.game_delete(&id).map_err(e)?;
    let mut removed = removed_ids(&state);
    removed.insert(id.clone());
    save_removed(&state, &removed)?;
    let _ = state.db.history_add("game_removed", Some(&id), None);
    state.tracker.invalidate();
    Ok(())
}

// ---------------- sessions / history / kv ----------------

#[tauri::command]
pub fn sessions_since(state: State<'_, AppState>, since: i64) -> R<Vec<Session>> {
    state.db.sessions_since(since).map_err(e)
}

#[tauri::command]
pub fn active_sessions(state: State<'_, AppState>) -> Vec<ActiveSession> {
    state.tracker.active()
}

#[tauri::command]
pub fn history_add(state: State<'_, AppState>, kind: String, game_id: Option<String>, data: Option<Value>) -> R<i64> {
    state.db.history_add(&kind, game_id.as_deref(), data.as_ref()).map_err(e)
}

#[tauri::command]
pub fn history_list(state: State<'_, AppState>, limit: i64) -> R<Vec<HistoryItem>> {
    state.db.history_list(limit).map_err(e)
}

#[tauri::command]
pub fn history_clear(state: State<'_, AppState>, kinds: Option<Vec<String>>) -> R<()> {
    state.db.history_clear(kinds).map_err(e)
}

#[tauri::command]
pub fn kv_get(state: State<'_, AppState>, key: String) -> R<Option<String>> {
    state.db.kv_get(&key).map_err(e)
}

#[tauri::command]
pub fn kv_set(state: State<'_, AppState>, key: String, value: String) -> R<()> {
    state.db.kv_set(&key, &value).map_err(e)
}

// ---------------- scanning ----------------

#[tauri::command]
pub fn platforms_info() -> Vec<PlatformInfo> {
    platforms::info_all()
}

#[tauri::command]
pub async fn scan_platforms(app: AppHandle, platforms_list: Vec<String>, folders: Vec<String>) -> R<ScanReport> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut games = Vec::new();
        let mut errors = Vec::new();
        let emit = |p: &str, stage: &str, found: usize, msg: Option<String>| {
            let _ = app.emit(
                "scan://progress",
                ScanProgress { platform: p.to_string(), stage: stage.to_string(), found, message: msg },
            );
        };
        for p in &platforms_list {
            emit(p, "start", 0, None);
            match platforms::scan(p) {
                Ok(list) => {
                    emit(p, "done", list.len(), None);
                    games.extend(list);
                }
                Err(err) => {
                    emit(p, "error", 0, Some(err.to_string()));
                    errors.push((p.clone(), err.to_string()));
                }
            }
        }
        if !folders.is_empty() {
            emit("folders", "start", 0, None);
            let list = platforms::folders::scan_folders(&folders);
            // drop folder candidates that point inside an already detected game
            let dirs: Vec<String> =
                games.iter().filter_map(|g: &Detected| g.install_dir.clone()).map(|d| d.to_lowercase()).collect();
            let list: Vec<Detected> = list
                .into_iter()
                .filter(|c| {
                    let d = c.install_dir.clone().unwrap_or_default().to_lowercase();
                    !dirs.iter().any(|x| d.starts_with(x.as_str()) || x.starts_with(d.as_str()))
                })
                .collect();
            emit("folders", "done", list.len(), None);
            games.extend(list);
        }
        ScanReport { games, errors }
    })
    .await
    .map_err(e)
}

// ---------------- launching ----------------

#[tauri::command]
pub fn launch_game(state: State<'_, AppState>, id: String) -> R<()> {
    let mut g = state.db.game_get(&id).map_err(e)?.ok_or("NOT_FOUND")?;
    launcher::launch(&g)?;
    let idle_days = g.last_played.map(|lp| (now() - lp) / 86400).unwrap_or(0);
    g.last_played = Some(now());
    let _ = state.db.game_put(&g);
    let _ = state.db.history_add("launch", Some(&id), Some(&serde_json::json!({ "idleDays": idle_days })));
    Ok(())
}

#[tauri::command]
pub fn install_game(state: State<'_, AppState>, id: String) -> R<()> {
    let g = state.db.game_get(&id).map_err(e)?.ok_or("NOT_FOUND")?;
    launcher::install(&g)
}

#[tauri::command]
pub fn open_launcher(platform: String) -> R<()> {
    launcher::open_launcher(&platform)
}

#[tauri::command]
pub fn open_folder(path: String) -> R<()> {
    let p = PathBuf::from(&path);
    let target = if p.is_dir() { p } else { p.parent().map(|x| x.to_path_buf()).ok_or("NOT_FOUND")? };
    if !target.is_dir() {
        return Err("NOT_FOUND".into());
    }
    tauri_plugin_opener::open_path(target.to_string_lossy().to_string(), None::<&str>).map_err(e)
}

#[tauri::command]
pub fn open_external(url: String) -> R<()> {
    if url.starts_with("https://") || launcher::uri_allowed(&url) {
        if url.starts_with("https://") {
            return tauri_plugin_opener::open_url(url, None::<&str>).map_err(e);
        }
        return launcher::open_uri(&url);
    }
    Err("URL_NOT_ALLOWED".into())
}

#[tauri::command]
pub fn create_shortcut(app: AppHandle, state: State<'_, AppState>, id: String) -> R<String> {
    let g = state.db.game_get(&id).map_err(e)?.ok_or("NOT_FOUND")?;
    let desktop = app.path().desktop_dir().map_err(e)?;
    launcher::create_shortcut(&g, &desktop).map(|p| p.to_string_lossy().to_string())
}

// ---------------- images & metadata ----------------

#[tauri::command]
pub async fn cache_image(state: State<'_, AppState>, urls: Vec<String>) -> R<Option<String>> {
    let dir = state.data_dir.join("cache").join("images");
    Ok(images::cache_first(&state.http, &dir, &urls).await)
}

#[tauri::command]
pub fn import_file(state: State<'_, AppState>, src: String, kind: String) -> R<String> {
    let allowed = if kind == "sound" { images::SOUND_EXT } else { images::IMAGE_EXT };
    let dir = state.data_dir.join("user").join(if kind == "sound" { "sounds" } else { "images" });
    images::import(Path::new(&src), &dir, allowed).map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub fn cache_info(state: State<'_, AppState>) -> u64 {
    images::dir_size(&state.data_dir.join("cache"))
}

#[tauri::command]
pub fn cache_clear(state: State<'_, AppState>) -> R<()> {
    let dir = state.data_dir.join("cache");
    let prefix = dir.to_string_lossy().to_lowercase();
    if dir.exists() {
        std::fs::remove_dir_all(&dir).map_err(e)?;
    }
    let mut games = state.db.games_all().map_err(e)?;
    let clear = |p: &mut Option<String>| {
        if p.as_deref().map(|x| x == "none" || x.to_lowercase().starts_with(&prefix)).unwrap_or(false) {
            *p = None;
        }
    };
    for g in games.iter_mut() {
        clear(&mut g.cover_path);
        clear(&mut g.hero_path);
        clear(&mut g.logo_path);
    }
    state.db.games_put_many(&games).map_err(e)
}

#[tauri::command]
pub async fn fetch_metadata(
    state: State<'_, AppState>,
    name: String,
    appid: Option<i64>,
    lang: String,
    sgdb_key: Option<String>,
) -> R<Option<Metadata>> {
    let http = &state.http;
    let id = match appid {
        Some(i) => Some(i),
        None => metadata::steam_search(http, &name).await,
    };
    let mut meta = match id {
        Some(i) => metadata::steam_details(http, i, &lang).await,
        None => None,
    };
    if let Some(key) = sgdb_key.filter(|k| !k.trim().is_empty()) {
        let needs_art = meta.as_ref().map(|m| m.cover_urls.is_empty()).unwrap_or(true);
        if needs_art {
            if let Some(s) = metadata::sgdb(http, key.trim(), &name).await {
                let m = meta.get_or_insert_with(Metadata::default);
                let prepend = |dst: &mut Vec<String>, mut src: Vec<String>| {
                    src.append(dst);
                    *dst = src;
                };
                prepend(&mut m.cover_urls, s.cover_urls);
                prepend(&mut m.hero_urls, s.hero_urls);
                prepend(&mut m.logo_urls, s.logo_urls);
            }
        }
    }
    Ok(meta)
}

// ---------------- files / data ----------------

#[tauri::command]
pub fn write_text(path: String, text: String) -> R<()> {
    std::fs::write(path, text).map_err(e)
}

#[tauri::command]
pub fn read_text(path: String) -> R<String> {
    let meta = std::fs::metadata(&path).map_err(e)?;
    if meta.len() > 50 * 1024 * 1024 {
        return Err("File is too large".into());
    }
    std::fs::read_to_string(path).map_err(e)
}

#[tauri::command]
pub fn write_base64(path: String, data: String) -> R<()> {
    use base64::Engine;
    let raw = data.split_once(',').map(|x| x.1).unwrap_or(&data);
    let bytes = base64::engine::general_purpose::STANDARD.decode(raw).map_err(e)?;
    std::fs::write(path, bytes).map_err(e)
}

#[tauri::command]
pub fn backup_db(state: State<'_, AppState>, path: String) -> R<()> {
    state.db.backup_to(Path::new(&path)).map_err(e)
}

#[tauri::command]
pub fn restore_db(state: State<'_, AppState>, path: String) -> R<()> {
    state.db.restore_from(Path::new(&path)).map_err(e)?;
    state.tracker.invalidate();
    Ok(())
}

#[tauri::command]
pub fn wipe_data(state: State<'_, AppState>) -> R<()> {
    state.db.wipe().map_err(e)?;
    for sub in ["cache", "user"] {
        let d = state.data_dir.join(sub);
        if d.exists() {
            let _ = std::fs::remove_dir_all(d);
        }
    }
    state.tracker.invalidate();
    Ok(())
}

#[tauri::command]
pub fn set_tray_labels(state: State<'_, AppState>, labels: Vec<String>) -> R<()> {
    let items = state.tray_items.lock().unwrap_or_else(|x| x.into_inner());
    for (item, label) in items.iter().zip(labels.iter()) {
        item.set_text(label).map_err(e)?;
    }
    Ok(())
}
