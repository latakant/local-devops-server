import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DB_PATH = process.env.DB_PATH ?? "./data/test-results.db";
const dir = path.dirname(DB_PATH);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS test_runs (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    run_date     TEXT    NOT NULL,
    project      TEXT    NOT NULL,
    status       TEXT    NOT NULL CHECK(status IN ('pass', 'fail', 'timeout')),
    pass_count   INTEGER NOT NULL DEFAULT 0,
    fail_count   INTEGER NOT NULL DEFAULT 0,
    duration_ms  INTEGER NOT NULL DEFAULT 0,
    summary      TEXT    NOT NULL,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

const insertRun = db.prepare(`
  INSERT INTO test_runs (run_date, project, status, pass_count, fail_count, duration_ms, summary)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

export function recordTestRun(
  project: string,
  status: "pass" | "fail" | "timeout",
  passCount: number,
  failCount: number,
  durationMs: number,
  summary: string
): void {
  const runDate = new Date().toISOString().slice(0, 10);
  insertRun.run(runDate, project, status, passCount, failCount, durationMs, summary);
}

export function getTestRunsByDate(date: string): string {
  const rows = db.prepare(
    "SELECT * FROM test_runs WHERE run_date = ? ORDER BY created_at DESC"
  ).all(date) as {
    id: number;
    project: string;
    status: string;
    pass_count: number;
    fail_count: number;
    duration_ms: number;
    summary: string;
    created_at: string;
  }[];

  if (rows.length === 0) return `No test runs recorded for ${date}.`;

  const lines = [`## Test Runs — ${date}`, `**Total runs:** ${rows.length}`, ""];
  for (const r of rows) {
    const icon = r.status === "pass" ? "✅" : r.status === "fail" ? "❌" : "⏱";
    lines.push(
      `### ${icon} ${r.project} (${r.created_at.slice(11, 19)})`,
      `- Status: **${r.status.toUpperCase()}**`,
      `- Tests: ${r.pass_count} passing · ${r.fail_count} failing`,
      `- Duration: ${r.duration_ms}ms`,
      `- Summary: ${r.summary}`,
      ""
    );
  }
  return lines.join("\n");
}
