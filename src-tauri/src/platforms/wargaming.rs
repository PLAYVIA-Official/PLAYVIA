//! Wargaming Game Center / Lesta Game Center: titles registered by the
//! publisher in "Programs and Features".

use super::*;

pub fn launcher() -> Option<PathBuf> {
    let pd = program_data();
    first_existing(&[
        pd.join(r"Wargaming.net\GameCenter\wgc.exe"),
        pd.join(r"Lesta\GameCenter\lgc.exe"),
        PathBuf::from(r"C:\ProgramData\Wargaming.net\GameCenter\wgc.exe"),
    ])
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let mut out = Vec::new();
    for u in uninstall_entries() {
        let p = u.publisher.to_lowercase();
        if !(p.contains("wargaming") || p.contains("lesta")) {
            continue;
        }
        let n = u.display_name.to_lowercase();
        if n.contains("game center") || n.contains("игровой центр") {
            continue;
        }
        let Some(exe) = clean_icon_path(&u.display_icon) else { continue };
        let dir = PathBuf::from(u.install_location.trim_matches('"'));
        out.push(Detected {
            id: make_id("wargaming", &u.key),
            name: u.display_name.clone(),
            platform: "wargaming".into(),
            source_id: u.key.clone(),
            install_dir: if dir.exists() { Some(s(&dir)) } else { exe.parent().map(s) },
            working_dir: exe.parent().map(s),
            exe_path: Some(s(&exe)),
            installed: true,
            ..Default::default()
        });
    }
    Ok(out)
}
