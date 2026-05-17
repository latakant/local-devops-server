import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerCommitPrompt(server: McpServer): void {
  server.prompt(
    "generate_commit_message",
    "Generate a conventional commit message from a git diff. Enforces: correct type, imperative subject, 72-char limit, body only when the WHY is non-obvious.",
    {
      diff: z.string().describe("Output of git diff or git diff --staged"),
      context: z.string().optional().describe("Optional: what this change is for (ticket number, issue, feature name)"),
    },
    async ({ diff, context }) => ({
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            "Generate a conventional commit message for the following diff.",
            "",
            "## DIFF",
            "```",
            diff,
            "```",
            "",
            ...(context ? [`## CONTEXT\n${context}\n`] : []),
            "---",
            "",
            "## FORMAT",
            "<type>(<scope>): <subject>",
            "",
            "<body — only if the WHY is not obvious from the diff>",
            "",
            "<footer — only for breaking changes>",
            "",
            "## TYPES",
            "feat     — new feature visible to users",
            "fix      — bug fix",
            "refactor — code change, no behavior change",
            "test     — adding or fixing tests",
            "docs     — documentation only",
            "chore    — tooling, deps, config",
            "perf     — performance improvement",
            "ci       — CI/CD changes",
            "",
            "## RULES",
            "- Subject: imperative mood ('add', 'fix', 'remove' — NOT 'added', 'fixes', 'removes')",
            "- Subject: max 72 characters, no period at end",
            "- Scope: the module or area changed (omit if unclear or multi-area)",
            "- Body: explain WHY, not WHAT. Omit if the subject is self-explanatory.",
            "- Breaking change footer: 'BREAKING CHANGE: <description>'",
            "",
            "## OUTPUT",
            "Return ONLY the commit message. No explanation. No alternatives. No markdown wrapping.",
          ].join("\n"),
        },
      }],
    })
  );
}
