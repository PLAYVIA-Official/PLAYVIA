//! EA app: games registered in "Programs and Features" by Electronic Arts that
//! contain an __Installer\installerdata.xml describing the launch executable.

use super::*;

pub fn launcher() -> Option<PathBuf> {
    first_existing(&[
        PathBuf::from(r"C:\Program Files\Electronic Arts\EA Desktop\EA Desktop\EADesktop.exe"),
        PathBuf::from(r"C:\Program Files (x86)\Electronic Arts\EA Desktop\EA Desktop\EADesktop.exe"),
    ])
}

fn exe_from_installer_data(dir: &Path) -> Option<PathBuf> {
    let xml = std::fs::read_to_string(dir.join("__Installer").join("installerdata.xml")).ok()?;
    let doc = roxmltree::Document::parse(xml.trim_start_matches('\u{feff}')).ok()?;
    for n in doc.descendants().filter(|n| n.has_tag_name("filePath")) {
        let raw = n.text().unwrap_or("").trim();
        let rel = match raw.rfind(']') {
            Some(i) => &raw[i + 1..],
            None => raw,
        };
        let p = dir.join(rel.trim_start_matches('\\'));
        if p.exists() && p.extension().map(|e| e.eq_ignore_ascii_case("exe")).unwrap_or(false) {
            return Some(p);
        }
    }
    None
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let mut out = Vec::new();
    for u in uninstall_entries() {
        if !u.publisher.to_lowercase().contains("electronic arts") || u.install_location.is_empty() {
            continue;
        }
        let dir = PathBuf::from(u.install_location.trim_matches('"'));
        if !dir.join("__Installer").exists() {
            continue;
        }
        let exe = exe_from_installer_data(&dir).or_else(|| clean_icon_path(&u.display_icon));
        out.push(Detected {
            id: make_id("ea", &u.key),
            name: u.display_name.clone(),
            platform: "ea".into(),
            source_id: u.key.clone(),
            install_dir: Some(s(&dir)),
            working_dir: exe.as_ref().and_then(|e| e.parent()).map(s),
            exe_path: exe.map(|e| s(&e)),
            installed: true,
            ..Default::default()
        });
    }
    Ok(out)
}
