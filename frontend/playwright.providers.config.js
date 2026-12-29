import base from "./playwright.config.js"

// This suite is opt-in so routine checks never contact either provider.
export default { ...base, testDir: "./providers", timeout: 90000, expect: { timeout: 25000 } }
