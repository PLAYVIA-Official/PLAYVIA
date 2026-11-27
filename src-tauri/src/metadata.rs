//! Game metadata and artwork from public sources:
//! - Steam Store (no key): search, appdetails, store-browse asset list, Steam CDN art.
//! - SteamGridDB (optional, the user's own API key) for games outside Steam.

use crate::models::Metadata;
use serde_json::Value;

const CDN: &str = "https://shared.cloudflare.steamstatic.com/store_item_assets/";
const CDN_OLD: &str = "https://cdn.cloudflare.steamstatic.com/steam/apps";

pub fn normalize(s: &str) -> String {
    s.to_lowercase()
        .replace(['™', '®', '©'], "")
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

pub async fn steam_search(http: &reqwest::Client, name: &str) -> Option<i64> {
    let v: Value = http
        .get("https://store.steampowered.com/api/storesearch/")
        .query(&[("term", name), ("l", "english"), ("cc", "US")])
        .send()
        .await
        .ok()?
        .json()
        .await
        .ok()?;
    let items = v.get("items")?.as_array()?;
    let target = normalize(name);
    if target.is_empty() {
        return None;
    }
    let mut fallback = None;
    for it in items {
        let n = normalize(it.get("name").and_then(|x| x.as_str()).unwrap_or(""));
        let id = it.get("id").and_then(|x| x.as_i64());
        if n == target {
            return id;
        }
        if fallback.is_none() && (n.starts_with(&target) || target.starts_with(&n)) {
            let ratio = n.len().min(target.len()) as f32 / n.len().max(target.len()).max(1) as f32;
            if ratio > 0.75 {
                fallback = id;
            }
        }
    }
    fallback
}

fn strip_html(s: &str) -> String {
    let mut out = String::new();
    let mut tag = false;
    for c in s.chars() {
        match c {
            '<' => tag = true,
            '>' => tag = false,
            c if !tag => out.push(c),
            _ => {}
        }
    }
    out.replace("&quot;", "\"").replace("&amp;", "&").replace("&#39;", "'").replace("&nbsp;", " ").trim().to_string()
}

async fn steam_assets(http: &reqwest::Client, appid: i64) -> Option<Value> {
    let input = serde_json::json!({
        "ids": [{ "appid": appid }],
        "context": { "language": "english", "country_code": "US" },
        "data_request": { "include_assets": true }
    });
    let v: Value = http
        .get("https://api.steampowered.com/IStoreBrowseService/GetItems/v1")
        .query(&[("input_json", input.to_string())])
        .send()
        .await
        .ok()?
        .json()
        .await
        .ok()?;
    v.pointer("/response/store_items/0/assets").cloned()
}

/// Classic Steam CDN artwork paths: available instantly, without any request.
pub fn steam_cdn(appid: i64) -> (Vec<String>, Vec<String>, Vec<String>) {
    let base = format!("{CDN}steam/apps/{appid}");
    let old = format!("{CDN_OLD}/{appid}");
    (
        vec![
            format!("{base}/library_600x900_2x.jpg"),
            format!("{old}/library_600x900_2x.jpg"),
            format!("{base}/library_600x900.jpg"),
            format!("{base}/header.jpg"),
        ],
        vec![format!("{base}/library_hero.jpg"), format!("{old}/library_hero.jpg"), format!("{base}/header.jpg")],
        vec![format!("{base}/logo.png"), format!("{old}/logo.png")],
    )
}

async fn app_details(http: &reqwest::Client, appid: i64, l: &str) -> Option<Value> {
    let v: Value = http
        .get("https://store.steampowered.com/api/appdetails")
        .query(&[("appids", appid.to_string()), ("l", l.to_string()), ("cc", "US".to_string())])
        .send()
        .await
        .ok()?
        .json()
        .await
        .ok()?;
    v.get(appid.to_string()).cloned()
}

pub async fn steam_details(http: &reqwest::Client, appid: i64, lang: &str) -> Option<Metadata> {
    let l = if lang == "ru" { "russian" } else { "english" };
    // Описание может не прийти (лимит запросов магазина) — оформление всё равно собираем.
    let entry = app_details(http, appid, l).await.unwrap_or(Value::Null);
    let mut m = Metadata { steam_appid: Some(appid), ..Default::default() };
    if entry.get("success").and_then(|x| x.as_bool()) == Some(true) {
        let d = entry.get("data")?;
        m.name = d.get("name").and_then(|x| x.as_str()).map(String::from);
        m.description = d.get("short_description").and_then(|x| x.as_str()).map(strip_html).filter(|s| !s.is_empty());
        m.genres = d
            .get("genres")
            .and_then(|g| g.as_array())
            .map(|a| a.iter().filter_map(|x| x.get("description")?.as_str().map(String::from)).collect())
            .unwrap_or_default();
        let cats: Vec<i64> = d
            .get("categories")
            .and_then(|g| g.as_array())
            .map(|a| a.iter().filter_map(|x| x.get("id")?.as_i64()).collect())
            .unwrap_or_default();
        if cats.contains(&2) {
            m.tags.push("single".into());
        }
        if cats.iter().any(|c| [1, 36, 37, 47, 49, 20, 27].contains(c)) {
            m.tags.push("multi".into());
        }
        if cats.iter().any(|c| [9, 38, 39, 48, 24, 44].contains(c)) {
            m.tags.push("coop".into());
        }
        if d.get("is_free").and_then(|x| x.as_bool()) == Some(true) {
            m.tags.push("free".into());
        }
        if let Some(date) = d.pointer("/release_date/date").and_then(|x| x.as_str()) {
            let digits: Vec<char> = date.chars().collect();
            for w in (0..digits.len().saturating_sub(3)).rev() {
                let s: String = digits[w..w + 4].iter().collect();
                if let Ok(y) = s.parse::<i64>() {
                    if (1970..=2100).contains(&y) {
                        m.release_year = Some(y);
                        break;
                    }
                }
            }
        }
        m.developer = d.get("developers").and_then(|x| x.get(0)).and_then(|x| x.as_str()).map(String::from);
        if let Some(h) = d.get("header_image").and_then(|x| x.as_str()) {
            m.hero_urls.push(h.to_string());
        }
    }
    // Exact asset files (handles new hashed CDN paths), then classic paths.
    if let Some(a) = steam_assets(http, appid).await {
        if let Some(fmt) = a.get("asset_url_format").and_then(|x| x.as_str()) {
            let url = |key: &str| a.get(key).and_then(|x| x.as_str()).map(|f| format!("{CDN}{}", fmt.replace("${FILENAME}", f)));
            for k in ["library_capsule_2x", "library_capsule"] {
                if let Some(u) = url(k) {
                    m.cover_urls.push(u);
                }
            }
            let mut heroes: Vec<String> = Vec::new();
            for k in ["library_hero_2x", "library_hero"] {
                if let Some(u) = url(k) {
                    heroes.push(u);
                }
            }
            heroes.append(&mut m.hero_urls);
            m.hero_urls = heroes;
            if let Some(h) = url("header") {
                m.hero_urls.push(h);
            }
        }
    }
    let base = format!("{CDN}steam/apps/{appid}");
    let old = format!("{CDN_OLD}/{appid}");
    m.cover_urls.extend([
        format!("{base}/library_600x900_2x.jpg"),
        format!("{old}/library_600x900_2x.jpg"),
        format!("{base}/library_600x900.jpg"),
    ]);
    m.hero_urls.extend([format!("{base}/library_hero.jpg"), format!("{old}/library_hero.jpg")]);
    m.logo_urls.extend([format!("{base}/logo.png"), format!("{old}/logo.png")]);
    // Wide header as the very last cover fallback (rendered letterboxed, never stretched).
    m.cover_urls.push(format!("{base}/header.jpg"));
    m.store_url = Some(format!("https://store.steampowered.com/app/{appid}/"));
    dedup(&mut m.cover_urls);
    dedup(&mut m.hero_urls);
    Some(m)
}

fn dedup(v: &mut Vec<String>) {
    let mut seen = std::collections::HashSet::new();
    v.retain(|x| seen.insert(x.clone()));
}

async fn sgdb_get(http: &reqwest::Client, key: &str, path: &str) -> Option<Value> {
    http.get(format!("https://www.steamgriddb.com/api/v2/{path}"))
        .bearer_auth(key)
        .send()
        .await
        .ok()?
        .json()
        .await
        .ok()
}

fn sgdb_urls(v: Option<Value>) -> Vec<String> {
    v.and_then(|v| v.get("data").and_then(|d| d.as_array()).cloned())
        .unwrap_or_default()
        .iter()
        .take(3)
        .filter_map(|x| x.get("url").and_then(|u| u.as_str()).map(String::from))
        .collect()
}

pub async fn sgdb(http: &reqwest::Client, key: &str, name: &str) -> Option<Metadata> {
    let enc: String = name
        .bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect();
    let search = sgdb_get(http, key, &format!("search/autocomplete/{enc}")).await?;
    let id = search.pointer("/data/0/id")?.as_i64()?;
    Some(Metadata {
        cover_urls: sgdb_urls(sgdb_get(http, key, &format!("grids/game/{id}?dimensions=600x900&types=static")).await),
        hero_urls: sgdb_urls(sgdb_get(http, key, &format!("heroes/game/{id}?types=static")).await),
        logo_urls: sgdb_urls(sgdb_get(http, key, &format!("logos/game/{id}?types=static")).await),
        ..Default::default()
    })
}

#[cfg(test)]
mod tests {
    #[test]
    fn normalizes_titles() {
        assert_eq!(super::normalize("DOOM™ Eternal"), "doometernal");
        assert_eq!(super::normalize("Baldur's Gate 3"), "baldursgate3");
    }
}
