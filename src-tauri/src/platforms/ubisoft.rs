//! Ubisoft Connect: HKLM\SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs\<id>.

use super::*;

pub fn launcher() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use super::reg::{get_str, Hive};
        if let Some(dir) = get_str(Hive::Lm, r"SOFTWARE\WOW6432Node\Ubisoft\Launcher", "InstallDir") {
            let p = PathBuf::from(dir).join("UbisoftConnect.exe");
            if p.exists() {
                return Some(p);
            }
        }
    }
    first_existing(&[PathBuf::from(r"C:\Program Files (x86)\Ubisoft\Ubisoft Game Launcher\UbisoftConnect.exe")])
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    #[cfg(windows)]
    {
        use super::reg::{subkeys, val, Hive};
        let names: std::collections::HashMap<String, String> = uninstall_entries()
            .into_iter()
            .filter_map(|u| u.key.strip_prefix("Uplay Install ").map(|id| (id.to_string(), u.display_name)))
            .collect();
        let mut out = Vec::new();
        for (id, k) in subkeys(Hive::Lm, r"SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs") {
            let dir = PathBuf::from(val(&k, "InstallDir").replace('/', "\\"));
            if !dir.exists() {
                continue;
            }
            let name = names
                .get(&id)
                .cloned()
                .or_else(|| dir.file_name().map(|n| n.to_string_lossy().to_string()))
                .unwrap_or_else(|| format!("Ubisoft {id}"));
            out.push(Detected {
                id: make_id("ubisoft", &id),
                name,
                platform: "ubisoft".into(),
                source_id: id.clone(),
                install_dir: Some(s(&dir)),
                launch_uri: Some(format!("uplay://launch/{id}/0")),
                installed: true,
                ..Default::default()
            });
        }
        return Ok(out);
    }
    #[allow(unreachable_code)]
    Ok(Vec::new())
}
