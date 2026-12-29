# Beyond64

Beyond64 is a full-stack multiplayer chess application in early development.
The goal is to let two players play chess together in real time in a web browser.

## Current status

The Node.js backend uses Express and Socket.IO. It logs new socket connections.
The chess rules, game sessions, and browser interface are still to come.

## Run the backend locally

With Node.js and npm installed, run these commands from the repository root.

```sh
cd backend
npm ci
npm run dev
```

The development command restarts the server when source files change.
Use `npm start` to run it without file watching. The server currently lets
the operating system choose a port and does not print the port at startup.

See [PROGRESS.md](PROGRESS.md) for milestones and open tasks.
