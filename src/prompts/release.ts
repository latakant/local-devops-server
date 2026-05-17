import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerReleasePrompt(server: McpServer): void {
  server.prompt(
    "release_notes",
    "Generate user-facing release notes from git log output. Groups by user impact, not by commit. Omits internal commits from user-facing sections.",
    {
      git_log: z.string().describe("Output of: git log <from>..<to> --oneline (or full log)"),
      version: z.string().describe("The version being released (e.g. v1.2.0)"),
      from_ref: z.string().optional().describe("Starting ref (e.g. v1.1.0) — for context only"),
    },
    async ({ git_log, version, from_ref }) => ({
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            `Generate release notes for **${version}**${from_ref ? ` (changes since ${from_ref})` : ""}.`,
            "",
            "## GIT LOG",
            "```",
            git_log,
            "```",
            "",
            "---",
            "",
            "## OUTPUT STRUCTURE",
            "",
            "Use exactly these sections, in this order.",
            "Omit any section that has no entries.",
            "",
            "### Breaking Changes",
            "Only if any public API, config format, or behavior changed incompatibly.",
            "Format: what breaks, and what the user must do to upgrade.",
            "",
            "### New Features",
            "User-facing additions. Write from the user's perspective: 'You can now X'.",
            "No implementation details.",
            "",
            "### Fixes",
            "User-impacting bug fixes only. Format: 'Fixed X where Y happened'.",
            "Omit internal or test-only fixes.",
            "",
            "### Internal",
            "Refactors, dependency updates, CI/CD, test changes.",
            "One line each. Users generally skip this section.",
            "",
            "---",
            "",
            "## RULES",
            "- Group commits by impact, not by commit hash or date",
            "- Do not list individual commits — synthesize them into user-readable statements",
            "- Do not include commit hashes in the output",
            "- If a commit message is unclear, infer the user impact from the words used",
            "- chore/refactor/test commits belong in Internal, not Features or Fixes",
          ].join("\n"),
        },
      }],
    })
  );
}
