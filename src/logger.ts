import fs from "fs";
import path from "path";

const LOG_DIR = process.env.LOG_DIR ?? "./logs";
const LOG_FILE = path.join(LOG_DIR, "devops-mcp.log");

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

type LogLevel = "info" | "warn" | "error";

interface LogEntry {
  ts: string;
  level: LogLevel;
  event: string;
  tool?: string;
  durationMs?: number;
  error?: string;
}

export function log(level: LogLevel, event: string, meta?: Partial<Omit<LogEntry, "ts" | "level" | "event">>): void {
  const entry: LogEntry = { ts: new Date().toISOString(), level, event, ...meta };
  fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + "\n");
  const suffix = entry.durationMs != null ? ` (${entry.durationMs}ms)` : "";
  process.stderr.write(`[${level.toUpperCase()}] ${event}${suffix}\n`);
}

export function getLogFilePath(): string {
  return path.resolve(LOG_FILE);
}
