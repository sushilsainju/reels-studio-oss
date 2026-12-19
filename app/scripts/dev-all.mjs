// Runs the web app (next dev) and the render worker together, with prefixed output. Ctrl-C stops both.
import { spawn } from "node:child_process";

const procs = [
  ["web", "npm", ["run", "dev"]],
  ["worker", "npm", ["run", "worker"]],
].map(([name, cmd, args]) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  const tag = name === "web" ? "\x1b[36m[web]\x1b[0m    " : "\x1b[35m[worker]\x1b[0m ";
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => process.stdout.write(d.toString().split("\n").filter(Boolean).map((l) => tag + l).join("\n") + "\n"));
  p.on("exit", (code) => { console.log(`${tag}exited (${code})`); stop(); });
  return p;
});
let stopping = false;
function stop() { if (stopping) return; stopping = true; for (const p of procs) p.kill("SIGINT"); setTimeout(() => process.exit(0), 3000); }
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
