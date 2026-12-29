# Beyond64 development progress

## Current milestone

All nine original development milestones have local implementations. The current extension to milestone 8 adds external games to Analysis while preserving the existing multiplayer and release checks. The repository contains a runnable single-server application. No public deployment has been made.

Read [the installation and API reference](README.md) and [the learning roadmap](LEARNING.md). Start the backend and frontend separately in development. The alternate same-origin build uses `SERVE_FRONTEND=true` after building the frontend.

## Analysis extension — Import Games

- Import public completed standard games through the Chess.com Published Data API and Lichess game exports. Include monthly archives, username and ID lookup, game URLs, metadata, date and speed filters, pagination, bounded caching and provider rate limiting.
- Validate pasted or uploaded PGN and standalone FEN. Reject unsupported variants, games still in progress and untrusted URLs.
- Reuse the analysis board and worker for a cancellable replay review with a graph, alternative moves, centipawn loss, mistakes, blunders and estimated accuracy for each side.
- Keep an authenticated personal library with saved reviews, favourites, duplicate protection, search, filters and deletion. Imports never enter the rated results collection.
- Verify with service tests, isolated MongoDB, browser workflows, live public API checks and the production bundle. Update the learning guide and endpoint reference.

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
| 9. Verification | Keyboard movement, player preferences, optional sound, browser tests, static hosting, security headers, startup cleanup, documentation and operational boundaries. Commits `70f990c` and `b068fbf` |

The code was formatted for study in `923ef61`. Reconnection and friend availability were improved in `cc99b98`.

## Latest full local verification

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Backend Vitest, Supertest, Socket.IO and MongoDB | 31 | 0 | 0 |
| Frontend Vitest | 2 | 0 | 0 |
| Chrome end-to-end flows | 13 | 0 | 0 |
| Express-hosted production bundle smoke test | 1 | 0 | 0 |
| **Total** | **47** | **0** | **0** |

- Production frontend build passed. Both npm audits reported zero known vulnerabilities at the time of verification.
- Browser checks used independent contexts and multiple tabs. They exercised real games, a spectator, refresh, login, challenges, a dropped initial HTTP request, analysis, engine permissions, PGN export and keyboard navigation.
- Verified home widths of 320, 390, 1100 and 1440 pixels. Inspected live match screenshots at 390 and 1280 pixels. These checks used Chrome with desktop and simulated mobile viewports.
- Restarted an isolated persistent development database and read the same probe record after restarting. Database-backed tests use separate temporary replica sets.
- The single-origin smoke test used the compiled client, real MongoDB, CSP and a WebSocket connection under local test configuration. Public TLS and external database credentials remain untested.

## Bugs found and resolved

- Browser tests initially collided with a development API. They now use dedicated ports and a separate temporary database. A Vite project lock also prevented concurrent startup. The isolated test server now uses a dedicated cache and supports concurrent development. All 13 end-to-end tests passed with the regular servers running.
- Concurrent first-time MongoDB setup raced the binary cache lock. The preparation command downloads the binary first and backend test files run sequentially.
- Reopening a development database could change the replica address. The local launcher pins port 27164 and initializes a replica only when needed. Verified in `7fe3b6a`.
- Re-entering a finished room could leave a departed player with a stale membership. Closed games now reject new entry.
- Fixed an incomplete JSX fragment in guest replay and corrected the browser test to use an explicit multi-tab context.
- Fixed initial session retry and stale search presence. Subscribers watch only the visible accounts and release their listeners when the page changes.

## Configuration and next steps

Local development requires no hosted credentials. The first run needs internet access for packages and the MongoDB binary. Keep all real `.env` files private. For production provide `MONGODB_URI`, independent signing keys and the exact HTTPS origin. See the deployment checklist in [README.md](README.md). Neither Redis nor Cloudinary is necessary for the current design.

1. Before public launch, configure TLS, backups, monitoring and application-level abuse controls. Verify cookie behavior through the deployed proxy and run load tests. Only Chrome was exercised locally.
2. If restart recovery becomes a requirement, persist active state and pending result writes. Current live rooms, invitations, clocks and retries are process-local. The result writer makes three attempts.
3. For horizontal scaling, coordinate state, reservations, deadlines and presence through shared infrastructure before adding a broadcast adapter.
4. Consider broader dead-position adjudication and a claim-based tournament rules mode. Current repetition and fifty-move draws are automatic. Timeout material detection does not solve every possible forced dead position.
5. Account recovery, email verification, uploaded avatars and external anti-cheat services are outside this release. Profiles currently use initials-based avatars with editable colours. The in-app engine guard cannot prevent outside assistance.

**External import API** — All seven targeted tests passed against an isolated MongoDB and local integration server. Live provider checks retrieved public archives and replayed a 54-ply Chess.com game and a 77-ply Lichess game. Next, connect the browser workspace and add review scoring.
