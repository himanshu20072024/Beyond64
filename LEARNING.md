# Rebuilding Beyond64

Start with one question. When I click e2 and then e4, what makes that position appear on another computer? Trace that path through this project before trying to absorb every package.

## 1. Follow the startup path

Read [constants.js](backend/src/constants.js), [index.js](backend/src/index.js) and [app.js](backend/src/app.js), in that order.

1. The environment module loads variables and checks their shape. A missing signing key stops startup before the first request.
2. `connectDatabase` connects Mongoose and waits for the required indexes. The development helper launches an actual MongoDB process with a persistent directory. Tests have separate temporary directories. A replica set lets MongoDB commit related writes together.
3. `createApp` builds an Express application. Think of it as the function that answers HTTP requests. Middleware handles common work like parsing cookies, bounding JSON size and checking the origin. Routes choose a controller. Express 5 forwards a rejected async handler to the final error middleware.
4. `http.createServer(app)` gives that function a network server. Socket.IO attaches to the same server so HTTP and live game messages use one port. `listen` makes the port available.
5. On shutdown the server closes sockets, waits for pending result writes, then releases MongoDB. The standalone Express app also lets Supertest check a route without starting the normal public listener.

```mermaid
flowchart TD
    Env[Check configuration] --> DB[Connect to MongoDB]
    DB --> App[Configure Express routes]
    App --> HTTP[Create HTTP server]
    HTTP --> Socket[Attach Socket.IO]
    Socket --> Listen[Start listening]
    Listen --> REST[HTTP requests]
    Listen --> Events[Socket events]
    REST --> Services[Domain services]
    Events --> Services
```

**Try it** — Run the backend, visit `/api/v1/health` and locate the route that produced the response. Then inspect [foundation.test.js](backend/tests/foundation.test.js) to see how an automated test makes the same request.

## 2. Separate a browser tab from a player

[main.jsx](frontend/src/main.jsx) asks [api.js](frontend/src/services/api.js) for a session before opening [the socket](frontend/src/services/socket.js). The browser sends a cookie automatically. JavaScript receives the public user object. Redux Toolkit stores the current identity, online count, room and challenges. A component uses `useSelector` to subscribe to a specific part of this state.

A socket ID names one connection. Reloading creates a new one. The signed identity outlives the connection. [The socket entry point](backend/src/sockets/index.js) keeps a set of socket IDs for each identity. The last tab closing is what starts the disconnect grace period. If an initial HTTP request fails, the client retries with increasing delays. Once a socket is running, Socket.IO handles ordinary transport reconnection.

- `on` registers a listener. Registering it on every render would eventually run the same logic many times.
- `emit` sends an event. `io.to(roomId).emit` sends to sockets that have joined that group.
- `emitWithAck` waits for a reply to one specific request. A move acknowledgement tells the sender whether the command succeeded. The room broadcast updates everyone’s board.
- A page-specific listener such as [usePresence](frontend/src/hooks/usePresence.js) unsubscribes when the page goes away. The watch list limits individual presence updates to the accounts on screen.

**Try it** — Open two tabs in one browser profile, then a private window. Predict how many identities the server counts. Watch the count as each tab closes.

## 3. Build a room and protect the seats

Read [Rooms.jsx](frontend/src/pages/Rooms.jsx), [room.socket.js](backend/src/sockets/room.socket.js), [room.model.js](backend/src/models/room.model.js) and [room.service.js](backend/src/services/room.service.js).

The form submits a name, two different passwords, a colour, a clock and the selected mode. The server validates these fields and hashes each password with bcrypt. A password hash supports comparison without saving the original password. The server generates a short ID and checks the live room map for a collision. It seats the creator and joins all their tabs to the Socket.IO group.

To enter, the server compares the submitted password against both hashes. A player can take the remaining seat. A spectator joins the audience. The serialized `view` explicitly lists safe fields and never sends either hash. A room ID is only a locator. Possessing the ID alone grants no access.

**Why check twice?** During an `await`, JavaScript can handle another request. Two players may both start comparing passwords while Black is available. The service checks membership and the open seat again after the comparisons. On one server, no other handler runs between that final check and the synchronous reservation. A database or Redis transaction would be necessary to coordinate separate servers.

## 4. Trace a legal move

```mermaid
sequenceDiagram
    participant W as White
    participant S as Socket handler
    participant G as Game service
    participant B as Black
    participant V as Spectator
    W->>S: game:act with game ID, version and e2 to e4
    S->>S: Validate shape and find the signed-in seat
    S->>G: Apply the command
    G->>G: Check turn, version, remaining time and legality
    G-->>S: Update Chess.js, SAN moves and clock
    S-->>W: room:state
    S-->>B: room:state
    S-->>V: room:state
    S-->>W: Acknowledge the command
```

[ChessBoard](frontend/src/components/ChessBoard/index.jsx) maps screen coordinates to chess squares and shows legal hints. Flipping changes only the display. [Game.jsx](frontend/src/pages/Game.jsx) attaches the latest game ID and version. The server derives colour from its seats. Even if a client fabricates a move or clicks twice, [game.service.js](backend/src/services/game.service.js) checks the authoritative position, active turn and revision.

Three formats appear throughout the code.

| Format | What you use it for |
| --- | --- |
| FEN | A position, side to move, castling rights, en passant field and counters. Useful for drawing the current board |
| SAN | Compact notation for one move, such as `Nf3` or `O-O`. Useful for the move list |
| PGN | Headers, moves and result. Useful for download, replay and analysis |

A single FEN cannot tell you how often the position occurred earlier. The server keeps a separate live Chess.js object per game. This preserves repetition history through browser refreshes. A rematch creates a new game ID, swaps seats, resets both clocks and starts a fresh history.

**Experiment** — Run `npm.cmd test -- tests/game.test.js` from backend. Read the assertions for an illegal move, an out-of-turn move and a duplicate version. Predict the board after each rejected command.

## 5. Make the clock authoritative

[clock.service.js](backend/src/services/clock.service.js) stores remaining milliseconds for each side, which clock is running and the time the turn began. A monotonic clock measures elapsed time without relying on the user’s wall clock.

Suppose White starts with 60 seconds and the increment is two seconds. White spends 3.25 seconds playing e4. At the switch White has `60 - 3.25 + 2 = 58.75` seconds. An illegal move adds no increment and leaves the original turn running.

A shared sweep catches a timeout even if no one moves. A command checks the deadline again before mutating state. [ChessClock](frontend/src/components/ChessClock/index.jsx) subtracts local elapsed time from the last snapshot for smooth display. If a tab is suspended, the next render recomputes elapsed time. Network transit still introduces a small visual delay. The server decides the result.

## 6. Add durable accounts

Read [auth.service.js](backend/src/services/auth.service.js) together with the [user model](backend/src/models/user.model.js). A lowercase lookup key and a unique database index defend against simultaneous registrations with different capitalization.

```mermaid
sequenceDiagram
    participant Browser
    participant API
    participant DB as MongoDB
    Browser->>API: Log in with email or username
    API->>DB: Read the account and compare password hash
    API->>DB: Create session with a random nonce
    API-->>Browser: HTTP-only access and refresh cookies
    Browser->>API: Request with expired access token
    API-->>Browser: 401
    Browser->>API: Refresh with cookie
    API->>DB: Replace nonce if the supplied nonce still matches
    DB-->>API: Exactly one successful update
    API-->>Browser: Rotated cookies
```

JWT means JSON Web Token. Signing allows the server to check that a token came from it and has not been altered. A signed payload can still be read, so secrets do not belong inside it. The short-lived access token identifies a session. A separate refresh token carries a one-use random value called a nonce. Browser tabs use Web Locks when available so one tab can renew a session while another waits.

Logout removes the session, clears cookies and disconnects its sockets. Socket middleware verifies the same identity at connection time. An expiry event prompts a new HTTP session check. HTTP-only cookies reduce exposure to page scripts. Exact origin checks and SameSite cookies help protect requests from cross-site submission.

## 7. Handle first-accept matchmaking

[matchmaking.service.js](backend/src/services/matchmaking.service.js) maintains pending invitations. Public declines hide an invitation from one player. Declining a direct challenge ends that invitation. The owner can cancel it. A short cooldown limits repeated notifications.

Draw a timeline where Alice challenges the lobby and Bob and Charlie both accept. The first handler checks the invitation, recipient, expiry, online status and seats. It synchronously removes conflicting challenges and reserves both players. The next handler finds the invitation gone. See [the real three-socket test](backend/tests/concurrency.test.js).

A Socket.IO Redis adapter could deliver a broadcast to workers on other machines. Scaling also requires atomic challenge claims, a shared room store, shared rate limits and one clock owner per game.

## 8. Save one result and calculate Elo

[history.service.js](backend/src/services/history.service.js) captures a completed record before a rematch can swap seats. The game ID is the database primary key. A transaction checks for that record, inserts it, updates both accounts and commits the related changes together. A second delivery finds the record and returns the stored changes. [history.test.js](backend/tests/history.test.js) verifies the counts and reconstructs the final position from PGN.

For the category of the game, compute White’s expected score with `1 / (1 + 10 ** ((black - white) / 400))`. White’s actual score is 1, 0.5 or 0. The rating change is `round(K * (actual - expected))`. Black receives the opposite change. At equal ratings a White victory with K set to 32 gives White 16 points and costs Black 16. Casual and assisted games update statistics with a zero rating change.

**Experiment** — Change only the K argument in a local test for [rating.service.js](backend/src/services/rating.service.js). Double it and predict the change for an equal-rated draw and a win by the lower-rated player.

## 9. Analyze positions off the UI thread

[useEngine.js](frontend/src/hooks/useEngine.js) runs the single-threaded WebAssembly build in a dedicated Worker. UCI is a text protocol. The client asks the engine to initialize, waits for readiness, supplies the position, then requests a depth-limited search. It converts the side-to-move score into White’s perspective. A centipawn is one hundredth of a pawn in the engine’s scoring convention. Mate scores are shown separately.

[Analysis.jsx](frontend/src/pages/Analysis.jsx) uses the starting FEN and the FEN after each move for navigation. Playing a different continuation keeps moves up to the cursor and creates a new line. The saved game is unchanged. Changing depth or position stops the old worker. Standard live games block analysis for that identity. Players in an assisted room must both explicitly opt in.

## 10. Import games without changing competitive results

Start at [ImportGames](frontend/src/components/ImportGames/index.jsx). Pick a Chess.com username, open browser developer tools and follow the requests to the [routes](backend/src/routes/import.routes.js) and [controller](backend/src/controllers/import.controller.js). The browser calls Beyond64. Only the backend talks to external APIs. Preview and save both call [the import service](backend/src/services/import.service.js). Revalidating the source on save keeps the browser from supplying its own game metadata or owner.

### Reading two different APIs

- [Chess.com](backend/src/services/chesscom.service.js) requests `/pub/player/{username}/games/archives` from the [Published Data API](https://www.chess.com/news/view/published-data-api). It extracts month values, constructs a fixed-host monthly request and checks standard rules, completion and player membership. It sorts by finish time, applies UTC date and time-class filters, then returns ten rows. A public game URL supplies a pool and ID. The player and finish month identify the archive to search.
- [Lichess](backend/src/services/lichess.service.js) calls the [user games export](https://lichess.org/api#tag/Games/operation/apiGamesUser) with finished games enabled, ongoing games disabled and a speed filter. The response uses NDJSON, one JSON object per line. Asking for eleven records lets the server tell whether to offer another ten-game page. The next cursor is a millisecond before the last displayed page boundary. Importing an eight-character ID uses the [single game export](https://lichess.org/api#tag/Games/operation/gameExport). Both paths check the variant, game status and declared result.
- [The shared provider client](backend/src/services/provider.service.js) queues distinct requests in series per host and shares a pending promise for identical requests. Redirects are disabled. Beyond64 extracts recognized fields from a pasted link and constructs the outbound URL itself. Requests time out after 15 seconds and responses are capped at 20 MiB. A 429 pauses that provider for at least 60 seconds, longer when requested. See [Lichess API tips](https://lichess.org/page/api-tips).
- Each provider has an in-process cache of up to 60 entries and approximately 32 MiB of text. Default freshness is one minute, or 30 minutes for a Chess.com month. Shorter upstream lifetimes take precedence. The client skips private and no-store responses and revalidates expired responses with ETags when available. Multiple backend processes would need shared limits.

### Validating the replay

The browser reads one file as text. A file name cannot prove that its contents are chess moves. The server checks size, variant and result, then uses Chess.js to replay SAN in strict mode. A custom starting position uses both `[SetUp "1"]` and `[FEN "..."]`. The service checks six FEN fields, kings, common material constraints, castling rights, en passant and whether the side that just moved is in check. It rejects contradictions such as Black winning after White delivers checkmate.

Chess.js rebuilds the main line into a clean PGN. The app stores useful metadata separately and discards untrusted commentary and variations. A PGN with a decisive result can end before checkmate because of resignation or flag fall. A pasted result is user-declared. The server cannot independently prove a manual game ended, reconstruct all prior moves from a FEN, or verify that a position came from a finished game. Use standalone FEN for study only.

[The imported game model](backend/src/models/importedGame.model.js) lives in its own collection. The signed-in user ID scopes every read and mutation. A unique compound index combines ownership with a SHA-256 fingerprint of the normalized initial position, main line including result, lowercased player names and game date. This makes simultaneous saves and repeated uploads with changed comments converge. Changing names or dates can make a new entry. Two identical games between the same players on the same date can merge. The import path never invokes the rating or result writers. The [integration tests](backend/tests/imports.test.js) check this using actual account and match records.

### Review scoring

Read [review.js](frontend/src/utils/review.js) beside [its tests](frontend/src/utils/review.test.js). For a game of `n` half-moves, the client needs `n + 1` scores. Each turn reuses the previous turn's ending evaluation. The browser pauses the live position evaluator, starts one single-threaded Stockfish worker, sets a 16 MiB hash table and evaluates positions sequentially at depth 8, 10 or 12. A 60-second watchdog covers startup and each position. Cancellation, completion and leaving the review terminate the worker. Incomplete results do not replace a saved review.

1. Convert each UCI score to White's perspective. Negate Black-to-move scores. Ignore search bounds. Clamp evaluations to ±1,000 centipawns and map forced mates to the corresponding limit. A recognized terminal draw scores zero. The engine evaluates the board at resignation or timeout. Independent FEN searches cannot infer prior repetitions.
2. With White-relative scores `before` and `after`, White's loss is `max(0, before − after)`. Black's is `max(0, after − before)`. Determine the mover from the previous FEN, including when the game starts with Black. Improvements have zero loss.
3. Compute the arithmetic mean loss and the mean of `100 × exp(−loss / 150)` separately for each colour. Each move has equal weight. Show one decimal place and a dash for a side with no moves.

| Centipawns lost | Beyond64 label |
| --- | --- |
| 0–49 | Good |
| 50–99 | Inaccuracy |
| 100–199 | Mistake |
| 200 or more | Blunder |

For example, a White move that changes the evaluation from +0.80 to −0.20 loses 100 centipawns. It receives the mistake label and contributes approximately 51.3% to White's mean accuracy. These thresholds and the scale of 150 are Beyond64 design choices. Engine depth, score clipping and the loss formula affect the result. The estimates have no claim of equivalence to another platform's proprietary scoring system.

[GameReview](frontend/src/components/GameReview/index.jsx) draws the graph with a compressed vertical scale so small changes remain visible. The cursor and move list reference the same position. The independent live evaluator may use another depth. Saved reviews contain the latest version, depth, White-relative scores and available best moves. The server validates shape, bounds and position count. Those client-generated estimates are private study data and carry no competitive weight.

**Try it** — Upload the short PGN from [the README](README.md#import-and-review-a-game), cancel a review and run it again. Jump to the flagged move, step back, play an alternative and return to the original game. Save it, reload and open **My library**. Compare the flow with [the browser test](frontend/e2e/imports.spec.js).

## 11. Recreate the project from an empty directory

Use a separate practice directory. Compare one small behavior at a time against this repository.

| Order | Build | Check before continuing |
| --- | --- | --- |
| 1 | Create backend and frontend packages, ES modules, a root ignore file and private configuration | Git ignores keys, dependencies and builds |
| 2 | Write a health route and attach Socket.IO to a Node server | A request returns JSON and two browsers see live presence |
| 3 | Add Vite, React Router, Tailwind and a single Redux store | Route changes keep one socket connection |
| 4 | Add guest cookies, hashed room passwords, seats and spectator groups | Race two players for one seat |
| 5 | Draw the board, then wire clicks and drag gestures to Chess.js on the server | Two players and one spectator agree on FEN |
| 6 | Add versions, game endings and clocks | A late or repeated command cannot change the result |
| 7 | Add MongoDB users, sessions and editable profiles | An old refresh token fails after rotation |
| 8 | Publish public and targeted challenges | Two acceptances create exactly one game |
| 9 | Persist results, Elo and history | Replaying exported PGN reproduces the final FEN |
| 10 | Add the worker, engine consent and analysis tools | Standard games expose no evaluation in a second tab |
| 11 | Import a completed PGN, connect both public providers, then add the review and private library | Reopen the same review without changing match history or Elo |
| 12 | Run Vitest, Supertest and Playwright, then build and serve one origin | Refresh an analysis URL and confirm the worker starts |

For deployment, compare [the development browser configuration](frontend/playwright.config.js) with [the built-site smoke test](frontend/smoke/built.spec.js). The first connects two servers. The second checks a single Express origin, browser security headers, a deep link and the compiled frontend.

## Reference shelf

- [Node HTTP](https://nodejs.org/api/http.html), [Express error handling](https://expressjs.com/en/guide/error-handling.html), [Socket.IO rooms](https://socket.io/docs/v4/rooms/) and [connection middleware](https://socket.io/docs/v4/middlewares/)
- [React fundamentals](https://react.dev/learn), [Redux Toolkit quick start](https://redux-toolkit.js.org/tutorials/quick-start), [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite)
- [Mongoose transactions](https://mongoosejs.com/docs/transactions.html), [local MongoDB testing](https://typegoose.github.io/mongodb-memory-server/docs/guides/quick-start-guide/), [JWT library](https://github.com/auth0/node-jsonwebtoken), [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [Chess.js](https://github.com/jhlywa/chess.js), [Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers), [Stockfish.js source and instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.2)
- [Vitest](https://vitest.dev/guide/) and [Playwright browser contexts](https://playwright.dev/docs/browser-contexts)
