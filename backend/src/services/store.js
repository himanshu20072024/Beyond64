// One instance per HTTP server. Identity survives reconnects and multiple tabs.
export function createStore() {
  return {
    online: new Map(),
    attempts: new Map(),
    rooms: new Map(),
    membership: new Map(),
    challenges: new Map()
  }
}
