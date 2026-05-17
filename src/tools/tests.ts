import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { exec } from "child_process";
import { promisify } from "util";
import { recordCall } from "../metrics.js";
import { log } from "../logger.js";
import { recordTestRun } from "../db.js";

const execAsync = promisify(exec);

export function registerTestTools(server: McpServer): void {
  server.tool(
    "run_tests",
    "Execute the test suite for a project. Returns structured pass/fail results and raw output. On failure, the output is formatted for direct input to the explain_failure prompt.",
    {
      project_path: z
        .string()
        .default(".")
        .describe("Absolute or relative path to the project root"),
      test_command: z
        .string()
        .default("npm test")
        .describe("Test command to run (e.g. 'npm test', 'pytest', 'go test ./...')"),
      timeout_seconds: z
        .number()
        .int()
        .min(5)
        .max(300)
        .default(60)
        .describe("Max seconds to wait (5–300)"),
    },
    async ({ project_path, test_command, timeout_seconds }) => {
      const start = Date.now();
      log("info", "tool:run_tests", { tool: "run_tests" });

      try {
        const { stdout, stderr } = await execAsync(test_command, {
          cwd: project_path,
          timeout: timeout_seconds * 1000,
          env: { ...process.env, CI: "true", FORCE_COLOR: "0" },
        });

        const durationMs = Date.now() - start;
        const output = (stdout + stderr).trim();
        const passing = output.match(/(\d+) passing/)?.[1] ?? "?";
        const failing = output.match(/(\d+) failing/)?.[1] ?? "0";

        recordCall("run_tests", durationMs, false);
        recordTestRun(project_path, "pass", parseInt(passing) || 0, 0, durationMs, `${passing} passing`);
        log("info", "tool:run_tests:ok", { tool: "run_tests", durationMs });

        return {
          content: [{
            type: "text" as const,
            text: [
              "## Test Results",
              `**Status:** ✅ PASS`,
              `**Duration:** ${durationMs}ms`,
              `**Summary:** ${passing} passing, ${failing} failing`,
              "",
              "```",
              output.slice(-3000),
              "```",
            ].join("\n"),
          }],
        };
      } catch (e: unknown) {
        const durationMs = Date.now() - start;
        const err = e as { stdout?: string; stderr?: string; killed?: boolean; signal?: string };

        if (err.killed) {
          recordCall("run_tests", durationMs, true);
          recordTestRun(project_path, "timeout", 0, 0, durationMs, `Timed out after ${timeout_seconds}s`);
          log("warn", "tool:run_tests:timeout", { tool: "run_tests", durationMs });
          return {
            content: [{ type: "text" as const, text: `## Test Results\n**Status:** ⏱ TIMEOUT\nTests exceeded ${timeout_seconds}s. Try a longer timeout or run a subset.` }],
            isError: true as const,
          };
        }

        const output = ((err.stdout ?? "") + (err.stderr ?? "")).trim();
        const passing = output.match(/(\d+) passing/)?.[1] ?? "0";
        const failing = output.match(/(\d+) failing/)?.[1] ?? "?";

        recordCall("run_tests", durationMs, true);
        recordTestRun(project_path, "fail", parseInt(passing) || 0, parseInt(failing) || 0, durationMs, `${passing} passing, ${failing} failing`);
        log("error", "tool:run_tests:fail", { tool: "run_tests", durationMs });

        return {
          content: [{
            type: "text" as const,
            text: [
              "## Test Results",
              `**Status:** ❌ FAIL`,
              `**Duration:** ${durationMs}ms`,
              `**Summary:** ${passing} passing, ${failing} failing`,
              "",
              "```",
              output.slice(-3000),
              "```",
              "",
              "> **Failure flow:** Use `read_logs` to check recent errors, then `explain_failure` to diagnose root cause.",
            ].join("\n"),
          }],
          isError: true as const,
        };
      }
    }
  );
}
