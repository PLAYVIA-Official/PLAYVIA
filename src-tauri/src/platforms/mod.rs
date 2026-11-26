//! Platform integrations. Each module detects installed games for one
//! launcher using only local data (registry, manifests, install folders).

pub mod battlenet;
pub mod ea;
pub mod epic;
pub mod folders;
pub mod gog;
pub mod riot;
pub mod roblox;
pub mod rockstar;
pub mod steam;
pub mod ubisoft;
pub mod wargaming;
pub mod xbox;
#[cfg(windows)]
pub mod reg;

use crate::models::{Detected, PlatformInfo};
use std::path::{Path, PathBuf};

pub const ALL: &[&str] = &[
    "steam", "epic", "xbox", "roblox", "ubisoft", "ea", "battlenet", "rockstar", "gog", "riot", "wargaming",
];

pub fn scan(platform: &str) -> anyhow::Result<Vec<Detected>> {
    match platform {
        "steam" => steam::scan(),
        "epic" => epic::scan(),
        "xbox" => xbox::scan(),
        "roblox" => roblox::scan(),
        "ubisoft" => ubisoft::scan(),
        "ea" => ea::scan(),
        "battlenet" => battlenet::scan(),
        "rockstar" => rockstar::scan(),
        "gog" => gog::scan(),
        "riot" => riot::scan(),
        "wargaming" => wargaming::scan(),
        other => anyhow::bail!("unknown platform {other}"),
    }
}

pub fn launcher_path(platform: &str) -> Option<PathBuf> {
    match platform {
        "steam" => steam::steam_dir().map(|d| d.join("steam.exe")).filter(|p| p.exists()),
        "epic" => epic::launcher(),
        "xbox" => xbox::launcher(),
        "roblox" => roblox::player_exe(),
        "ubisoft" => ubisoft::launcher(),
        "ea" => ea::launcher(),
        "battlenet" => battlenet::launcher(),
        "rockstar" => rockstar::launcher(),
        "gog" => gog::launcher(),
        "riot" => riot::client_path(),
        "wargaming" => wargaming::launcher(),
        _ => None,
    }
}

pub fn info_all() -> Vec<PlatformInfo> {
    ALL.iter()
        .map(|p| {
            let path = launcher_path(p);
            PlatformInfo {
                id: p.to_string(),
                launcher_found: path.is_some(),
                launcher_path: path.map(|p| p.to_string_lossy().to_string()),
            }
        })
        .collect()
}

// ---------- shared helpers ----------

pub fn env_path(var: &str) -> Option<PathBuf> {
    std::env::var_os(var).map(PathBuf::from)
}

pub fn program_data() -> PathBuf {
    env_path("ProgramData").unwrap_or_else(|| PathBuf::from("C:\\ProgramData"))
}

pub fn first_existing(paths: &[PathBuf]) -> Option<PathBuf> {
    paths.iter().find(|p| p.exists()).cloned()
}

pub fn s(p: &Path) -> String {
    p.to_string_lossy().to_string()
}

/// Turns "\"C:\\Game\\game.exe\",0" into a usable exe path if it exists.
pub fn clean_icon_path(raw: &str) -> Option<PathBuf> {
    let t = raw.trim().trim_matches('"');
    let t = match t.rfind(',') {
        Some(i) if t[i + 1..].trim().parse::<i32>().is_ok() => &t[..i],
        _ => t,
    };
    let p = PathBuf::from(t.trim().trim_matches('"'));
    let name = p.file_name()?.to_string_lossy().to_lowercase();
    if !name.ends_with(".exe") || name.starts_with("unins") || name.contains("uninstall") {
        return None;
    }
    p.exists().then_some(p)
}

pub fn make_id(platform: &str, source: &str) -> String {
    format!("{platform}:{}", source.to_lowercase())
}

pub fn file_mtime(p: &Path) -> Option<i64> {
    std::fs::metadata(p)
        .ok()?
        .modified()
        .ok()?
        .duration_since(std::time::UNIX_EPOCH)
        .ok()
        .map(|d| d.as_secs() as i64)
}

/// Entries from the Windows "Programs and Features" registry keys.
#[derive(Debug, Clone, Default)]
pub struct UninstallEntry {
    pub key: String,
    pub display_name: String,
    pub publisher: String,
    pub install_location: String,
    pub display_icon: String,
}

#[cfg(windows)]
pub fn uninstall_entries() -> Vec<UninstallEntry> {
    reg::uninstall_entries()
}
#[cfg(not(windows))]
pub fn uninstall_entries() -> Vec<UninstallEntry> {
    Vec::new()
}
