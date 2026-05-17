import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTestTools } from "./tools/tests.js";
import { registerGitTools } from "./tools/git.js";
import { registerLogTools } from "./tools/logs.js";
import { registerEnvTools } from "./tools/env.js";
import { registerFileResources } from "./resources/files.js";
import { registerTestResultResources } from "./resources/testResults.js";
import { registerExplainPrompt } from "./prompts/explain.js";
import { registerCommitPrompt } from "./prompts/commit.js";
import { registerReleasePrompt } from "./prompts/release.js";
import { getMetrics } from "./metrics.js";
import { log } from "./logger.js";

const server = new McpServer({
  name: "local-devops-server",
  version: "1.0.0",
});

// ── Tools (Claude can execute) ──────────────────────────────────────────────
registerTestTools(server);
registerGitTools(server);
registerLogTools(server);
registerEnvTools(server);

// ── Resources (Claude reads for context) ────────────────────────────────────
registerFileResources(server);
registerTestResultResources(server);

// Metrics resource — live health data for this session
server.resource(
  "session-metrics",
  "mcp://devops/metrics",
  { description: "Live tool call metrics for this session: call counts, error rates, avg duration per tool." },
  async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "text/plain", text: getMetrics() }],
  })
);

// ── Prompts (Claude's reasoning constraints) ────────────────────────────────
registerExplainPrompt(server);
registerCommitPrompt(server);
registerReleasePrompt(server);

// ── Start ────────────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  log("info", "local-devops-server started on stdio");
}

main().catch((err) => {
  log("error", "fatal startup error", { error: String(err) });
  process.exit(1);
});
