import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { recordCall } from "../metrics.js";
import { log } from "../logger.js";

export function registerEnvTools(server: McpServer): void {
  server.tool(
    "env_check",
    "Verify that required environment variables are present. Reports PRESENT or MISSING for each key. Never reveals actual values — only existence.",
    {
      keys: z
        .array(z.string().min(1))
        .min(1)
        .max(50)
        .describe("Environment variable names to check (e.g. ['DATABASE_URL', 'API_KEY'])"),
    },
    async ({ keys }) => {
      const start = Date.now();
      log("info", "tool:env_check", { tool: "env_check" });

      const results = keys.map(key => ({
        key,
        present: key in process.env,
      }));

      const missing = results.filter(r => !r.present);
      const durationMs = Date.now() - start;
      recordCall("env_check", durationMs, missing.length > 0);
      log(missing.length > 0 ? "warn" : "info", "tool:env_check:done", { tool: "env_check", durationMs });

      const rows = results.map(r => `| \`${r.key}\` | ${r.present ? "✅ PRESENT" : "❌ MISSING"} |`);

      const text = [
        "## Environment Check",
        `**Status:** ${missing.length === 0 ? "✅ All required vars present" : `❌ ${missing.length} var(s) missing`}`,
        "",
        "| Variable | Status |",
        "|----------|--------|",
        ...rows,
      ].join("\n");

      return {
        content: [{ type: "text" as const, text }],
        ...(missing.length > 0 ? { isError: true as const } : {}),
      };
    }
  );
}
