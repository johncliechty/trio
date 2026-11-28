# 0165 - `claude` CLI `--permission-mode plan --allowedTools ""` Still Enabled Built-In `Read/Glob/Grep` & MCP `ToolSearch` Without `--tools=`
id: 0165-claude-plan-mode-allowedtools-empty-did-not-disable-builtin-tools
skill: foreman
situation: Running zero-tool `claude-fable-5-2` adversarial review seats via Trio's `defaultRunClaude` (`repairOnly: true, allowedTools: ''`) caused both seats to execute 51–55 `Read`/`Grep` tool calls across 35,000-line files and hit wall-clock / `--max-turns` limits instead of evaluating the supplied inline diff in one turn.
context: `C:\dev\trio\drivers\claude.mjs:358` and `C:\dev\trio\drivers\test\fable-5-2-policy.test.mjs`.
observation: Under `--permission-mode plan`, `claude` CLI automatically permits read-only built-in tools (`Read`, `Glob`, `Grep`) even when `--allowedTools ""` is set; moreover, passing two separate argv tokens `['--tools', '']` on Windows `CreateProcess` without `--strict-mcp-config` still allowed MCP `ToolSearch` turns. Passing the single-token flag `'--tools='` disables built-in tools cleanly (`tools: 0`), cutting zero-tool `claude-fable-5-2` review turns from >8 minutes (5.2M cache-read tokens) to ~4.5 minutes (1 turn, 0 tools).
outcome: worked - appended `'--tools='` in `trio/drivers/claude.mjs` whenever `repairOnly || allowedTools === ''` and locked regression coverage in `fable-5-2-policy.test.mjs` (`8/8` passing).
provenance: genuine-execution - live 4-seat `claude-fable-5-2` Anvil v5 adversarial audit (`2026-11-21T06:28-07:00`).
