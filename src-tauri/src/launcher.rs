//! Starting games and opening launchers. Only whitelisted URI schemes and
//! existing executable files are accepted.

use crate::models::Game;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const SCHEMES: &[&str] = &[
    "steam://",
    "com.epicgames.launcher://",
    "uplay://",
    "battlenet://",
    "goggalaxy://",
    "origin2://",
    "roblox://",
    "roblox-player:",
];

pub fn uri_allowed(uri: &str) -> bool {
    let l = uri.to_lowercase();
    SCHEMES.iter().any(|s| l.starts_with(s)) || l.starts_with("shell:appsfolder\\")
}

/// Quote-aware argument splitting: `-a "b c" d` → ["-a", "b c", "d"].
pub fn split_args(s: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut quoted = false;
    let mut has = false;
    for c in s.chars() {
        match c {
            '"' => {
                quoted = !quoted;
                has = true;
            }
            c if c.is_whitespace() && !quoted => {
                if has || !cur.is_empty() {
                    out.push(std::mem::take(&mut cur));
                    has = false;
                }
            }
            c => cur.push(c),
        }
    }
    if has || !cur.is_empty() {
        out.push(cur);
    }
    out
}

pub fn open_uri(uri: &str) -> Result<(), String> {
    if !uri_allowed(uri) {
        return Err(format!("URI scheme is not allowed: {uri}"));
    }
    if uri.to_lowercase().starts_with("shell:appsfolder\\") {
        Command::new("explorer.exe").arg(uri).spawn().map_err(|e| e.to_string())?;
        return Ok(());
    }
    tauri_plugin_opener::open_url(uri, None::<&str>).map_err(|e| e.to_string())
}

fn run_exe(exe: &Path, args: Option<&str>, wd: Option<&str>) -> Result<(), String> {
    if !exe.exists() {
        return Err(format!("File not found: {}", exe.display()));
    }
    let ext = exe.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    match ext.as_str() {
        "lnk" | "url" => tauri_plugin_opener::open_path(exe.to_string_lossy().to_string(), None::<&str>)
            .map_err(|e| e.to_string()),
        "exe" | "bat" | "cmd" => {
            let mut cmd = Command::new(exe);
            if let Some(a) = args {
                cmd.args(split_args(a));
            }
            let dir = wd
                .map(PathBuf::from)
                .filter(|d| d.is_dir())
                .or_else(|| exe.parent().map(|p| p.to_path_buf()));
            if let Some(d) = dir {
                cmd.current_dir(d);
            }
            cmd.spawn().map(|_| ()).map_err(|e| e.to_string())
        }
        _ => Err(format!("Unsupported file type: .{ext}")),
    }
}

pub fn launch(g: &Game) -> Result<(), String> {
    // Executable with explicit args (e.g. Riot) or user-edited exe has priority.
    let prefer_exe = g.user_edited || g.launch_args.is_some() || g.launch_uri.is_none();
    if prefer_exe {
        if let Some(exe) = g.exe_path.as_deref().filter(|e| !e.is_empty()) {
            return run_exe(Path::new(exe), g.launch_args.as_deref(), g.working_dir.as_deref());
        }
    }
    if let Some(uri) = g.launch_uri.as_deref().filter(|u| !u.is_empty()) {
        return open_uri(uri);
    }
    if let Some(exe) = g.exe_path.as_deref().filter(|e| !e.is_empty()) {
        return run_exe(Path::new(exe), g.launch_args.as_deref(), g.working_dir.as_deref());
    }
    Err("NO_LAUNCH_METHOD".into())
}

/// Opens the install page / launcher for a game that is not installed.
pub fn install(g: &Game) -> Result<(), String> {
    match g.platform.as_str() {
        "steam" => open_uri(&format!("steam://install/{}", g.source_id)),
        // For a game that is not installed, the launch link opens Epic's install dialog.
        "epic" => match g.launch_uri.as_deref().filter(|u| u.starts_with("com.epicgames.launcher://apps/")) {
            Some(uri) => open_uri(uri),
            None => open_uri("com.epicgames.launcher://store/"),
        },
        "ubisoft" => open_uri(&format!("uplay://install/{}", g.source_id)),
        "gog" => open_uri(&format!("goggalaxy://openGameView/{}", g.source_id)),
        p => open_launcher(p),
    }
}

pub fn open_launcher(platform: &str) -> Result<(), String> {
    match platform {
        "steam" => open_uri("steam://open/games"),
        "epic" => open_uri("com.epicgames.launcher://"),
        "battlenet" => open_uri("battlenet://"),
        "ubisoft" => open_uri("uplay://"),
        "gog" => open_uri("goggalaxy://"),
        "xbox" => open_uri("shell:AppsFolder\\Microsoft.GamingApp_8wekyb3d8bbwe!Microsoft.Xbox.App"),
        p => {
            let exe = crate::platforms::launcher_path(p).ok_or("LAUNCHER_NOT_FOUND")?;
            if exe.is_dir() {
                return Err("LAUNCHER_NOT_FOUND".into());
            }
            run_exe(&exe, None, None)
        }
    }
}

fn ps_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

/// Creates a desktop shortcut that starts the game.
pub fn create_shortcut(g: &Game, desktop: &Path) -> Result<PathBuf, String> {
    let safe: String = g
        .name
        .chars()
        .map(|c| if "<>:\"/\\|?*".contains(c) || c.is_control() { ' ' } else { c })
        .collect();
    let safe = safe.trim().trim_end_matches('.').to_string();
    let use_exe = g.exe_path.is_some() && (g.user_edited || g.launch_args.is_some() || g.launch_uri.is_none());
    if !use_exe {
        let uri = g.launch_uri.as_deref().ok_or("NO_LAUNCH_METHOD")?;
        if !uri_allowed(uri) {
            return Err("URI scheme is not allowed".into());
        }
        let path = desktop.join(format!("{safe}.url"));
        let mut body = format!("[InternetShortcut]\r\nURL={uri}\r\n");
        if let Some(exe) = g.exe_path.as_deref() {
            body.push_str(&format!("IconFile={exe}\r\nIconIndex=0\r\n"));
        }
        std::fs::write(&path, body).map_err(|e| e.to_string())?;
        return Ok(path);
    }
    let exe = g.exe_path.as_deref().unwrap();
    if !Path::new(exe).exists() {
        return Err(format!("File not found: {exe}"));
    }
    let path = desktop.join(format!("{safe}.lnk"));
    let wd = g
        .working_dir
        .clone()
        .or_else(|| Path::new(exe).parent().map(|p| p.to_string_lossy().to_string()))
        .unwrap_or_default();
    let script = format!(
        "$s=(New-Object -ComObject WScript.Shell).CreateShortcut({});$s.TargetPath={};$s.Arguments={};$s.WorkingDirectory={};$s.IconLocation={};$s.Save()",
        ps_quote(&path.to_string_lossy()),
        ps_quote(exe),
        ps_quote(g.launch_args.as_deref().unwrap_or("")),
        ps_quote(&wd),
        ps_quote(&format!("{exe},0")),
    );
    let mut cmd = Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &script]);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    let st = cmd.status().map_err(|e| e.to_string())?;
    if !st.success() || !path.exists() {
        return Err("Failed to create shortcut".into());
    }
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn splits_quoted_args() {
        assert_eq!(split_args(r#"-a "b c" d"#), vec!["-a", "b c", "d"]);
        assert_eq!(split_args(""), Vec::<String>::new());
        assert_eq!(split_args(r#"--x="" y"#), vec!["--x=", "y"]);
    }
    #[test]
    fn whitelists_schemes() {
        assert!(uri_allowed("steam://rungameid/570"));
        assert!(uri_allowed("shell:AppsFolder\\Foo_123!Game"));
        assert!(!uri_allowed("file:///C:/Windows/System32/cmd.exe"));
        assert!(!uri_allowed("javascript:alert(1)"));
    }
}
