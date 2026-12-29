# Learning Beyond64

Start with `backend/src/index.js`. Express is a function that knows how to answer HTTP requests. The Node HTTP server owns the listening port. Socket.IO attaches to that same server to accept long-lived connections. Keeping middleware and routes in `app.js` lets Supertest run the app without starting the public server.

In `frontend/src/main.jsx` the browser first gets a guest cookie over HTTP, then opens its socket. The server groups connections by the signed identity in that cookie. `io.emit("presence", count)` sends an event to all connections. `socket.on("presence", callback)` registers a listener once at startup. Redux publishes the new count to React. Open two tabs and an incognito window to see the difference between a connection and a player.
