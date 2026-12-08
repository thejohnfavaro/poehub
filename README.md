# PoEHub — 0.2.2

Local-first Path of Exile 2 statistics and optional build guidance for CORSAIR XENEON EDGE. Independent from Arcane Vault.

## First run (Windows)
1. Install Node.js 22+ and iCUE 5.52+.
2. Download this repository, extract it, open a terminal in the folder, and run `Setup-PoEHub.cmd`.
3. In the Windows setup window, enter the exact in-game character name and initial level (if known). Browse for Client.txt if not discovered, and optionally select a build export. Save & Start launches the collector. Use Save to confirm another character live; do not launch a second collector.
4. Run `Start-PoEHub.cmd` and leave it running while playing. It reads new log lines only; it does not inject, read memory, or automate gameplay.
5. From GitHub Actions, download the successful Edge Widget artifact, extract it and import the .icuewidget in iCUE > XENEON EDGE > Widget View. Approve read access to the PoEHub snapshot only. Alternatively run `npm install -g icuewidget-cli`, `icuewidget validate widget`, then `icuewidget package widget`.

## Build tracking
Download a Mobalytics guide's Build Planner Export (.build JSON), choose the appropriate variant, then set its full path as buildFile for the character in config.json. Set guidance to true. Export a different variant and change the path when needed. No scraping or account login. The parser supports level intervals, skills/supports, passive IDs, inventory hints and unique names; internal IDs remain visible where a display name is unavailable. Targets are guide recommendations, not verified upgrades or guaranteed equip eligibility. Untimed targets are labeled separately. The widget can mark a target reviewed locally; this does not verify acquisition. Level-up banners are based on new observed level events and are not repeated on each heartbeat.

## Statistics
Three layouts: Statistics, Build, Combined. Each character has its own lifetime captured counters and separate optional guide. Register each character in setup. Named level-ups for registered characters can switch automatically; login/disconnect markers and log rotation pause attribution. The log does not reliably report character names at login. Save in setup to confirm instantly, including max-level characters. Unattributed zone visits are not retroactively assigned. Only exact-name level/death events are accepted; zone events are attached only while a registered character is selected or detected. The collector starts at the end of the log; old activity is not imported. Session means collector runtime, not measured active playtime. Zone visits aren't map completions. No XP, current gear, inventory or passive allocation claims are made. English log patterns are provisional until tested on your actual log.

Data is stored in %LOCALAPPDATA%/PoEHub. snapshot.json is read-only to the widget; config.json and state.json belong to the collector. No cloud or telemetry. Run only one collector instance. The widget is source until the official CLI packages it; hardware validation remains outstanding.

Configuration saves retain the previous valid configuration in config.json.bak. Tests: `node --test` and `powershell -NoProfile -File test/setup-save.ps1`. References: https://www.pathofexile.com/developer/docs/game and https://docs.elgato.com/icue/widgets/.

Permanent releases: https://github.com/thejohnfavaro/poehub/releases

### Widget readability
Now, Next, Other and Reviewed tabs separate current, future, untimed and manually reviewed guide targets. Equipment, skill gems, support gems and passive nodes are grouped. Unnamed numeric passive nodes are collapsed rather than assigned invented names; technical identifiers remain available on expansion. Reviewed is not verified ownership. Area entries count observed transitions, not map completions. Time tracked is elapsed time since the current character was selected, not active gameplay time.

## Broad MVP tools
Run Tools-PoEHub.cmd (or Tools & Notes in setup). Refresh passive names downloads the public GGG tree export to a local cache; the collector picks up the cache automatically. Names missing from the export remain unnamed. Scan log history scans up to the last 32 MB of Client.txt for registered names; it replaces the separate historical report, never adds to live counters or assumes an active character from old logs. Diagnostics emits a local summary of collector and parser status without copying chat. Save an HTTPS guide reference, manually pasted gear text and objectives per character. Mobalytics data still enters via an exported .build; URL references do not scrape guides. The new Progress tab shows recent activity, last generated area level, counts of generation events (not map runs/completions), reward events, historical scan and manual notes. Reward events can identify registered characters, but actual log patterns still require field validation. No live XP, stash, equipment or Atlas completion access. Existing config and state remain compatible.

### Windows snapshot sharing
The collector prefers atomic replacement, but if iCUE or another reader temporarily prevents renaming snapshot.json, it may update the derived snapshot in place. The widget keeps its last valid snapshot during incomplete reads. If both writes are blocked, the collector keeps tracking and retries on the next heartbeat. Persistent state is written atomically and retried separately. If the warning persists, close duplicate collectors and restart one instance. Never delete state.json to fix a snapshot lock.

### Area tracking
Recognizes named `[SCENE] Set Source [Area]` events in addition to `You have entered` messages, coalesces matching pairs, and recognizes colon-free area-generation debug records. Generation is shown separately and never counts as confirmed entry. Diagnostics includes counts of each area signal, duplicates and unattributed entries. Previous-session area is labeled explicitly; no historical entries are added to live counts. English log variants only; actual local logs still need validation.
