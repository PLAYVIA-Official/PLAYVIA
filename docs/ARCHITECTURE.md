# Architecture

```
┌──────────────────────── Window (WebView2) ──────────────────────┐
│ React + TypeScript                                              │
│  pages/ ── features/ ── ui/ (design system)                     │
│  store/ (zustand): settings · library · progress · router · ui  │
│  lib/api.ts ──── invoke() ────┐            events ▲             │
└───────────────────────────────┼────────────────────┼────────────┘
                                ▼                    │
┌──────────────────────── Rust (Tauri 2) ────────────────────────┐
│ commands.rs  — single entry point for the UI                    │
│ platforms/*  — registry, manifests, launcher data (read-only)   │
│ launcher.rs  — URI scheme allowlist, exe checks, shortcuts      │
│ tracker.rs   — thread: processes every 5 s → sessions in SQLite │
│ db.rs        — SQLite (WAL): games (JSON), sessions, history, kv│
│ images.rs    — artwork cache in %LOCALAPPDATA%, https only      │
│ metadata.rs  — Steam Store API, SteamGridDB (user's key)        │
│ lib.rs       — tray, single instance, autostart, window state   │
└─────────────────────────────────────────────────────────────────┘
```

## Principles
- **Real data only.** Statistics come from sessions recorded by the tracker. Platform playtime (Steam) is stored separately and merged without double counting.
- **Security.** Games start only through an allowlist of URI schemes (`steam://`, `uplay://`, …) or an existing exe/lnk/url. No administrator rights (the installer is per-user). Images are downloaded over `https` only. Network requests from the UI go through a Rust bridge with a host allowlist. No secret keys in the code.
- **Performance.** The tracker reads only process exe paths. The library grid is virtualized. Artwork is shown straight from its URL and cached in the background (up to 8 downloads at once); metadata is fetched by 3 workers, installed and favorite games first. Animations pause while the window is hidden.
- **Design system.** All colors are CSS variables (`--bg`, `--panel`, `--accent`, …); themes switch with the `data-theme` attribute and the accent is a single variable.

## Adding a platform
1. Create `src-tauri/src/platforms/<id>.rs` with `scan()` and `launcher()`.
2. Register it in `platforms/mod.rs` (`ALL`, `scan`, `launcher_path`).
3. Add the `PlatformId` type, `ALL_PLATFORMS`, the `platform.<id>` and `platformNote.<id>` strings in both dictionaries, and an icon in `ui/icons.tsx`.
