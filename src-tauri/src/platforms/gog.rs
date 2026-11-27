//! GOG / GOG Galaxy: HKLM\SOFTWARE\WOW6432Node\GOG.com\Games\<id>.

use super::*;

pub fn launcher() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use super::reg::{get_str, Hive};
        if let Some(p) = get_str(Hive::Lm, r"SOFTWARE\WOW6432Node\GOG.com\GalaxyClient\paths", "client") {
            let exe = PathBuf::from(p).join("GalaxyClient.exe");
            if exe.exists() {
                return Some(exe);
            }
        }
    }
    first_existing(&[PathBuf::from(r"C:\Program Files (x86)\GOG Galaxy\GalaxyClient.exe")])
}

/// Owned games from the local GOG Galaxy 2 database (read-only, the file is not locked).
fn owned_galaxy() -> Vec<Detected> {
    let db = program_data().join(r"GOG.com\Galaxy\storage\galaxy-2.0.db");
    if !db.exists() {
        return Vec::new();
    }
    let uri = format!("file:///{}?mode=ro&immutable=1", db.to_string_lossy().replace('\\', "/"));
    let flags = rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_URI;
    let Ok(conn) = rusqlite::Connection::open_with_flags(&uri, flags) else { return Vec::new() };
    let sql = "SELECT gp.releaseKey, gp.value FROM GamePieces gp \
               JOIN GamePieceTypes t ON t.id = gp.gamePieceTypeId \
               WHERE t.type = 'title' AND substr(gp.releaseKey, 1, 4) = 'gog_' \
               AND gp.releaseKey IN (SELECT releaseKey FROM LibraryReleaseKeys)";
    let Ok(mut st) = conn.prepare(sql) else { return Vec::new() };
    let mut out = Vec::new();
    let mut seen = std::collections::HashSet::new();
    if let Ok(rows) = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))) {
        for (key, value) in rows.flatten() {
            let id = key.trim_start_matches("gog_").to_string();
            if id.is_empty() || !seen.insert(id.clone()) {
                continue;
            }
            let title = serde_json::from_str::<serde_json::Value>(&value)
                .ok()
                .and_then(|v| v.get("title").and_then(|x| x.as_str()).map(String::from))
                .unwrap_or_default();
            if title.is_empty() {
                continue;
            }
            out.push(Detected {
                id: make_id("gog", &id),
                name: title,
                platform: "gog".into(),
                source_id: id.clone(),
                launch_uri: Some(format!("goggalaxy://openGameView/{id}")),
                installed: false,
                owned_only: true,
                ..Default::default()
            });
        }
    }
    out
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    #[cfg(windows)]
    {
        use super::reg::{subkeys, val, Hive};
        let mut out = Vec::new();
        for (id, k) in subkeys(Hive::Lm, r"SOFTWARE\WOW6432Node\GOG.com\Games") {
            if !val(&k, "dependsOn").is_empty() {
                continue; // DLC
            }
            let name = val(&k, "gameName");
            let dir = PathBuf::from(val(&k, "path"));
            let exe = PathBuf::from(val(&k, "exe"));
            if name.is_empty() || !dir.exists() {
                continue;
            }
            let wd = val(&k, "workingDir");
            let params = val(&k, "launchParam");
            out.push(Detected {
                id: make_id("gog", &id),
                name,
                platform: "gog".into(),
                source_id: id.clone(),
                install_dir: Some(s(&dir)),
                exe_path: exe.exists().then(|| s(&exe)),
                working_dir: if wd.is_empty() { Some(s(&dir)) } else { Some(wd) },
                launch_args: (!params.is_empty()).then_some(params),
                launch_uri: (!exe.exists()).then(|| format!("goggalaxy://openGameView/{id}")),
                installed: true,
                ..Default::default()
            });
        }
        let known: std::collections::HashSet<String> = out.iter().map(|d| d.id.clone()).collect();
        out.extend(owned_galaxy().into_iter().filter(|d| !known.contains(&d.id)));
        return Ok(out);
    }
    #[allow(unreachable_code)]
    Ok(Vec::new())
}
