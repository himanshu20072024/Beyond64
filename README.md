# Beyond64

Every square. Endless possibilities.

Beyond64 is a multiplayer chess application built with React, Vite, Tailwind CSS, Express and Socket.IO.

## Development

Use Node.js 24 and npm. In `backend` run `npm ci`, `npm run setup` once to create local keys, then `npm run dev`. In `frontend` run `npm ci` and `npm run dev`. Open http://localhost:5173. The backend at http://localhost:3000 exposes `GET /api/v1/health` and `GET /api/v1/users/session`. The `presence` event counts connected identities.

Run `npm test` in backend. Run `npm run build` and `npm run e2e` in frontend with Chrome installed. See [progress](PROGRESS.md) and the [learning guide](LEARNING.md).

## Private rooms

Use separate browser profiles to test two seats. Share the generated ID and the appropriate password privately. Rooms live in the running server process. An empty waiting seat expires after 30 minutes.

## Accounts

Run `npm run setup` once in backend. With blank `MONGODB_URI`, development starts a loopback MongoDB replica set in `backend/.local-data`. The first start downloads MongoDB. Set a replica-set URI for an external database. Tests use isolated temporary databases.

## Engine distribution

The frontend prebuild and predev scripts copy Stockfish 19 Lite single-threaded JS, WASM and GPLv3 to the public engine directory. Deploy the entire built directory, including [the notice and source links](frontend/public/stockfish.txt). See [corresponding source](https://github.com/nmrugg/stockfish.js/tree/v19.0.2).
