//! SQLite storage. Games are stored as JSON documents (typed via serde),
//! sessions and history as regular tables, misc state in a key-value table.

use crate::models::{Game, HistoryItem, Session};
use anyhow::Result;
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;
use std::sync::Mutex;

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    platform TEXT NOT NULL,
    data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    start INTEGER NOT NULL,
    end INTEGER NOT NULL,
    duration INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_start ON sessions(start);
CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts INTEGER NOT NULL,
    kind TEXT NOT NULL,
    game_id TEXT,
    data TEXT
);
CREATE INDEX IF NOT EXISTS idx_history_ts ON history(ts);
CREATE TABLE IF NOT EXISTS kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"#;

pub struct Db(pub Mutex<Connection>);

pub fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

impl Db {
    pub fn open(path: &Path) -> Result<Self> {
        let conn = Connection::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        conn.execute_batch(SCHEMA)?;
        Ok(Db(Mutex::new(conn)))
    }

    fn c(&self) -> std::sync::MutexGuard<'_, Connection> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }

    // ---------- games ----------
    pub fn games_all(&self) -> Result<Vec<Game>> {
        let c = self.c();
        let mut st = c.prepare("SELECT data FROM games")?;
        let rows = st.query_map([], |r| r.get::<_, String>(0))?;
        let mut out = Vec::new();
        for r in rows {
            if let Ok(g) = serde_json::from_str::<Game>(&r?) {
                out.push(g);
            }
        }
        Ok(out)
    }

    pub fn game_get(&self, id: &str) -> Result<Option<Game>> {
        let c = self.c();
        let s: Option<String> = c
            .query_row("SELECT data FROM games WHERE id=?1", [id], |r| r.get(0))
            .optional()?;
        Ok(s.and_then(|s| serde_json::from_str(&s).ok()))
    }

    pub fn game_put(&self, g: &Game) -> Result<()> {
        let c = self.c();
        c.execute(
            "INSERT INTO games(id, platform, data) VALUES(?1, ?2, ?3)
             ON CONFLICT(id) DO UPDATE SET platform=excluded.platform, data=excluded.data",
            params![g.id, g.platform, serde_json::to_string(g)?],
        )?;
        Ok(())
    }

    pub fn games_put_many(&self, games: &[Game]) -> Result<()> {
        let mut c = self.c();
        let tx = c.transaction()?;
        for g in games {
            tx.execute(
                "INSERT INTO games(id, platform, data) VALUES(?1, ?2, ?3)
                 ON CONFLICT(id) DO UPDATE SET platform=excluded.platform, data=excluded.data",
                params![g.id, g.platform, serde_json::to_string(g)?],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn game_delete(&self, id: &str) -> Result<()> {
        self.c().execute("DELETE FROM games WHERE id=?1", [id])?;
        Ok(())
    }

    // ---------- kv ----------
    pub fn kv_get(&self, key: &str) -> Result<Option<String>> {
        Ok(self
            .c()
            .query_row("SELECT value FROM kv WHERE key=?1", [key], |r| r.get(0))
            .optional()?)
    }

    pub fn kv_set(&self, key: &str, value: &str) -> Result<()> {
        self.c().execute(
            "INSERT INTO kv(key, value) VALUES(?1, ?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            params![key, value],
        )?;
        Ok(())
    }

    pub fn kv_json(&self, key: &str) -> serde_json::Value {
        self.kv_get(key)
            .ok()
            .flatten()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or(serde_json::Value::Null)
    }

    // ---------- sessions ----------
    pub fn session_insert(&self, game_id: &str, start: i64, end: i64) -> Result<()> {
        self.c().execute(
            "INSERT INTO sessions(game_id, start, end, duration) VALUES(?1, ?2, ?3, ?4)",
            params![game_id, start, end, (end - start).max(0)],
        )?;
        Ok(())
    }

    pub fn sessions_since(&self, since: i64) -> Result<Vec<Session>> {
        let c = self.c();
        let mut st = c.prepare(
            "SELECT id, game_id, start, end, duration FROM sessions WHERE end >= ?1 ORDER BY start ASC",
        )?;
        let rows = st.query_map([since], |r| {
            Ok(Session { id: r.get(0)?, game_id: r.get(1)?, start: r.get(2)?, end: r.get(3)?, duration: r.get(4)? })
        })?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn sessions_delete_for_game(&self, game_id: &str) -> Result<()> {
        self.c().execute("DELETE FROM sessions WHERE game_id=?1", [game_id])?;
        Ok(())
    }

    // ---------- history ----------
    pub fn history_add(&self, kind: &str, game_id: Option<&str>, data: Option<&serde_json::Value>) -> Result<i64> {
        let c = self.c();
        c.execute(
            "INSERT INTO history(ts, kind, game_id, data) VALUES(?1, ?2, ?3, ?4)",
            params![now(), kind, game_id, data.map(|d| d.to_string())],
        )?;
        Ok(c.last_insert_rowid())
    }

    pub fn history_list(&self, limit: i64) -> Result<Vec<HistoryItem>> {
        let c = self.c();
        let mut st = c.prepare("SELECT id, ts, kind, game_id, data FROM history ORDER BY ts DESC, id DESC LIMIT ?1")?;
        let rows = st.query_map([limit], |r| {
            let data: Option<String> = r.get(4)?;
            Ok(HistoryItem {
                id: r.get(0)?,
                ts: r.get(1)?,
                kind: r.get(2)?,
                game_id: r.get(3)?,
                data: data.and_then(|d| serde_json::from_str(&d).ok()),
            })
        })?;
        Ok(rows.filter_map(|r| r.ok()).collect())
    }

    pub fn history_clear(&self, kinds: Option<Vec<String>>) -> Result<()> {
        let c = self.c();
        match kinds {
            Some(k) if !k.is_empty() => {
                for kind in k {
                    c.execute("DELETE FROM history WHERE kind=?1", [kind])?;
                }
            }
            _ => {
                c.execute("DELETE FROM history", [])?;
            }
        }
        Ok(())
    }

    pub fn backup_to(&self, path: &Path) -> Result<()> {
        let c = self.c();
        let p = path.to_string_lossy().replace('\'', "''");
        if path.exists() {
            std::fs::remove_file(path)?;
        }
        c.execute_batch(&format!("VACUUM INTO '{}'", p))?;
        Ok(())
    }

    /// Replaces all data with the content of another database file.
    pub fn restore_from(&self, path: &Path) -> Result<()> {
        let src = Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        // validate structure
        src.query_row("SELECT count(*) FROM games", [], |r| r.get::<_, i64>(0))?;
        drop(src);
        let c = self.c();
        let p = path.to_string_lossy().replace('\'', "''");
        c.execute_batch(&format!(
            "ATTACH DATABASE '{p}' AS src;
             BEGIN;
             DELETE FROM games; INSERT INTO games SELECT * FROM src.games;
             DELETE FROM sessions; INSERT INTO sessions SELECT * FROM src.sessions;
             DELETE FROM history; INSERT INTO history SELECT * FROM src.history;
             DELETE FROM kv; INSERT INTO kv SELECT * FROM src.kv;
             COMMIT;
             DETACH DATABASE src;"
        ))?;
        Ok(())
    }

    pub fn wipe(&self) -> Result<()> {
        self.c().execute_batch(
            "DELETE FROM games; DELETE FROM sessions; DELETE FROM history; DELETE FROM kv; VACUUM;",
        )?;
        Ok(())
    }
}
