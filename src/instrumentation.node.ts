// Some worker-thread-based dependencies (e.g. tesseract.js's OCR worker)
// don't cleanly reject their promise on internal failure — the underlying
// error surfaces as an uncaught exception in this process instead. Without
// a handler, Node's default behavior is to crash the whole server over a
// single failed background job. Log and keep serving; the job that caused
// it is responsible for its own timeout so it doesn't hang indefinitely.
process.on("uncaughtException", (error) => {
  console.error("Uncaught exception (server kept running):", error);
});
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection (server kept running):", reason);
});

export {};
