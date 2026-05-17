import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import fs from "fs";
import path from "path";

const PROJECT_ROOT = process.env.PROJECT_ROOT ?? process.cwd();

export function registerFileResources(server: McpServer): void {
  // Static resource: project README — gives Claude overview before any tool calls
  server.resource(
    "project-readme",
    "file://project/README.md",
    { description: "Project README — overview, architecture, setup. Read before running tools." },
    async (uri) => {
      const readmePath = path.join(PROJECT_ROOT, "README.md");
      const text = fs.existsSync(readmePath)
        ? fs.readFileSync(readmePath, "utf8")
        : `_No README.md found at PROJECT_ROOT: ${PROJECT_ROOT}_`;
      return { contents: [{ uri: uri.href, mimeType: "text/plain", text }] };
    }
  );

  // Dynamic resource: any source file by path — used for code context before analysis
  server.resource(
    "source-file",
    new ResourceTemplate("file://src/{path}", { list: undefined }),
    { description: "Read any source file in the project. Use for context before explaining failures. e.g. file://src/index.ts" },
    async (uri, { path: filePath }) => {
      // Prevent path traversal — resolved path must stay inside PROJECT_ROOT
      const resolved = path.resolve(PROJECT_ROOT, String(filePath));
      if (!resolved.startsWith(path.resolve(PROJECT_ROOT))) {
        return { contents: [{ uri: uri.href, mimeType: "text/plain", text: "Error: Path traversal not allowed" }] };
      }
      if (!fs.existsSync(resolved)) {
        return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `File not found: ${filePath}` }] };
      }
      const stat = fs.statSync(resolved);
      if (stat.size > 100_000) {
        return {
          contents: [{
            uri: uri.href,
            mimeType: "text/plain",
            text: `File too large (${(stat.size / 1024).toFixed(1)}KB). Read a specific section instead.`,
          }],
        };
      }
      return { contents: [{ uri: uri.href, mimeType: "text/plain", text: fs.readFileSync(resolved, "utf8") }] };
    }
  );
}
