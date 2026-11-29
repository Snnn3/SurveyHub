# Issue #64 — Sprint 2 candidate verification

**Run dates:** 28–29 Nov 2026 (Asia/Bangkok)

**Historical initial staging candidate:** `12ce28b7e933f87f56bf2b743846ba363f549f03` (outputs in [`docs/evidence/issue-64/`](../../evidence/issue-64/))

**Historical post-sync preflight candidate:** `0418fa0f733819e09e5636ae7bad52f4eae6cbda` (local merge of `main` `48a38fd` and `sprint-2-staging`; outputs in [`main-sync/`](../../evidence/issue-64/main-sync/))

**Post-PR #96 `sprint-2-staging` merge:** `5fd7df71ac59ad30293a4fc9e87148a9e8d41c15` (PR #96 merged; full post-merge staging run recorded in [Issue #64 post-merge verification comment](https://github.com/Snnn3/SurveyHub/issues/64#issuecomment-7244249148) and [Release PR #97](https://github.com/Snnn3/SurveyHub/pull/97))

**Current PR #97 change-request fix branch:** `fix/64-rollback-safe-claim-scrub` branched from `5fd7df71ac59ad30293a4fc9e87148a9e8d41c15` (outputs in [`rollback-fix/`](../../evidence/issue-64/rollback-fix/))

**Evidence directory:** [`docs/evidence/issue-64/`](../../evidence/issue-64/)

PR #88 (F-06 showcase seed) was included in the initial staging candidate (`12ce28b`). PR #96 then synced latest `main` (`48a38fd`, including Lab 6/7 changes) into `sprint-2-staging` at `5fd7df71ac59ad30293a4fc9e87148a9e8d41c15`, preserving both Sprint 2 and Lab 7 contracts. During teammate review of Release PR #97, two change requests were raised: (1) preserve image/traffic-only rollback compatibility with `main` (`48a38fd`) across the `response_claims.created_at` privacy migration, and (2) reconcile this versioned verification record with the merged PR #96 state and link current evidence logs. The fix branch replaces the unmerged column-drop migration with expand-and-contract Phase 1 (`20261126160000_scrub_response_claim_timestamp`, scrubbing existing and future `created_at` values to constant epoch `1970-01-01 00:00:00` via default + `BEFORE INSERT OR UPDATE` trigger while deferring the physical column drop to Sprint 3) and reruns the full release check suite.

## Environment and database isolation

- Windows; Node.js `v24.14.1`; npm `11.19.1`; Playwright `1.65.1`.
- Docker Engine `29.8.0`; PostgreSQL `16.15` (`postgres:16-alpine`).
- All verification runs used temporary local PostgreSQL containers and only the `surveyhub_test` database (`127.0.0.1:54519` for the historical `12ce28b` / `0418fa0` runs; `127.0.0.1:54520` for the `rollback-fix` run). The existing Compose `surveyhub` database was never used by Jest or Playwright. Temporary containers were removed after each run.

## Historical candidate results (`rollback-fix` on `fix/64-rollback-safe-claim-scrub`)

| Check | Result | Recorded output |
|---|---|---|
| `npm run db:migrate:deploy` with `DATABASE_URL` set to local `surveyhub_test` | **PASS** — both migrations applied on `8c7b77c` (`20261106072026_init_baseline`, `20261126160000_scrub_response_claim_timestamp` with trigger-before-backfill ordering) | [`migration.txt`](../../evidence/issue-64/rollback-fix/migration.txt) |
| `npm test --prefix server -- tests/f05-anonymous-mode.test.ts` (focused `8c7b77c` rerun) | **PASS** — 1 suite, 5 tests (`STS-F05-01`–`STS-F05-08` on final `8c7b77c` migration ordering) | [`f05-focused-8c7b77c.txt`](../../evidence/issue-64/rollback-fix/f05-focused-8c7b77c.txt) |
| `npm run typecheck` | **PASS** — server and client (`04690ac`; no TypeScript changes since) | [`typecheck.txt`](../../evidence/issue-64/rollback-fix/typecheck.txt) |
| `npm test` | **PASS** — 17 suites, 138 tests (`04690ac` full run; `f05-anonymous-mode.test.ts` re-verified on `8c7b77c` above) | [`npm-test.txt`](../../evidence/issue-64/rollback-fix/npm-test.txt) |
| `npm run test:components --prefix client` | **PASS** — 9 tests | [`client-components.txt`](../../evidence/issue-64/rollback-fix/client-components.txt) |
| `npm run build` | **PASS** — client and server production builds | [`build.txt`](../../evidence/issue-64/rollback-fix/build.txt) |
| `npm run test:e2e` | **PASS** — 8 browser tests, including Sprint 1, Sprint 2, and Lab 7 | [`e2e.txt`](../../evidence/issue-64/rollback-fix/e2e.txt) |
| `docker compose build app` | **PASS** — image manifest list `sha256:b369eeb2693f6cfb7db44999205c8a48e236ffa373e8508d9793efc372cc06a3` | [`docker-compose-build.txt`](../../evidence/issue-64/rollback-fix/docker-compose-build.txt) |
| README deployment safety checks | **PASS** — Git Bash syntax and safety tests; Python unit tests (2) | [`deploy-safety.txt`](../../evidence/issue-64/rollback-fix/deploy-safety.txt), [`python-unittest.txt`](../../evidence/issue-64/rollback-fix/python-unittest.txt) |

### Rollback safety verification

- `20261126160000_scrub_response_claim_timestamp` keeps the physical `response_claims.created_at` column (`TIMESTAMP(3) NOT NULL`) present during Sprint 2 while backfilling all existing rows to `1970-01-01 00:00:00`, setting the column default to `1970-01-01 00:00:00`, and enforcing `NEW.created_at := TIMESTAMP '1970-01-01 00:00:00'` in a `BEFORE INSERT OR UPDATE` trigger.
- `server/tests/f05-anonymous-mode.test.ts` (`STS-F05-08`) proves that: (1) existing claims are preserved and scrubbed, (2) Sprint 2 inserts omitting `created_at` succeed with constant epoch, (3) rolled-back `main` (`48a38fd`) inserts supplying `created_at` and reading it back via `RETURNING` succeed with constant epoch (zero timing leak), and (4) `UPDATE` attempts cannot reintroduce a real timestamp.
- Image/traffic-only rollback to `main` (`48a38fd`) requires no database migration rollback, satisfying `AGENTS.md` and Issue #64.

### Historical evidence retained

- **Initial staging (`12ce28b`):** 17 suites / 131 tests, 7 E2E tests, client components, typecheck, build, migrations, Docker build, and offline deploy safety passed. Outputs in [`docs/evidence/issue-64/`](../../evidence/issue-64/).
- **Post-sync preflight (`0418fa0`):** 17 suites / 138 tests, 8 E2E tests, client components, typecheck, build, migrations, Docker build (`sha256:e42ef3cb1542188ebab52ff1b4f5b08209d2866cab7a5ad741fbcbf119dbe085`), and offline deploy safety passed. Outputs in [`main-sync/`](../../evidence/issue-64/main-sync/).
- **Post-PR #96 merge (`5fd7df71`):** PR #96 merged the synced branch into `sprint-2-staging`; full post-merge checks passed as recorded in [Issue #64 comment #7244249148](https://github.com/Snnn3/SurveyHub/issues/64#issuecomment-7244249148) and [Release PR #97](https://github.com/Snnn3/SurveyHub/pull/97) before PR #97 review requested the rollback-safe migration and this reconciled record.

### Non-blocking environment notes

- Prisma emits a non-blocking warning that `package.json#prisma` is deprecated ahead of Prisma 7.
- Windows Store `bash`/`python3` launcher aliases are access-denied on this host, so installed Git Bash (`C:\Program Files\Git\bin\bash.exe`) and Python (`C:\Python314\python.exe`) were used; all equivalent checks passed.
- `docker compose build app` built the candidate image without recreating the already-running app container. Test database cleanup is recorded in [`test-db-cleanup.txt`](../../evidence/issue-64/test-db-cleanup.txt), [`main-sync/test-db-cleanup.txt`](../../evidence/issue-64/main-sync/test-db-cleanup.txt), and [`rollback-fix/test-db-cleanup.txt`](../../evidence/issue-64/rollback-fix/test-db-cleanup.txt).

## Cross-feature regression coverage

| Journey | Evidence and result |
|---|---|
| Identified and anonymous responses | Sprint 1 E2E submits an identified response and reloads its receipt. `response-submission-sprint2.integration.test.ts` verifies a real anonymous submission, null respondent link, duplicate rejection and metadata-only receipt. `f05-anonymous-mode.test.ts` verifies mode config, privacy, and rollback-safe `created_at` scrubbing (`STS-F05-08`). The F-05 E2E verifies owner publish, real respondent submission, metadata-only receipt retrieval and reload. |
| Seven expanded question types | `f06-question-types.spec.ts` creates, edits, reloads and submits all seven Sprint 2 types together with the Sprint 1 types. The atomic submission integration tests verify persisted typed values. |
| Eligibility and scheduled close | F-07 API/database suites verify allowlist acceptance and rejection, exact close-time boundaries, and unchanged data on rejected submissions. The Playwright policy journey verifies settings persistence, timezone conversion, access denial and the manually closed read-only state. |
| Owner summaries and CSV | Summary/export integration suites check aggregates, identified and anonymous export privacy, authorization and unchanged stored rows. Sprint 1 E2E downloads and checks an identified CSV and verifies the persisted owner summary. |
| Roles, ownership and private data | `security-matrix.test.ts`, F-05/F-07 integration suites, and Playwright policy/receipt journeys verify denial paths and no private response, policy or survey data disclosure. |
| Persistence and Sprint 1 continuity | F-06 draft reload and Sprint 1 response receipt reload passed in Playwright; Sprint 1 owner publish/respond/summary/CSV and duplicate/cross-receipt/revoked-token E2E cases both passed. |
| Lab 7 published-metadata behavior from latest main | Jest `STS-LAB7-01` through `STS-LAB7-05` and Playwright `STS-LAB7-06` passed, covering owner-only metadata edits, state/field validation, close races, and respondent reload. |

The historical rollback-fix candidate passed all eight Playwright cases and all 17 Jest suites (138 tests). This count belongs to that recorded run. The PR #108 D2 evidence-capture journeys are opt-in and are not part of the default CI E2E count; their results must be recorded separately when run with `D2_EVIDENCE_DIR` set.

## Release gates still pending

- Merge this reviewed fix PR (`fix/64-rollback-safe-claim-scrub`) into `sprint-2-staging`.
- Return Release PR #97 (`sprint-2-staging` → `main`) to teammate review and obtain teammate approval with required checks passing.
- After approval and merge of Release PR #97, create tag `v0.2.0-sprint2` on the accepted `main` commit and deploy through the existing `Deploy SurveyHub` workflow.
- Run post-deployment smoke checks and record the deployed SHA, tag, Artifact Registry digest, Cloud Run revision, traffic, deployment URL, and Actions run in release evidence (assigned team resources and Secret Manager only).
