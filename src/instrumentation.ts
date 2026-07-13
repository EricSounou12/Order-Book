export async function register() {
  // Node-only: this file is also bundled for the edge runtime (middleware/
  // proxy), which has no `process.on`. Dynamic import keeps the Node-only
  // module out of the edge bundle entirely, rather than just branching at
  // runtime (Next's bundler statically flags `process.on` if it's inlined
  // here, even behind an `if`).
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation.node");
  }
}
