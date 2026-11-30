# Deadlock Match Overlay — in-game mod

A small Deadlock Panorama mod for streamers who use Deadlock Match Overlay. When you enter a match, it tells the overlay backend which match you are in, so the overlay starts without waiting for the backend's next discovery pass.

It adds one subtle line above the game's own `MATCH: <id>` text, bottom right:

- 🟡 connecting
- 🟢 the overlay backend got the match
- 🔴 the backend did not answer (retried every 60 s)

Matches with ID 0 (bots, sandbox, hideout) are ignored. The mod writes nothing to the game console.

## How it works

- The game fills the `ClientServerDebugStats` label with `MATCH: <id>` in every match. The script reads the ID from it.
- Panorama scripts cannot reach the network, so the script loads `GET /events/ingame-mod/match?match_id=<id>` in a hidden `CitadelHTMLPanel`. The backend answers with a page titled `DLMO|<status>`, and the title is the only thing the web view reports back.
- It sends the ID on entry, and once more about two minutes in (the backend only spectates a match from then on) unless the backend already follows the match. Nothing else leaves your game: no account, no name, no other data.

The backend treats the ID as a hint: it re-runs its regular discovery, which only finds registered streamers who are live. A made-up ID does nothing.

## Files

| File | What it is |
|---|---|
| `panorama/layout/citadel_hud_and_db_overlay.xml` | The game's overlay layout, unchanged except for the status line and the script and style includes |
| `panorama/scripts/dl_match_hint.js` | The script. The backend address is `HINT_URL` at the top |
| `panorama/styles/dl_match_hint.css` | The status line, styled like the game's `MATCH:` text |

## Build

Use the community [CSDK 13](https://deadlockmodding.pages.dev/modding-tools/csdk-13) (Reduced CSDK 13), set up as its guide describes.

1. In the CSDK launcher (`csdkcfg.exe`), create an addon, for example `deadlock_match_overlay`.
2. Copy `panorama/` into `content/citadel_addons/deadlock_match_overlay/`.
3. Right-click the addon and choose **Compile All Assets**. The compiled files land in `game/citadel_addons/deadlock_match_overlay/`.
4. Pack that folder into a VPK with **Create VPK**, or with the Python [`vpk`](https://pypi.org/project/vpk/) package:
   ```
   python -c "import vpk; vpk.new('game/citadel_addons/deadlock_match_overlay').save('pak99_dir.vpk')"
   ```

## Install

Copy `pak99_dir.vpk` into `Deadlock/game/citadel/addons/`. When two mods change the same file, the lower pak number wins, so another mod that replaces `citadel_hud_and_db_overlay` would turn this one off.

If a game update changes `citadel_hud_and_db_overlay`, rebuild the layout from the new game files.
