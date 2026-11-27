mod commands;
mod db;
mod images;
mod launcher;
mod metadata;
mod models;
mod platforms;
mod tracker;
mod vdf;

use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent, Wry};
use tauri_plugin_window_state::{AppHandleExt, StateFlags, WindowExt};

pub struct AppState {
    pub db: db::Db,
    pub data_dir: PathBuf,
    pub portable: bool,
    pub http: reqwest::Client,
    pub tracker: tracker::Handle,
    pub start_minimized: bool,
    pub tray_items: Mutex<Vec<MenuItem<Wry>>>,
}

fn window_flags() -> StateFlags {
    StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn setting_str(app: &AppHandle, key: &str) -> Option<String> {
    let st = app.try_state::<AppState>()?;
    st.db.kv_json("settings").get(key).and_then(|v| v.as_str()).map(String::from)
}

fn setting_bool(db: &db::Db, key: &str, default: bool) -> bool {
    db.kv_json("settings").get(key).and_then(|v| v.as_bool()).unwrap_or(default)
}

fn quit(app: &AppHandle) {
    let _ = app.save_window_state(window_flags());
    if let Some(st) = app.try_state::<AppState>() {
        st.tracker.flush(app, &st.db, false);
    }
    app.exit(0);
}

/// Portable mode: a file named `portable` next to the exe keeps data beside it.
fn resolve_data_dir(app: &AppHandle) -> anyhow::Result<(PathBuf, bool)> {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            if dir.join("portable").exists() || dir.join("portable.txt").exists() {
                return Ok((dir.join("data"), true));
            }
        }
    }
    Ok((app.path().app_local_data_dir()?, false))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(window_flags())
                .skip_initial_state("main")
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            let handle = app.handle().clone();
            let (data_dir, portable) = resolve_data_dir(&handle)?;
            std::fs::create_dir_all(&data_dir)?;
            let _ = app.asset_protocol_scope().allow_directory(&data_dir, true);
            let db = db::Db::open(&data_dir.join("library.db"))?;

            let launched_by_autostart = std::env::args().any(|a| a == "--minimized");
            let start_minimized = launched_by_autostart && setting_bool(&db, "startMinimized", true);
            let remember = setting_bool(&db, "rememberWindow", true);

            if let Some(w) = app.get_webview_window("main") {
                if remember {
                    let _ = w.restore_state(window_flags());
                } else {
                    let _ = w.center();
                }
            }

            // System tray
            let open_i = MenuItem::with_id(app, "open", "Открыть приложение", true, None::<&str>)?;
            let random_i = MenuItem::with_id(app, "random", "Выбрать случайную игру", true, None::<&str>)?;
            let session_i = MenuItem::with_id(app, "session", "Нет активной игры", false, None::<&str>)?;
            let rescan_i = MenuItem::with_id(app, "rescan", "Обновить библиотеку", true, None::<&str>)?;
            let sync_i = MenuItem::with_id(app, "sync", "Синхронизировать платформы", true, None::<&str>)?;
            let pause_i = MenuItem::with_id(app, "pause", "Приостановить отслеживание", true, None::<&str>)?;
            let settings_i = MenuItem::with_id(app, "settings", "Настройки", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Полностью выйти", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let sep3 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(
                app,
                &[&open_i, &random_i, &sep1, &session_i, &sep2, &rescan_i, &sync_i, &pause_i, &settings_i, &sep3, &quit_i],
            )?;
            let mut tray = TrayIconBuilder::with_id("main")
                .tooltip("Playvia")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, ev| match ev.id.as_ref() {
                    "open" => show_main(app),
                    "random" => {
                        show_main(app);
                        let _ = app.emit("tray://random", ());
                    }
                    "rescan" => {
                        let _ = app.emit("tray://rescan", ());
                    }
                    "sync" => {
                        let _ = app.emit("tray://sync", ());
                    }
                    "pause" => {
                        if let Some(st) = app.try_state::<AppState>() {
                            let paused = !st.tracker.is_paused();
                            st.tracker.set_paused(app, &st.db, paused);
                            let _ = app.emit("tracker://paused", paused);
                        }
                    }
                    "settings" => {
                        show_main(app);
                        let _ = app.emit("tray://settings", ());
                    }
                    "quit" => quit(app),
                    _ => {}
                })
                .on_tray_icon_event(|tray, ev| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            let tracker: tracker::Handle = Arc::new(tracker::Tracker::default());
            let http = reqwest::Client::builder()
                .user_agent(concat!("Playvia/", env!("CARGO_PKG_VERSION")))
                .timeout(std::time::Duration::from_secs(20))
                .build()?;
            app.manage(AppState {
                db,
                data_dir,
                portable,
                http,
                tracker: tracker.clone(),
                start_minimized,
                tray_items: Mutex::new(vec![open_i, random_i, session_i, rescan_i, sync_i, pause_i, settings_i, quit_i]),
            });
            tracker::spawn(handle, tracker);
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app = window.app_handle();
                let _ = app.save_window_state(window_flags());
                let behavior = setting_str(app, "closeBehavior").unwrap_or_else(|| "tray".into());
                if behavior == "tray" {
                    api.prevent_close();
                    let _ = window.hide();
                } else {
                    quit(app);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::startup_info,
            commands::games_list,
            commands::games_import,
            commands::game_save,
            commands::game_patch,
            commands::game_remove,
            commands::sessions_since,
            commands::active_sessions,
            commands::history_add,
            commands::history_list,
            commands::history_clear,
            commands::kv_get,
            commands::kv_set,
            commands::platforms_info,
            commands::scan_platforms,
            commands::launch_game,
            commands::install_game,
            commands::open_launcher,
            commands::open_folder,
            commands::open_external,
            commands::create_shortcut,
            commands::cache_image,
            commands::import_file,
            commands::cache_info,
            commands::cache_clear,
            commands::fetch_metadata,
            commands::write_text,
            commands::read_text,
            commands::write_base64,
            commands::backup_db,
            commands::restore_db,
            commands::wipe_data,
            commands::set_tray_labels,
            commands::set_tracking,
            commands::tracking_paused,
            commands::http_json,
            commands::steam_login,
        ])
        .build(tauri::generate_context!())
        .expect("error while building application");

    app.run(|app, event| {
        if let RunEvent::Exit = event {
            if let Some(st) = app.try_state::<AppState>() {
                st.tracker.flush(app, &st.db, false);
            }
        }
    });
}
