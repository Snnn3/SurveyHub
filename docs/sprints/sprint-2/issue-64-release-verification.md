# Issue #64 — Sprint 2 candidate verification

**Run dates:** 28–29 Nov 2026 (Asia/Bangkok)

**Initial staging candidate:** `12ce28b7e933f87f56bf2b743846ba363f549f03`

**Post-sync preflight candidate:** `0418fa0f733819e09e5636ae7bad52f4eae6cbda` (local merge of latest `main` and `sprint-2-staging`, with the verification evidence commit)

**Evidence directory:** [`docs/evidence/issue-64/`](../../evidence/issue-64/)

PR #88 (F-06 showcase seed) is included in the initial staging candidate. The initial candidate passed its full checks; its outputs are in the evidence directory root. After discovering that `main` had advanced, I merged current `main` into the Issue #64 work branch, resolved the three contract conflicts by preserving both Sprint 2 and Lab 7 requirements, and reran the checks on the post-sync candidate. The post-sync logs are under [`main-sync/`](../../evidence/issue-64/main-sync/). This sync has not yet merged into remote `sprint-2-staging`, so the post-sync run is a preflight; rerun checks after the sync PR merges.

## Environment and database isolation

- Windows; Node.js `v24.14.1`; npm `11.19.1`; Playwright `1.65.1`.
- Docker Engine `29.8.0`; PostgreSQL `16.15` (`postgres:16-alpine`).
- Both runs used temporary local PostgreSQL containers and only the `surveyhub_test` database at `127.0.0.1:54519`. The existing Compose `surveyhub` database was not used by Jest or Playwright. Both temporary containers were removed after verification; credentials came from ignored `.env` and were not recorded.
- The first attempt to reuse the running Compose database failed authentication before assertions ran. No assertions ran and the development database was not modified; the full commands then passed against the test-only containers.

## Post-sync preflight results (`0418fa0`)

| Check | Result | Recorded output |
|---|---|---|
| `npm run db:migrate:deploy` with `DATABASE_URL` set to local `surveyhub_test` | **PASS** — both migrations applied | [`migration.txt`](../../evidence/issue-64/main-sync/migration.txt) |
| `npm test` | **PASS** — 17 suites, 138 tests (includes Lab 7 tests from latest main) | [`npm-test.txt`](../../evidence/issue-64/main-sync/npm-test.txt) |
| `npm run test:components --prefix client` | **PASS** — 9 tests | [`client-components.txt`](../../evidence/issue-64/main-sync/client-components.txt) |
| `npm run typecheck` | **PASS** — server and client | [`typecheck.txt`](../../evidence/issue-64/main-sync/typecheck.txt) |
| `npm run build` | **PASS** — client and server production builds | [`build.txt`](../../evidence/issue-64/main-sync/build.txt) |
| `npm run test:e2e` | **PASS** — 8 browser tests, including Sprint 1, Sprint 2, and Lab 7 | [`e2e.txt`](../../evidence/issue-64/main-sync/e2e.txt) |
| `docker compose build app` | **PASS** — image `sha256:e42ef3cb1542188ebab52ff1b4f5b08209d2866cab7a5ad741fbcbf119dbe085` | [`docker-compose-build.txt`](../../evidence/issue-64/main-sync/docker-compose-build.txt) |
| README deployment safety checks | **PASS** — Git Bash syntax and safety tests; Python unit tests (2) | [`deploy-safety.txt`](../../evidence/issue-64/main-sync/deploy-safety.txt), [`python-unittest.txt`](../../evidence/issue-64/main-sync/python-unittest.txt) |

The initial `12ce28b` staging run also passed: 17 suites/131 tests, 7 E2E tests, client components, typecheck, build, migrations, Docker build and offline deployment safety checks. Its actual outputs are the evidence files in the parent directory.

The build emitted Prisma's non-blocking warning that `package.json#prisma` configuration is deprecated ahead of Prisma 7. The Windows `bash`/`python3` launcher aliases were access-denied, so the installed Git Bash and Python executables were used; all equivalent checks passed.

`docker compose build app` built the post-sync candidate image but did not recreate the already-running app container. Playwright ran the candidate production build on its isolated test server. The existing Compose app and development database were left running. Test database cleanup is recorded in [`test-db-cleanup.txt`](../../evidence/issue-64/test-db-cleanup.txt) and [`main-sync/test-db-cleanup.txt`](../../evidence/issue-64/main-sync/test-db-cleanup.txt).

## Cross-feature regression coverage

| Journey | Evidence and result |
|---|---|
| Identified and anonymous responses | Sprint 1 E2E submits an identified response and reloads its receipt. `response-submission-sprint2.integration.test.ts` verifies a real anonymous submission, null respondent link, duplicate rejection and metadata-only receipt. The F-05 browser test verifies the contracted pending-submission message and metadata-only receipt rendering; actual anonymous submission is covered by #72's database integration tests. |
| Seven expanded question types | `f06-question-types.spec.ts` creates, edits, reloads and submits all seven Sprint 2 types together with the Sprint 1 types. The atomic submission integration tests verify persisted typed values. |
| Eligibility and scheduled close | F-07 API/database suites verify allowlist acceptance and rejection, exact close-time boundaries, and unchanged data on rejected submissions. The Playwright policy journey verifies settings persistence, timezone conversion, access denial and the manually closed read-only state. |
| Owner summaries and CSV | Summary/export integration suites check aggregates, identified and anonymous export privacy, authorization and unchanged stored rows. Sprint 1 E2E downloads and checks an identified CSV and verifies the persisted owner summary. |
| Roles, ownership and private data | `security-matrix.test.ts`, F-05/F-07 integration suites, and Playwright policy/receipt journeys verify denial paths and no private response, policy or survey data disclosure. |
| Persistence and Sprint 1 continuity | F-06 draft reload and Sprint 1 response receipt reload passed in Playwright; Sprint 1 owner publish/respond/summary/CSV and duplicate/cross-receipt/revoked-token E2E cases both passed. |
| Lab 7 published-metadata behavior from latest main | Jest `STS-LAB7-01` through `STS-LAB7-05` and Playwright `STS-LAB7-06` passed, covering owner-only metadata edits, state/field validation, close races, and respondent reload. |

All eight post-sync Playwright cases passed. The corresponding database-backed policy, privacy, typed response, summary, CSV, security, and Lab 7 published-metadata suites also passed in Jest.

## Release gates still pending

- Since the test run, latest `main` is `48a38fdfed895bb79df65d4b75c9e645a086926f`; `sprint-2-staging` remains `12ce28b7e933f87f56bf2b743846ba363f549f03`. Main has 36 commits not in staging and three text conflicts in `docs/srs.md`, `docs/system-sds.md`, and `docs/traceability.md`. Do not release the stale staging ref before reconciling these changes.
- The sync of latest `main` plus the verification evidence is prepared locally on the Issue #64 branch. Open a reviewed PR into `sprint-2-staging`, preserving both the Lab 6/7 main changes and Sprint 2 contracts. After teammate approval and merge, rerun the full release checks on the updated staging SHA.
- Then open the release PR from `sprint-2-staging` to `main` and receive specific teammate approval plus passing required checks before merge.
- Teammate approval and required release PR checks are required before merging. No merge was performed.
- After approval and merge, create tag `v0.2.0-sprint2` on the accepted `main` commit and deploy through the existing `Deploy SurveyHub` workflow.
- Cloud Run migration, service update, deployed revision/image digest, public URL, and post-deployment smoke checks were not run; they remain pending the approved release.
