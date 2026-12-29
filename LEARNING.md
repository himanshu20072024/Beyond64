# Learning Beyond64

Start with `backend/src/index.js`. Express is a function that knows how to answer HTTP requests. The Node HTTP server owns the listening port. Socket.IO attaches to that same server to accept long-lived connections. Keeping middleware and routes in `app.js` lets Supertest run the app without starting the public server.

In `frontend/src/main.jsx` the browser first gets a guest cookie over HTTP, then opens its socket. The server groups connections by the signed identity in that cookie. `io.emit("presence", count)` sends an event to all connections. `socket.on("presence", callback)` registers a listener once at startup. Redux publishes the new count to React. Open two tabs and an incognito window to see the difference between a connection and a player.

## Rooms

Follow `room:create` from Rooms.jsx to room.socket.js and then room.service.js. The server stores two bcrypt hashes. The password is compared with both hashes on entry. Hashing yields to other tasks, so the code validates the room and free seat again after waiting. The final check and seat assignment run together without an `await`. Only the explicit fields from `view` cross the network. A room stores identities, and each identity may have multiple sockets.

## One move

The server owns a Chess instance per game. A FEN describes a position, but repetition needs earlier positions too. Retaining the instance preserves those. The browser uses Chess.js for hints. Every submission includes a game ID and version. The server independently finds the seat, checks turn and revision, and applies the move. It returns the updated FEN and algebraic move list to all participants. Trace this in `game.socket.js` and `game.service.js`.

## Clocks

A clock stores a budget per side and the monotonic timestamp when the turn started. Elapsed time is subtracted on demand. A legal move banks the increment and starts the other side. A periodic check catches timeouts without moves. Every action checks again so a late move cannot beat that check. Clients count down locally from each snapshot and may lag by network transit time.

## Accounts

Passwords are hashed with bcrypt. A short-lived access JWT names the user and session. The signed refresh cookie carries a random nonce. A refresh succeeds only if the database still contains that nonce, and replaces it atomically. Logging out removes the session and disconnects its sockets. HTTP-only cookies keep these values out of React state. Both HTTP writes and WebSocket handshakes check the exact browser origin.

## Local data

The development launcher binds a real MongoDB process to loopback. A replica set lets MongoDB commit related writes as a unit. Automated tests always select a temporary replica set, even when a development database URI is present.

## Pairing

Each challenge has an owner, optional target and expiry. A public decline hides only that invitation for one player. Accepting rechecks identity and availability, removes conflicting invitations and reserves both seats without yielding. JavaScript runs this section to completion before another handler can run in the same process. Multiple server processes would need a shared atomic reservation.

## Saving a game

The writer freezes a completed game into a record before a rematch can swap colours. MongoDB uses the game ID as a unique primary key. One transaction inserts that record, increments both accounts’ statistics and updates the selected speed rating for a public match. Elo predicts a score between zero and one from the rating gap. Multiply actual minus expected by K, round once, and apply opposite changes. At 1200 vs 1200 with K equal to 32, a win moves the ratings by 16 points each.

## Engine

Stockfish is a separate program. The browser Worker exchanges UCI text messages with React. The hook waits for readiness, sends a FEN and asks for a depth-limited search. It converts a score relative to the side to move into a White-relative score, then displays the best move as an SVG arrow. Changing the position or unmounting the component terminates the old worker. The engine never decides a multiplayer move.

## Restart verification

A fresh test database cannot prove data survives restarts. The second check created an isolated development database, inserted one record, closed it, then reopened it and looked up that same ID. A single node must use its saved replica-set address on both starts.

## Testing order

Test a rule with a known position, then test the event with real sockets, and finally exercise the interface with independent browser contexts. Multiple tabs share credentials. Separate contexts simulate separate players. Compare `rules.test.js`, `game.test.js` and `rooms.spec.js`.

## Two ways to serve the interface

Vite handles frontend development. The browser contacts the API on a separate port. For deployment, Express can serve the static build from the same origin as the socket and API. The smoke test exercises this path and the browser security headers.
