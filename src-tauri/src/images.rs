//! Local image cache and import of user-provided files.

use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};

const MAX_BYTES: usize = 15 * 1024 * 1024;

pub fn hash_hex(s: &str, n: usize) -> String {
    Sha256::digest(s.as_bytes()).iter().take(n).map(|b| format!("{b:02x}")).collect()
}

fn ext_for(content_type: &str, url: &str) -> Option<&'static str> {
    let ct = content_type.to_lowercase();
    if ct.contains("jpeg") || ct.contains("jpg") {
        return Some("jpg");
    }
    if ct.contains("png") {
        return Some("png");
    }
    if ct.contains("webp") {
        return Some("webp");
    }
    if ct.contains("gif") {
        return Some("gif");
    }
    let u = url.split('?').next().unwrap_or("").to_lowercase();
    ["jpg", "jpeg", "png", "webp"].iter().find(|e| u.ends_with(**e)).map(|e| if *e == "jpeg" { "jpg" } else { *e })
}

/// Downloads the first URL that returns a valid image; returns the local path.
pub async fn cache_first(http: &reqwest::Client, dir: &Path, urls: &[String]) -> Option<String> {
    std::fs::create_dir_all(dir).ok()?;
    for url in urls {
        if !url.starts_with("https://") {
            continue;
        }
        let key = hash_hex(url, 12);
        for ext in ["jpg", "png", "webp", "gif"] {
            let p = dir.join(format!("{key}.{ext}"));
            if p.exists() {
                return Some(p.to_string_lossy().to_string());
            }
        }
        let Ok(resp) = http.get(url).send().await else { continue };
        if !resp.status().is_success() {
            continue;
        }
        let ct = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_string();
        if !ct.is_empty() && !ct.starts_with("image/") {
            continue;
        }
        let Some(ext) = ext_for(&ct, url) else { continue };
        let Ok(bytes) = resp.bytes().await else { continue };
        if bytes.len() < 1024 || bytes.len() > MAX_BYTES {
            continue;
        }
        let p = dir.join(format!("{key}.{ext}"));
        if std::fs::write(&p, &bytes).is_ok() {
            return Some(p.to_string_lossy().to_string());
        }
    }
    None
}

pub const IMAGE_EXT: &[&str] = &["png", "jpg", "jpeg", "webp", "gif", "bmp", "ico"];
pub const SOUND_EXT: &[&str] = &["mp3", "wav", "ogg", "flac", "m4a"];

/// Copies a user-selected file into the app data folder so it stays available
/// (and is reachable through the asset protocol scope).
pub fn import(src: &Path, dest_dir: &Path, allowed: &[&str]) -> Result<PathBuf, String> {
    let ext = src
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .ok_or("File has no extension")?;
    if !allowed.contains(&ext.as_str()) {
        return Err(format!("Unsupported file type: .{ext}"));
    }
    let meta = std::fs::metadata(src).map_err(|e| e.to_string())?;
    if meta.len() as usize > MAX_BYTES * 2 {
        return Err("File is too large".into());
    }
    std::fs::create_dir_all(dest_dir).map_err(|e| e.to_string())?;
    let key = hash_hex(&format!("{}:{}", src.to_string_lossy(), meta.len()), 12);
    let dest = dest_dir.join(format!("{key}.{ext}"));
    std::fs::copy(src, &dest).map_err(|e| e.to_string())?;
    Ok(dest)
}

pub fn dir_size(dir: &Path) -> u64 {
    let Ok(rd) = std::fs::read_dir(dir) else { return 0 };
    rd.flatten()
        .map(|e| {
            let p = e.path();
            if p.is_dir() {
                dir_size(&p)
            } else {
                e.metadata().map(|m| m.len()).unwrap_or(0)
            }
        })
        .sum()
}
