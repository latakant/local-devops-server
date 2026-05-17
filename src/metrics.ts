interface ToolMetric {
  calls: number;
  errors: number;
  totalMs: number;
}

const store = new Map<string, ToolMetric>();

export function recordCall(tool: string, durationMs: number, isError: boolean): void {
  const m = store.get(tool) ?? { calls: 0, errors: 0, totalMs: 0 };
  m.calls++;
  m.totalMs += durationMs;
  if (isError) m.errors++;
  store.set(tool, m);
}

export function getMetrics(): string {
  if (store.size === 0) return "No tool calls recorded yet in this session.";
  const lines = [
    "## DevOps MCP — Tool Metrics (current session)",
    "",
    "| Tool | Calls | Errors | Avg (ms) |",
    "|------|-------|--------|----------|",
  ];
  for (const [tool, m] of store.entries()) {
    const avg = m.calls > 0 ? Math.round(m.totalMs / m.calls) : 0;
    lines.push(`| ${tool} | ${m.calls} | ${m.errors} | ${avg} |`);
  }
  return lines.join("\n");
}
