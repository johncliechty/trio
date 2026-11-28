# 0154 - `host-ipc.mjs` Undefined `opts.timeoutMs` Clobbers Configured `options.timeoutMs`
id: 0154-host-ipc-undefined-timeoutms-clobbers-options-timeoutms
skill: foreman
situation: Driving 5-wave Foreman build (`runProject` + `makeHostIpcAgentSeam({ timeoutMs: 60 * 60 * 1000 })`) on `2026-11-20-anchor-refinements-and-anvil-v5`.
context: `C:\dev\trio\drivers\host-ipc.mjs` (`makeHostIpcAgentSeam` lines 271-279).
observation: `makeHostIpcAgentSeam` builds `callOpts` with `timeoutMs: opts.timeoutMs` instead of `opts.timeoutMs ?? options.timeoutMs`. When `makeForemanDriver` invokes `agent(prompt, { label, role })` with `opts.timeoutMs === undefined`, `{ ...options, ...callOpts }` overwrites `options.timeoutMs` (`3600000ms`) with `undefined`, reverting `defaultRunHostIpc`'s default parameter to `DEFAULT_HOST_IPC_TIMEOUT_MS` (`1800000ms` = 30m) and rotating the active `req-<id>.json` file mid-wave.
outcome: friction - detected on 10-minute status check and rebound the live Wave 1 executor dynamically via `glob('req-*.json')`; pass explicit `timeoutMs` in `opts` on `hostIpcAgent` calls (or `opts.timeoutMs ?? options.timeoutMs` in `host-ipc.mjs`).
provenance: genuine-execution - `task-338` (`2026-11-20T13:47:50-07:00`).
