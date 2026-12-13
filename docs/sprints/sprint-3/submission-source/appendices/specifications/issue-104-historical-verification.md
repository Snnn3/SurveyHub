# Issue #104 - Sprint 3 / Final Candidate Staging Verification

**Run date:** 5 Dec 2026 (Asia/Bangkok)

**Verified `sprint-3-staging` candidate SHA:** `6fe1bbd094cc78a74252260d9980d07737350266`

**Current `main` baseline:** `e4cb67fb048ce355bf3173fa1e1a02d5c744171b` (`sprint-3-staging` is cleanly ahead of `main` with 0 missing `main` commits)

**Evidence directory:** [`docs/evidence/issue-104/`](../../evidence/issue-104/)

## Merged Sprint 3 Feature & Hardening PR Chain

All Sprint 3 dependencies were reviewed by teammates and merged into `sprint-3-staging` (no direct feature merges to `main`):

- **PR #110** (Issue #99 - F-08 owner JSON export) - merged at `ef51192`
- **PR #111** (Issue #100 - F-08 identified response browser API & UI) - merged at `93334ec`
- **PR #112** (Issue #101 - F-08 type-aware summary charts & export controls) - merged at `6b5d5cc`
- **PR #113** (Issue #102 - post-Sprint-1 security matrix & F-08 E2E journeys) - merged at `97c6d5b`
- **PR #114** (Issue #103 - versioned independent UAT plan & defect/debt register v1.2) - merged at `6fe1bbd`

## Environment and Database Isolation

- Windows host; Node.js/npm, Playwright, and Docker Engine were used. Exact runtime-version command output was not preserved in the committed artifacts.
- The migration check ran against an isolated temporary PostgreSQL cluster (`surveyhub_test` on `127.0.0.1:54524`). Its transcript records this endpoint, and the cleanup transcript records shutdown/removal ([`test-db-cleanup.txt`](../../evidence/issue-104/test-db-cleanup.txt)). The Jest and E2E transcripts show `.env` loading but do not record their database target, so these artifacts do not independently establish that those suites used the same isolated cluster. The PostgreSQL server version was not captured.

## Staging Verification Results (`6fe1bbd094cc78a74252260d9980d07737350266`)

| Check | Result | Recorded output |
|---|---|---|
| `npm run db:migrate:deploy` (`surveyhub_test`) | **PASS** - both migrations applied (`20261106072026_init_baseline`, `20261126160000_scrub_response_claim_timestamp`) | [`migration.txt`](../../evidence/issue-104/migration.txt) |
| `npm run typecheck` | **PASS** - server and client (`tsc --noEmit`) | [`typecheck.txt`](../../evidence/issue-104/typecheck.txt) |
| `npm run test:components --prefix client` | **PASS** - 20 passed, 0 failed | [`client-components.txt`](../../evidence/issue-104/client-components.txt) |
| `npm test` | **PASS** - 18 suites, 144 tests passed (0 failed, 0 skipped; includes 21-route Sprint 1-3 security matrix) | [`npm-test.txt`](../../evidence/issue-104/npm-test.txt) |
| `npm run build` | **PASS** - client (Vite) and server (`prisma generate && tsc`) | [`build.txt`](../../evidence/issue-104/build.txt) |
| `npm run test:e2e` | **PASS** - 10 passed, 4 opt-in D2 demo specs skipped by default (includes F-05, F-06, F-07, F-08 normal & rejection, Sprint 1, and Lab 7) | [`e2e.txt`](../../evidence/issue-104/e2e.txt) |
| `bash -n deploy/*.sh && bash deploy/tests/test_deploy_safety.sh`; `python -m unittest discover -s deploy/tests -v` | **PASS** - bash syntax + `PASS deploy safety tests`; Python unittest 2/2 `OK` | [`deploy-safety.txt`](../../evidence/issue-104/deploy-safety.txt), [`python-unittest.txt`](../../evidence/issue-104/python-unittest.txt) |
| `docker compose build app` | **PASS** - image manifest list `sha256:a86136d4afc8e6823ba725ef26991cb0cf77dc4350e45b9c23af02175425c0ee` | [`docker-compose-build.txt`](../../evidence/issue-104/docker-compose-build.txt) |

### Disclosed Warnings & Limitations

- Prisma emits a non-blocking warning that `package.json#prisma` is deprecated ahead of Prisma 7.
- The component-test transcript emits React Router `useLayoutEffect does nothing on the server` warnings while rendering components for tests; all 20 component checks passed.
- Windows Store `bash`/`python3` launcher aliases are access-denied on this host; installed Git Bash (`C:\Program Files\Git\bin\bash.exe`) and Python (`C:\Python314\python.exe`) executed the equivalent deploy safety checks.
- Four opt-in `e2e/d2-demo-evidence.spec.ts` screenshot capture cases are skipped by default during standard `npm run test:e2e`; all 10 required regression specs passed.

## Release Gates & Sequencing Still Pending

Per Issue #104's sequencing clarification for Issue #103:

1. **Merge this verification PR** (`feature/104-sprint3-release-verification` -> `sprint-3-staging`) after teammate review.
2. **Pre-release candidate handoff for Issue #103:** Deploy the selected `sprint-3-staging` candidate to the designated pre-release environment (running `${TEAM_PREFIX}-migrate --wait` before updating the service image, `--update-env-vars` only, secrets in Secret Manager) and record its exact SHA, URL, Cloud Run revision, and safe access details so an independent UAT tester/team can execute [`docs/evidence/issue-103-uat-and-register.md`](../../evidence/issue-103-uat-and-register.md).
3. **Defect disposition (AC5):** Fix any accepted critical/major UAT findings through reviewed PRs into `sprint-3-staging` with independent retest (or explicitly record blockers).
4. **Final release PR & tag (AC2):** Open and merge an approved release PR from `sprint-3-staging` -> `main` and tag the merged commit `v1.0.0-final`.
5. **Final deployment, smoke checks, and durable-data verification (AC3-AC4):** Deploy `v1.0.0-final` via `Deploy SurveyHub`, run post-deployment smoke checks, verify previously persisted data remains retrievable after redeploy/restart, and record full commit SHA, Artifact Registry image digest, Cloud Run revision, traffic, public URL, and Actions run.
