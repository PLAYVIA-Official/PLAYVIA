//! Rockstar Games Launcher: titles registered by "Rockstar Games" in "Programs and Features".

use super::*;

pub fn launcher() -> Option<PathBuf> {
    first_existing(&[
        PathBuf::from(r"C:\Program Files\Rockstar Games\Launcher\Launcher.exe"),
        PathBuf::from(r"C:\Program Files (x86)\Rockstar Games\Launcher\Launcher.exe"),
    ])
}

/// Preferred exe names for known titles (they start through the launcher themselves).
const EXES: &[(&str, &str)] = &[
    ("grand theft auto v enhanced", "PlayGTAV.exe"),
    ("grand theft auto v", "PlayGTAV.exe"),
    ("red dead redemption 2", "RDR2.exe"),
    ("red dead redemption", "RDR.exe"),
    ("l.a. noire", "LANoire.exe"),
    ("max payne 3", "MaxPayne3.exe"),
    ("bully", "Bully.exe"),
];

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let mut out = Vec::new();
    for u in uninstall_entries() {
        if !u.publisher.to_lowercase().contains("rockstar games") {
            continue;
        }
        let n = u.display_name.to_lowercase();
        if n.contains("launcher") || n.contains("social club") {
            continue;
        }
        let dir = PathBuf::from(u.install_location.trim_matches('"'));
        let known = EXES
            .iter()
            .find(|(k, _)| n.contains(k))
            .map(|(_, e)| dir.join(e))
            .filter(|p| p.exists());
        let exe = known.or_else(|| clean_icon_path(&u.display_icon));
        let Some(exe) = exe else { continue };
        out.push(Detected {
            id: make_id("rockstar", &u.key),
            name: u.display_name.clone(),
            platform: "rockstar".into(),
            source_id: u.key.clone(),
            install_dir: dir.exists().then(|| s(&dir)),
            working_dir: exe.parent().map(s),
            exe_path: Some(s(&exe)),
            installed: true,
            ..Default::default()
        });
    }
    Ok(out)
}
