# Game platforms and API keys

All keys are free. They are stored only on the user's computer (in the app database) and sent only to the matching service. No user keys are kept in the code or on GitHub.

## Steam (account, library, playtime, achievements)
Without any key, Playvia already finds installed Steam games and owned games that are not installed (from the Steam client's local library cache), with their playtime.

For achievements and the full account library:
1. Open https://steamcommunity.com/dev/apikey, sign in, enter `localhost` as the domain and get a key.
2. Playvia → Settings → **Game platforms** → Steam card → paste the key → Save.
3. Click **Sign in through Steam**: the official Steam page opens in the browser. The password is entered only there; the app receives just the SteamID. A SteamID64 or profile link can be pasted instead.
4. In Steam privacy settings, make "My profile" and "Game details" public — otherwise Steam does not share the library and achievements.
5. Click **Sync** to load all games, playtime and achievements.

## Epic Games and GOG Galaxy
Installed games come from the launchers' manifests and registry. Owned games that are not installed are read from local launcher data: the Epic catalog cache and the GOG Galaxy database. No account or key is needed.

## RAWG (the "All games" catalog, search, artwork for non-Steam games)
Official builds include a built-in key, so the catalog works out of the box. A personal key can be set in Settings → **Sync** → "RAWG API key" (get one at https://rawg.io/apidocs).

## SteamGridDB (optional cover art and logos for any game)
1. https://www.steamgriddb.com → sign in → Preferences → API → key.
2. Settings → **Sync** → "SteamGridDB API key".

## Other platforms
Xbox / Game Pass, Ubisoft Connect, EA app, Battle.net, Rockstar, Riot, Roblox and Wargaming/Lesta **do not offer third-party apps an account API**. Playvia finds their installed games from local launcher data (registry, manifests) and starts them through the official launcher. Owned-but-not-installed games and achievements of these platforms are not available — this is a limitation of the platforms themselves.

Roblox is added only when the Roblox Player has actually been launched (Roblox Studio installs the player too).

## Playtime without double counting
Total = platform playtime at the last sync + local sessions that started after it. Example: Steam shows 500 h, Playvia tracked 2 more hours, after the next sync Steam shows 502 h — the total is 502 h, not 504 h.
