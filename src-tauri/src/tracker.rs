//! Play-time tracking. Every few seconds the running processes are matched
//! against game install folders. Launchers and helper processes are ignored,
//! so only real game processes count as play time.

use crate::db::{now, Db};
use crate::models::ActiveSession;
use std::collections::{HashMap, HashSet};
use std::path::{Component, Path};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
use tauri::{AppHandle, Emitter, Manager};

const POLL_SECS: u64 = 5;
const MIN_SESSION_SECS: i64 = 60;
const SLEEP_GAP_SECS: i64 = 90;

const IGNORED: &[&str] = &[
    "crash", "launcher", "easyanticheat", "battleye", "beservice", "cefprocess", "webhelper", "qtwebengine",
    "unins", "redist", "setup", "updater", "reporter", "prereq", "overlay",
    // tools and background helpers shipped next to games (e.g. Roblox Studio, StudioMCP)
    "studio", "mcp", "installer", "bootstrapper", "helper", "service", "handler",
];

/// Command-line flags of clients that start hidden in the tray without a game
/// (e.g. `RobloxPlayerBeta.exe --launch-to-tray`). Such processes are not play time.
const BACKGROUND_ARGS: &[&str] = &["--launch-to-tray", "-launch-to-tray", "--tray", "-tray", "/tray", "--background", "-background", "--silent"];

fn background_args<I: IntoIterator<Item = String>>(args: I) -> bool {
    args.into_iter().skip(1).any(|a| {
        let a = a.to_lowercase();
        BACKGROUND_ARGS.iter().any(|b| a == *b)
    })
}

fn is_background(p: &sysinfo::Process) -> bool {
    background_args(p.cmd().iter().map(|a| a.to_string_lossy().to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_clients_are_not_play_time() {
        let v = |s: &[&str]| s.iter().map(|x| x.to_string()).collect::<Vec<_>>();
        assert!(background_args(v(&["RobloxPlayerBeta.exe", "--launch-to-tray"])));
        assert!(!background_args(v(&["RobloxPlayerBeta.exe", "roblox-player:1+launchmode:play"])));
        assert!(!background_args(v(&["--launch-to-tray"])));
        assert!(!background_args(v(&["game.exe"])));
    }

    #[test]
    fn helper_tools_are_ignored() {
        for n in ["robloxstudiobeta.exe", "studiomcp.exe", "robloxcrashhandler.exe", "unitycrashhandler64.exe"] {
            assert!(IGNORED.iter().any(|i| n.contains(i)), "{n}");
        }
        assert!(!IGNORED.iter().any(|i| "robloxplayerbeta.exe".contains(i)));
    }
}

#[derive(Default)]
struct Inner {
    active: HashMap<String, (i64, i64)>, // game_id -> (start, last_seen)
    dirs: Vec<(String, String)>,         // (game_id, lowercase dir with trailing '\')
    names: Vec<(String, String)>,        // (game_id, lowercase exe file name set by the user)
    dirty: bool,
    paused: bool,
    last_reload: i64,
}

#[derive(Default)]
pub struct Tracker(Mutex<Inner>);
pub type Handle = Arc<Tracker>;

fn specific_enough(dir: &Path) -> bool {
    let normals = dir.components().filter(|c| matches!(c, Component::Normal(_))).count();
    if normals < 2 {
        return false;
    }
    let l = dir.to_string_lossy().to_lowercase();
    !["\\program files", "\\program files (x86)", "\\windows", "\\users"]
        .iter()
        .any(|g| l.trim_end_matches('\\').ends_with(g) && normals <= 2)
}

impl Tracker {
    pub fn invalidate(&self) {
        self.0.lock().unwrap_or_else(|e| e.into_inner()).dirty = true;
    }

    pub fn is_paused(&self) -> bool {
        self.0.lock().unwrap_or_else(|e| e.into_inner()).paused
    }

    /// Pausing closes running sessions immediately; nothing is tracked until resumed.
    pub fn set_paused(&self, app: &AppHandle, db: &Db, paused: bool) {
        self.0.lock().unwrap_or_else(|e| e.into_inner()).paused = paused;
        if paused {
            self.flush(app, db, false);
        }
    }

    pub fn active(&self) -> Vec<ActiveSession> {
        let g = self.0.lock().unwrap_or_else(|e| e.into_inner());
        g.active.iter().map(|(id, (s, _))| ActiveSession { game_id: id.clone(), start: *s }).collect()
    }

    fn reload(&self, db: &Db) {
        let games = db.games_all().unwrap_or_default();
        let mut dirs = Vec::new();
        let mut names = Vec::new();
        for g in games {
            if let Some(n) = g.process_name.as_deref().map(|n| n.trim().to_lowercase()).filter(|n| n.ends_with(".exe")) {
                names.push((g.id.clone(), n));
            }
            if let Some(d) = g.install_dir.as_deref().filter(|d| !d.is_empty()) {
                let p = Path::new(d);
                if specific_enough(p) {
                    let mut l = d.to_lowercase().replace('/', "\\");
                    if !l.ends_with('\\') {
                        l.push('\\');
                    }
                    dirs.push((g.id.clone(), l));
                }
            }
        }
        let mut inner = self.0.lock().unwrap_or_else(|e| e.into_inner());
        inner.dirs = dirs;
        inner.names = names;
        inner.dirty = false;
        inner.last_reload = now();
    }

    fn finish(app: &AppHandle, db: &Db, id: &str, start: i64, end: i64) {
        let dur = end - start;
        if dur >= MIN_SESSION_SECS {
            let _ = db.session_insert(id, start, end);
            if let Ok(Some(mut g)) = db.game_get(id) {
                g.last_played = Some(end);
                let _ = db.game_put(&g);
            }
            let _ = db.history_add("session", Some(id), Some(&serde_json::json!({ "duration": dur, "start": start })));
        }
        let _ = app.emit("tracker://stopped", serde_json::json!({ "gameId": id, "duration": dur }));
    }

    /// Closes every running session at its last-seen time (app exit, sleep).
    pub fn flush(&self, app: &AppHandle, db: &Db, at_last_seen: bool) {
        let drained: Vec<(String, (i64, i64))> = {
            let mut g = self.0.lock().unwrap_or_else(|e| e.into_inner());
            g.active.drain().collect()
        };
        let n = now();
        for (id, (start, last)) in drained {
            Self::finish(app, db, &id, start, if at_last_seen { last } else { n });
        }
    }

    fn tick(&self, app: &AppHandle, db: &Db, sys: &mut System) {
        let n = now();
        let (need_reload, paused) = {
            let g = self.0.lock().unwrap_or_else(|e| e.into_inner());
            (g.dirty || n - g.last_reload > 60, g.paused)
        };
        if paused {
            return;
        }
        if need_reload {
            self.reload(db);
        }
        sys.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet).with_cmd(UpdateKind::OnlyIfNotSet),
        );
        let exes: Vec<String> = sys
            .processes()
            .values()
            .filter(|p| !is_background(p))
            .filter_map(|p| p.exe())
            .filter_map(|e| {
                let name = e.file_name()?.to_string_lossy().to_lowercase();
                if IGNORED.iter().any(|i| name.contains(i)) {
                    return None;
                }
                Some(e.to_string_lossy().to_lowercase())
            })
            .collect();

        let mut started = Vec::new();
        let mut stopped = Vec::new();
        {
            let mut g = self.0.lock().unwrap_or_else(|e| e.into_inner());
            let mut running: HashSet<String> = g
                .dirs
                .iter()
                .filter(|(_, dir)| exes.iter().any(|e| e.starts_with(dir.as_str())))
                .map(|(id, _)| id.clone())
                .collect();
            for (id, name) in &g.names {
                if exes.iter().any(|e| e.ends_with(&format!("\\{name}"))) {
                    running.insert(id.clone());
                }
            }
            for id in &running {
                match g.active.get_mut(id) {
                    Some(v) => v.1 = n,
                    None => {
                        g.active.insert(id.clone(), (n, n));
                        started.push(id.clone());
                    }
                }
            }
            let gone: Vec<String> = g.active.keys().filter(|k| !running.contains(*k)).cloned().collect();
            for id in gone {
                if let Some((s, last)) = g.active.remove(&id) {
                    stopped.push((id, s, last));
                }
            }
        }
        for id in started {
            let _ = app.emit("tracker://started", serde_json::json!({ "gameId": id, "start": n }));
        }
        for (id, s, last) in stopped {
            Self::finish(app, db, &id, s, last);
        }
    }
}

pub fn spawn(app: AppHandle, t: Handle) {
    std::thread::Builder::new()
        .name("play-tracker".into())
        .spawn(move || {
            let mut sys = System::new();
            let mut last_tick = now();
            loop {
                std::thread::sleep(Duration::from_secs(POLL_SECS));
                let state = app.state::<crate::AppState>();
                let n = now();
                if n - last_tick > SLEEP_GAP_SECS {
                    // The computer was asleep: close sessions at the moment we last saw them.
                    t.flush(&app, &state.db, true);
                }
                last_tick = n;
                t.tick(&app, &state.db, &mut sys);
            }
        })
        .expect("failed to start tracker thread");
}
