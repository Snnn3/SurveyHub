# Final independent UAT plan and defect/debt register - Issue #103

**Version:** 1.4
**Prepared:** 13 December 2026
**Product:** SurveyHub (TH-019)
**Status:** Issue #103 closed on 13 December 2026 after TH-044 completed all 12 agreed candidate UAT cases and recorded ACCEPT WITH RECORDED LIMITATIONS. TH-019 accepted TH044-F01 and TH044-F02 as documented Minor limitations for this course submission. The findings remain unfixed; no code fix or candidate retest was requested. Final-release acceptance remains outstanding under Issue #104.
**Target:** Candidate source SHA `d59bf963abea40a15b573be0d0fd675ce5e04a70`; UAT-S3-02 compared old revision `s7c512824-00023-hoj` with operator-reported revision `s7c512824-uat-261212125051-14878` after redeployment on 12 December 2026.

## 1. Independence and acceptance rule

Final Delivery v1 Section 3.4 requires the final build and regression suite to run against the final commit, and says to reuse relevant independent Lab 6 UAT cases, retest affected journeys, and record tester, expected/actual result, and version. It explicitly says a developer self-check does not replace independent acceptance. Sections 4.1-4.2 also require the latest relevant independent UAT/re-test records with tester and release IDs, and actual NFR measurements/access checks against their targets.

The PDF does not name a required partner team. "Independent" means the acceptance tester/team is outside the SurveyHub product/developer team and owns the acceptance decision for the identified candidate. Record who executed the steps and how; disclose any agent-assisted execution. TH-019 may prepare the environment, provide private test-account access, triage findings, and run engineering checks; TH-019 cannot report its own checks as independent acceptance or decide the UAT acceptance outcome. The received TH-044 run reports that a Claude Code agent executed the browser/API steps at the tester's direction, and that Menelaus122 (TH-044) made and confirmed the acceptance decision.

Only the independent tester/team records the UAT decision for the tested scope and exact release. A pass on an earlier candidate does not transfer to a later commit, deployment, or final release. If the candidate changes during a run, close the current run against its recorded version and begin a new run for the new candidate. The candidate decision below does not accept the later final release.

## 2. Reused plan, scope, and safe setup

Reuse the executable cases and synthetic-account rules in [the SurveyHub Lab 6 UAT plan](../labs/lab-06/uat-plans/th-019/uat-plan.md) for UAT-01 through UAT-07. That file is the Sprint 1 SurveyHub handoff for independent partner testing. Use only the plan whose product under test is SurveyHub; the companion Approval Flow plan covers a different product.

The Sprint 1 cases remain relevant regression journeys. Add the Sprint 2 and Sprint 3 cases below for behavior that the Lab 6 scope explicitly excluded. The feature contracts are the expected-result source: [F-05](../sprints/sprint-2/f-05.md), [F-06](../sprints/sprint-2/f-06.md), [F-07 eligibility](../sprints/sprint-2/f-07-eligibility.md), [F-07 scheduled close](../sprints/sprint-2/f-07-scheduled-close.md), and [F-08](../sprints/sprint-3/f-08.md).

Use only seeded or course-approved synthetic accounts and synthetic survey titles, answers, and respondent data. The Lab 6 labels Owner-1, Owner-2, Resp-1, and Resp-2 are suitable when present in the candidate environment. Share credentials through the private course handoff only. Never put passwords, tokens, cookies, authorization headers, student ID numbers, or real respondent data into this plan, Git, screenshots, or public reports. Capture sanitized evidence with the evidence IDs below. Keep any private tester identity fields needed for the final course PDF in the private submission handoff; the public repository records the independent team and role without student ID numbers.

### Candidate handoff fields - required before execution

| Field | Value to record from the deployed candidate |
|---|---|
| Source commit | Full SHA observed from the candidate build / deployment record; do not infer |
| Release identifier | Tag or release ID, if one exists |
| Deployment | Workflow/run link, deploy time, and serving revision observed in the target environment |
| Application URL | Exact pre-release URL; verify health before tests |
| Environment | Pre-release environment name and region, if applicable |
| Tester | Independent team, tester name/role as required for the private course record |
| Date/time | Start and finish, with timezone |
| Browser / OS | Actual browser and version, OS and version |
| Data | Synthetic account labels and unique run suffix; no secrets |

Freeze deployments during the run. If release engineering deploys another build, record the new SHA/revision and restart affected cases. Record expected and actual outcomes, PASS/FAIL/BLOCKED, and evidence IDs for every case. A blocked case also records its reason, owner, and next action. Keep developer CI, automated regression, database inspection, deployment, and benchmark results in their engineering evidence; they do not substitute for this independent run.

### Same-origin API helper for API-only checks

The Lab 6 handoff refers to a separate API reference that is not checked into this repository. Use this helper from the candidate app's same-origin DevTools console for the API-only checks below and any optional API supplement in the linked Lab 6 plan. Sign in with a synthetic test account first. It reads the current token into a local variable only for the request and never returns or prints it. Returned `data` contains only the synthetic test response; sanitize it before saving evidence.

```js
async function uatRequest(path, method = 'GET', body, tokenOverride) {
  const token = tokenOverride ?? localStorage.getItem('token');
  if (!token) throw new Error('Sign in with a synthetic test account first.');

  const apiPath = path.startsWith('/api/')
    ? path
    : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const headers = { Authorization: `Bearer ${token}` };
  const options = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(apiPath, options);
  const result = await response.json().catch(() => null);
  return {
    status: response.status,
    code: result?.error?.code ?? null,
    data: result?.data ?? null,
  };
}
```

For UAT-05's logout-revocation check, replace the linked plan's missing companion-reference snippet with `const replay = await uatRequest('/api/auth/me', 'GET', undefined, window.__uatOldToken); ({ status: replay.status, code: replay.code }); delete window.__uatOldToken;`. This prints only the status/code, not the stored token or response identity.

## 3. Reused Sprint 1 cases

Run UAT-01 through UAT-07 from the linked Lab 6 plan on the #104 candidate. Preserve that plan's numbered steps and expected outcomes; use the following mapping and evidence IDs in this run log. These mappings are taken from the plan itself.

| Case | Requirement / acceptance mapping | Roles and preconditions | Expected outcome / evidence |
|---|---|---|---|
| UAT-01 - normal journey, receipts, aggregate calculation | F-01 AC-F01-01/03; F-02 AC-F02-01/02/06; F-03 AC-F03-01..03/10; F-04 AC-F04-01 | Owner-1, Resp-1, Resp-2; release and health confirmed, all three accounts can sign in, and the unique run title is unused. | Owner creates/publishes a synthetic survey; both respondents submit; receipts persist; owner summary shows the expected counts without identity data. Record `EVID-UAT-01-*`. |
| UAT-02 - draft authoring and lifecycle | F-02 AC-F02-02..08/10/11; F-03 AC-F03-05 | Owner-1; logged-out or Resp-1 browser for the final closed-form check. Use a fresh title and do not use the seeded `Internal Team Survey Draft`. | Saved changes survive reload; invalid transitions are rejected; closed form cannot be submitted. Record `EVID-UAT-02-*`. |
| UAT-03 - required answers, duplicates, closed survey | F-03 AC-F03-02..07; F-02 AC-F02-08 | Owner-1 and Resp-1; fresh survey with required single-choice and short-text questions. | Invalid and duplicate submissions do not create another response; valid answers persist; closed survey rejects new submissions. Record `EVID-UAT-03-*`. |
| UAT-04 - role, ownership, and receipt privacy | F-01 AC-F01-08/09; F-02 AC-F02-09; F-03 AC-F03-08/09; F-04 AC-F04-02/03 | Owner-1, Owner-2, Resp-1, Resp-2; existing synthetic survey and receipt IDs from this run. | Cross-role, cross-owner, and cross-respondent reads reveal no protected data and do not alter state. Record `EVID-UAT-04-*`. |
| UAT-05 - logout and persisted history | F-01 AC-F01-04/05; F-03 AC-F03-10; F-04 AC-F04-01 | Resp-1, then Owner-1; UAT-01 has a submitted Resp-1 response and recorded receipt URL, and its survey remains open until this case is done. | Logout revokes access; after a fresh login/navigation the respondent can retrieve their own identified receipt and saved values; owner summary remains correct. Record `EVID-UAT-05-*`. |
| UAT-06 - zero-response summary and optional answers | F-04 AC-F04-01/04; F-03 AC-F03-03/06 | Owner-1 and Resp-2; fresh survey and Resp-2 has not submitted to it. | Zero-response counts and empty/optional answer states are correct and stable after reload. Record `EVID-UAT-06-*`. |
| UAT-07 - invalid login and unauthenticated access | F-01 AC-F01-01/02/06/07/08 | Logged-out browser and synthetic invalid credentials. | Invalid login and protected-route responses are safe; no identity or protected survey data is disclosed. Record `EVID-UAT-07-*`. |

## 4. Added Sprint 2 and Sprint 3 cases

Use a unique `<RUN>` suffix per execution. All listed evidence IDs are reserved; they are not evidence of a completed run.

### UAT-S2-01 - anonymous mode and identified compatibility

- **Requirements / AC:** FR-09, FR-11, BR-05, BR-10, NFR-PRIV-01; F-05 AC-F05-01/02/03/06/07 and the sequential duplicate-prevention portion of AC-F05-10.
- **Roles:** Owner-1, Owner-2, Resp-1, Resp-2.
- **Preconditions:** Candidate is live; synthetic accounts work; no test account has submitted to the new surveys.
- **Synthetic inputs:** Two new surveys named `UAT-<RUN>-identified` and `UAT-<RUN>-anonymous`, each with one required single-choice and one short-text question; use synthetic answer `Synthetic answer <RUN>`.
- **Steps and expected results:**
  1. As Owner-1, create an identified draft without selecting a mode. Use `uatRequest` to GET its detail and the owner survey list; both show `IDENTIFIED`. Replay a valid synthetic `PUT /api/surveys/${identifiedSurveyId}` update with `mode` omitted; detail and list still show `IDENTIFIED`. Reopen the draft; it remains identified by default.
  2. Set the second draft to anonymous, save, reload, and verify the mode and privacy notice. Its owner detail/list responses show `ANONYMOUS`.
  3. Use the Section 2 `uatRequest` helper for the F-05 mode-permission cases. Reuse a valid synthetic update payload captured from the normal owner UI request and change only its `mode`: as Resp-1, try `PUT /api/surveys/${identifiedSurveyId}` with `mode: ANONYMOUS` (403 `FORBIDDEN_ROLE`); as Owner-2, try the same update (403 `FORBIDDEN_OWNERSHIP`); as Owner-1, try `PUT` on that draft with an unsupported mode (400 `VALIDATION_ERROR`) and read it back unchanged. Publish the identified survey, then as Owner-1 try changing its mode with `PUT` (400 `SURVEY_NOT_EDITABLE`); read it back and confirm it remains IDENTIFIED. Publish the anonymous survey. Every rejected request leaves the survey/mode unchanged.
  4. As Resp-1, submit one synthetic response to each and reload each receipt. The identified receipt retains its answers. The anonymous receipt shows only the contracted confirmation metadata with `answers: []`, and gives no respondent/answer link.
  5. Retry the anonymous survey as Resp-1. It is rejected as a duplicate and the owner count remains one. As Owner-1, compare the identified and anonymous summaries in the UI and via `GET /api/surveys/${surveyId}/summary`; the anonymous output has no respondent identity, response ID, claim ID, or response-to-person linkage. Aggregates and unlinked text answers may be present. The anonymous receipt still has `answers: []` and only the contracted metadata.
  6. With `uatRequest`, as Resp-2 try `GET /api/surveys/${identifiedSurveyId}/responses/${resp1ResponseId}`; it returns 403 `FORBIDDEN_CROSS_RESPONSE_ACCESS` without answers. As Owner-2, call `GET /api/surveys/${identifiedSurveyId}/summary`; it returns 403 `FORBIDDEN_OWNERSHIP` without summary data. As Resp-2, call `GET /api/surveys/${anonymousSurveyId}/responses/${anonymousResponseId}` using the synthetic opaque receipt reference; it returns 200 with only responseId, surveyId, submittedAt, mode, and `answers: []`, as specified. Do not copy the anonymous receipt reference into a public artifact.
- **Evidence:** `EVID-UAT-S2-01-01` identified default, detail/list, and update-omission preservation; `-02` anonymous mode and privacy notice after reload; `EVID-UAT-S2-01-03` role/ownership/invalid-mode/published-mode denials and unchanged mode; `-04` identified receipt; `-05` anonymous metadata-only receipt after reload; `-06` duplicate and count unchanged; `-07` summary privacy, identified cross-access denials, and allowed anonymous receipt read.

The manual run can observe sequential duplicate rejection and response shapes. The claim/response database separation, null anonymous respondent link, and concurrent duplicate transaction assertions in AC-F05-04/08/10 remain engineering checks under the F-05/#72 evidence; do not mark those internal checks as independently verified by screenshots or this UI/API run.

### UAT-S2-02 - all expanded question types and value boundaries

- **Requirements / AC:** F-06 AC-F06-01..09, the save/reload and invalid-save portions of AC-F06-10, and AC-F06-12; the user-visible validation, duplicate, closed-survey, and retained-answer portions of AC-F06-11 are steps 2, 6, and 7. AC-F06-10's server/network-failure and confirm-before-reload states, AC-F06-11's controlled pending/server/network-failure states, and exact no-write assertions remain component/integration/DB evidence. Also verify the relevant F-05 privacy rule.
- **Roles:** Owner-1 and Resp-1.
- **Preconditions:** Fresh accounts and a fresh survey; use only the candidate's approved test environment.
- **Synthetic inputs:** One draft with each of the seven expanded types plus a second optional MULTI_CHOICE question (3 options, min 1/max 2) to provide an option ID owned by a different question. Use a valid 10,000-character long-text answer and a valid leap date `2024-02-29` in the successful submission.
- **Steps and expected results:**
  1. As Owner-1 author the seven types and the second multi-choice fixture, save and reload the draft, and record its survey ID. Question order, type configuration, option order, and numeric bounds remain unchanged. Try a contradictory multi-choice bound; the UI/server rejects it with safe feedback, retains the editor values, and leaves the last saved draft unchanged. If the UI prevents the invalid state before save, record that client validation and leave the server rejection to engineering checks.
  2. Check UI-reachable validation: leave required multi-choice empty, select three options when the maximum is two, submit whitespace-only required long text, and paste 10,001 characters into LONG_TEXT. The UI blocks invalid inputs and retains answers; the LONG_TEXT control caps input at 10,000 characters. Then use the Section 2 `uatRequest` helper for API-only boundary attempts, one invalid payload per request: duplicate/foreign multi-choice IDs, 10,001-character text, non-canonical Yes/No or Likert option IDs, rating 0/6/fraction/string, integer 1/9/fraction outside the 2..8 bounds, invalid calendar date `2025-02-29`, and timestamp `2026-11-20T00:00:00Z` in place of a date. Each API attempt returns `400 INVALID_ANSWER`; owner response count remains zero. Do not capture tokens, request headers, or payloads containing credentials.
  3. Publish and submit valid boundary values: two distinct allowed options for the required multi-choice question, 10,000 characters, one canonical Yes/No option, one canonical Likert label, rating 1 or 5, integer 2 or 8, and `2024-02-29`. Leave the optional foreign-option fixture unanswered.
  4. Reload the own receipt and the owner summary. Typed values and the calendar date remain unchanged; counts/percentages and numeric/date summaries match the one submitted response; text is unlinked and no respondent identity appears in the summary.
  5. As Resp-1, navigate to `/owner/surveys/${surveyId}/summary`. The protected route redirects to `/surveys`. Then use the Section 2 `uatRequest` helper to call `GET /api/surveys/${surveyId}/summary`; it returns `403 FORBIDDEN_ROLE` with no summary data. Network/server failures that require controlled fault injection, and exact no-write checks, remain component/integration/DB evidence rather than claims from manual UAT.
  6. As Resp-1, reopen the completed survey and attempt a different answer set. The UI displays the duplicate-submission message, retains the attempted values, does not replace the receipt, and leaves the count at one.
  7. As Owner-1, create and publish a second synthetic survey with the same seven types. As Resp-1, open its accepting form, enter valid answers, and leave the form open. Owner-1 closes the survey in a separate session; Resp-1 then submits the already-open form. The UI shows the closed-survey message, retains entered answers, and does not transition to a receipt or change the count.
- **Evidence:** `EVID-UAT-S2-02-01` saved configuration, invalid-bound feedback, and reload; `-02` UI/API boundary rejections with no response; `-03` successful typed receipt after reload; `-04` summary matches answers without identity; `-05` duplicate denial with retained values/count; `-06` closed-survey denial with retained values/count; `EVID-UAT-S2-02-07` wrong-role route redirect and API denial without summary data.

### UAT-S2-03 - eligibility allowlist and scheduled close

- **Requirements / AC:** Manual coverage: F-07 eligibility AC-S2-03-01/02/03/05 and the accessible loading/success/validation/access-denied states in AC-S2-03-06; scheduled close AC-S2-04-01/02/03/05 and the accessible loading/success/validation/denial/respondent-disabled states in AC-S2-04-06. Also cover the user-observable API/UI portions of STS-S2-03-01/02/04/05/06 and STS-S2-04-01/02/04/05. Pure-helper checks (AC-S2-03-04, STS-S2-03-03, AC-S2-04-04), database-only assertions, server-error fault injection, and submission-transaction/no-write checks (AC-S2-03-07, STS-S2-03-07, AC-S2-04-07, STS-S2-04-06) remain engineering checks and are not claimed by this UAT.
- **Roles:** Owner-1, Owner-2, Resp-1, Resp-2.
- **Preconditions:** A fresh draft survey with one synthetic question; two synthetic respondent accounts; enough time to wait for a future deadline; a candidate environment safe for test data.
- **Synthetic inputs:** Resp-1's email as the selected respondent; a malformed email, a duplicate normalized email, a unique unknown email, and Owner-2's owner-role email for rejected-list checks; future, past, and timezone-free schedule values.
- **Steps and expected results:**
  1. As Owner-1, open the draft's eligibility settings in the UI. Add Resp-1, save, reload, remove the final entry and save, then add Resp-1 again. The UI shows accessible loading and success feedback, reloads the selected account, and an empty list can be saved. Use only synthetic account data.
  2. While the survey is a draft, set a future close time in the schedule UI. Observe accessible pending/loading and success feedback while saving, reloading, and clearing. Record the entered local date/time and displayed IANA timezone, then compare the UI value with `GET /api/surveys/${surveyId}/schedule` through the Section 2 `uatRequest` helper; the returned `closesAt` represents the same instant. Clear the schedule, reload, and verify `closesAt: null`. While still a draft, as Resp-2 use the helper to GET `/api/surveys/${surveyId}/form`; it returns `400 SURVEY_NOT_ACCEPTING_RESPONSES` without question data, before eligibility is checked. Publish the survey.
  3. While published, use the UI and helper to set a future schedule, change it to a later future time, and verify accessible pending/success feedback, the saved value, reload, and timezone. In the eligibility UI, try a malformed address and observe accessible validation feedback with the saved list unchanged. Through `uatRequest`, save the prior `GET /api/surveys/${surveyId}/eligibility` result, then separately try `PUT /api/surveys/${surveyId}/eligibility` with a malformed address, duplicate normalized addresses (for example `resp1@survey.local` and ` RESP1@SURVEY.LOCAL `), a unique unknown address, Owner-2's address, and a mixed malformed plus unknown address. Malformed/duplicate inputs return `400 VALIDATION_ERROR`; unknown/owner-role accounts return generic `400 INVALID_ELIGIBILITY`; the mixed request returns `400 VALIDATION_ERROR` because syntax validation precedes account lookup. A final GET returns the same selected list as before the rejected updates.
  4. With `uatRequest`, as Resp-1 try GET/PUT on the eligibility route and GET/PATCH on the schedule route (403 `FORBIDDEN_ROLE`); as Owner-2 try the same routes for Owner-1's survey (403 `FORBIDDEN_OWNERSHIP`); and as Owner-1 try those routes on an unused UUID-shaped survey ID (404 `NOT_FOUND`). Each denial returns no survey, account, or schedule data. In the UI, Owner-2 opening Owner-1's eligibility and schedule settings sees an accessible generic denial without private details. Do not capture tokens or authorization headers.
  5. As Resp-1, confirm the published survey appears in the active list and its form opens. As Resp-2, confirm it is absent; use the helper to GET `/api/surveys/${surveyId}/form`, which returns `403 NOT_ELIGIBLE` with no question data. Owner-1 clears the allowlist; Resp-2 can now see/open the survey. Restore the Resp-1-only list; Resp-2 is excluded again, and the management GET returns only Resp-1.
  6. As Owner-1, submit a past deadline and a timezone-free future timestamp through the schedule API. Each returns `400 VALIDATION_ERROR`; a subsequent GET retains the last valid deadline. The UI also gives accessible validation feedback for an invalid date. Keep exact-boundary comparisons to the engineering checks listed above.
  7. Wait until after the saved deadline. As eligible Resp-1, verify the survey remains visible with `acceptingResponses: false` and the Start action disabled; use the helper to GET the form and verify `400 SURVEY_NOT_ACCEPTING_RESPONSES` without questions. As ineligible Resp-2, the same API request returns the availability error before eligibility, also without questions. The owner response count is unchanged. While it is still `PUBLISHED`, Owner-1 clears the deadline; verify `closesAt: null` and that the eligible survey can be opened again.
  8. Owner-1 manually closes the survey, then tries to change its allowlist and set a future schedule. Both changes return `400 SURVEY_NOT_EDITABLE`; GETs confirm the saved eligibility list and null schedule are unchanged. A scheduled deadline alone does not manually close the survey.
- **Evidence:** `EVID-UAT-S2-03-01` draft allowlist UI, add/remove/clear and accessible loading/success states; `-02` draft schedule timezone, instant round-trip, and clear; `-03` published schedule change and rejected dates; `-04` malformed/duplicate/unknown/wrong-role account validation and unchanged list; `-05` wrong-role/non-owner/unknown-survey denials without data; `-06` listed/unlisted and empty-list behavior; `-07` expired deadline availability precedence and unchanged count; `-08` manual-close rejection and unchanged settings.

### UAT-S3-01 - charts, response browser, and CSV/JSON exports

- **Requirements / AC:** F-08 AC-S3-01..10; FR-10/13/16 and BR-11; F-05 anonymous privacy and F-06 typed-value rules.
- **Roles:** Owner-1, Owner-2, Resp-1, Resp-2.
- **Preconditions:** New identified and anonymous surveys with the same nine supported question types: SINGLE_CHOICE, MULTI_CHOICE, SHORT_TEXT, LONG_TEXT, YES_NO, LIKERT, RATING, INTEGER, and DATE. The identified survey has at least two synthetic respondent submissions, a partially unanswered optional question, and a zero-count configured option; the anonymous survey has at least one submission. Owner-1 also creates an empty survey to test empty states.
- **Synthetic values:** Include Unicode, commas, quotes, and line breaks in safe synthetic labels/text. For CSV formula escaping, use one synthetic text beginning `=1+1`; inspect the downloaded bytes as plain text and do not open that file in a spreadsheet program.
- **Steps and expected results:**
  1. As Owner-1 open the identified summary. Charts show the correct type, deterministic bucket order, answered count, total responses, and two-decimal percentages; zero-count buckets remain visible; text is not charted; empty states have no NaN/infinite values.
  2. In the UI, verify response rows and Next/Previous when the survey has more than 25 synthetic responses (the UI page size is fixed at 25). To make cursor traversal reproducible with the two-or-more responses in this case, as Owner-1 use the Section 2 `uatRequest` helper for `GET /api/surveys/${surveyId}/responses?limit=1`, pass the returned `nextCursor` unchanged on the next request, and compare page order and typed answers. The owner sees respondent details only for their identified survey. The equal-timestamp tie-break boundary remains the contract's `STS-S3-07` engineering/API check.
  3. As Owner-2 and Resp-1, try the identified browser/export routes. They are denied without private data. As Owner-1, try the raw browser for the anonymous survey; it is denied with the contract error and no row/identity/answer details.
  4. Download identified CSV and JSON and compare response/question ordering, typed values, Unicode and escaping with the synthetic inputs. CSV text is safely escaped/formula-neutralized without changing saved survey data.
  5. Download anonymous CSV and JSON. They are aggregate-only: no respondent identity, response/user/claim IDs, raw text, or answer-to-person linkage. For the anonymous summary, follow its contract separately; F-05 permits unlinked text in the owner summary, whereas F-08 anonymous exports omit raw text.
  6. Open the empty survey's summary and both exports. Charts show safe empty state; files have the contract's header/schema and zero-count behavior without invalid percentages. Confirm the survey and response counts did not change because of reads/exports.
- **Evidence:** `EVID-UAT-S3-01-01` identified charts; `-02` empty chart state; `-03` identified response pages; `-04` role/ownership/anonymous-browser denials; `-05` identified CSV/JSON; `-06` anonymous aggregate-only CSV/JSON; `-07` empty exports and unchanged record counts.

### UAT-S3-02 - persistence after the expected restart/redeployment

- **Requirements / AC:** Final Delivery Section 3.4 deployment/handoff and durable-data check; NFR-DATA-01; F-03 AC-F03-10 and F-08 AC-S3-10 as applicable.
- **Roles:** Independent tester observes; authorized release operator performs the planned candidate restart/redeployment using the approved #104 runbook.
- **Preconditions:** The candidate has synthetic saved survey/response/receipt data; the release operator has approval to perform the documented restart/redeployment in the pre-release environment. Never run this on a production or another team's environment.
- **Steps and expected results:**
  1. Before the planned operation, record the exact candidate SHA/revision and confirm a synthetic survey, own receipt, summary, and allowed export are retrievable.
  2. The authorized operator performs the documented restart/redeployment operation. Record old/new revision and any migration/seed action; do not silently replace the assessed version.
  3. After the operation, the independent tester verifies health, reloads the same synthetic survey, receipt and summary, and confirms the saved typed values/counts remain intact. Record a new candidate identity if the application revision changed.
- **Evidence:** `EVID-UAT-S3-02-01` pre-operation state; `-02` operation and revision record; `-03` post-operation retrieval and data comparison.

## 5. Candidate run log

**Latest completed candidate run (received 12 December 2026):** TH-044 run `TH044-SH-20261211-0300`, tester Menelaus122, executed by Claude Code with Chromium/Playwright and API requests at the tester's direction. The tester made and confirmed the decision. Browser/OS: Chromium (headless Playwright, Asia/Bangkok) on Windows 11. Source SHA `d59bf963abea40a15b573be0d0fd675ce5e04a70`; image digest `sha256:96251c1bd590dc1a4288159e3da07aa23de40f1680f801447e22f036d6f963c1`. UAT-01--S3-01 ran on revision `s7c512824-00023-hoj`; UAT-S3-02 compared the saved state after redeployment to `s7c512824-uat-261212125051-14878` (reported created 12 Dec 2026, 19:50:56 ICT). The app does not expose its build; revision/time are attributed to TH-019's operator record. Retest URL: <https://uat-s3-02-retest---s7c512824-4d7hbszvwq-as.a.run.app/login>. Full report and evidence: `../evidence/th044-uat-s3-2026-12-12/`.

| Case set | Tester / team | Version / environment | Actual result | Status and blocker |
|---|---|---|---|---|
| UAT-01..07 | Menelaus122 / TH-044; agent-assisted execution disclosed | `d59bf963`; `s7c512824-00023-hoj` | Agreed journeys passed, including receipts, summary privacy, lifecycle, and access denials. | PASS; see full TH-044 report and evidence package. |
| UAT-S2-01..03 | Menelaus122 / TH-044; agent-assisted execution disclosed | `d59bf963`; `s7c512824-00023-hoj` | Anonymous mode, typed question boundaries, eligibility/schedule, and expiry behavior passed. TH044-F01/F02 recorded as Minor. | PASS; TH-019 accepted F01/F02 as documented limitations on 13 Dec 2026. |
| UAT-S3-01 | Menelaus122 / TH-044; agent-assisted execution disclosed | `d59bf963`; `s7c512824-00023-hoj` | Charts, cursor API paging, access boundaries, CSV/JSON, and empty-state exports passed. | PASS; Next/Previous UI with >25 responses not covered. |
| UAT-S3-02 | Menelaus122 / TH-044 observed; TH-019 operator redeployed candidate | `d59bf963`; old `s7c512824-00023-hoj` to reported new `s7c512824-uat-261212125051-14878` | Before-state 18:33:15, redeploy 19:50:56, after-state 19:54:59 ICT on 12 Dec; health 200 and saved values/counts unchanged. Revision identity/time are attributed to TH-019's message. | PASS; EVID-UAT-S3-02-01..03. |

**Case totals:** 12 PASS, 0 FAIL, 0 BLOCKED, 0 SKIPPED. **Tester decision:** ACCEPT WITH RECORDED LIMITATIONS. The decision covers this candidate and the listed cases only. The run states no critical/major findings were observed. It also states no passwords or tokens were included and the synthetic test data were closed/deleted after testing. **Separate project-owner disposition (13 Dec 2026):** TH-019 accepts TH044-F01 and TH044-F02 as Minor limitations for this course submission. The findings remain unfixed and are disclosed below; this owner decision does not change TH-044's independent acceptance record or accept a later final release.

On execution, add a row per case with tester/team, date/time, exact commit SHA, release/tag, serving revision, URL, browser/OS, expected result, actual result, PASS/FAIL/BLOCKED, evidence IDs, blocker owner, and next action. Record partial runs at case/step level; do not summarize unrun steps as passed.

## 6. Historical Sprint 1 findings and provenance

The [public #65 completion record](https://github.com/Snnn3/SurveyHub/issues/65#issuecomment-7229622222) reports an initial TH-044 pass on the Sprint 1 release, then a controlled exercise with three defects. It reports that [PR #75](https://github.com/Snnn3/SurveyHub/pull/75) fixed them and that TH-044 retested UAT-02, UAT-03, and UAT-06 as 3/3 PASS on pre-main candidate `db8792a21b90e27d55da0df25d8b482e393e8c26` / revision `s7c512824-uatfix-db8792a`. The public record says this acceptance applies to that candidate only and that main revision `s7c512824-00016-nvg` was not independently retested.

A local Lab 6 submission-source package contains a later note reporting all seven Sprint 1 cases passed for main revision `s7c512824-00016-nvg` / commit `da9c2f2fd9cd6e92ee530b524a4db2dae979b2ee`, with two screenshots copied into this folder. That package is not part of the public repository, and its reported version/acceptance conflicts with the public #65 completion record. Therefore this register records the later claim as **unverified provenance**, not as public proof that main or Sprint 2/3 was independently accepted. The copied screenshots are historical only and do not prove the #104 candidate was tested.

| ID | Severity / type | Affected behavior and user impact | Disposition, owner, version, and evidence | Status |
|---|---|---|---|---|
| TH044-EX-01 | Critical (as proposed in #65; rationale not recorded there) | Saving an edited draft could drop its description after reload, losing owner-entered survey content. The data-loss impact is the rationale for retaining the proposed Critical label; it has not been independently re-rated here. | Fix/disposition owner: TH-019 / @YummieGG (PR #75 author). Public retest reports UAT-02 step 5 PASS on `db8792a21b90e27d55da0df25d8b482e393e8c26` / `s7c512824-uatfix-db8792a`; TH-044 also retested current candidate UAT-02 step 5 PASS on `d59bf963`. Engineering RED/GREEN and CI run are in [PR #75](https://github.com/Snnn3/SurveyHub/pull/75). | Candidate retest PASS; EVID-UAT-02-03a. |
| TH044-EX-02 | Major (as proposed in #65; rationale not recorded there) | A zero-response survey summary could show one response, misreporting survey activity and owner decisions. The incorrect aggregate is the rationale for retaining the proposed Major label; it has not been independently re-rated here. | Fix/disposition owner: TH-019 / @YummieGG (PR #75 author). Public retest reports UAT-06 step 1 PASS on the `db8792a` candidate; TH-044 also retested current-candidate UAT-06 and UAT-S3-01 empty state. | Candidate retest PASS; EVID-UAT-06-01 and EVID-UAT-S3-01-02. |
| TH044-EX-03 | Major (as proposed in #65; rationale not recorded there) | A valid filled required short-text answer could be rejected, blocking a respondent from completing the survey. The blocked core journey is the rationale for retaining the proposed Major label; it has not been independently re-rated here. | Fix/disposition owner: TH-019 / @YummieGG (PR #75 author). Public retest reports UAT-03 step 5 PASS on the `db8792a` candidate; TH-044 also retested current-candidate UAT-03 step 5. | Candidate retest PASS; EVID-UAT-03-03. |
| TH044-DOC-01 | Minor documentation finding (register rationale) | The Lab 6 handoff pointed to an invalid Sprint 1 contract path; testers could have difficulty finding the expected behavior. The problem affected discoverability only and had no runtime behavior impact, so it is recorded as Minor. | Product team corrected the canonical path to `docs/sprints/sprint-1/`; this plan's reused handoff now resolves to that directory. The public record does not show an independent retest of the documentation finding. Owner: TH-019 docs owner; recheck the links in the candidate handoff. | Corrected by product team; independent recheck not recorded. |
| TR-01 | Evidence provenance gap (not a product defect; severity N/A) | Public #65 and the local submission-source note disagree about independent acceptance of main revision `s7c512824-00016-nvg`. This makes the historical main acceptance difficult to verify from public evidence. | Preserve both source claims and the limitation above. Owner: TH-019 release coordinator; next action: obtain the independent tester's versioned decision record in the private course handoff and align the public record if allowed. No fix/retest version is asserted. | Open for historical clarification; does not replace or block the new #104 run. |
| TH044-F01 | Minor, cosmetic | On Eligibility and schedule, saving one section shows “Saving…” on both save buttons; no data loss observed. | Owner: TH-019 accepted this as a documented Minor limitation on 13 Dec 2026. No fix or candidate retest is planned for this course submission. Evidence: `EVID-OBS-01`. | Accepted limitation; unfixed. |
| TH044-F02 | Minor, usability | Invalid email or past deadline is correctly rejected, but feedback only says “Validation error: Invalid survey policy data.” and does not identify the field/reason. | Owner: TH-019 accepted this as a documented Minor limitation on 13 Dec 2026. Invalid values remain rejected and saved data is unchanged. No fix or candidate retest is planned for this course submission. Evidence: `EVID-OBS-02a/b`. | Accepted limitation; unfixed. |

Historical screenshot evidence included in this repository:

- [TH-044 UAT-04 cross-receipt denial](issue-103/historical-sprint-1/TH044-RT3-UAT04-cross-receipt-denied.jpg)
- [TH-044 UAT-05 receipt after reload](issue-103/historical-sprint-1/TH044-RT3-UAT05-receipt-reloaded.jpg)

These images are preserved solely as historical Sprint 1 evidence. They are not evidence for the pre-release candidate.

## 7. Defect, technical debt, exclusions, and remaining checks

| Category | Item and impact | Next action / blocker |
|---|---|---|
| Documented technical debt | Production-grade rate limiting and WAF are not implemented; basic input limits exist. Abuse protection is weaker than a production deployment should have. | Retain as known debt; product/security owner should define and schedule controls. It is not a claim of a candidate defect and is not a blocker for this scoped UAT unless a security check shows a required behavior fails. |
| Documented technical debt | No refresh tokens; an expired session requires the user to sign in again. | Blocker status: non-blocking under the current SRS/traceability baseline; signing in again after expiry is expected. Keep the limitation in Final Delivery and verify expiry/logout behavior. Reassess only if the requirement changes or a security check fails. |
| Explicitly excluded scope | Self-registration, email verification, and password reset are outside the course baseline. | Do not report these as defects or debt unless the approved requirements change. |
| Defined design behavior | Scheduled close is evaluated lazily by server requests; no background scheduler is required. | Test read/submit behavior at and after the deadline; do not classify the lack of a background worker as a defect. |
| NFR-PERF-01 measured on candidate | 50 sequential authenticated reads of a seven-type form on exact candidate SHA `d59bf963`; p50 3.425 ms, p95 8.478 ms (<300 ms target), p99 40.319 ms. Environment and raw output are in `nfr-perf-01.json`. | Candidate benchmark meets target; repeat only if the final release build/environment changes materially. This engineering check is separate from UAT. |
| Candidate UAT complete; Minor findings accepted | TH-044 passed and accepted all 12 candidate cases with recorded limitations. On 13 Dec 2026, TH-019 accepted F01/F02 as documented Minor limitations; both remain unfixed. | Keep both findings visible in the defect register and include them in the release notes. Reopen if a code change is later made or the issue causes a greater impact. |
| Additional coverage limits | TH-044 did not exercise >25-response UI paging or screen-reader use. A separate 13 Dec engineering check, `F08-UI-PAGING-26`, used 26 synthetic responses on the exact candidate build: the UI showed 25 rows on page 1 and one on page 2; Next/Previous navigation, ordering, and the terminal Next state passed with no missing or duplicate row. This supplements the earlier three-response STS-S3-07 check but is not independent UAT. A controlled local fault injection, `ENGINEERING-FAULT-DB-01`, stopped an isolated PostgreSQL container before submission: the request returned HTTP 500, the answer remained in the form, and no response row was written. After the database returned, the same API process stayed at HTTP 503 during five probes at 500 ms intervals. The API was then restarted and retry returned HTTP 201 with one correct row; longer same-process recovery was not tested. No screen-reader run is recorded. The old TH-044 Cloud Run rows cannot be queried because the report says those test data were closed/deleted; UAT-S3-02 compared them through the app. | Keep TH-044's independent scope unchanged. Disclose both supplemental checks as engineering evidence, that same-process recovery was not established by the five short probes, the absent screen-reader check, and the unavailable historical TH-044 DB rows. The Final Delivery handout does not explicitly require screen-reader evidence. Final-release Cloud Run durability remains pending under Issue #104; the billing/Cloud SQL outage was not controlled fault injection. |

## 8. Final UAT record template

This blank form is retained for future runs. The completed TH-044 run is recorded in Section 5 and Appendix M. Copy one block per case and fill it only from observations during a new run.

| Field | Recorded value |
|---|---|
| Case / scope |  |
| Independent tester / team |  |
| Date/time and timezone |  |
| Source commit SHA / release ID |  |
| Serving deployment revision / URL |  |
| Browser / OS |  |
| Preconditions and synthetic data IDs |  |
| Expected result |  |
| Actual result |  |
| Status: PASS / FAIL / BLOCKED |  |
| Evidence IDs / safe links |  |
| Finding ID / severity rationale, if any |  |
| Blocker owner and next action, if any |  |

**Candidate independent acceptance decision:** Menelaus122 (TH-044) recorded **ACCEPT WITH RECORDED LIMITATIONS** on 12 December 2026 for the exact candidate and 12 listed cases. Rationale and limits are recorded in the full run report. **Final-release acceptance:** not yet recorded; the candidate decision does not transfer to a later final release. The developer's automated checks remain separate.

## 9. Sources and revision history

- Final Delivery v1 PDF, Section 3.4, Section 4.1-4.2 and submission checklist.
- [Issue #103](https://github.com/Snnn3/SurveyHub/issues/103) and [Issue #104](https://github.com/Snnn3/SurveyHub/issues/104).
- [Issue #65 public UAT record](https://github.com/Snnn3/SurveyHub/issues/65#issuecomment-7229622222), [PR #75](https://github.com/Snnn3/SurveyHub/pull/75), and [CI run #45708938571](https://github.com/Snnn3/SurveyHub/actions/runs/45708938571).
- Versioned Lab 6 SurveyHub UAT plan and Sprint 1-3 feature contracts linked above.

| Version | Date | Change | Status |
|---|---|---|---|
| 1.0 | 5 Dec 2026 | Re-read Final Delivery requirements; reused Lab 6 SurveyHub cases; added S2/S3 independent UAT cases, candidate run form, historical finding register, provenance caveat, and debt/exclusion list. | Plan prepared; final-candidate run and independent acceptance pending. |
| 1.1 | 5 Dec 2026 | Removed the proposed tester/team for the next UAT run; left the assignment open until the #104 candidate is ready. | Independent UAT still pending. |
| 1.2 | 5 Dec 2026 | Addressed PR review feedback: added the same-origin API helper, clarified UI/API-only checks and evidence IDs, aligned F-05/F-07 coverage mappings and executable cases, and clarified F-05's anonymous summary criterion to match its documented behavior. | Review fixes prepared; independent UAT remains pending. |
| 1.3 | 12 Dec 2026 | Recorded TH-044's 12/12 candidate results, operator-attributed UAT-S3-02 revision transition, tester acceptance with limitations, AI-assisted execution disclosure, evidence package, and unresolved Minor findings. | Candidate UAT complete; owner disposition pending. |
| 1.4 | 13 Dec 2026 | Recorded TH-019's decision to accept TH044-F01/F02 as Minor limitations, clarified the remaining UAT coverage limits, and distinguished candidate acceptance from final-release acceptance. | Candidate UAT and finding disposition complete; final release remains outstanding. |
