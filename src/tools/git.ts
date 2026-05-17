import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { exec } from "child_process";
import { promisify } from "util";
import { recordCall } from "../metrics.js";
import { log } from "../logger.js";

const execAsync = promisify(exec);

async function git(cmd: string, cwd: string): Promise<string> {
  const { stdout } = await execAsync(`git ${cmd}`, { cwd });
  return stdout.trim();
}

export function registerGitTools(server: McpServer): void {
  server.tool(
    "git_status",
    "Show the current git state: active branch, staged/unstaged changes, and recent commits. Does not expose file contents — use the file://src/{path} resource for that.",
    {
      project_path: z
        .string()
        .default(".")
        .describe("Absolute or relative path to the git repository"),
      commit_count: z
        .number()
        .int()
        .min(1)
        .max(20)
        .default(5)
        .describe("Number of recent commits to include (1–20)"),
    },
    async ({ project_path, commit_count }) => {
      const start = Date.now();
      log("info", "tool:git_status", { tool: "git_status" });

      try {
        const [branch, status, commitLog, diffStat] = await Promise.all([
          git("rev-parse --abbrev-ref HEAD", project_path),
          git("status --short", project_path),
          git(`log --oneline -${commit_count}`, project_path),
          git("diff --stat HEAD", project_path).catch(() => ""),
        ]);

        const durationMs = Date.now() - start;
        recordCall("git_status", durationMs, false);
        log("info", "tool:git_status:ok", { tool: "git_status", durationMs });

        const staged = status.split("\n").filter(l => /^[MADRCU]/.test(l)).length;
        const unstaged = status.split("\n").filter(l => /^ [MD]/.test(l)).length;
        const untracked = status.split("\n").filter(l => l.startsWith("??")).length;

        const parts = [
          `## Git Status — ${branch}`,
          `**Branch:** \`${branch}\``,
          `**Changes:** ${staged} staged · ${unstaged} unstaged · ${untracked} untracked`,
        ];

        if (status) {
          parts.push(`\n\`\`\`\n${status}\n\`\`\``);
        } else {
          parts.push("\n_Working tree clean_");
        }

        if (diffStat) {
          parts.push(`\n**Diff summary:**\n\`\`\`\n${diffStat}\n\`\`\``);
        }

        parts.push(`\n**Recent commits:**\n\`\`\`\n${commitLog}\n\`\`\``);

        return { content: [{ type: "text" as const, text: parts.join("\n") }] };
      } catch (e) {
        const durationMs = Date.now() - start;
        recordCall("git_status", durationMs, true);
        log("error", "tool:git_status:fail", { tool: "git_status", durationMs, error: String(e) });
        return {
          content: [{ type: "text" as const, text: `Error: ${e instanceof Error ? e.message : String(e)}` }],
          isError: true as const,
        };
      }
    }
  );
}
