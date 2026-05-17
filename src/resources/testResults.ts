import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getTestRunsByDate } from "../db.js";

export function registerTestResultResources(server: McpServer): void {
  server.resource(
    "test-results",
    new ResourceTemplate("db://test-results/{date}", { list: undefined }),
    { description: "Historical test run results for a specific date (YYYY-MM-DD). Use to compare today's failures against recent baseline." },
    async (uri, { date }) => {
      const text = getTestRunsByDate(String(date));
      return { contents: [{ uri: uri.href, mimeType: "text/plain", text }] };
    }
  );
}
