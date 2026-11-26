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
        return Ok(out);
    }
    #[allow(unreachable_code)]
    Ok(Vec::new())
}
