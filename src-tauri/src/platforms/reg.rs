//! Read-only Windows registry helpers.

use super::UninstallEntry;
use winreg::enums::*;
use winreg::RegKey;

pub enum Hive {
    Lm,
    Cu,
}

fn root(h: &Hive) -> RegKey {
    match h {
        Hive::Lm => RegKey::predef(HKEY_LOCAL_MACHINE),
        Hive::Cu => RegKey::predef(HKEY_CURRENT_USER),
    }
}

pub fn open(h: Hive, path: &str) -> Option<RegKey> {
    root(&h).open_subkey_with_flags(path, KEY_READ).ok()
}

pub fn get_str(h: Hive, path: &str, value: &str) -> Option<String> {
    open(h, path)?.get_value::<String, _>(value).ok().filter(|s| !s.trim().is_empty())
}

pub fn val(k: &RegKey, name: &str) -> String {
    k.get_value::<String, _>(name).unwrap_or_default()
}

pub fn subkeys(h: Hive, path: &str) -> Vec<(String, RegKey)> {
    let Some(k) = open(h, path) else { return Vec::new() };
    k.enum_keys()
        .filter_map(|n| n.ok())
        .filter_map(|n| k.open_subkey_with_flags(&n, KEY_READ).ok().map(|sk| (n, sk)))
        .collect()
}

pub fn uninstall_entries() -> Vec<UninstallEntry> {
    let mut out = Vec::new();
    let sources = [
        (Hive::Lm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        (Hive::Lm, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        (Hive::Cu, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
    ];
    for (h, p) in sources {
        for (name, k) in subkeys(h, p) {
            let display_name = val(&k, "DisplayName");
            if display_name.is_empty() {
                continue;
            }
            out.push(UninstallEntry {
                key: name,
                display_name,
                publisher: val(&k, "Publisher"),
                install_location: val(&k, "InstallLocation"),
                display_icon: val(&k, "DisplayIcon"),
            });
        }
    }
    out
}
