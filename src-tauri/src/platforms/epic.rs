//! Epic Games Store: %ProgramData%\Epic\EpicGamesLauncher\Data\Manifests\*.item (JSON).

use super::*;
use serde::Deserialize;

#[derive(Deserialize, Default)]
#[serde(rename_all = "PascalCase", default)]
struct Item {
    display_name: String,
    install_location: String,
    launch_executable: String,
    app_name: String,
    catalog_namespace: String,
    catalog_item_id: String,
    app_categories: Vec<String>,
    #[serde(rename = "bIsIncompleteInstall")]
    incomplete: bool,
}

pub fn launcher() -> Option<PathBuf> {
    first_existing(&[
        PathBuf::from(r"C:\Program Files (x86)\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe"),
        PathBuf::from(r"C:\Program Files\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe"),
    ])
    .or_else(|| program_data().join(r"Epic\EpicGamesLauncher").exists().then(|| program_data().join(r"Epic\EpicGamesLauncher")))
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let dir = program_data().join(r"Epic\EpicGamesLauncher\Data\Manifests");
    if !dir.exists() {
        anyhow::bail!("Epic Games Launcher manifests not found");
    }
    let mut out = Vec::new();
    for e in std::fs::read_dir(&dir)?.flatten() {
        if e.path().extension().map(|x| x != "item").unwrap_or(true) {
            continue;
        }
        let Ok(src) = std::fs::read_to_string(e.path()) else { continue };
        let Ok(it) = serde_json::from_str::<Item>(&src) else { continue };
        let is_game = it.app_categories.is_empty() || it.app_categories.iter().any(|c| c == "games");
        let is_tool = it.app_categories.iter().any(|c| c == "plugins" || c == "engines");
        if !is_game || is_tool || it.display_name.is_empty() {
            continue;
        }
        let loc = PathBuf::from(&it.install_location);
        let exe = loc.join(&it.launch_executable);
        out.push(Detected {
            id: make_id("epic", &it.app_name),
            name: it.display_name.clone(),
            platform: "epic".into(),
            source_id: it.app_name.clone(),
            install_dir: loc.exists().then(|| s(&loc)),
            exe_path: exe.exists().then(|| s(&exe)),
            launch_uri: Some(format!(
                "com.epicgames.launcher://apps/{}%3A{}%3A{}?action=launch&silent=true",
                it.catalog_namespace, it.catalog_item_id, it.app_name
            )),
            installed: loc.exists() && !it.incomplete,
            ..Default::default()
        });
    }
    Ok(out)
}
