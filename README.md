# local-devops-server

**Problem:** Developers constantly context-switch between terminal, logs, and code during a debug session. Every tool is separate. Claude can't see any of it.

**Solution:** This MCP server gives Claude direct operational access to your dev environment — test runner, git state, logs, env vars, and source files — as a single connected context surface.

Claude can now answer: _"Why is this test failing?"_ by reading logs, checking git state, reading the failing source file, and explaining the root cause — all in one turn.

---

## Demo

> **"Why is my deployment failing?"**

Claude's flow:
1. `env_check` — verifies all required env vars are present
2. `read_logs` — tails the deployment log for errors
3. `run_tests` — runs the test suite to confirm the code state
4. `explain_failure` prompt — forces causal reasoning: observation → changes → root cause → fix

No terminal switching. No copy-pasting logs. One question, one answer.

---

## Install

```bash
git clone https://github.com/latakant/local-devops-server
cd local-devops-server
npm install && npm run build
```

Wire to Claude Desktop (`%APPDATA%\Claude\claude_desktop_config.json` on Windows):

```json
{
  "mcpServers": {
    "devops": {
      "command": "node",
      "args": ["C:/absolute/path/to/local-devops-server/dist/index.js"],
      "env": {
        "PROJECT_ROOT": "C:/your/project",
        "LOG_DIR": "C:/your/project/logs"
      }
    }
  }
}
```

---

## Tools (what Claude can do)

| Tool | What it does |
|------|-------------|
| `run_tests` | Run test suite, return structured pass/fail + raw output |
| `git_status` | Branch, staged/unstaged changes, recent commits |
| `read_logs` | Tail log files by service name with optional keyword filter |
| `env_check` | Verify env var presence — never reveals values |

## Resources (what Claude reads for context)

| Resource | What it provides |
|----------|-----------------|
| `file://project/README.md` | Project overview before any tool call |
| `file://src/{path}` | Any source file (path traversal blocked) |
| `db://test-results/{date}` | Historical test run results (YYYY-MM-DD) |
| `mcp://devops/metrics` | Live tool call metrics for this session |

## Prompts (how Claude reasons)

| Prompt | What it constrains |
|--------|--------------------|
| `explain_failure` | Forces: observation → recent changes → causal chain → root cause → fix. Prohibits jumping to solutions. |
| `generate_commit_message` | Enforces conventional commit format, imperative mood, 72-char limit |
| `release_notes` | Groups by user impact, not by commit. Omits internal churn. |

---

## Example Prompts

**1. Diagnose a test failure:**
> "Tests are failing. Run them, check what changed in git, then explain what broke and why."

**2. Commit staged changes:**
> "Look at my staged changes with git_status and generate a conventional commit message."

**3. Pre-deploy check:**
> "Before I deploy, verify that DATABASE_URL, API_KEY, and JWT_SECRET are all set."

---

## Architecture

```
User Question
     ↓
Prompt Constraint (explain_failure: enforces reasoning path)
     ↓
Resource Load (file://src/failing-module.ts: source context)
     ↓
Tool Execution (run_tests → read_logs → env_check)
     ↓
Structured Response (root cause + one-line fix)
```

Each primitive has a distinct role:
- **Tool** = Claude *does* something (runs a command, reads a file)
- **Resource** = Claude *knows* something (source context, history)
- **Prompt** = Claude *thinks* in a specific way (causal chain, not vibes)

---

## Observability

Every tool call writes a structured JSON log entry to `logs/devops-mcp.log`:

```json
{"ts":"2026-05-17T10:23:01.000Z","level":"info","event":"tool:run_tests:ok","tool":"run_tests","durationMs":1823}
```

Live session metrics are available via the `mcp://devops/metrics` resource.

---

## Stack

- MCP TypeScript SDK `^1.12.0`
- better-sqlite3 (test result history)
- Zod (input validation on all tools)
- stdio transport (local — no network exposure)
