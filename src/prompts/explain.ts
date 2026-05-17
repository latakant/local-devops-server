import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerExplainPrompt(server: McpServer): void {
  server.prompt(
    "explain_failure",
    "Structured failure analysis prompt. Forces a causal reasoning path — observation → changes → causal chain → root cause → fix. Prevents jumping to solutions before root cause is identified.",
    {
      test_output: z.string().describe("Raw test output from run_tests"),
      recent_changes: z.string().optional().describe("git_status output showing what changed (optional but strongly recommended)"),
    },
    async ({ test_output, recent_changes }) => ({
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: [
            "You are analyzing a test failure. Follow this reasoning path in sequence.",
            "Do not skip steps. Do not jump to the fix before completing the analysis.",
            "",
            "---",
            "",
            "## TEST OUTPUT",
            "```",
            test_output,
            "```",
            "",
            ...(recent_changes ? [
              "## RECENT CHANGES",
              "```",
              recent_changes,
              "```",
              "",
            ] : []),
            "---",
            "",
            "## REQUIRED REASONING PATH",
            "",
            "### STEP 1 — OBSERVATION (required)",
            "State exactly what the test expected vs what it received.",
            "Be precise. Do not interpret yet — only report what the output says.",
            "",
            "### STEP 2 — RECENT CHANGES (required)",
            "What changed before this failure?",
            recent_changes
              ? "Use the git status above. List each changed file and what kind of change it is."
              : "No git status provided. State this gap explicitly — it limits diagnosis confidence.",
            "",
            "### STEP 3 — CAUSAL CHAIN (required)",
            "Starting from the failing assertion, trace backwards:",
            "  assertion failed → function returned wrong value → because X → because Y",
            "Map the chain. Do not stop at the first symptom.",
            "",
            "### STEP 4 — ROOT CAUSE (required)",
            "One sentence: the specific condition that caused the failure.",
            "If you are uncertain, write: 'Probable root cause: X (confidence: low/medium/high)'",
            "Do not write a vague statement like 'there may be an issue with...'",
            "",
            "### STEP 5 — FIX (only after steps 1–4 are complete)",
            "State ONE specific change that addresses the root cause.",
            "If the fix requires more than one change, your causal chain is incomplete — revisit Step 3.",
            "",
            "---",
            "",
            "PROHIBITED: Suggesting a fix before completing Steps 1–4.",
            "PROHIBITED: Vague statements like 'something seems wrong' or 'there might be an issue'.",
            "PROHIBITED: Listing multiple possible root causes without identifying the most likely one.",
          ].join("\n"),
        },
      }],
    })
  );
}
