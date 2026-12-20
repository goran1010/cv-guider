import { createApp } from "./app.ts";
import { log } from "./log.ts";
import { readSettings } from "./settings.ts";

// Docker kills a container that's still running ten seconds after it was told to stop
const STOP_WITHIN_MS = 8_000;

const settings = readSettings(process.env);

const server = createApp({ settings }).listen(settings.port, (error) => {
  if (error) throw error;
  log("started", { port: settings.port, webOrigin: settings.webOrigin });
});

function stop(signal: string): void {
  log("stopping", { signal });
  server.close(() => {
    log("stopped");
    process.exit(0);
  });
  setTimeout(() => {
    log("stopped before every request was answered");
    process.exit(1);
  }, STOP_WITHIN_MS).unref();
}

process.once("SIGTERM", stop);
process.once("SIGINT", stop);
