//! User-selected folders: each direct sub-folder is a game candidate; the most
//! likely game executable is chosen heuristically. Results need user review.

use super::*;
use sha2::{Digest, Sha256};

const BAD: &[&str] = &[
    "unins", "uninstall", "setup", "install", "crash", "redist", "vcredist", "vc_redist", "dxsetup", "directx",
    "dotnet", "helper", "update", "patch", "config", "settings", "report", "benchmark", "server", "touchup",
    "cleanup", "easyanticheat", "battleye", "beservice", "eac", "ue4prereq", "prereq", "cefprocess",
    "unitycrashhandler", "notification", "overlay", "dumper", "7z", "python", "java", "node",
];

fn score(exe: &Path, folder_name: &str, depth: usize) -> Option<i64> {
    let stem = exe.file_stem()?.to_string_lossy().to_lowercase();
    if BAD.iter().any(|b| stem.contains(b)) {
        return None;
    }
    let size = std::fs::metadata(exe).ok()?.len() as i64;
    if size < 200_000 {
        return None;
    }
    let f = folder_name.to_lowercase().replace([' ', '-', '_', ':', '\''], "");
    let st = stem.replace([' ', '-', '_'], "");
    let mut sc = size / 1_000_000; // MB
    if !f.is_empty() && (f.contains(&st) || st.contains(&f)) {
        sc += 500;
    }
    if stem.contains("launcher") {
        sc -= 100;
    }
    if stem.ends_with("-win64-shipping") || stem.ends_with("_x64") || stem.ends_with("64") {
        sc += 50;
    }
    sc -= depth as i64 * 40;
    Some(sc)
}

fn collect(dir: &Path, depth: usize, max: usize, out: &mut Vec<(PathBuf, usize)>) {
    if depth > max || out.len() > 400 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let p = e.path();
        let Ok(ft) = e.file_type() else { continue };
        if ft.is_dir() {
            let n = e.file_name().to_string_lossy().to_lowercase();
            if !["_commonredist", "redist", "directx", "support", "__installer", "prerequisites", "engine"]
                .contains(&n.as_str())
            {
                collect(&p, depth + 1, max, out);
            }
        } else if p.extension().map(|x| x.eq_ignore_ascii_case("exe")).unwrap_or(false) {
            out.push((p, depth));
        }
    }
}

pub fn best_exe(dir: &Path) -> Option<PathBuf> {
    let folder = dir.file_name()?.to_string_lossy().to_string();
    let mut exes = Vec::new();
    collect(dir, 0, 3, &mut exes);
    exes.into_iter()
        .filter_map(|(p, d)| score(&p, &folder, d).map(|s| (s, p)))
        .max_by_key(|(s, _)| *s)
        .map(|(_, p)| p)
}

pub fn scan_folders(folders: &[String]) -> Vec<Detected> {
    let mut out = Vec::new();
    for f in folders {
        let root = PathBuf::from(f);
        let Ok(rd) = std::fs::read_dir(&root) else { continue };
        for e in rd.flatten() {
            if !e.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                continue;
            }
            let dir = e.path();
            let Some(exe) = best_exe(&dir) else { continue };
            let hash = Sha256::digest(exe.to_string_lossy().to_lowercase().as_bytes());
            let src: String = hash[..8].iter().map(|b| format!("{b:02x}")).collect();
            out.push(Detected {
                id: make_id("manual", &src),
                name: e.file_name().to_string_lossy().to_string(),
                platform: "manual".into(),
                source_id: src,
                install_dir: Some(s(&dir)),
                working_dir: exe.parent().map(s),
                exe_path: Some(s(&exe)),
                installed: true,
                needs_review: true,
                ..Default::default()
            });
        }
    }
    out
}
