# Issue #104 — Sprint 3 / Final Candidate Staging Verification

**Run date:** 5 Dec 2026 (Asia/Bangkok)

**Verified `sprint-3-staging` candidate SHA:** `6fe1bbd094cc78a74252260d9980d07737350266`

**Current `main` baseline:** `e4cb67fb048ce355bf3173fa1e1a02d5c744171b` (`sprint-3-staging` is cleanly ahead of `main` with 0 missing `main` commits)

**Evidence directory:** [`docs/evidence/issue-104/`](../../evidence/issue-104/)

## Merged Sprint 3 Feature & Hardening PR Chain

All Sprint 3 dependencies were reviewed by teammates and merged into `sprint-3-staging` (no direct feature merges to `main`):

- **PR #110** (Issue #99 — F-08 owner JSON export) — merged at `ef51192`
- **PR #111** (Issue #100 — F-08 identified response browser API & UI) — merged at `93334ec`
- **PR #112** (Issue #101 — F-08 type-aware summary charts & export controls) — merged at `6b5d5cc`
- **PR #113** (Issue #102 — post-Sprint-1 security matrix & F-08 E2E journeys) — merged at `97c6d5b`
- **PR #114** (Issue #103 — versioned independent UAT plan & defect/debt register v1.2) — merged at `6fe1bbd`
- **PR #115** (Issue #104 — Sprint 3 staging verification record on `6fe1bbd`) — merged at `ec512ef`
- **PR #117** (Issue #104 — release review fixes: path redaction, shared export aggregation, CI trigger) — merged at `1d9ea7e`
- **PR #119** (Issue #118 — independent UAT tester packet) — merged at `d59bf96`
- **PR #121** (Issue #120 — no-traffic candidate redeploy path for `UAT-S3-02`) — merged at `6a7b20c`
- **PR #122** (Issue #104/#106 — Sprint 3 final delivery evidence package & `Deliverable_3_draft.pdf`) — merged at `ae308fd`

## Environment and Database Isolation

- Windows host; Node.js/npm, Playwright, and Docker Engine were used. Exact runtime-version command output was not preserved in the committed artifacts.
- The migration check ran against an isolated temporary PostgreSQL cluster (`surveyhub_test` on `127.0.0.1:54524`). Its transcript records this endpoint, and the cleanup transcript records shutdown/removal ([`test-db-cleanup.txt`](../../evidence/issue-104/test-db-cleanup.txt)). The Jest and E2E transcripts show `.env` loading but do not record their database target, so these artifacts do not independently establish that those suites used the same isolated cluster. The PostgreSQL server version was not captured.

## Staging Verification Results (`6fe1bbd094cc78a74252260d9980d07737350266`)

| Check | Result | Recorded output |
|---|---|---|
| `npm run db:migrate:deploy` (`surveyhub_test`) | **PASS** — both migrations applied (`20261106072026_init_baseline`, `20261126160000_scrub_response_claim_timestamp`) | [`migration.txt`](../../evidence/issue-104/migration.txt) |
| `npm run typecheck` | **PASS** — server and client (`tsc --noEmit`) | [`typecheck.txt`](../../evidence/issue-104/typecheck.txt) |
| `npm run test:components --prefix client` | **PASS** — 20 passed, 0 failed | [`client-components.txt`](../../evidence/issue-104/client-components.txt) |
| `npm test` | **PASS** — 18 suites, 144 tests passed (0 failed, 0 skipped; includes 21-route Sprint 1–3 security matrix) | [`npm-test.txt`](../../evidence/issue-104/npm-test.txt) |
| `npm run build` | **PASS** — client (Vite) and server (`prisma generate && tsc`) | [`build.txt`](../../evidence/issue-104/build.txt) |
| `npm run test:e2e` | **PASS** — 10 passed, 4 opt-in D2 demo specs skipped by default (includes F-05, F-06, F-07, F-08 normal & rejection, Sprint 1, and Lab 7) | [`e2e.txt`](../../evidence/issue-104/e2e.txt) |
| `bash -n deploy/*.sh && bash deploy/tests/test_deploy_safety.sh`; `python -m unittest discover -s deploy/tests -v` | **PASS** — bash syntax + `PASS deploy safety tests`; Python unittest 2/2 `OK` | [`deploy-safety.txt`](../../evidence/issue-104/deploy-safety.txt), [`python-unittest.txt`](../../evidence/issue-104/python-unittest.txt) |
| `docker compose build app` | **PASS** — image manifest list `sha256:a86136d4afc8e6823ba725ef26991cb0cf77dc4350e45b9c23af02175425c0ee` | [`docker-compose-build.txt`](../../evidence/issue-104/docker-compose-build.txt) |

### Disclosed Warnings & Limitations

- Prisma emits a non-blocking warning that `package.json#prisma` is deprecated ahead of Prisma 7.
- The component-test transcript emits React Router `useLayoutEffect does nothing on the server` warnings while rendering components for tests; all 20 component checks passed.
- Windows Store `bash`/`python3` launcher aliases are access-denied on this host; installed Git Bash (`C:\Program Files\Git\bin\bash.exe`) and Python (`C:\Python314\python.exe`) executed the equivalent deploy safety checks.
- Four opt-in `e2e/d2-demo-evidence.spec.ts` screenshot capture cases are skipped by default during standard `npm run test:e2e`; all 10 required regression specs passed.

## Release Gates & Sequencing (Reconciled 13 Dec 2026)

Per Issue #104's sequencing clarification for Issue #103:

1. **Completed — staging verification review (AC1):** PR #115 (`feature/104-sprint3-release-verification` → `sprint-3-staging`) merged at `ec512ef1642cda1a5d4d026f09f015a551f7d724` (recording `6fe1bbd`), followed by reviewed PRs #117, #119, #121, and #122 through `sprint-3-staging` `ae308fd22780efc10f65e3ddd7f1feeac0451f65`.
2. **Completed — pre-release candidate UAT (#103):** TH-044 tested deployed candidate commit `d59bf963abea40a15b573be0d0fd675ce5e04a70` (`s7c512824-00023-hoj` → `s7c512824-uat-261212125051-14878` on 12 Dec 2026) and recorded **12 PASS, 0 FAIL, 0 BLOCKED, 0 SKIPPED** with **ACCEPT WITH RECORDED LIMITATIONS**. Issue #103 is closed. Candidate acceptance does not substitute for final-release deployment or durability evidence.
3. **Completed — defect disposition (AC5):** On 13 Dec 2026, TH-019 accepted both Minor findings (`TH044-F01` and `TH044-F02`) as documented limitations for this course submission; zero critical or major findings remain unaddressed.
4. **Completed — final release PR & tag (AC2):** Release PR #116 (`release/104-final-delivery` → `main`) was approved by `@YummieGG` and merged at `2fb799b605061ea2948ff6892d3fc4933280a94a`; immutable tag `v1.0.0-final` points to `2fb799b605061ea2948ff6892d3fc4933280a94a`.
5. **Completed — final deployment, smoke checks, and durable-data verification (AC3–AC4):**
   - Initial final deploy: [Deploy SurveyHub #49091334330](https://github.com/Snnn3/SurveyHub/actions/runs/49091334330) (`2026-12-13T09:41:14Z`), image `@sha256:297ec0678e24adcabe0adb9a460abe1d02e2ea908eeb9137cbc89dc99cd468c4`, migration `s7c512824-migrate-kdt89` (`--wait`), revision `s7c512824-00023-77j` (`100%` traffic), public URL `https://s7c512824-4d7hbszvwq-as.a.run.app`, smoke checks `PASS` (`GET /api/health` 200, `GET /` 200, unauth `GET /api/surveys` 401).
   - Final-release Cloud Run redeploy durability check (`NFR-DATA-01`): Created synthetic survey `"Final v1.0.0-final Durability Check 2026-12-13"` (`367c0cd0-432b-4fdb-b308-4ebf8261f6c5`) and response `6fb1e446-68bd-49b5-8e42-d845ed98fda7` (`2026-12-13T09:48:22.899Z`, answers `"Persisted"` / `"v1.0.0-final pre-redeploy record"`) on `s7c512824-00023-77j`; redeployed exact `2fb799b605061ea2948ff6892d3fc4933280a94a` via [Deploy SurveyHub #49094719172](https://github.com/Snnn3/SurveyHub/actions/runs/49094719172) (`2026-12-13T09:55:15Z`, image `@sha256:fd979e43914f76388d4335471053392f093d7813865ff5f1f7d1d87bba71e9c7`, migration `s7c512824-migrate-lmqvq`) to active revision **`s7c512824-00024-vdw`** (`100%` traffic, `SMOKE_TEST_RESULT: passed`); full page reload of `/surveys/367c0cd0-432b-4fdb-b308-4ebf8261f6c5/confirmation/6fb1e446-68bd-49b5-8e42-d845ed98fda7` returned HTTP `200` with identical persisted answers and timestamp. Issue #104 closed and moved to `Done`.
