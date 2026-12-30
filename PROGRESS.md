# Beyond64 development progress

## Current milestone

All nine original development milestones and the Import Games extension to milestone 8 are implemented and tested locally. Beyond64 runs as a single service at [beyond64.onrender.com](https://beyond64.onrender.com).

Read [the installation and API reference](README.md) and [the learning roadmap](LEARNING.md). Start the backend and frontend separately in development. The alternate same-origin build uses `SERVE_FRONTEND=true` after building the frontend.

## Live gameplay

- Players can queue up to five private premoves with mouse, touch or keyboard. A projected position supports follow-up moves, recaptures, castling and promotion. The client rechecks each move against the latest server FEN. The server enforces the seat, turn, version, chess rules and clock, including a 100 ms minimum on moves marked as premoves. As the queue lives in the browser, the server cannot distinguish an unmarked automated submission from an ordinary move.
- Regression coverage includes a five-move sequence with two players and a spectator, socket privacy and duplicates, settings, cancellation, reconnects, en passant, promotion, check, checkmate and flag fall before increment.

- The board animates changes in displayed positions. Castling moves both pieces, en passant removes the bypassed pawn, and promotion reveals the selected piece on arrival. A dragged piece stays at its destination on server confirmation. Animation cleanup runs independently of the clock and socket handlers.
- Players and spectators can browse the SAN move list independently. The client uses chess.js to reconstruct positions and captures, reusing previously confirmed moves. Reconnecting rebuilds the same line from the room snapshot. The live clock, move version and authoritative position remain under server control.
- Player cards group captured pieces and show the material lead computed from the displayed position. Analysis uses the same material calculation for imports and variations.
- New browser coverage exercises a three-session room, moves arriving during replay, disabled move input, ticking clocks, a reconnect after en passant, capture grouping, castling, board flipping, speed preferences, reduced motion and reverse promotion playback.

## Analysis extension — Import Games · Complete

- Import public completed standard games through the Chess.com Published Data API and Lichess game exports. Include monthly archives, username and ID lookup, game URLs, metadata, date and speed filters, pagination, bounded caching and provider rate limiting.
- Validate pasted or uploaded PGN and standalone FEN. Reject unsupported variants, games still in progress and untrusted URLs.
- Reuse the analysis board and worker for a cancellable replay review with a graph, alternative moves, centipawn loss, mistakes, blunders and estimated accuracy for each side.
- Keep an authenticated personal library with saved reviews, favourites, duplicate protection, search, filters and deletion. Imports never enter the rated results collection.
- Verify with service tests, isolated MongoDB, browser workflows, live public API checks and the production bundle. See [the usage guide](README.md#import-and-review-a-game) and [review scoring](LEARNING.md#review-scoring).

The import backend shipped in `503ba1c` and the board, library, review and additional validation shipped in `853e4da`. The review uses a dedicated single-threaded worker at depth 8, 10 or 12 with progress and cancellation. The library saves the original main line or FEN and the latest completed review. Existing match records and Elo pools remain separate.

## Verified milestones

| Milestone | Implementation and evidence |
| --- | --- |
| 1. Foundation | Preserved Git history and the existing Express, HTTP and Socket.IO setup. Added Vite, React, Tailwind, Redux, Helmet, validation, health and guest presence. Commit `d569166` |
| 2. Private rooms | Distinct bcrypt hashes, creator colour, atomic reservations, spectator access, role-filtered snapshots, live audience count and reconnect cleanup. Commit `2f14653` |
| 3. Multiplayer | Original SVG pieces, click and drag movement, Chess.js enforcement, SAN, promotion, resignation, draws, spectator sync, results and rematches. Commit `5b5db0b` |
| 4. Clocks | Presets, custom controls, server elapsed time, increment, timeout adjudication and browser countdowns. Commit `33b1b00` |
| 5. Accounts | Persistent MongoDB, profiles, registration, login, refresh rotation, cookie protections, logout and authenticated sockets. Commit `f378c26` |
| 6. Matchmaking | First-accept reservation, public challenges, direct invitations, username lookup, declines, cancellation, cooldowns and expiry. Commit `d6705b3` |
| 7. Competitive play | Per-speed Elo, transactionally recorded results, leaderboard, paginated history, PGN export and replay. Commit `035f0e3` |
| 8. Analysis | Stockfish.js worker, evaluation bar, arrows, adjustable depth, PGN and FEN import, branching and explicit assisted-mode consent. Commit `ef36c39` |
| 8a. Import Games | Public Chess.com and Lichess games, PGN file and text, FEN and supported URLs, interactive Stockfish review and private library. All nine targeted backend tests and both live provider flows passed. |
| 9. Verification | Keyboard movement, player preferences, optional sound, browser tests, static hosting, security headers, startup cleanup, documentation and operational boundaries. Commits `70f990c` and `b068fbf` |

The code was formatted for study in `923ef61`. Reconnection and friend availability were improved in `cc99b98`.

## Render deployment and verification

- Render uses the service port and public HTTPS origin. The production client connects to its own origin for API requests and Socket.IO. The server serves deep links and Stockfish assets from the build. Missing API and asset paths return errors.
- A production-only backend install passed a local check with simulated Render settings. It verified the health revision, trusted proxy configuration, WebSocket policy, origin checks and secure guest cookies without using Atlas.
- Follow [AGENTS.md](AGENTS.md) for the release workflow. Check the deployed revision against GitHub after each push.

## Latest full local verification

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Backend Vitest, Supertest, Socket.IO and MongoDB | 57 | 0 | 0 |
| Frontend Vitest | 31 | 0 | 0 |
| Chrome end-to-end flows | 30 | 0 | 0 |
| Express-hosted production bundle smoke tests | 3 | 0 | 0 |
| Opt-in live provider Chrome flows | 2 | 0 | 0 |
| **Total** | **123** | **0** | **0** |

- The production frontend build passed. The standard suite has 121 checks. Two additional live provider tests run with `npm.cmd run test:providers` in `frontend`. Previous dependency audits reported zero known vulnerabilities. This extension adds no dependencies.
- Chrome browsed both public providers, filtered by date and opened a selected replay. The desktop and 360-pixel import workflows exercised validation, PGN upload, FEN, review cancellation, graph navigation, branching, duplicate saves, favourites, search, reopening and deletion. The built-site smoke test verified a real Stockfish review and blunder detection under CSP.
- Restarted the idle local demo API and checked PGN preview on port 3000. In the running Vite demo, opened both public game URLs and finished a 77-ply Stockfish review with both estimated accuracies and no Chrome page errors.
- Browser checks used independent contexts and multiple tabs. They exercised real games, a spectator, refresh, login, challenges, a dropped initial HTTP request, analysis, engine permissions, PGN export and keyboard navigation.
- Verified home widths of 320, 390, 1100 and 1440 pixels. Inspected live match screenshots at 390 and 1280 pixels. These checks used Chrome with desktop and simulated mobile viewports.
- Restarted an isolated persistent development database and read the same probe record after restarting. Database-backed tests use separate temporary replica sets.
- The single-origin smoke test used the compiled client, real MongoDB, CSP and a WebSocket connection under local test configuration. The local suite uses a temporary MongoDB replica set and does not access the production database.

## Bugs found and resolved

- Additional import checks rejected inconsistent castling rights, en passant targets, malformed counters and custom starting positions missing the PGN SetUp header. The review tests also cover games starting with Black.
- Browser tests initially collided with a development API. They now use dedicated ports and a separate temporary database. A Vite project lock also prevented concurrent startup. The isolated test server now uses a dedicated cache and supports concurrent development. All 15 end-to-end tests passed with the regular servers running.
- Concurrent first-time MongoDB setup raced the binary cache lock. The preparation command downloads the binary first and backend test files run sequentially.
- Reopening a development database could change the replica address. The local launcher pins port 27164 and initializes a replica only when needed. Verified in `7fe3b6a`.
- Re-entering a finished room could leave a departed player with a stale membership. Closed games now reject new entry.
- Fixed an incomplete JSX fragment in guest replay and corrected the browser test to use an explicit multi-tab context.
- Fixed initial session retry and stale search presence. Subscribers watch only the visible accounts and release their listeners when the page changes.

## Configuration and next steps

Local development requires no hosted credentials. The first run needs internet access for packages and the MongoDB binary. Keep all real `.env` files private. For production provide `MONGODB_URI`, independent signing keys and the exact HTTPS origin. See the deployment checklist in [README.md](README.md). Neither Redis nor Cloudinary is necessary for the current design.

1. Review TLS, backups, monitoring and application-level abuse controls regularly. Verify cookie behavior through the deployed proxy and run load tests. Only Chrome was exercised locally.
2. If restart recovery becomes a requirement, persist active state and pending result writes. Current live rooms, invitations, clocks and retries are process-local. The result writer makes three attempts.
3. For horizontal scaling, coordinate state, reservations, deadlines and presence through shared infrastructure before adding a broadcast adapter.
4. Consider broader dead-position adjudication and a claim-based tournament rules mode. Current repetition and fifty-move draws are automatic. Timeout material detection does not solve every possible forced dead position.
5. Account recovery, email verification, uploaded avatars and external anti-cheat services are outside this release. Profiles currently use initials-based avatars with editable colours. The in-app engine guard cannot prevent outside assistance.
6. Keep public imports limited to completed standard games. Chess.com links require a player and finish month. Pasted results are declarations and FEN positions have no game history. Before scaling, coordinate provider queues and caches across instances. Monitor provider changes with the opt-in checks.
