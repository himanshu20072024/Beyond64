# Learning Beyond64

Start with `backend/src/index.js`. Express is a function that knows how to answer HTTP requests. The Node HTTP server owns the listening port. Socket.IO attaches to that same server to accept long-lived connections. Keeping middleware and routes in `app.js` lets Supertest run the app without starting the public server.

In `frontend/src/main.jsx` the browser first gets a guest cookie over HTTP, then opens its socket. The server groups connections by the signed identity in that cookie. `io.emit("presence", count)` sends an event to all connections. `socket.on("presence", callback)` registers a listener once at startup. Redux publishes the new count to React. Open two tabs and an incognito window to see the difference between a connection and a player.

## Rooms

Follow `room:create` from Rooms.jsx to room.socket.js and then room.service.js. The server stores two bcrypt hashes. The password is compared with both hashes on entry. Hashing yields to other tasks, so the code validates the room and free seat again after waiting. The final check and seat assignment run together without an `await`. Only the explicit fields from `view` cross the network. A room stores identities, and each identity may have multiple sockets.
