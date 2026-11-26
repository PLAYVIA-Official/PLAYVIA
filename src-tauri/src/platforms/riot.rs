//! Riot Client: %ProgramData%\Riot Games\Metadata\<product>.<patchline>\*.product_settings.yaml
//! Launch: RiotClientServices.exe --launch-product=<p> --launch-patchline=<pl>

use super::*;

pub fn client_path() -> Option<PathBuf> {
    let json = std::fs::read_to_string(program_data().join(r"Riot Games\RiotClientInstalls.json")).ok()?;
    let v: serde_json::Value = serde_json::from_str(&json).ok()?;
    for key in ["rc_default", "rc_live", "rc_beta"] {
        if let Some(p) = v.get(key).and_then(|x| x.as_str()) {
            let pb = PathBuf::from(p.replace('/', "\\"));
            if pb.exists() {
                return Some(pb);
            }
        }
    }
    None
}

fn product_name(product: &str) -> String {
    match product {
        "valorant" => "VALORANT".into(),
        "league_of_legends" => "League of Legends".into(),
        "bacon" => "Legends of Runeterra".into(),
        "lion" => "2XKO".into(),
        other => other.replace('_', " "),
    }
}

fn yaml_value(src: &str, key: &str) -> Option<String> {
    src.lines().find_map(|l| {
        let l = l.trim();
        l.strip_prefix(key)
            .and_then(|r| r.trim_start().strip_prefix(':'))
            .map(|v| v.trim().trim_matches('"').trim_matches('\'').to_string())
    })
}

pub fn scan() -> anyhow::Result<Vec<Detected>> {
    let Some(client) = client_path() else { anyhow::bail!("Riot Client is not installed") };
    let meta = program_data().join(r"Riot Games\Metadata");
    let mut out = Vec::new();
    for e in std::fs::read_dir(&meta)?.flatten() {
        let folder = e.file_name().to_string_lossy().to_string();
        let Some((product, patchline)) = folder.split_once('.') else { continue };
        if product == "riot_client" {
            continue;
        }
        let yaml = e.path().join(format!("{folder}.product_settings.yaml"));
        let Ok(src) = std::fs::read_to_string(&yaml) else { continue };
        let Some(dir) = yaml_value(&src, "product_install_full_path") else { continue };
        let dir = PathBuf::from(dir.replace('/', "\\"));
        if !dir.exists() {
            continue;
        }
        out.push(Detected {
            id: make_id("riot", product),
            name: product_name(product),
            platform: "riot".into(),
            source_id: product.to_string(),
            install_dir: Some(s(&dir)),
            exe_path: Some(s(&client)),
            launch_args: Some(format!("--launch-product={product} --launch-patchline={patchline}")),
            installed: true,
            ..Default::default()
        });
    }
    Ok(out)
}
