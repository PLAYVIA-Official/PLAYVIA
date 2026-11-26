//! Battle.net: Blizzard games registered in "Programs and Features".
//! Known titles open via battlenet://<code> (opens the game in Battle.net).

use super::*;

pub fn launcher() -> Option<PathBuf> {
    first_existing(&[
        PathBuf::from(r"C:\Program Files (x86)\Battle.net\Battle.net.exe"),
        PathBuf::from(r"C:\Program Files\Battle.net\Battle.net.exe"),
    ])
}

const CODES: &[(&str, &str)] = &[
    ("world of warcraft classic", "WoWC"),
    ("world of warcraft", "WoW"),
    ("overwatch", "Pro"),
    ("diablo iv", "Fen"),
    ("diablo iii", "D3"),
    ("diablo ii", "OSI"),
    ("diablo immortal", "ANBS"),
    ("hearthstone", "WTCG"),
    ("starcraft ii", "S2"),
    ("starcraft", "S1"),
    ("heroes of the storm", "Hero"),
    ("warcraft iii", "W3"),
    ("warcraft rumble", "GRY"),
];

pub fn uri_for(name: &str) -> Option<String> {
    let n = name.to_lowercase();
    CODES.iter().find(|(k, _)| n.contains(k)).map(|(_, c)| format!("battlenet://{c}"))
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let mut out = Vec::new();
    for u in uninstall_entries() {
        let p = u.publisher.to_lowercase();
        if !(p.contains("blizzard") || p.contains("activision")) {
            continue;
        }
        let n = u.display_name.to_lowercase();
        if n.contains("battle.net") || n.contains("agent") {
            continue;
        }
        let dir = PathBuf::from(u.install_location.trim_matches('"'));
        let exe = clean_icon_path(&u.display_icon);
        let uri = uri_for(&u.display_name);
        if uri.is_none() && exe.is_none() {
            continue;
        }
        out.push(Detected {
            id: make_id("battlenet", &u.key),
            name: u.display_name.clone(),
            platform: "battlenet".into(),
            source_id: u.key.clone(),
            install_dir: dir.exists().then(|| s(&dir)),
            working_dir: exe.as_ref().and_then(|e| e.parent()).map(s),
            exe_path: exe.map(|e| s(&e)),
            launch_uri: uri,
            installed: true,
            ..Default::default()
        });
    }
    Ok(out)
}
