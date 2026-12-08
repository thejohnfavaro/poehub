# PoEHub — 0.1.3

Local-first Path of Exile 2 statistics and optional build guidance for CORSAIR XENEON EDGE. Independent from Arcane Vault.

## First run (Windows)
1. Install Node.js 22+ and iCUE 5.52+.
2. Download this repository, extract it, open a terminal in the folder, and run `Setup-PoEHub.cmd`.
3. In the Windows setup window, enter the exact in-game character name and initial level (if known). Browse for Client.txt if not discovered, and optionally select a build export. Save & Start launches the collector. Use the same utility to select another character; close the existing collector before switching.
4. Run `Start-PoEHub.cmd` and leave it running while playing. It reads new log lines only; it does not inject, read memory, or automate gameplay.
5. From GitHub Actions, download the successful Edge Widget artifact, extract it and import the .icuewidget in iCUE > XENEON EDGE > Widget View. Approve read access to the PoEHub snapshot only. Alternatively run `npm install -g icuewidget-cli`, `icuewidget validate widget`, then `icuewidget package widget`.

## Build tracking
Download a Mobalytics guide's Build Planner Export (.build JSON), choose the appropriate variant, then set its full path as buildFile for the character in config.json. Set guidance to true. Export a different variant and change the path when needed. No scraping or account login. The parser supports level intervals, skills/supports, passive IDs, inventory hints and unique names; internal IDs remain visible where a display name is unavailable. Targets are guide recommendations, not verified upgrades or guaranteed equip eligibility. Untimed targets are labeled separately. The widget can mark a target reviewed locally; this does not verify acquisition. Level-up banners are based on new observed level events and are not repeated on each heartbeat.

## Statistics
Three layouts: Statistics, Build, Combined. Each character has its own lifetime captured counters and separate optional guide. Select a character in the setup utility and restart the collector when switching in game (automatic active-character detection is not reliable yet). Only exact-name level/death events are accepted; unattributed zone events are attached to the manually selected character. The collector starts at the end of the log; old activity is not imported. Session means collector runtime, not measured active playtime. Zone visits aren't map completions. No XP, current gear, inventory or passive allocation claims are made. English log patterns are provisional until tested on your actual log.

Data is stored in %LOCALAPPDATA%/PoEHub. snapshot.json is read-only to the widget; config.json and state.json belong to the collector. No cloud or telemetry. Run only one collector instance. The widget is source until the official CLI packages it; hardware validation remains outstanding.

Tests: `node --test`. References: https://www.pathofexile.com/developer/docs/game and https://docs.elgato.com/icue/widgets/.
