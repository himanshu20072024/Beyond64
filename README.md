# Beyond64

*Every square. Endless possibilities.*

Beyond64 is an original real-time chess application for browsers. Open a private room as a guest, sign in for a rated game, or review a position with Stockfish.

[Learning guide](LEARNING.md) · [Milestones and limitations](PROGRESS.md) · [Engine notice](frontend/public/stockfish.txt)

## Play a game

- **Private Rooms** — Create a lobby with separate player and spectator passwords. Share the room ID and the appropriate password privately. A friend can choose the remaining colour. Spectators see the live board and clocks.
- **Play Online** — Registered players can post a rated challenge. The first eligible acceptance starts a game. Challenges last 60 seconds.
- **Challenge Friend** — Search by username, select an online account and choose a preferred colour. Direct games are unrated.
- **Analysis** — Import from Chess.com, Lichess, FEN or PGN, step through moves, explore alternatives and see a White-relative evaluation and best-move arrow. Active multiplayer games pause the Analysis page for players and spectators. Private assisted games require both players to consent and never change ratings.
- **Controls** — Drag, click two squares, or focus the board and use arrow keys with Enter or Space. Escape clears selection. The board offers promotions, castling, en passant, last-move and check highlights. Use the speaker icon for optional sounds. Settings persist the board colour, coordinates and animation speed in this browser.
- **Results** — Offer or decline a draw, resign or request a colour-swapped rematch. Signed-in players have profiles, per-speed Elo, statistics, history, PGN downloads and replay. Guests can export or review their finished game while the room is open.

| Speed | Minutes + increment in seconds |
| --- | --- |
| Bullet | 1+0, 2+1 |
| Blitz | 3+0, 3+2, 5+0, 5+3 |
| Rapid | 10+0, 15+10, 30+0 |
| Private custom | 1–180 minutes and 0–60 seconds |

## Queue premoves

On your opponent’s turn, click two squares or drag a piece. To continue a sequence, pick up a piece from its planned destination. Coral squares and numbers mark the order. Your private list below the board shows up to five moves. Right-click the board, press Escape or tap **Cancel** to clear it.

**Settings → Live play** saves four preferences in this browser. All start enabled. Turn off **Allow Multiple Premoves** for a one-move limit or **Auto Queen Promotion** to choose a piece before submitting a live move or queuing a promotion. **Show Premove Highlights** controls the board overlays. The list remains available when the overlays are hidden.

The queue stays in the current tab. Each reply triggers a fresh legality check, including checks, castling rights, promotions and en passant. Only the next legal move is sent. An illegal move, disconnect, leaving the live position or ending the game clears the plan. Spectators cannot queue moves. Each premove costs the greater of 100 ms and the elapsed server time for that turn. Reaching zero ends the game before any increment.

## Follow a live game

**Move history** shows standard algebraic notation (SAN) in White and Black columns. The list follows new moves until you select an earlier position. Players and spectators each have their own view.

- Click a move or use the first, previous, next and latest controls. Left and Right step one half-move at a time. Home and End jump to the start and the latest position. With a board square focused, arrows still move square focus for keyboard play.
- During replay, the board and captured pieces show the selected position. Both clocks still show the live match. **Your clock keeps running on your turn.** Move entry is disabled until you reach the latest position.
- Look for the new-move count above the list. Choose **Return to Live** to catch up. All multiplayer games hide scores until the result is final. Standard games have no engine assistance. In an unrated private assisted room, both consenting players retain best-move hints while following live play. Spectators never receive hints.

The icons under each name group the opponent's pieces captured by that player. Select a capture in the list to see the attacker, victim and square. En passant shows both the victim's square and the landing square. The lead beside a player comes from material on the displayed board, counting a pawn as 1, a knight or bishop as 3, a rook as 5 and a queen as 9. A promotion changes that balance immediately. Analysis also shows material and captures for the current line. A standalone FEN has no record of earlier captures.

Choose **Settings → Animation speed** for Off, Fast (110 ms), Normal (200 ms, default) or Slow (360 ms). The browser saves this preference. Device reduced-motion settings take precedence. Single steps slide pieces in either direction. Larger jumps fade the changed pieces into place. A drag follows the pointer and does not slide a second time on confirmation.

## Import and review a game

Open [Analysis](http://localhost:5173/analysis) and select **Import Games**. Guests can preview and review. Sign in before importing to save games and reviews across sessions. Use only public completed standard chess games or standalone study positions. Beyond64 never asks for an external account password.

| Source | What to enter |
| --- | --- |
| Chess.com | Enter a public username and select **Find archives**. The newest available month opens first. Change month, UTC **finish** date or game type and select **Find games**. Click a row to replay it. |
| Lichess | Enter a public username to list recent games by UTC **start** date and game type, or open the eight-character public game ID directly. |
| Game URL | Use a public HTTPS link such as `https://lichess.org/<id>` or `https://www.chess.com/game/live/<id>`. Chess.com also supports daily games. Enter either player's username and the UTC finish month so the [Published Data API](https://www.chess.com/news/view/published-data-api) can locate the game in that monthly archive. |
| PGN / FEN | Paste one completed game or upload one text `.pgn` file up to 100,000 bytes. Use legal SAN and a consistent `1-0`, `0-1` or `1/2-1/2` result. The main line must contain 1–600 half-moves. A six-field FEN opens a position for exploration without a game score or accuracy report. |

The vertical meter beside the board shows White’s evaluation in pawns. Positive numbers favour White. **M3** means White can force mate in three and **-M5** means Black can force mate in five. The ivory portion grows with White’s advantage. Flipping the board moves White’s end to the top while preserving the sign. A checkmate fills the bar for the winner. Drawn positions and the recorded end of a drawn game split it evenly.

The meter follows the selected position during replay, including in completed rooms. In Game Review, the score describes the position after the selected move and the arrow shows the best alternative before that move. Expand **Analyze current position** for a fresh search at your chosen depth.

Try `1. f3 e5 2. g4 Qh4# 0-1`. Use the board controls or click a move. The evaluation bar and orange best-move arrow update for the current position. Choose **Run review** for the whole game. Begin at depth 8 on slower devices. Depth 10 or 12 uses more CPU and battery. The position evaluator pauses while the review worker runs. **Cancel review**, switching to imports, resetting the board or leaving Analysis stops the job. Select a point on the graph or a flagged move to jump to it. Play an alternative move and choose **Return to game** to restore the original line.

The review graph shows White's advantage. A loss of 50, 100 or 200 centipawns starts the inaccuracy, mistake or blunder category. Each player's estimated accuracy is the mean of `100 × exp(−loss / 150)` over their moves. Results depend on search depth. See [the scoring method](LEARNING.md#review-scoring) for the formula, bounds and limitations. These are Beyond64 estimates with no claim of parity with proprietary scores.

Choose **Save to library** before or after review. A completed review of a saved import updates its latest report. **My library** lets you reopen it, filter by provider, speed or favourites, search by player, game ID, game date or time control, star an entry or delete it along with its review. Saved imports preserve the main line and metadata. Exploratory branches, PGN comments and side variations are discarded. Imports never change Beyond64 ratings, statistics, leaderboard entries or match history.

The browser sends submissions to this backend for validation. Public lookups require outbound HTTPS to `api.chess.com` and `lichess.org`. No provider API key is required. The backend uses the [Chess.com PubAPI](https://support.chess.com/en/articles/9650547-what-is-the-pubapi-and-how-do-i-use-it) and [Lichess exports](https://lichess.org/api), serializes requests per provider and observes [Lichess rate limit guidance](https://lichess.org/page/api-tips). Wait at least a minute after a provider rate limit. Use PGN if a provider is unavailable or an archive exceeds 20 MiB.

## Run locally in PowerShell

Use Node.js 24.20.0 as pinned in [`.node-version`](.node-version) and npm. Start in the repository root. The first database preparation downloads a MongoDB binary into the user cache. On Windows the archive can be close to 900 MB. Allow time and disk space for this step.

**Terminal one** runs the HTTP and WebSocket server.

```powershell
Set-Location D:\Beyond64\backend
npm.cmd ci
if (-not (Test-Path -LiteralPath .env)) { npm.cmd run setup }
npm.cmd run db:prepare
npm.cmd run dev
```

**Terminal two** runs Vite.

```powershell
Set-Location D:\Beyond64\frontend
npm.cmd ci
npm.cmd run dev
```

Open [Beyond64](http://localhost:5173) and check [server health](http://localhost:3000/api/v1/health). Keep the frontend hostname consistent with the configured origin. Two tabs share one identity. Use a second browser profile or a private window for the opponent. A third independent profile can watch.

For subsequent runs use only `npm.cmd run dev` in each package. Stop with Ctrl+C. Backend file watching restarts the process and ends active games.

## Configuration

The setup script generates two independent signing keys locally and refuses to replace an existing file. Keep real environment files and database files out of Git. Only the two example files belong in source control.

| Backend setting | Purpose |
| --- | --- |
| `HOST`, `PORT` | Local development defaults to `127.0.0.1:3000`. Production defaults to `0.0.0.0`. Render binds to `0.0.0.0` on its assigned port |
| `NODE_ENV` | `development`, `test` or `production`. Production requires HTTPS and an external database |
| `MONGODB_URI` | Blank in local development starts a single MongoDB replica on loopback port 27164 using `backend/.local-data`. An external URI must select a database on a replica set or sharded cluster |
| `CORS_ORIGIN` | Exact UI origin. Defaults to `http://localhost:5173` in development. On Render, the service URL is the fallback. Set the public HTTPS origin explicitly for a custom domain |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | Different random strings with at least 32 characters each |
| `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_EXPIRY` | JWT lifetimes. Defaults are `15m` and `7d` |
| `INITIAL_RATING`, `K_FACTOR` | Defaults of 1200 and 32 apply across the three separate rating pools |
| `SERVE_FRONTEND` | Serve the built app from `frontend/dist`. Enabled on Render, on by default in production and off by default in development |
| `TRUST_LOCAL_PROXY` | Enable only behind a trusted loopback proxy that replaces the forwarded IP header |

Frontend configuration is optional. In development, `VITE_API_URL` defaults to `http://localhost:3000/api/v1` and `VITE_SOCKET_URL` to `http://localhost:3000`. Production builds ignore both overrides and use `/api/v1` and `/socket.io/` on the page origin. If you host static files separately, proxy both paths through the UI origin with WebSocket upgrades enabled. Every Vite variable is visible to visitors.

## Architecture

```mermaid
flowchart LR
  UI[React, Redux Toolkit and Router] -->|Axios| REST[Express 5]
  UI <-->|Socket.IO| RT[Socket handlers]
  UI <-->|UCI messages| Worker[Stockfish worker]
  REST --> Services[Services]
  Services -->|Public game requests| Providers[Chess.com and Lichess]
  RT --> Services
  Services --> Active[In-process rooms, Chess.js and clocks]
  Services -->|Mongoose| DB[(MongoDB replica set)]
```

The frontend uses Vite, Tailwind, Lucide, custom SVG pieces and a keyboard-accessible board. `backend/src/index.js` owns startup and shutdown. `app.js` configures Helmet, CORS, request limits, cookies, routes and errors. Express 5 forwards rejected async handlers to centralized error middleware. Zod validates incoming requests and socket payloads.

| Data | Owner and lifecycle |
| --- | --- |
| Users | MongoDB unique normalized username and email, bcrypt hash, public profile, statistics, category ratings and rated counts |
| Sessions | MongoDB session ID, user ID, current refresh nonce and expiry with a TTL index. A revoked session invalidates access checks |
| Games | MongoDB game UUID, players and participant index, start and end, result, reason, control, type, mode, rated flag, changes, moves, PGN and final FEN |
| Imported games | Separate MongoDB collection with owner, unique fingerprint, source, metadata, main line or FEN, favourite and latest review |
| Rooms | In-process model with hashed credentials, seats, spectators, offline timestamps and an independent live game |
| Challenges | In-process invitations, recipient, declines, cooldown and expiry |

## HTTP API

All paths below start with `/api/v1`. Send JSON, include cookies, and send the configured browser origin on writes. Success uses `{ok:true,data}`. Errors use `{ok:false,error}` with a suitable HTTP status. The download route responds with a PGN file. Public profiles omit email, password and full-name fields. Registration initializes the editable public display name from the full name.

| Method and path | Access | Request and response |
| --- | --- | --- |
| GET `/health` | Public | Process health |
| GET `/users/session` | Public | Current profile or a signed guest cookie and identity. Refresh on 401 |
| POST `/users/register` | Public | `username, fullName, email, password, confirmPassword`. Creates account and session |
| POST `/users/login` | Public | `identifier, password`. The identifier accepts email or username |
| POST `/users/refresh` | Refresh cookie | Replaces refresh nonce and issues new cookies |
| POST `/users/logout` | Current browser | Revokes session, clears account cookies and disconnects its sockets |
| PATCH `/users/me` | Account | `displayName, avatar, bio`. Avatar is mint, amber, blue, rose or violet |
| GET `/users/search?q=prefix` | Public | Up to ten username matches with online status |
| GET `/users/profile/:username` | Public | Case-insensitive profile lookup |
| GET `/rooms/current` | Guest or account | Sanitized room or null |
| GET `/games/challenges` | Account | Eligible invitations and own pending challenge |
| GET `/games/leaderboard?category=rapid` | Public | Up to 100 players with rated games in rapid, blitz or bullet |
| GET `/games?page=1` | Account | Ten completed games per page, total and page number |
| GET `/games/:id` | Participant account | Complete stored game |
| GET `/games/:id/pgn` | Participant account | PGN attachment |
| GET `/imports/chesscom/archives` | Public | `username` returns available `YYYY-MM` months, newest first |
| GET `/imports/chesscom` | Public | `username, month` and optional `date, speed, page`. Returns games, total and more |
| GET `/imports/lichess` | Public | `username` and optional `date, speed, until`. Pass the returned `next` timestamp as `until` to page backwards |
| POST `/imports/preview` | Public | Import source → validated game or FEN. No database write |
| POST `/imports` | Account | Revalidate the same source and return `{game, created}`. HTTP 201 for a new entry, 200 for a duplicate |
| GET `/imports` | Account | Optional `search, provider, speed, favourite=true, page`. Returns the owner's summaries |
| GET `/imports/:id` | Owner | Full saved import and latest review |
| PATCH `/imports/:id` | Owner | Either `{favourite: boolean}` or `{review: {version: 1, depth, scores}}`. One score for the initial position and each subsequent ply |
| DELETE `/imports/:id` | Owner | Delete the import and its review |

The following field lists describe the JSON request bodies. Send `{kind:"pgn",text}`, `{kind:"fen",text}`, `{kind:"lichess",id}`, `{kind:"chesscom",username,month,id,pool}` or `{kind:"url",url}`. Chess.com URLs also require `username` and `month`. The optional Chess.com `pool` is `live` or `daily`. Dates use `YYYY-MM-DD` in UTC. Pages contain at most ten games and numbered pages start at 1. Browsing remote games, preview and save share a 40-request per minute IP limit. Import requests use a 128 KiB JSON limit.

Beyond64 usernames contain 3–24 letters, digits or underscores. Passwords require at least eight characters and at most 72 UTF-8 bytes. Session cookies are HTTP-only, SameSite Lax and Secure in production. Requests and socket handshakes enforce the configured origin. API requests have a 240/minute IP limit. Registration, login and refresh share a 15/minute limit.

## Socket.IO protocol

Connect with credentials to the default namespace after establishing the HTTP session. The client uses WebSocket transport. Client calls include a payload and an acknowledgement callback. The callback receives the same envelope as JSON HTTP responses. Send an empty object for events without fields. Use the server snapshot as the source of truth.

| Client event | Fields and outcome |
| --- | --- |
| `presence:watch` | `ids` replaces this socket’s watch list with up to ten account IDs. Returns their current online flags. Send an empty list when leaving search or profile |
| `room:create` | `name, playerPassword, spectatorPassword, colour, control, mode, consent`. Returns room ID. Ten attempts/minute per IP |
| `room:join` | `id, password, colour, consent`. Returns ID on authorized entry. Fifteen attempts/minute per IP |
| `room:leave` | `{}`. A player forfeits an active game. Spectators leave independently |
| `game:act` | `id, version, action`. For `move` include `move:{from,to,promotion?}`. Set `premove:true` only when executing a queued move. Other actions are `resign, offer, accept, decline, rematch` |
| `challenge:create` | `time, colour, target?`. Time is a preset string. A target account ID creates a direct invitation. Public games assign random colours. Returns challenge ID |
| `challenge:respond` | `id, action` where action is `accept, decline, cancel`. An acceptance returns the paired room ID |

Room names use 2–48 characters. The two passwords must differ and contain 4–64 characters each with a 72-byte cap. Colours are `w`, `b` or `random`. Control is `{minutes,increment}`. Modes are `standard` and `assisted`. Both players must send `consent:true` in assisted mode. Promotion accepts `q`, `r`, `b` or `n`.

| Server event | Payload |
| --- | --- |
| `presence` | Number of distinct connected identities, including guests |
| `presence:change` | `id, online` for a watched player when their first tab connects or their last tab disconnects |
| `room:state` | Full safe room snapshot, or null on exit. Includes seats, creator, spectator count, FEN, SAN moves, version, clocks in milliseconds, offers and result when present |
| `challenges` | Replacement list for this user with remaining milliseconds, category, rating, ownership, colour and rated flag |
| `account:state` | Updated profile after a result commits |
| `game:saved` | Game ID and changes for White and Black |
| `game:unsaved` | Game ID after three failed writes |
| `session:expired` | Renew the HTTP session and reconnect |

## Verification

Prepare the local database binary first. Backend tests and Playwright always request temporary replica sets. Standard Chrome is used by default. For Playwright-managed Chromium install it with `npx.cmd playwright install chromium` and set `$env:BROWSER_CHANNEL = "chromium"`.

```powershell
Set-Location D:\Beyond64\backend
npm.cmd test
Set-Location ..\frontend
npm.cmd test
npm.cmd run build
npm.cmd run e2e
npm.cmd run smoke
```

Vitest covers rules, clocks, Elo, replay and database transactions. Supertest and real Socket.IO clients cover identities, permissions, contention and lifecycle. Playwright starts servers on ports 3115 and 4175. The smoke suite serves the production build on port 3122 and checks the built client, API and socket origins, deep links, health probes and Stockfish asset delivery.

The default suite uses synthetic provider responses for provider logic. To test both live public APIs, run `npm.cmd run test:providers` in `frontend` separately. This opt-in Chrome suite browses public games, filters by date and opens a replay. It depends on internet access, public accounts and provider availability.

## Deploy a single instance

The existing [Beyond64 service](https://beyond64.onrender.com) deploys from GitHub `main`. Keep that service and its Atlas connection and signing keys. [render.yaml](render.yaml) describes the Node build, start command, health check and private settings. Routine releases use the existing Git connection.

Render supplies [runtime values](https://render.com/docs/environment-variables) for the port, public URL and commit. Check [service health](https://beyond64.onrender.com/api/v1/health) with GET or HEAD. When Render supplies a full Git SHA, the response includes it in `X-Revision`. Compare it with `git rev-parse HEAD`, then verify the live UI, socket connection and the feature being released. Both Express and Socket.IO use the nearest forwarded address for rate limits on Render.

1. Provision a MongoDB replica set with backups. For Atlas, create a database user with read/write access to the application database, allow the server's IP and copy the Node.js driver URI from **Connect → Drivers**. Supply the database name and correctly encoded credentials privately in `MONGODB_URI`.
2. Set `NODE_ENV=production`, `SERVE_FRONTEND=true`, `CORS_ORIGIN=https://your-public-host` and both distinct signing secrets in the runtime secret manager. Generate at least 32 random bytes per secret. Use independent values from development.
3. Run `npm.cmd ci --include=dev` and `npm.cmd run build` in the frontend directory. Keep the complete `frontend/dist` beside backend. In backend run `npm.cmd ci --omit=dev` and `npm.cmd start`. The production path uses external MongoDB.
4. Terminate TLS at a trusted reverse proxy. Forward HTTP and WebSocket upgrades at `/socket.io/`, preserve Origin and allow connection idle times above the heartbeat interval. For a proxy on the same machine bind Node to loopback, overwrite `X-Forwarded-For` with the actual client IP and enable `TRUST_LOCAL_PROXY`. Prevent direct public access to the Node port.
5. Allow outbound HTTPS to both public APIs. Check a completed import and review. Check the public health endpoint, registration, a two-browser match, a page reload and engine startup. Monitor startup and save errors, database capacity, memory and event-loop latency. Drain games before a restart.

The build copies an unmodified single-threaded Stockfish.js 19.0.2 worker, WASM and GPLv3 license. Keep the [notice](frontend/public/stockfish.txt), `/engine/Copying.txt` and access to the [corresponding source and build scripts](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) available with any deployment. Mirror the matching source if the upstream location becomes unavailable.

## Operational boundaries

- One Node process owns live state. A restart loses active rooms, positions, clocks, challenges and pending in-memory writes. Accounts and successfully committed games persist. The writer retries failed transactions three times. There is no durable retry queue.
- A disconnected player's clock continues. The last tab can reconnect within 90 seconds before forfeiting, unless the clock expires first. Waiting rooms expire after 30 minutes. Finished rooms close after ten minutes or when both players leave.
- Repetition and the fifty-move rule are automatic here. Timeout decisions use material checks for mating potential. Rare forced dead positions are not exhaustively solved. Clock displays may differ by network delay.
- The in-app engine guard cannot prevent external help. This is a portfolio system with no anti-cheat service, password recovery or email verification. Avatars use initials and selectable colours.
- Scaling requires shared atomic seat and challenge reservations, coordinated clock ownership, shared presence and limits, durable active positions and cross-process broadcasts. A Socket.IO Redis adapter supplies only the broadcast part.
- Local tests and live checks cover functionality. They do not measure production capacity. See [PROGRESS.md](PROGRESS.md) for the tested scope.
