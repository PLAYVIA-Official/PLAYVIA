//! Xbox / PC Game Pass: games installed into "XboxGames" folders (listed in
//! <drive>:\.GamingRoot) carry a MicrosoftGame.config. Launch goes through
//! shell:AppsFolder\<PackageFamilyName>!<AppId>.

use super::*;
use sha2::{Digest, Sha256};

pub fn launcher() -> Option<PathBuf> {
    let local = env_path("LOCALAPPDATA")?;
    let p = local.join(r"Microsoft\WindowsApps\XboxPcApp.exe");
    p.exists().then_some(p)
}

/// Computes the publisher id part of a package family name.
pub fn publisher_id(publisher: &str) -> String {
    const ALPHABET: &[u8] = b"0123456789abcdefghjkmnpqrstvwxyz";
    let utf16: Vec<u8> = publisher.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
    let hash = Sha256::digest(&utf16);
    let mut bits: u128 = 0;
    for b in &hash[..8] {
        bits = (bits << 8) | *b as u128;
    }
    bits <<= 1; // 65 bits
    (0..13)
        .map(|i| {
            let shift = 65 - 5 * (i + 1);
            ALPHABET[((bits >> shift) & 0x1f) as usize] as char
        })
        .collect()
}

fn gaming_roots() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    for letter in b'C'..=b'Z' {
        let drive = PathBuf::from(format!("{}:\\", letter as char));
        let marker = drive.join(".GamingRoot");
        if let Ok(bytes) = std::fs::read(&marker) {
            // "RGBX" + u32 count, then UTF-16LE null-terminated relative paths
            if bytes.len() > 8 {
                let words: Vec<u16> = bytes[8..].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
                for part in words.split(|w| *w == 0) {
                    if part.is_empty() {
                        continue;
                    }
                    let rel = String::from_utf16_lossy(part);
                    let p = drive.join(rel.trim_start_matches('\\'));
                    if p.exists() && !roots.contains(&p) {
                        roots.push(p);
                    }
                }
            }
        }
        let default = drive.join("XboxGames");
        if default.exists() && !roots.contains(&default) {
            roots.push(default);
        }
    }
    roots
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let mut out = Vec::new();
    for root in gaming_roots() {
        let Ok(rd) = std::fs::read_dir(&root) else { continue };
        for e in rd.flatten() {
            let content = e.path().join("Content");
            let cfg = content.join("MicrosoftGame.config");
            let Ok(xml) = std::fs::read_to_string(&cfg) else { continue };
            let Ok(doc) = roxmltree::Document::parse(xml.trim_start_matches('\u{feff}')) else { continue };
            let find = |tag: &str| doc.descendants().find(|n| n.has_tag_name(tag));
            let Some(identity) = find("Identity") else { continue };
            let pkg = identity.attribute("Name").unwrap_or_default();
            let publisher = identity.attribute("Publisher").unwrap_or_default();
            if pkg.is_empty() || publisher.is_empty() {
                continue;
            }
            let exe = doc.descendants().find(|n| n.has_tag_name("Executable"));
            let app_id = exe.and_then(|n| n.attribute("Id")).unwrap_or("Game");
            let exe_name = exe.and_then(|n| n.attribute("Name"));
            let mut name = find("ShellVisuals")
                .and_then(|n| n.attribute("DefaultDisplayName"))
                .unwrap_or_default()
                .to_string();
            if name.is_empty() || name.starts_with("ms-resource") {
                name = e.file_name().to_string_lossy().to_string();
            }
            let pfn = format!("{pkg}_{}", publisher_id(publisher));
            out.push(Detected {
                id: make_id("xbox", pkg),
                name,
                platform: "xbox".into(),
                source_id: pfn.clone(),
                install_dir: Some(s(&content)),
                exe_path: exe_name.map(|n| s(&content.join(n))),
                launch_uri: Some(format!("shell:AppsFolder\\{pfn}!{app_id}")),
                installed: true,
                ..Default::default()
            });
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    #[test]
    fn publisher_id_matches_known_value() {
        // Known: Microsoft Corporation publisher → 8wekyb3d8bbwe
        let id = super::publisher_id("CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US");
        assert_eq!(id, "8wekyb3d8bbwe");
    }
}
