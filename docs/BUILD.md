# Building Playvia

## Option A. Cloud build on GitHub (recommended)

Releases are built by GitHub Actions (`.github/workflows/main.yml`); nothing needs to be installed locally.

1. Make sure the repository secret **`RAWG_API_KEY`** exists (Settings → Secrets and variables → Actions). The build stops if it is missing.
2. Set the new version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
3. Push a tag such as `v1.0.1`:

   ```powershell
   git tag v1.0.1
   git push origin v1.0.1
   ```

The workflow runs type checks and tests (`npm run typecheck`, `npm test`, `cargo test`), builds the NSIS installer and publishes a release named **Playvia X.Y.Z — Official Release** with a single file, `Playvia_X.Y.Z_setup.exe`. Previous releases and their tags are removed, so the Releases page always shows only the current version.

The workflow can also be started manually: **Actions → Build Windows installer → Run workflow**.

## Option B. Local build

One-time setup:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Rustlang.Rustup -e
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

WebView2 is usually preinstalled on Windows 10/11; the installer downloads it when needed.

Copy `.env.example` to `.env.local` and put a RAWG API key there (the file is git-ignored). Then, in the project folder:

```powershell
npm install
npm run app:dev      # development mode
npm run app:build    # installer in src-tauri\target\release\bundle\nsis\
```

### Long project path
The MSVC linker dislikes paths longer than 260 characters. Use a short build folder:

```powershell
$env:CARGO_TARGET_DIR = "C:\pv-target"
```

### Antivirus blocks the build
Some antivirus products (seen with Kaspersky) heuristically block the temporary `build_script_build.exe` files that Cargo creates while compiling Rust crates. This is a false positive. Build with Option A instead.

## Checks

```powershell
npm run typecheck              # TypeScript types
npm test                       # frontend logic tests (vitest)
cd src-tauri; cargo test       # Rust tests: VDF parser, Xbox PFN, launch arguments, URI allowlist
```

## Updates

The app checks the latest GitHub release (Settings → Updates / About) and offers to open the download page when a newer version is available.

## Code signing

Without an Authenticode certificate, Windows SmartScreen shows an "Unknown publisher" warning on first run. For wide distribution, add a code-signing certificate (`bundle.windows.certificateThumbprint` in `tauri.conf.json`).
