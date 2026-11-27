# Testing

## Automated checks

Every release build on GitHub Actions runs:

| Check | Command |
|---|---|
| TypeScript types (strict) | `npm run typecheck` |
| Frontend logic tests (vitest) | `npm test` |
| Rust tests | `cargo test` (in `src-tauri`) |

A release is published only when all of them pass.

Frontend tests cover: roulette filters and exclusions, no repeats of recent results, deterministic reel, the wheel always containing the winner, sessions split across midnight, playtime aggregation and reconciliation with platform time, challenge generation and knowledge-base placeholders, time formatting, and translation completeness (`en` keys = `ru` keys).

Rust tests cover: the VDF parser, Xbox package names, launch arguments and the URI allowlist.

## Manual checklist

- [ ] First run: setup steps, skipping setup, real scan progress.
- [ ] Empty library: hint and the "Find games" / "Add manually" buttons.
- [ ] Scanning every installed platform; owned-but-not-installed Steam, Epic and GOG games appear; folder games are marked for review.
- [ ] Artwork and descriptions appear quickly; offline the cached art is used, otherwise placeholders.
- [ ] Launching a game, session tracking (≥ 1 min), end-of-session notification, statistics.
- [ ] Roulette: all modes, sound, skipping the animation, exclusions.
- [ ] Window resize, maximize/restore/minimize, close to tray, second monitor, 100/125/150 % scaling.
- [ ] All themes, both languages.
- [ ] Starting the exe again does not open a second instance.
- [ ] "Reset everything" returns the app to its just-installed state.
- [ ] Installer: license page, shortcuts, uninstall, data kept on update.
