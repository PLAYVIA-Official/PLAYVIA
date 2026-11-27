use serde::{Deserialize, Serialize};

/// A game in the user's library. Stored as JSON in the `games` table.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Game {
    pub id: String,
    pub name: String,
    /// steam | epic | xbox | roblox | ubisoft | ea | battlenet | rockstar | gog | riot | wargaming | manual
    pub platform: String,
    pub source_id: String,
    pub install_dir: Option<String>,
    pub exe_path: Option<String>,
    pub working_dir: Option<String>,
    pub launch_args: Option<String>,
    pub launch_uri: Option<String>,
    pub installed: bool,
    pub steam_appid: Option<i64>,
    pub description: Option<String>,
    pub genres: Vec<String>,
    /// Normalised feature tags: single | multi | coop | free
    pub tags: Vec<String>,
    pub release_year: Option<i64>,
    pub developer: Option<String>,
    pub cover_url: Option<String>,
    pub hero_url: Option<String>,
    pub logo_url: Option<String>,
    /// Local file paths. "none" means every remote source failed.
    pub cover_path: Option<String>,
    pub hero_path: Option<String>,
    pub logo_path: Option<String>,
    pub favorite: bool,
    pub roulette_excluded: bool,
    pub added_at: i64,
    pub last_played: Option<i64>,
    /// Playtime reported by the platform itself (minutes), e.g. Steam.
    pub platform_playtime: i64,
    /// none | ok | notfound | manual
    pub meta_status: String,
    /// Fields edited by the user are not overwritten by rescans.
    pub user_edited: bool,
    pub store_url: Option<String>,
    /// When `platform_playtime` was last updated (unix seconds). Local sessions
    /// that started after this moment are added on top; earlier ones are
    /// assumed to be already included in the platform total (no double count).
    pub platform_playtime_at: Option<i64>,
    /// User status: want | playing | completed | dropped | paused | loved
    pub status: Option<String>,
    /// User rating 1..10
    pub rating: Option<i64>,
    pub notes: Option<String>,
    /// Hidden from library views and the roulette.
    pub hidden: bool,
    pub rawg_id: Option<i64>,
    /// Manual process name (e.g. "game.exe") for games the tracker cannot match by folder.
    pub process_name: Option<String>,
}

/// A game found by a platform scanner (not yet merged into the library).
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Detected {
    pub id: String,
    pub name: String,
    pub platform: String,
    pub source_id: String,
    pub install_dir: Option<String>,
    pub exe_path: Option<String>,
    pub working_dir: Option<String>,
    pub launch_args: Option<String>,
    pub launch_uri: Option<String>,
    pub installed: bool,
    pub steam_appid: Option<i64>,
    pub platform_playtime: i64,
    pub last_played: Option<i64>,
    /// True for heuristic results (folder scan) that the user should confirm.
    pub needs_review: bool,
    /// Owned via an account (e.g. Steam Web API) — never changes install state or paths.
    pub owned_only: bool,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub id: String,
    pub launcher_found: bool,
    pub launcher_path: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ScanProgress {
    pub platform: String,
    /// start | done | error
    pub stage: String,
    pub found: usize,
    pub message: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ScanReport {
    pub games: Vec<Detected>,
    pub errors: Vec<(String, String)>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: i64,
    pub game_id: String,
    pub start: i64,
    pub end: i64,
    pub duration: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct HistoryItem {
    pub id: i64,
    pub ts: i64,
    pub kind: String,
    pub game_id: Option<String>,
    pub data: Option<serde_json::Value>,
}

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Metadata {
    pub steam_appid: Option<i64>,
    pub name: Option<String>,
    pub description: Option<String>,
    pub genres: Vec<String>,
    pub tags: Vec<String>,
    pub release_year: Option<i64>,
    pub developer: Option<String>,
    pub cover_urls: Vec<String>,
    pub hero_urls: Vec<String>,
    pub logo_urls: Vec<String>,
    pub store_url: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ActiveSession {
    pub game_id: String,
    pub start: i64,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub added: Vec<String>,
    pub updated: usize,
}
