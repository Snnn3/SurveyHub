# Sprint 3 Final Candidate - Independent UAT Test Packet

- Packet issue: #118
- UAT record and defect register: #103
- Candidate and release handoff: #104
- Version: 1.1 (submission handoff copy)
- Updated: 11 December 2026

**Status:** Candidate handoff details are populated below; all independent test results and the acceptance decision remain blank. No UAT pass is claimed.

Use this packet with the [canonical Issue #103 plan and register](../../evidence/issue-103-uat-and-register.md). The canonical plan contains the full numbered test steps, API-only checks, expected outcomes and evidence IDs. This file is the tester's run record: fill it only with observations from the supplied candidate. If any instruction here conflicts with the canonical plan or an approved contract, stop and record a blocker instead of guessing.

## 1. Tester and release-owner responsibilities

- The tester must be independent of the SurveyHub product/developer team and must personally execute the agreed checks. A developer's CI, manual self-check or screenshot does not count as independent acceptance.
- The release operator supplies a verified candidate, safe access instructions, synthetic accounts and the expected version. Share credentials privately; never enter them in this packet, Git, screenshots or public comments.
- The tester records the actual expected/observed results, evidence and findings. The tester alone completes the final independent acceptance decision.
- The release owner separately supplies final build/regression/CI, TDD, NFR, deployment-pipeline and DoD evidence identified in the crosswalk below.

## 2. Preflight - complete before the first test

Do not start if the independent tester, approved safe test window, or synthetic-account access is unknown. The candidate tag uses the team Cloud Run service and the same team database as the default service revision; test writes can appear in the main demo data. Use only a unique synthetic data suffix in an explicitly approved window, or wait for a separately isolated service/database. Do not test against production or another team's resources. Freeze candidate deployments during a run; if the serving revision changes, close this run against its recorded version and start a new run for the new candidate.

| Field | Tester / release operator entry |
|---|---|
| UAT run ID and packet version |  |
| Independent tester name/role (private course record as required) | Not assigned - release owner to record privately before test |
| Independent team/organization (outside product team) | Not assigned - must be outside TH-019 SurveyHub product/developer team |
| Release operator / handoff contact |  |
| Candidate release/tag ID, if any | Cloud Run tag `uat-sprint3-d59bf963`; no final Git tag/release |
| Full source commit SHA, observed from release record | `d59bf963abea40a15b573be0d0fd675ce5e04a70` |
| Image digest, if supplied | `sha256:96251c1bd590dc1a4288159e3da07aa23de40f1680f801447e22f036d6f963c1` |
| Cloud Run revision, observed after deployment | `s7c512824-00023-hoj` (candidate tag receives 0% default traffic) |
| Pre-release environment and region | Cloud Run project `cpe-se-course-2026`, region `asia-southeast1`, team service `s7c512824` |
| Exact application URL and health-check result | https://uat-sprint3-d59bf963---s7c512824-4d7hbszvwq-as.a.run.app - `/api/health` returned HTTP 200, database `up` on 10 Dec 2026 |
| Deployment workflow/run link and deployment time | Candidate deployment recorded in Issue #104 on 10 Dec 2026 (Asia/Bangkok); CI evidence: https://github.com/Snnn3/SurveyHub/actions/runs/48542559255 |
| Test start/end date and time, including timezone |  |
| Browser name/version and operating system/version |  |
| Synthetic account labels and roles available (no passwords) |  |
| Unique synthetic data suffix for this run |  |
| Private access-handoff reference (no credentials in this field) |  |
| Candidate frozen for this run? If no, explain |  |

### Preflight checklist

- [ ] The release owner confirmed the candidate SHA, revision, URL and approved pre-release environment.
- [ ] The health check succeeded; the tester can sign in with the supplied synthetic accounts.
- [ ] Synthetic account labels and a unique run suffix are recorded. No real respondent data will be used.
- [ ] Private credentials were supplied outside Git and outside this packet.
- [ ] The canonical plan and applicable feature contracts are available to the tester.
- [ ] The test window is frozen against deployments, or the release owner agreed to restart the run if the candidate changes.

If any required item is unavailable, mark affected cases `BLOCKED`; record the blocker owner and next action. Do not enter `PASS` for a planned or unrun check.

### Current handoff status (11 December 2026)

The candidate above was deployed on 10 December. Its serving revision, image digest, URL and read-only health check are recorded in Issue #104 comment https://github.com/Snnn3/SurveyHub/issues/104#issuecomment-7586931936 and the candidate handoff is repeated in Issue #103 comment https://github.com/Snnn3/SurveyHub/issues/103#issuecomment-7586932538. Default service traffic remains on `s7c512824-00020-m8d`; the tagged candidate receives 0% default traffic. The candidate and main demo use the same team Cloud SQL instance/database. No independent tester has recorded results or an acceptance decision. Before executing write cases, confirm an approved test window or use a separately isolated service/database.

## 3. Test suite

Run the numbered steps and detailed expected results in the [canonical plan](../../evidence/issue-103-uat-and-register.md). This matrix identifies the scope, roles, setup, expected outcome and reserved evidence IDs; it does not replace those steps.

| Case | Requirements / AC IDs | Roles and starting conditions | Expected result and evidence IDs |
|---|---|---|---|
| UAT-01 - normal journey, receipts and aggregate calculation | F-01 AC-F01-01/03; F-02 AC-F02-01/02/06; F-03 AC-F03-01..03/10; F-04 AC-F04-01 | Owner-1, Resp-1, Resp-2; fresh synthetic survey and accounts ready | Publish, submit, retrieve receipts, and verify owner counts without identity leakage. `EVID-UAT-01-*` |
| UAT-02 - draft authoring and lifecycle | F-02 AC-F02-02..08/10/11; F-03 AC-F03-05 | Owner-1; fresh draft; logged-out/Resp-1 browser for closed-form check | Saved edits survive reload; invalid transitions and closed-form submission are rejected. `EVID-UAT-02-*` |
| UAT-03 - required answers, duplicates and closed survey | F-03 AC-F03-02..07; F-02 AC-F02-08 | Owner-1 and Resp-1; fresh survey with required questions | Invalid/duplicate submissions do not add responses; valid data persists; closed survey rejects submission. `EVID-UAT-03-*` |
| UAT-04 - role, ownership and receipt privacy | F-01 AC-F01-08/09; F-02 AC-F02-09; F-03 AC-F03-08/09; F-04 AC-F04-02/03 | Owner-1, Owner-2, Resp-1, Resp-2; IDs from this synthetic run | Cross-role/owner/respondent access reveals no protected data and does not change state. Include backend/API denial evidence. `EVID-UAT-04-*` |
| UAT-05 - logout and persisted history | F-01 AC-F01-04/05; F-03 AC-F03-10; F-04 AC-F04-01 | Resp-1 then Owner-1; UAT-01 response/receipt exists | Logout revokes access; fresh navigation retrieves only the respondent's own receipt; owner summary remains correct. `EVID-UAT-05-*` |
| UAT-06 - zero-response summary and optional answers | F-04 AC-F04-01/04; F-03 AC-F03-03/06 | Owner-1 and Resp-2; fresh zero-response survey | Empty/optional states and zero counts remain correct after reload. `EVID-UAT-06-*` |
| UAT-07 - invalid login and unauthenticated access | F-01 AC-F01-01/02/06/07/08 | Logged-out browser and synthetic invalid credentials | Errors are safe; unauthenticated routes disclose no protected data. `EVID-UAT-07-*` |
| UAT-S2-01 - anonymous mode and identified compatibility | F-05 AC-F05-01/02/03/06/07; sequential duplicate portion of AC-F05-10; FR-09/11, BR-05/10, NFR-PRIV-01 | Owner-1, Owner-2, Resp-1, Resp-2; fresh identified and anonymous surveys | Mode defaults and permissions are correct; identified receipt persists, anonymous receipt exposes no answers/identity link, duplicate/access rules hold. `EVID-UAT-S2-01-01..07` |
| UAT-S2-02 - expanded question types and boundaries | F-06 AC-F06-01..09/12 and manual portions of AC-F06-10/11; F-05 AC-F05-06 (summary privacy); FR-11/12, BR-03/10, NFR-DATA-01, NFR-PRIV-01 | Owner-1, Resp-1; fresh survey using all seven types and synthetic boundary values | Valid typed values persist and render correctly; invalid values are rejected without writes; summaries match typed answers without respondent identity. `EVID-UAT-S2-02-01..07` |
| UAT-S2-03 - eligibility and scheduled close | F-07 AC-S2-03-01/02/03/05 and accessible-state portion of AC-S2-03-06; AC-S2-04-01/02/03/05 and accessible-state portion of AC-S2-04-06; user-visible STS-S2-03-01/02/04/05/06 and STS-S2-04-01/02/04/05; FR-14/15, BR-02/08, NFR-SEC-02 | Owner-1, Owner-2, Resp-1, Resp-2; fresh survey and synthetic accounts | Allowlist, schedule/timezone, expiry precedence and manual close behave as specified; denied requests reveal no private data. `EVID-UAT-S2-03-01..08` |
| UAT-S3-01 - charts, response browser and CSV/JSON exports | F-08 AC-S3-01..10 (UAT-visible portions); F-05 privacy (FR-11/BR-10/NFR-PRIV-01); F-06 typed values (FR-12/BR-03); FR-10/13/16, BR-11 | Owner-1, Owner-2, Resp-1, Resp-2; identified, anonymous and empty surveys with synthetic responses | Charts, paging, ownership restrictions and typed exports match the contracts; anonymous exports contain aggregates only. `EVID-UAT-S3-01-01..07` |
| UAT-S3-02 - durable data after restart/redeployment | Final Delivery Section 3.4; Issue #104 persistence criterion; NFR-DATA-01; F-03 AC-F03-10; F-08 AC-S3-10 as applicable | Independent tester observes; approved release operator performs the planned pre-release operation | The same synthetic survey, receipt and summary remain retrievable after the expected restart/redeployment; record before/after revisions. `EVID-UAT-S3-02-01..03` |

Use the applicable contract as the expected-result authority: [F-01](../sprint-1/f-01.md), [F-02](../sprint-1/f-02.md), [F-03](../sprint-1/f-03.md), [F-04](../sprint-1/f-04.md), [F-05](../sprint-2/f-05.md), [F-06](../sprint-2/f-06.md), [F-07 eligibility](../sprint-2/f-07-eligibility.md), [F-07 scheduled close](../sprint-2/f-07-scheduled-close.md), and [F-08](f-08.md).

### Result matrix - fill one row per case set

Use `PASS`, `FAIL`, `BLOCKED`, or `SKIPPED`. For a blocked/skipped case, state why, the responsible owner and the next action. For a failure, create a finding row in Section 5. Use the exact expected outcome from the canonical plan; summarize both expectation and observation here.

| Case | Tested version (SHA/revision) | Expected result (from plan) | Actual result observed | Status | Evidence IDs/links | Notes | Finding or blocker owner / next action |
|---|---|---|---|---|---|---|---|
| UAT-01 |  |  |  |  |  |  |  |
| UAT-02 |  |  |  |  |  |  |  |
| UAT-03 |  |  |  |  |  |  |  |
| UAT-04 |  |  |  |  |  |  |  |
| UAT-05 |  |  |  |  |  |  |  |
| UAT-06 |  |  |  |  |  |  |  |
| UAT-07 |  |  |  |  |  |  |  |
| UAT-S2-01 |  |  |  |  |  |  |  |
| UAT-S2-02 |  |  |  |  |  |  |  |
| UAT-S2-03 |  |  |  |  |  |  |  |
| UAT-S3-01 |  |  |  |  |  |  |  |
| UAT-S3-02 |  |  |  |  |  |  |  |

For partial execution, add a row per step or evidence ID in a copy of this table; never summarize unrun steps as passed.

## 4. Evidence capture and index

For each selected screenshot or screen dump, caption it with the feature/AC and case ID, role, starting condition, brief steps, expected and actual result, and tested candidate SHA/revision. Show retrieval of saved data, one meaningful rule rejection, and a forbidden role/ownership operation with backend/API status evidence. A UI screenshot by itself does not prove persistence or backend protection.

For API-only checks, use the same-origin `uatRequest` helper in Section 2 of the [canonical plan](../../evidence/issue-103-uat-and-register.md). Record only route, actor role, HTTP status/error code and sanitized outcome. Do not copy tokens, cookies, request headers, real IDs or private payloads into evidence. For the CSV formula-escaping case, inspect downloaded bytes as plain text; do not open the test file in a spreadsheet program.

| Evidence ID | Case / feature / AC | Role and starting condition | Steps and expected/actual result | Candidate SHA / revision | Sanitized file or link | Secret/PII check |
|---|---|---|---|---|---|---|
|  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |
|  |  |  |  |  |  |  |

### Durable-data before/after record - UAT-S3-02

| Field | Before operation | After operation |
|---|---|---|
| Source SHA / image digest |  |  |
| Cloud Run revision and URL |  |  |
| Operation and approved operator |  |  |
| Operation time/timezone |  |  |
| Synthetic survey/receipt labels |  |  |
| Retrieval result and compared values/counts |  |  |
| Evidence IDs |  |  |
| Data intact? (PASS/FAIL/BLOCKED) |  |  |

## 5. Findings and independent retests

Do not label unfinished required behavior as technical debt. For each observed finding, record severity rationale, affected behavior, user impact, reproduction steps, owner, linked issue/PR, disposition and evidence. Separate product defects from technical debt, explicit exclusions, and evidence/provenance gaps. If all cases pass, record the actual coverage and the approved controlled exercise or TA blocker required by #103; do not claim "no findings" before the complete run.

### Finding records

| Finding ID | Severity and rationale | Affected behavior / user impact | Reproduction and expected/actual | Owner | Linked issue/PR and disposition | Fix/release SHA | Evidence IDs / status |
|---|---|---|---|---|---|---|---|
|  |  |  |  |  |  |  |  |

### Independent retest records

| Finding ID | Retest case/steps | Independent retester and date/time | Fix/release SHA and serving revision | Expected/actual | PASS/FAIL/BLOCKED | Evidence IDs |
|---|---|---|---|---|---|---|
|  |  |  |  |  |  |  |

Critical/major findings require the reviewed fix/release and independent retest, with RED/GREEN engineering evidence linked separately. Minor findings must be fixed or explicitly accepted as a limitation by the responsible owner. Any unresolved required behavior must remain a blocker, not be relabeled as debt.

## 6. Independent acceptance record - tester completes

The tester completes this section only after the agreed cases are run or explicitly dispositioned. A product developer cannot sign this acceptance on the tester's behalf.

| Field | Independent tester entry |
|---|---|
| Accepted scope and case IDs |  |
| Exact candidate SHA / release ID |  |
| Serving revision / URL |  |
| Independent tester / team |  |
| Date/time/timezone |  |
| Cases passed / failed / blocked / skipped |  |
| Open critical/major findings and blockers |  |
| Decision: ACCEPT / REJECT / ACCEPT WITH RECORDED LIMITATIONS |  |
| Rationale and evidence IDs |  |
| Tester confirmation/name and date |  |

## 7. Evidence completeness crosswalk to Final Delivery v1

The tester supplies only the tester-owned fields below. Engineering and release owners must attach their actual evidence to the final submission; this UAT packet does not replace it.

| PDF requirement | Evidence to retain | Owner / packet location |
|---|---|---|
| Section 3.4 final build and regression suite against final commit; execution counts, assertions, integration checks | Exact tested SHA, commands, CI/run link, test excerpts/assertions, pass/fail/skipped counts and result | Engineering/release owner; attach separately and reference candidate metadata in Sections 2, 6 |
| Section 3.4 independent acceptance and re-tests; Section 4.1 Part D UAT records | Tester, scope, expected/actual result, exact version, statuses, evidence IDs and acceptance decision | Independent tester; Sections 2-6 |
| Section 3.4 final defect status; Section 4.1 Part D defect/debt register | Severity, affected behavior, user impact, fix/retest version, disposition, owner and blockers | Tester records observations in Section 5; issue owner maintains the canonical register in #103 |
| Section 3.4 deployment handoff and durable data after restart/redeployment | Migration/deploy workflow, image digest, URL, old/new revision, smoke result and before/after saved-data retrieval | Release operator supplies deploy/smoke records; tester and operator complete UAT-S3-02 in Section 4 |
| Section 3.4 Definition of Done, remaining debt and blockers | Required behavior/tests/review/integration/acceptance/deployment/docs/configuration status; debt impact and next action | Product/release owner; this packet contributes Sections 3-6 but does not sign the DoD |
| Section 4.1 Part D final test output, UAT/retest, register, DoD, deployment and reproducible setup summary | Final build/test/CI logs, UAT packet/results, register, DoD checklist, deployment records and setup/migration/seed commands | Engineering/release owner; link actual artifacts, not planned documents |
| Section 4.2 program demonstrations | Captioned evidence with feature/AC, role, starting conditions, steps, expected/actual and tested version; saved-data retrieval, rule rejection and backend access denial | Tester provides sanitized evidence index in Section 4; release owner selects/captions final PDF excerpts |
| Section 4.2 tests/history and latest independent UAT | Actual commands/commit IDs/counts; two automated test excerpts; TDD red/green; reviewed Issue/PR chains; final NFR/access checks and latest UAT/retest with tester/release IDs | Engineering/release owner; not a substitute for the manual results in Sections 3-6 |
| Section 4.2 reproduction and safe access | Dependencies/config examples, Docker/build/run/test/migration/seed/deployment procedure; safe synthetic accounts; no secrets | Release owner and private course handoff; never add passwords/tokens to this file or Git |

## 8. Run closeout checklist

- [ ] Every agreed case has an actual status, expected/actual notes, tested version and evidence, or a blocker owner and next action.
- [ ] Failed/blocked/skipped cases and any coverage gaps are explicit; no plan text is treated as a result.
- [ ] Findings, dispositions, reviewed fixes and independent retests are linked to #103/#104 and their exact versions.
- [ ] Evidence files are sanitized and contain no credentials, tokens, session data, student IDs or real respondent data.
- [ ] Only the independent tester entered the acceptance decision; engineering checks remain separately attributable.
- [ ] Release owners have linked the build/CI, deployment, smoke, persistence, NFR, DoD and reproducible-setup evidence required by the PDF.

## Sources

- Final Delivery v1 course-supplied PDF, Section 3.4, Section 4.1-4.2 and submission checklist; the [Issue #118 source requirements](https://github.com/Snnn3/SurveyHub/issues/118) summarize the applicable criteria. The PDF is not stored in this repository.
- [Issue #103](https://github.com/Snnn3/SurveyHub/issues/103), [Issue #104](https://github.com/Snnn3/SurveyHub/issues/104), and [Issue #118](https://github.com/Snnn3/SurveyHub/issues/118).
- [Canonical UAT plan, results form and defect/debt register](../../evidence/issue-103-uat-and-register.md).
