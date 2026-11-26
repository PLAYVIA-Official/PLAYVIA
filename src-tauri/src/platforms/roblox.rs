//! Roblox: the player lives in %LOCALAPPDATA%\Roblox\Versions\<version>\RobloxPlayerBeta.exe.

use super::*;

fn version_roots() -> Vec<PathBuf> {
    let mut v = Vec::new();
    if let Some(l) = env_path("LOCALAPPDATA") {
        v.push(l.join(r"Roblox\Versions"));
    }
    v.push(PathBuf::from(r"C:\Program Files (x86)\Roblox\Versions"));
    v.push(PathBuf::from(r"C:\Program Files\Roblox\Versions"));
    v
}

pub fn player_exe() -> Option<PathBuf> {
    let mut best: Option<(i64, PathBuf)> = None;
    for root in version_roots() {
        let Ok(rd) = std::fs::read_dir(&root) else { continue };
        for e in rd.flatten() {
            let exe = e.path().join("RobloxPlayerBeta.exe");
            if let Some(t) = file_mtime(&exe) {
                if best.as_ref().map(|b| t > b.0).unwrap_or(true) {
                    best = Some((t, exe));
                }
            }
        }
    }
    best.map(|b| b.1)
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let Some(exe) = player_exe() else { anyhow::bail!("Roblox is not installed") };
    let versions = exe.parent().and_then(|p| p.parent()).map(s);
    Ok(vec![Detected {
        id: make_id("roblox", "roblox"),
        name: "Roblox".into(),
        platform: "roblox".into(),
        source_id: "roblox".into(),
        install_dir: versions,
        exe_path: Some(s(&exe)),
        installed: true,
        ..Default::default()
    }])
}
