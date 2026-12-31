// Makes the production storefront reachable on :3000 before E2E runs.
//
//   node ensure-server.mjs        start it if nothing is listening, then exit
//   node ensure-server.mjs stop  kill whatever is listening on :3000
//
// Playwright's own `webServer` option is used on Linux/macOS (CI), but on
// Windows tearing down a server Playwright spawned hangs the runner, so
// there we manage the server out-of-band. A leftover server is a feature:
// subsequent runs reuse it and start instantly.
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const webDir = resolve(here, "../../src/web");
const port = 3000;

function listening() {
  return new Promise((done) => {
    // Binds fine => port was free => nothing is listening. EADDRINUSE => in use.
    const probe = createServer();
    probe.once("listen", () => probe.close(() => done(false)));
    probe.once("error", () => done(true));
    probe.listen(port, "127.0.0.1");
  });
}

async function waitForReady(timeoutMs = 90_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await listening()) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`server did not come up on :${port}`);
}

if (process.argv[2] === "stop") {
  // Find the PID owning :3000 and stop it.
  const { execSync } = await import("node:child_process");
  const out = execSync(`netstat -ano -p TCP | findstr :${port}`, { encoding: "utf8" });
  const pids = new Set(
    out
      .split("\n")
      .filter((line) => line.includes("LISTENING"))
      .map((line) => line.trim().split(/\s+/).pop())
      .filter((pid) => pid && pid !== "0" && /^\d+$/.test(pid)),
  );
  for (const pid of pids) {
    try {
      process.kill(Number(pid));
      console.log(`stopped pid ${pid}`);
    } catch {
      /* already gone */
    }
  }
  process.exit(0);
}

if (await listening()) {
  console.log(`server already listening on :${port}`);
  process.exit(0);
}

const child = spawn(
  process.execPath,
  [resolve(webDir, "node_modules/next/dist/bin/next"), "start", "-p", String(port)],
  { cwd: webDir, detached: true, stdio: "ignore", windowsHide: true },
);
child.unref();
await waitForReady();
console.log(`server listening on :${port} (pid ${child.pid})`);