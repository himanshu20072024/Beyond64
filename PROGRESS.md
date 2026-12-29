# Beyond64 development progress

- **Setup** — Existing backend and Git history retained. Local configuration is ignored.
- **Foundation** — Express, Socket.IO, React, Vite and Tailwind connected. Health and guest presence checks passed in Vitest and Chrome. Production build passed. Browser tests use dedicated ports to avoid a development server collision.

Next up are password-protected private rooms and authoritative gameplay.

**Private rooms** — Hashed two-role access, atomic seats, safe lobby snapshots and reconnect cleanup. Five backend tests and two Chrome tests passed. Next, authoritative chess.

**Multiplayer** — Authoritative Chess.js, original SVG board, draw offers, resignation, rematches and reconnect. Ten backend and two Chrome tests passed, including a three-browser game with click, drag, reload and draw. Build passed. Next, clocks.

**Clocks** — All presets, custom times, increment, authoritative flag fall and low-time warnings. 13 backend tests, one frontend unit test, two browser tests and build passed. Next, account sessions.

**Accounts in progress** — Registration, session rotation, logout and editable profiles implemented. Production frontend builds. MongoDB integration verification pending the local binary download.

**Accounts verified** — Three MongoDB-backed account tests and the registration/profile/login browser flow passed. A first-download lock race affected one earlier run. Tests now run files sequentially. Next, matchmaking.

**Matchmaking** — Public and direct challenges, live notifications, expiring reservations, a practice board and responsive home page. Four matchmaking unit tests and both challenge browser flows passed. Checked widths of 320, 390, 1100 and 1440 pixels. Next, durable results and ratings.

**Completed games** — 23 backend tests, two frontend unit tests, public and friendly Chrome matches and build passed. Tested Elo, idempotent results, replay, PGN downloads, history and leaderboard. Next, Stockfish.

**Engine and analysis** — Browser worker, evaluation, move suggestions and arrows, FEN and PGN imports, guest review, board settings, mutual consent and an analysis guard during standard play. Fixed a guest replay JSX typo before commit. The cross-tab test initially used a single-page fixture. Switched to an explicit browser context. All three engine-related flows then passed. Next, final verification and deployment documentation.

**Restart and room fixes** — A development restart probe exposed a replica address change after shutdown. The launcher now pins port 27164 and only initializes an unconfigured replica. A second probe retained its record across shutdown and restart. Closed games now reject re-entry, preventing a departed player from getting stuck with a hidden spectator membership. Seven targeted room and signed-in race tests passed. Both npm audits reported zero vulnerabilities.

**Interaction and quality** — Arrow-key board control, per-browser preferences, optional original click sounds, promotion material accounting and small-screen improvements. 31 backend tests, 2 frontend tests and 12 Chrome tests passed with zero failures or skips. Inspected the live match at desktop and phone widths. Production build passed.

**Deployment verification** — Configured optional single-origin static hosting, a CSP that permits the engine worker, loopback binding, optional trusted local proxy support, a DB preparation command and startup cleanup. Moved public usernames under a dedicated profile path to avoid reserved endpoint collisions. The full run passed 31 backend, 2 frontend, 12 Chrome and 1 built-site test. Zero failures and skips. No external deployment was attempted.

**Connection recovery** — Four targeted Chrome flows passed. Initial HTTP session failures retry with a bounded delay. Search and profiles now receive first-tab and last-tab changes for up to ten watched accounts. Verified offline and online changes without resubmitting a search.
