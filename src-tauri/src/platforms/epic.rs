//! Epic Games Store: %ProgramData%\Epic\EpicGamesLauncher\Data\Manifests\*.item (JSON).

use super::*;
use serde::Deserialize;

#[derive(Deserialize, Default)]
#[serde(rename_all = "PascalCase", default)]
struct Item {
    display_name: String,
    install_location: String,
    launch_executable: String,
    app_name: String,
    catalog_namespace: String,
    catalog_item_id: String,
    app_categories: Vec<String>,
    #[serde(rename = "bIsIncompleteInstall")]
    incomplete: bool,
}

pub fn launcher() -> Option<PathBuf> {
    first_existing(&[
        PathBuf::from(r"C:\Program Files (x86)\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe"),
        PathBuf::from(r"C:\Program Files\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe"),
    ])
    .or_else(|| program_data().join(r"Epic\EpicGamesLauncher").exists().then(|| program_data().join(r"Epic\EpicGamesLauncher")))
}

/// Игры аккаунта из локального кэша каталога лаунчера Epic
/// (Data\Catalog\catcache.bin — Base64 с JSON-массивом предметов библиотеки).
fn owned_catalog() -> Vec<Detected> {
    use base64::Engine;
    let path = program_data().join(r"Epic\EpicGamesLauncher\Data\Catalog\catcache.bin");
    let Ok(raw) = std::fs::read(&path) else { return Vec::new() };
    let text: Vec<u8> = raw.into_iter().filter(|b| !b.is_ascii_whitespace()).collect();
    let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(&text) else { return Vec::new() };
    let Ok(v) = serde_json::from_slice::<serde_json::Value>(&bytes) else { return Vec::new() };
    let Some(items) = v.as_array() else { return Vec::new() };
    let mut out = Vec::new();
    for it in items {
        if it.get("mainGameItem").map(|m| !m.is_null()).unwrap_or(false) {
            continue; // DLC
        }
        let is_game = it
            .get("categories")
            .and_then(|c| c.as_array())
            .map(|a| a.iter().any(|c| c.get("path").and_then(|p| p.as_str()) == Some("games")))
            .unwrap_or(false);
        if !is_game {
            continue;
        }
        let title = it.get("title").and_then(|x| x.as_str()).unwrap_or("").trim().to_string();
        let ns = it.get("namespace").and_then(|x| x.as_str()).unwrap_or("");
        let item_id = it.get("id").and_then(|x| x.as_str()).unwrap_or("");
        let app = it
            .get("releaseInfo")
            .and_then(|r| r.as_array())
            .and_then(|a| a.first())
            .and_then(|r| r.get("appId"))
            .and_then(|x| x.as_str())
            .unwrap_or("");
        if title.is_empty() || ns.is_empty() || item_id.is_empty() || app.is_empty() {
            continue;
        }
        out.push(Detected {
            id: make_id("epic", app),
            name: title,
            platform: "epic".into(),
            source_id: app.to_string(),
            launch_uri: Some(format!("com.epicgames.launcher://apps/{ns}%3A{item_id}%3A{app}?action=launch&silent=true")),
            installed: false,
            owned_only: true,
            ..Default::default()
        });
    }
    out
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let dir = program_data().join(r"Epic\EpicGamesLauncher\Data\Manifests");
    let catalog = owned_catalog();
    if !dir.exists() && catalog.is_empty() {
        anyhow::bail!("Epic Games Launcher manifests not found");
    }
    let mut out = Vec::new();
    let entries: Vec<std::fs::DirEntry> = std::fs::read_dir(&dir).map(|rd| rd.flatten().collect()).unwrap_or_default();
    for e in entries {
        if e.path().extension().map(|x| x != "item").unwrap_or(true) {
            continue;
        }
        let Ok(src) = std::fs::read_to_string(e.path()) else { continue };
        let Ok(it) = serde_json::from_str::<Item>(&src) else { continue };
        let is_game = it.app_categories.is_empty() || it.app_categories.iter().any(|c| c == "games");
        let is_tool = it.app_categories.iter().any(|c| c == "plugins" || c == "engines");
        if !is_game || is_tool || it.display_name.is_empty() {
            continue;
        }
        let loc = PathBuf::from(&it.install_location);
        let exe = loc.join(&it.launch_executable);
        out.push(Detected {
            id: make_id("epic", &it.app_name),
            name: it.display_name.clone(),
            platform: "epic".into(),
            source_id: it.app_name.clone(),
            install_dir: loc.exists().then(|| s(&loc)),
            exe_path: exe.exists().then(|| s(&exe)),
            launch_uri: Some(format!(
                "com.epicgames.launcher://apps/{}%3A{}%3A{}?action=launch&silent=true",
                it.catalog_namespace, it.catalog_item_id, it.app_name
            )),
            installed: loc.exists() && !it.incomplete,
            ..Default::default()
        });
    }
    let known: std::collections::HashSet<String> = out.iter().map(|d| d.id.clone()).collect();
    out.extend(catalog.into_iter().filter(|d| !known.contains(&d.id)));
    Ok(out)
}
