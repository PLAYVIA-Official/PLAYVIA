//! Steam: registry → libraryfolders.vdf → appmanifest_*.acf; playtime from localconfig.vdf.

use super::*;
use crate::vdf;
use std::collections::HashMap;

pub fn steam_dir() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use super::reg::{get_str, Hive};
        let candidates = [
            get_str(Hive::Cu, r"Software\Valve\Steam", "SteamPath"),
            get_str(Hive::Lm, r"SOFTWARE\WOW6432Node\Valve\Steam", "InstallPath"),
            get_str(Hive::Lm, r"SOFTWARE\Valve\Steam", "InstallPath"),
        ];
        for c in candidates.into_iter().flatten() {
            let p = PathBuf::from(c.replace('/', "\\"));
            if p.join("steamapps").exists() {
                return Some(p);
            }
        }
    }
    None
}

const SKIP_APPIDS: &[&str] = &["228980", "1070560", "1391110", "1628350", "1493710", "1826330", "2180100"];

fn is_tool(name: &str) -> bool {
    let n = name.to_lowercase();
    ["redistributable", "steamworks", "proton", "steam linux runtime", "steamvr", "dedicated server", "sdk"]
        .iter()
        .any(|k| n.contains(k))
}

fn libraries(steam: &Path) -> Vec<PathBuf> {
    let mut libs = vec![steam.to_path_buf()];
    let vdf_path = steam.join("steamapps").join("libraryfolders.vdf");
    if let Ok(src) = std::fs::read_to_string(&vdf_path) {
        let v = vdf::parse(&src);
        if let Some(root) = v.get("libraryfolders") {
            for (_, entry) in root.entries() {
                let path = match entry {
                    vdf::Vdf::Str(s) => Some(s.clone()), // old format
                    obj => obj.str("path").map(|s| s.to_string()),
                };
                if let Some(p) = path {
                    let pb = PathBuf::from(p);
                    if pb.exists() && !libs.iter().any(|l| l.to_string_lossy().eq_ignore_ascii_case(&pb.to_string_lossy())) {
                        libs.push(pb);
                    }
                }
            }
        }
    }
    libs
}

/// (playtime minutes, last played) per appid for the most recently active local user.
fn playtimes(steam: &Path) -> HashMap<String, (i64, Option<i64>)> {
    let mut out = HashMap::new();
    let Ok(rd) = std::fs::read_dir(steam.join("userdata")) else { return out };
    let mut best: Option<(i64, PathBuf)> = None;
    for e in rd.flatten() {
        let cfg = e.path().join("config").join("localconfig.vdf");
        if let Some(t) = file_mtime(&cfg) {
            if best.as_ref().map(|b| t > b.0).unwrap_or(true) {
                best = Some((t, cfg));
            }
        }
    }
    let Some((_, cfg)) = best else { return out };
    let Ok(src) = std::fs::read_to_string(cfg) else { return out };
    let v = vdf::parse(&src);
    if let Some(apps) = v.path(&["UserLocalConfigStore", "Software", "Valve", "Steam", "apps"]) {
        for (id, app) in apps.entries() {
            let pt = app.str("Playtime").and_then(|s| s.parse().ok()).unwrap_or(0);
            let lp = app.str("LastPlayed").and_then(|s| s.parse::<i64>().ok()).filter(|x| *x > 0);
            out.insert(id.clone(), (pt, lp));
        }
    }
    out
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let Some(steam) = steam_dir() else { anyhow::bail!("Steam is not installed") };
    let times = playtimes(&steam);
    let mut out = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for lib in libraries(&steam) {
        let apps = lib.join("steamapps");
        let Ok(rd) = std::fs::read_dir(&apps) else { continue };
        for e in rd.flatten() {
            let fname = e.file_name().to_string_lossy().to_string();
            if !(fname.starts_with("appmanifest_") && fname.ends_with(".acf")) {
                continue;
            }
            let Ok(src) = std::fs::read_to_string(e.path()) else { continue };
            let v = vdf::parse(&src);
            let Some(app) = v.get("AppState") else { continue };
            let Some(appid) = app.str("appid") else { continue };
            let name = app.str("name").unwrap_or("").to_string();
            if name.is_empty() || SKIP_APPIDS.contains(&appid) || is_tool(&name) || !seen.insert(appid.to_string()) {
                continue;
            }
            let flags: i64 = app.str("StateFlags").and_then(|s| s.parse().ok()).unwrap_or(0);
            let dir = apps.join("common").join(app.str("installdir").unwrap_or(""));
            let (pt, lp) = times.get(appid).cloned().unwrap_or((0, None));
            let last = lp.or_else(|| app.str("LastPlayed").and_then(|s| s.parse().ok()).filter(|x: &i64| *x > 0));
            out.push(Detected {
                id: make_id("steam", appid),
                name,
                platform: "steam".into(),
                source_id: appid.to_string(),
                install_dir: dir.exists().then(|| s(&dir)),
                launch_uri: Some(format!("steam://rungameid/{appid}")),
                installed: flags & 4 != 0 && dir.exists(),
                steam_appid: appid.parse().ok(),
                platform_playtime: pt,
                last_played: last,
                ..Default::default()
            });
        }
    }

    // Неустановленные игры аккаунта без ключа API: клиент Steam кэширует
    // оформление каждой игры библиотеки в appcache/librarycache (<appid>/ или <appid>_*.jpg),
    // а localconfig.vdf хранит время по сыгранным играм. Названия определяет интерфейс
    // (Steam Store), он же отбрасывает DLC, демо и программы.
    let mut owned: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
    if let Ok(rd) = std::fs::read_dir(steam.join("appcache").join("librarycache")) {
        for e in rd.flatten() {
            let n = e.file_name().to_string_lossy().to_string();
            let digits: String = n.chars().take_while(|c| c.is_ascii_digit()).collect();
            if !digits.is_empty() && digits.len() <= 9 {
                owned.insert(digits);
            }
        }
    }
    for (id, (pt, lp)) in &times {
        if *pt > 0 || lp.is_some() {
            owned.insert(id.clone());
        }
    }
    for appid in owned {
        if seen.contains(&appid) || SKIP_APPIDS.contains(&appid.as_str()) || appid == "0" {
            continue;
        }
        let (pt, lp) = times.get(&appid).cloned().unwrap_or((0, None));
        out.push(Detected {
            id: make_id("steam", &appid),
            name: String::new(),
            platform: "steam".into(),
            source_id: appid.clone(),
            launch_uri: Some(format!("steam://rungameid/{appid}")),
            installed: false,
            steam_appid: appid.parse().ok(),
            platform_playtime: pt,
            last_played: lp,
            owned_only: true,
            ..Default::default()
        });
    }
    Ok(out)
}
