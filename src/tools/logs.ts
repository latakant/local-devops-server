import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { recordCall } from "../metrics.js";
import { log } from "../logger.js";

const LOG_DIR = process.env.LOG_DIR ?? "./logs";

export function registerLogTools(server: McpServer): void {
  server.tool(
    "read_logs",
    "Read the last N lines from a log file by service name. Searches LOG_DIR for files containing the service name. Supports optional keyword filter.",
    {
      service: z
        .string()
        .min(1)
        .describe("Service name or partial log filename (e.g. 'api', 'worker', 'devops-mcp')"),
      lines: z
        .number()
        .int()
        .min(1)
        .max(500)
        .default(50)
        .describe("Number of lines to tail from the log (1–500)"),
      filter: z
        .string()
        .optional()
        .describe("Only return lines containing this string (case-insensitive)"),
    },
    async ({ service, lines, filter }) => {
      const start = Date.now();
      log("info", "tool:read_logs", { tool: "read_logs" });

      try {
        if (!fs.existsSync(LOG_DIR)) {
          recordCall("read_logs", Date.now() - start, true);
          return {
            content: [{ type: "text" as const, text: `LOG_DIR not found: ${path.resolve(LOG_DIR)}` }],
            isError: true as const,
          };
        }

        const all = fs.readdirSync(LOG_DIR).filter(f => f.endsWith(".log"));
        const candidates = all.filter(f => f.toLowerCase().includes(service.toLowerCase()));

        if (candidates.length === 0) {
          recordCall("read_logs", Date.now() - start, true);
          return {
            content: [{
              type: "text" as const,
              text: `No log file found for service "${service}".\nAvailable logs: ${all.join(", ") || "none"}`,
            }],
            isError: true as const,
          };
        }

        const logPath = path.join(LOG_DIR, candidates[0]);
        const content = fs.readFileSync(logPath, "utf8");
        let logLines = content.split("\n").filter(Boolean);

        if (filter) {
          logLines = logLines.filter(l => l.toLowerCase().includes(filter.toLowerCase()));
        }

        const tail = logLines.slice(-lines);
        const durationMs = Date.now() - start;
        recordCall("read_logs", durationMs, false);
        log("info", "tool:read_logs:ok", { tool: "read_logs", durationMs });

        return {
          content: [{
            type: "text" as const,
            text: [
              `## Logs — ${candidates[0]}`,
              `**Showing:** last ${tail.length} lines${filter ? ` (filter: "${filter}")` : ""}`,
              "",
              "```",
              tail.join("\n"),
              "```",
            ].join("\n"),
          }],
        };
      } catch (e) {
        const durationMs = Date.now() - start;
        recordCall("read_logs", durationMs, true);
        log("error", "tool:read_logs:fail", { tool: "read_logs", durationMs, error: String(e) });
        return {
          content: [{ type: "text" as const, text: `Error reading logs: ${e instanceof Error ? e.message : String(e)}` }],
          isError: true as const,
        };
      }
    }
  );
}
