# 0171 - Eager `<img src>` Preloads Behind Feature-Flagged DOM Nodes Raced Playwright `browser.close()` During Legacy Gate
id: 0171-wave3-eager-v6-icon-preload-playwright-close-race
skill: foreman
situation: Wave 3 `iter 0` orchestrator gate (`wave-3-gate.json`) passed `110/111` tests (`17/17` Wave-3 replication/Ramanujan tests green) while legacy `test_w3_anvil_guided_ui_switcher_2026_11_22.py::test_w3_l3_look_verdict` failed once with Playwright `Route.abort: Target page, context or browser has been closed` inside `ft.py look`.
context: `steward_cockpit/static/anvil.html`, `steward_cockpit/anvil_session.py`, and Foreman's `TESTS ARE FROZEN` fix-loop contract (`fix:w3.1`).
observation: HTML `<img src="/vendor/brand/*.jpg">` elements inside `display: none` feature-flagged v6 sections still trigger eager Chromium image fetches (`~2.8 MB` across 5 brand icons) even when `anvilV6Enabled === false`, keeping in-flight requests open across `ft.py look`'s `browser.close()` teardown. Replacing eager `src` with `data-v6-src` hydrated only when `anvilV6Enabled === true`, gating v6 fetches behind `anvilV6Enabled`, and pre-warming `_load_anvil_v4_modules()` eliminated the race with zero test-file edits (`3/3` consecutive `test_w3_l3_look_verdict` runs green, cold `v4_state` `< 5 ms`).
outcome: worked - `fix:w3.1` preserved `TESTS ARE FROZEN`, settled cold `v4_state` in `< 5 ms`, and passed `test_w3_l3_look_verdict` `3/3` back-to-back.
provenance: genuine-execution - `task-3388` (`2026-11-24T00:36:01Z`).
