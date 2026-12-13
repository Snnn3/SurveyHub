# TH-044 independent UAT results: SurveyHub Sprint 3 final candidate

Filled from your packet `docs/sprints/sprint-3/uat-team-test-package.md` v1.0 (section numbers are yours).

**How the run was done.** A TH-044 member (Menelaus122) asked for the run and supplied the test password. The steps
were executed by an AI agent (Claude Code) that drove a Chromium browser with Playwright scripts, using your
`uatRequest` approach for the API-only checks. Expected results were taken from your plan and feature contracts. The
acceptance decision in section 6 was made by the tester, not by the agent.

## 2. Preflight

| Field | Entry |
|---|---|
| UAT run ID and packet version | TH044-SH-20261211-0300, packet 1.0 |
| Independent tester | Menelaus122 (TH-044); execution by an AI agent, see above |
| Independent team | TH-044 |
| Release operator / contact | TH-019 (recorded on your Issue #104) |
| Candidate release/tag ID | none supplied |
| Full source commit SHA | `d59bf963abea40a15b573be0d0fd675ce5e04a70` (from your record; the application does not show its build) |
| Image digest | `sha256:96251c1bd590dc1a4288159e3da07aa23de40f1680f801447e22f036d6f963c1` (from your record) |
| Cloud Run revision | `s7c512824-00023-hoj` (from your record) |
| Environment and region | tagged revision with 0 % of traffic on the team's demo service; it uses the team's Cloud SQL instance |
| Application URL and health | https://uat-sprint3-d59bf963---s7c512824-4d7hbszvwq-as.a.run.app ; `GET /api/health` 200, database up |
| Test start/end | 2026-12-11 02:39:30 +07:00 to 2026-12-12 19:55:00 +07:00 |
| Browser / OS | Chromium (Playwright, headless, time zone Asia/Bangkok) on Windows 11 |
| Synthetic accounts | Owner-1, Owner-2, Resp-1, Resp-2 |
| Data suffix | `UAT-TH044-20261211-0300-*`; all closed or deleted afterwards |
| Access handoff | password received privately; not in this packet |
| Candidate frozen? | Yes for UAT-01 to UAT-S3-01: no change was observed (11 Dec). For UAT-S3-02 the operator redeployed the same commit on 12 Dec at 19:50:56 as a new revision, as the case plans; the commit did not change. |

## 3. Result matrix

| Case | Tested version | Expected | Actual | Status | Evidence | Notes / blocker |
|---|---|---|---|---|---|---|
| UAT-01 | `d59bf963` / `s7c512824-00023-hoj` | Create, publish, two submissions, receipts persist, summary without identity | As expected: 2 responses, 1/1 split, one text answer, receipts unchanged after reload, no identity in the summary or its API | **PASS** | EVID-UAT-01-01..03 |  |
| UAT-02 | `d59bf963` / `s7c512824-00023-hoj` | Draft editing, publish rules, delete, close; invalid transitions refused | As expected, including all optional API steps and the one-option boundary | **PASS** | EVID-UAT-02-01..04 | A published survey offers "Edit details": approved Lab 7 change (#85, #86); the Sprint 1 step text predates it |
| UAT-03 | `d59bf963` / `s7c512824-00023-hoj` | Required answers, invalid payloads, one response, duplicate and closed refused | As expected, including the optional API steps (2,001 characters, wrong type, duplicate) | **PASS** | EVID-UAT-03-01, -03..05 | -02 is API-only: see the step table |
| UAT-04 | `d59bf963` / `s7c512824-00023-hoj` | Role, ownership and receipt privacy | Every forbidden call answered 401/403 with the contracted code and no data; seeded survey untouched | **PASS** | EVID-UAT-04-02..05 | -01 is API-only |
| UAT-05 | `d59bf963` / `s7c512824-00023-hoj` | Logout revokes the token; data persists | Old token answered 401 TOKEN_REVOKED; receipt and summary identical after a new sign-in | **PASS** | EVID-UAT-05-01..03 |  |
| UAT-06 | `d59bf963` / `s7c512824-00023-hoj` | Zero-response summary, then one response with the optional answer left out | Zero state without NaN; then Alpha 100 %, Beta 0 %, optional 0 answered | **PASS** | EVID-UAT-06-01..02 |  |
| UAT-07 | `d59bf963` / `s7c512824-00023-hoj` | Invalid and malformed login; no sensitive fields | Same message for known and unknown email; 400/401 as contracted; only data.token in the login answer | **PASS** | EVID-UAT-07-01a, -01b | -02, -03 are API-only |
| UAT-S2-01 | `d59bf963` / `s7c512824-00023-hoj` | Anonymous mode, identified compatibility, permissions | As expected: default IDENTIFIED, mode changes refused, anonymous receipt metadata only, summary without identity | **PASS** | EVID-UAT-S2-01-01, -02, -04..07 | The anonymous reference is covered in -05; -03 is API-only |
| UAT-S2-02 | `d59bf963` / `s7c512824-00023-hoj` | Seven new question types and their boundaries | Configuration survives reload; 14 invalid API values each 400 INVALID_ANSWER; typed receipt and summary correct; duplicate and close-while-open keep the answers | **PASS** | EVID-UAT-S2-02-01..07 |  |
| UAT-S2-03 | `d59bf963` / `s7c512824-00023-hoj` | Eligibility allowlist and scheduled close | Allowlist, time zone round trip, denials, expiry after a real wait and manual close behave as contracted | **PASS** | EVID-UAT-S2-03-01..08 | Two minor findings, TH044-F01 and TH044-F02 |
| UAT-S3-01 | `d59bf963` / `s7c512824-00023-hoj` | Charts, response browser, CSV and JSON exports | Charts, cursor pages, denials, identified and anonymous exports and empty exports match the F-08 contract, checked field by field | **PASS** | EVID-UAT-S3-01-01..03, -06; files in evidence/exports/ | Next/Previous buttons not exercised: they need more than 25 respondents; cursor paging was checked with limit=1 |
| UAT-S3-02 | `d59bf963` / `s7c512824-00023-hoj` | The same data after a restart or redeployment | before 2026-12-12 18:33:15 +07:00, after 2026-12-12 19:54:59 +07:00; health 200; changed: nothing. TH-019's operator redeployed the candidate on 2026-12-12 at 19:50:56 (as told by TH-019): old revision s7c512824-00023-hoj, new revision s7c512824-uat-261212125051-14878, commit d59bf963abea40a15b573be0d0fd675ce5e04a70, checked on the tag URL uat-s3-02-retest. The state before was kept at 18:33:15 on the old revision (77 minutes before the redeployment). The app shows no revision, so the revision is taken from TH-019's message | **PASS** | EVID-UAT-S3-02-01 (before), -02 (TH-019 message with the revisions), -03 (after) | The operation was done by TH-019 and is known to us only from their message; before-state kept 77 minutes before it. Earlier checks without a redeployment (11 Dec 19:47, 12 Dec 18:33) are not part of this result. |

**12 PASS, 0 FAIL, 0 BLOCKED**.

## 5. Findings

No critical or major defect was observed in the cases run.

| ID | Severity and why | What happens | Reproduce; expected / actual | Evidence |
|---|---|---|---|---|
| TH044-F01 | Minor: cosmetic, nothing is lost | On "Eligibility and schedule", saving one section shows the pending label on both | Draft, enter a respondent email, press **Save eligibility list**. Expected: only that button is pending. Actual: **Save schedule** also reads "Saving…". | EVID-OBS-01 |
| TH044-F02 | Minor: usability; the input is correctly refused and nothing changes | Validation message does not say what is wrong | Save `not-an-email` as a respondent, or a deadline in the past. Expected: the message names the field and the reason. Actual: both show "Validation error: Invalid survey policy data."; the field is not marked invalid. | EVID-OBS-02a, -02b |

Notes, not defects:

- "Edit details" on a published survey is your approved Lab 7 change; step 6 of UAT-02 in the reused plan still says there is no edit action.
- The page footer still reads "Lab 5 Deployment Demo".
- The summary page shows a long-text answer with its line break as a space; the export keeps the line break.

Your packet asks for a controlled exercise or a TA note when no defect remains (#103). That is for your team to arrange.

**Not covered by this run:** the engineering-only checks your plan lists (database rows, concurrent submissions, fault
injection), the Next/Previous buttons with more than 25 responses, and a screen reader.

## 6. Independent acceptance record

| Field | Entry |
|---|---|
| Accepted scope and case IDs | UAT-01, UAT-02, UAT-03, UAT-04, UAT-05, UAT-06, UAT-07, UAT-S2-01, UAT-S2-02, UAT-S2-03, UAT-S3-01, UAT-S3-02 |
| Exact candidate SHA | `d59bf963abea40a15b573be0d0fd675ce5e04a70` |
| Serving revision / URL | `s7c512824-00023-hoj` / https://uat-sprint3-d59bf963---s7c512824-4d7hbszvwq-as.a.run.app (UAT-S3-02 was checked after TH-019 redeployed the same commit as revision `s7c512824-uat-261212125051-14878` on 2026-12-12 at 19:50:56, tag URL https://uat-s3-02-retest---s7c512824-4d7hbszvwq-as.a.run.app) |
| Cases passed / failed / blocked / skipped | 12 / 0 / 0 / 0 |
| Open critical/major findings | none observed |
| Decision: ACCEPT / REJECT / ACCEPT WITH RECORDED LIMITATIONS | **ACCEPT WITH RECORDED LIMITATIONS** |
| Rationale and evidence IDs | All 12 agreed cases passed (UAT-01 to UAT-07, UAT-S2-01 to UAT-S2-03, UAT-S3-01, UAT-S3-02); none failed or was blocked. No critical or major finding was observed. Evidence IDs per case are in the results table; for UAT-S3-02 they are EVID-UAT-S3-02-01 to -03. Recorded limitations: (1) TH044-F01 (minor, EVID-OBS-01): on Eligibility and schedule, saving one section shows Saving… on both save buttons; nothing is lost. (2) TH044-F02 (minor, EVID-OBS-02a, -02b): for an invalid respondent email or a past deadline the message is Validation error: Invalid survey policy data. and does not name the field or the reason; the input is correctly refused. F01 and F02 are not fixed; the responsible owner (TH-019) is to fix them or accept them explicitly as limitations. (3) Not covered by this run: the Next/Previous buttons with more than 25 responses (cursor paging was checked through the API with limit=1), assistive technology such as a screen reader, and the engineering-only checks in the plan (database rows, concurrent submissions, fault injection). (4) The application does not show its build. The commit and the revisions (s7c512824-00023-hoj; for UAT-S3-02 the new revision s7c512824-uat-261212125051-14878, redeployed 2026-12-12 19:50:56) are taken from TH-019's records and messages, not verified by us. (5) The steps were executed by an AI agent (Claude Code) at the request of the tester, as stated at the top of this report. |
| Tester confirmation, name and date | Menelaus122, TH-044, 2026-12-12 (Asia/Bangkok) |

## 4. Appendix: every step

Times are +07:00. Screenshot files carry the evidence ID in their name.

### UAT-01

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 Owner-1 signs in | owner list opens, role SURVEY_OWNER shown | signed in; page /owner/surveys; header shows SURVEY_OWNER: true | PASS | 02:39:30 |
| 2 create and publish J01 | PUBLISHED, 2 questions, 0 responses | survey caae020a-9ed7-4905-a00d-a68a9aa5f256; list shows "UAT-TH044-20261211-0300-J01 PUBLISHED 2 questions • 0 responses • Updated 12/11/2026 Edit details Close Eligibility & schedule View summary " | PASS | 02:39:32 |
| 3 Resp-1 submits | listed as Not submitted; receipt says Your response is recorded, with the values and time | list showed "Not submitted UAT-TH044-20261211-0300-J01 Synthetic Sprint 1"; response 89b76ea6-407d-437e-9d73-3bfc57a08b5f; receipt: "Your response is recorded Survey response successfully recorded. Response ID: 89b76ea6-407d-437e-9d73-3bfc57a08b5f Submitted: 12/11/2026, 2:39:55 AM View receipt Your answers How clear was the guide? Clear One suggestion Keep examples concise. Return to survey" | PASS | 02:39:56 |
| 4 Resp-2 submits without the optional answer | accepted once; receipt shows Needs work | response 55ace8c3-b970-477c-abf9-719713083d0b; receipt: "Your response is recorded Survey response successfully recorded. Response ID: 55ace8c3-b970-477c-abf9-719713083d0b Submitted: 12/11/2026, 2:39:58 AM View receipt Your answers How clear was the guide? Needs work Return to surveys" | PASS | 02:39:59 |
| 5 receipt persists; no second submission | same receipt after reload and from the list; Completed; cannot start again | reload same: true; reopened same: true; list card "Completed UAT-TH044-20261211-0300-J01 Synthetic Sprint 1 acceptance journey 2 questions Start survey View receipt"; start disabled: true, start links: 0 | PASS | 02:40:01 |
| 6 owner summary on screen | Total 2; Clear 1 (50%), Needs work 1 (50%); Q2 1 answered with the one text; no identity | page text: "← Back to surveys UAT-TH044-20261211-0300-J01 PUBLISHED Refresh results Browse responses Download identified CSV Download identified JSON Synthetic Sprint 1 acceptance journey Created on 12/11/2026 TOTAL RESPONSES 2 1.How clear was the guide? 2 answered / 2 total responses Clear 1 (50.00%) Needs work 1 (50.00%) 2.One suggestion 1 answered / 2 total responses Keep examples concise."; identity markers found: 0 | PASS | 02:40:03 |
| 7 API: /auth/me and summary | 200 with identity and role, no passwordHash; summary 200 with no respondent identity | me 200, fields id,email,fullName,role; summary 200; identity strings in summary: none | PASS | 02:40:04 |

### UAT-02

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 save a draft without questions | created, listed as DRAFT | survey 852fcdda-46ad-45c6-9be5-aad9485a3f5a, status DRAFT | PASS | 02:40:35 |
| 2a publish with no question (screen) | editor says a question is needed; stays DRAFT | message "Reload saved draft Close Editor Survey structure must be completed before publishing: Survey must contain at least one question to be published."; requests sent: none; status DRAFT | PASS | 02:40:37 |
| 2b API: publish, close, respondent form | 400 INVALID_QUESTION_STRUCTURE; 400 INVALID_STATE_TRANSITION; 400 SURVEY_NOT_ACCEPTING_RESPONSES; not listed | publish 400 INVALID_QUESTION_STRUCTURE; close 400 INVALID_STATE_TRANSITION; form 400 SURVEY_NOT_ACCEPTING_RESPONSES; in active list: false; on screen: false; status DRAFT | PASS | 02:40:40 |
| 3 blank second option | Invalid survey structure. with an option error; PUT 400 VALIDATION_ERROR; Publish blocked; stays DRAFT | save requests: PUT 400 VALIDATION_ERROR; "Invalid survey structure." shown: true; publish requests: none; status DRAFT | PASS | 02:40:45 |
| 4 duplicate options Same / ' same ' | Invalid survey structure. with a duplicate error; PUT 400 VALIDATION_ERROR; stays DRAFT | requests: PUT 400 VALIDATION_ERROR; "Invalid survey structure." shown: true; duplicate named: true; status DRAFT | PASS | 02:40:46 |
| 5 edit twice, then reload | revised title, description, prompt and options are kept after each save | after first save: {"title":"UAT-TH044-20261211-0300-J02","description":"Edited synthetic description","prompt":"Pick one","options":["Alpha","Beta"]}; after second save and reload: {"title":"UAT-TH044-20261211-0300-J02-Edited","description":"Edited synthetic description","prompt":"Pick one - revised","options":["Alpha","Beta"]} | PASS | 02:41:27 |
| 6 publish from the list | PUBLISHED; no Edit or Delete action; detail 200 with publishedAt and ordered questions | card "UAT-TH044-20261211-0300-J02-Edited PUBLISHED 1 question • 0 responses • Updated 12/11/2026 Edit details Close Eligibility & schedule View summary"; actions: Edit details \| Close \| Eligibility & schedule \| View summary; detail 200, publishedAt set, options Alpha,Beta | PASS | 02:41:33 |
| 7 API: change, delete, republish a published survey | 400 SURVEY_NOT_EDITABLE twice; 400 INVALID_STATE_TRANSITION; unchanged | PUT 400 SURVEY_NOT_EDITABLE; DELETE 400 SURVEY_NOT_EDITABLE; publish 400 INVALID_STATE_TRANSITION; unchanged: true | PASS | 02:41:33 |
| 8 delete a draft with a question | removed from the list | draft b298969c-994f-47b0-a676-6d9201d8b164; dialog "Delete Draft Survey Are you sure you want to delete "UAT-TH044-20261211-0300-DELETE"? All associated questions and options will be permanently deleted. Cancel Delete"; in API list: false; on screen: 0 | PASS | 02:41:40 |
| 9 close the survey | CLOSED; says it cannot be reopened; summary still reachable; no edit, delete or close | dialog "Close Survey Are you sure you want to close "UAT-TH044-20261211-0300-J02-Edited"? Once closed, respondents can no longer submit responses and this survey cannot be reopened. Cancel Close Survey"; card "UAT-TH044-20261211-0300-J02-Edited CLOSED 1 question • 0 responses • Updated 12/11/2026 Eligibility & schedule View summary"; actions: Eligibility & schedule \| View summary | PASS | 02:41:44 |
| 10 closed survey: respondent and owner | no usable form (400 SURVEY_NOT_ACCEPTING_RESPONSES); publish/close 400 INVALID_STATE_TRANSITION; update/delete 400 SURVEY_NOT_EDITABLE; unchanged | page "This survey is no longer accepting responses.", submit buttons 0; form 400 SURVEY_NOT_ACCEPTING_RESPONSES; publish 400 INVALID_STATE_TRANSITION; close 400 INVALID_STATE_TRANSITION; PUT 400 SURVEY_NOT_EDITABLE; DELETE 400 SURVEY_NOT_EDITABLE; unchanged: true | PASS | 02:41:48 |
| optional: one-option publish through the API | create 201; publish 400 INVALID_QUESTION_STRUCTURE; stays DRAFT | create 201; publish 400 INVALID_QUESTION_STRUCTURE [{"field":"questions.0","message":"Choice questions must have at least 2 options.","code":"TOO_FEW_OPTIONS"}]; status DRAFT; cleanup 204 | PASS | 02:41:49 |

### UAT-03

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 create and publish J03 | PUBLISHED, 0 responses | survey 412e39fc-c90f-4bef-8d98-9b71bdb3450a, PUBLISHED, 0 responses | PASS | 02:42:24 |
| 2a submit with both empty (screen) | required messages; no response created | "This question is required." shown 2 times; POSTs from the page: none; responses 0 | PASS | 02:42:27 |
| 2b API: empty answers | 400 MISSING_REQUIRED_QUESTIONS naming both questions | 400 MISSING_REQUIRED_QUESTIONS; details {"questionIds":["7512227a-8dab-44ba-8622-fa383347d3f4","1fb890ec-f4c6-4913-a1b2-da633346511e"]}; responses 0 | PASS | 02:42:27 |
| 3 API: short text of 2,001 characters | 400 INVALID_ANSWER; nothing created | 400 INVALID_ANSWER; responses 0 | PASS | 02:42:29 |
| 4 API: options sent for the text question | 400 INVALID_ANSWER; nothing created | 400 INVALID_ANSWER; responses 0 | PASS | 02:42:29 |
| 5 valid submission | accepted; receipt shows both values; 1 response; counter limit 2,000 | counter "19/2,000"; receipt "Your response is recorded Survey response successfully recorded. Response ID: 7eebd33a-db8a-41c3-a120-9363e845b01d Submitted: 12/11/2026, 2:42:29 AM View receipt Your answers Choose one Alpha Short explanation Synthetic "; responses 1 | PASS | 02:42:31 |
| 6 second submission | 'You have already submitted a response to this survey.'; API 409 DUPLICATE_SUBMISSION; count 1; receipt unchanged | page shows the message: true; API 409 DUPLICATE_SUBMISSION; responses 1; receipt unchanged: true | PASS | 02:42:36 |
| 7 closed survey | no form; API 400 SURVEY_NOT_ACCEPTING_RESPONSES; count and receipt unchanged | page "This survey is no longer accepting responses.", submit buttons 0; form 400 SURVEY_NOT_ACCEPTING_RESPONSES; responses 1; receipt unchanged: true | PASS | 02:42:42 |

### UAT-04

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 no token: /auth/me and logout | 401 TOKEN_REQUIRED, no data | me 401 TOKEN_REQUIRED; logout 401 TOKEN_REQUIRED; data: none | PASS | 02:43:25 |
| 2 respondent tries owner routes | 403 FORBIDDEN_ROLE, nothing created; screen redirects to /surveys | list 403 FORBIDDEN_ROLE; create 403 FORBIDDEN_ROLE; data: none; survey created: false; /owner/surveys led to /surveys | PASS | 02:43:30 |
| 3 owner tries respondent routes | redirect to /owner/surveys; 403 FORBIDDEN_ROLE; count unchanged | /surveys led to /owner/surveys; submit 403 FORBIDDEN_ROLE; responses 2 -> 2 | PASS | 02:43:32 |
| 4 respondent opens another respondent's receipt | error, no answers; API 403 FORBIDDEN_CROSS_RESPONSE_ACCESS; own receipt still works | screen "You may only view your own response. Back to available surveys"; other's answer shown: false; API 403 FORBIDDEN_CROSS_RESPONSE_ACCESS; data: none; own card "Completed UAT-TH044-20261211-0300-J01 Synthetic Sprint 1 acc"; own receipt shows Needs work and not the other text: true | PASS | 02:43:37 |
| 5 another owner reads and changes the survey | own list without it; 403 FORBIDDEN_OWNERSHIP for all five | Owner-2 list has it: false; has the seed: true; GET / 403 FORBIDDEN_OWNERSHIP; PUT / 403 FORBIDDEN_OWNERSHIP; PATCH /publish 403 FORBIDDEN_OWNERSHIP; PATCH /close 403 FORBIDDEN_OWNERSHIP; DELETE / 403 FORBIDDEN_OWNERSHIP | PASS | 02:43:39 |
| 6 owner keeps own survey, cannot see the other's | own list has it, not the seed; unchanged; seed summary 403 FORBIDDEN_OWNERSHIP and Access Denied without statistics | list has own: true, seed: false; unchanged: true; own summary opens: true; seed API 403 FORBIDDEN_OWNERSHIP; screen "Access denied You do not have permission to view this survey summary. Back to surveys" | PASS | 02:43:43 |
| 7 the seeded survey of Owner-2 is untouched | still PUBLISHED | card "Owner 2 Course Pulse PUBLISHED 1 question • 0 responses • Updated 11/23/2026 Edit details Close Eligibility & schedule View summary" | PASS | 02:43:44 |
| 8 respondent calls the summary | 403 FORBIDDEN_ROLE, no data | 403 FORBIDDEN_ROLE; data: none | PASS | 02:43:44 |

### UAT-05

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 receipt after a new sign-in | Completed; same receipt as in UAT-01 | card "Completed UAT-TH044-20261211-0300-J01 Synthetic Sprint 1 acc"; same receipt: true | PASS | 02:43:49 |
| 2 log out | on /login; no token stored | page /login; token removed: true | PASS | 02:43:49 |
| 3 replay of the old token | 401 TOKEN_REVOKED | 401 TOKEN_REVOKED; data none | PASS | 02:43:49 |
| 4 sign in again and reload the receipt | same response and content | same receipt: true | PASS | 02:43:52 |
| 5 owner summary is unchanged | 2 responses, 1/1, one text answer | "TOTAL RESPONSES 2 1.How clear was the guide? 2 answered / 2 total responses Clear 1 (50.00%) Needs work 1 (50.00%) 2.One suggestion 1 answered / 2 total responses Keep examples concise." | PASS | 02:43:54 |

### UAT-06

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 summary with no responses | No responses submitted yet; total 0; answeredCount 0; option counts and percentages 0; no text answers | screen says no responses: true; NaN or Infinity on screen: false; total 0; answered 0/0; options 0:0,0:0; texts 0 | PASS | 02:44:19 |
| 2 one response without the optional text | accepted; receipt confirms Alpha | "Your response is recorded Survey response successfully recorded. Response ID: 3e628969-dff8-4d97-8900-9343e234c8c7 Submitted: 12/11/2026, 2:44:20 AM View receipt Your answers Choos" | PASS | 02:44:22 |
| 3 summary after one response | total 1; Alpha 1 (100%), Beta 0 (0%); optional answered 0; no identity | total 1; answered 1/0; Alpha 1 (100%), Beta 0 (0%); texts 0; identity in data: false; screen "TOTAL RESPONSES 1 1.Choose one 1 answered / 1 total responses Alpha 1 (100.00%) Beta 0 (0.00%) 2.Optional note 0 answered / 1 total responses No answers yet." | PASS | 02:44:23 |
| 4 close the temporary survey | CLOSED; no more responses | close 200; form 400 SURVEY_NOT_ACCEPTING_RESPONSES | PASS | 02:44:23 |

### UAT-07

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 wrong password, existing and unknown email | same message 'Invalid email or password.'; no token | 401 "Invalid email or password." token stored: false \| 401 "Invalid email or password." token stored: false | PASS | 02:44:23 |
| 2 malformed email and empty body | 400 VALIDATION_ERROR with field details; nothing echoed; no token | 400 VALIDATION_ERROR {"email":["Invalid email"]} echoed: 0 \| 400 VALIDATION_ERROR {"email":["Required"],"password":["Required"]} echoed: 0 | PASS | 02:44:23 |
| 3 wrong password through the API | 401 INVALID_CREDENTIALS; no token or hash | 401 INVALID_CREDENTIALS; sensitive fields: none | PASS | 02:44:23 |
| 4 successful sign-in: fields returned | login answer has data.token, no password or passwordHash; /auth/me has identity and role, nothing sensitive | sensitive field names in the login answer: data.token; /auth/me 200, sensitive: none | PASS | 02:44:25 |

### UAT-S2-01

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 new draft is identified; update without mode keeps it | IDENTIFIED in detail, list and editor | detail IDENTIFIED, list IDENTIFIED; update without mode 200; after: detail IDENTIFIED, list IDENTIFIED, editor Identified | PASS | 03:22:47 |
| 2 anonymous draft keeps its mode and shows a privacy notice | ANONYMOUS after reload, notice shown, owner detail and list say ANONYMOUS | editor Anonymous, after reload Anonymous; notice "Anonymous responses are not linked to the respondent’s identity. Each account can submit once, and the confirmation shows submission metadata only."; detail ANONYMOUS; list ANONYMOUS | PASS | 03:22:51 |
| 3 who may change the mode | 403 FORBIDDEN_ROLE; 403 FORBIDDEN_OWNERSHIP; 400 VALIDATION_ERROR; 400 SURVEY_NOT_EDITABLE; mode unchanged each time | respondent 403 FORBIDDEN_ROLE; other owner 403 FORBIDDEN_OWNERSHIP; unknown mode 400 VALIDATION_ERROR; mode IDENTIFIED; publish 200; change after publish 400 SURVEY_NOT_EDITABLE; mode IDENTIFIED; publish anonymous 200 | PASS | 03:22:52 |
| 4a identified receipt after reload | keeps the answers | "Your response is recorded Survey response successfully recorded. Response ID: 16410fff-bfdb-4152-a1a1-9133e9d21545 Submitted: 12/11/2026, 3:22:53 AM View receipt Your answers Pick one Alpha Say something Synthetic answer 20261211-0300 Return to surveys" | PASS | 03:22:55 |
| 4b anonymous form and receipt after reload | form explains anonymity; receipt has metadata only, answers [] | form notice present: true; receipt "Your response is recorded Survey response successfully recorded. This anonymous confirmation contains no answers. Keep the response ID for your records. Response ID: <reference> Submitted: 12/11/"; shows the answer: false; API fields answers,mode,responseId,submittedAt,surveyId; answers length 0 | PASS | 03:22:57 |
| 5a second anonymous submission | refused as a duplicate; count stays 1 | screen "← Available surveys UAT-TH044-20261211-0300-anonymous Your response will not be linked to your identity. You can submit once, and your confirmation will show su"; responses 1 | PASS | 03:23:01 |
| 5b the anonymous summary names nobody | no identity, response id or claim id; receipt still metadata only | markers found in the anonymous summary: none; buttons "Browse responses" on screen: false; receipt answers length 0 | PASS | 03:23:04 |
| 6 others | 403 FORBIDDEN_CROSS_RESPONSE_ACCESS; 403 FORBIDDEN_OWNERSHIP; the anonymous reference gives 200 with metadata only | identified receipt as Resp-2 403 FORBIDDEN_CROSS_RESPONSE_ACCESS; summary as Owner-2 403 FORBIDDEN_OWNERSHIP; anonymous reference as Resp-2 200, fields answers,mode,responseId,submittedAt,surveyId, answers length 0 | PASS | 03:23:04 |

### UAT-S2-02

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1a author, save, reload | order, type settings, option order and number bounds are unchanged | editor after reload: {"prompts":["Pick some","Tell us more","Yes or no","How much do you agree","Rate it","A whole number","A date","Optional second pick"],"min":["1","1"],"max":["2","2"],"numberMin":"2","numberMax":"8","options":["Red","Green","Blue","One","Two","Three"]} | PASS | 03:23:44 |
| 1b minimum 3 with maximum 2 | refused with safe feedback; editor keeps the values; saved draft unchanged | message "Invalid survey structure."; requests: PUT 400 VALIDATION_ERROR; still in editor: true; field still 3; saved draft unchanged: true | PASS | 03:23:46 |
| 2a required multi-choice left empty (screen) | stopped with a message; answers kept | requests sent 0; messages: Please complete all required questions. / Required / This question is required.; other answers kept: true | PASS | 03:24:42 |
| 2b three options where the maximum is two (screen) | stopped; answers kept | options ticked 3; requests sent 0; messages: Please correct the highlighted answers. / Required / Select within the allowed number of options. | PASS | 03:24:44 |
| 2c long text of spaces only (screen) | stopped; answers kept | requests sent 0; messages: Please complete all required questions. / Required / This question is required.; kept: true | PASS | 03:24:47 |
| 2d paste 10,001 characters into long text (screen) | the field stops at 10,000 | field holds 10000 characters | PASS | 03:24:48 |
| 2e fourteen invalid values through the API | each 400 INVALID_ANSWER; no response stored | same option twice: 400 INVALID_ANSWER; option of another question: 400 INVALID_ANSWER; 10,001 characters: 400 INVALID_ANSWER; unknown Yes/No option: 400 INVALID_ANSWER; unknown Likert option: 400 INVALID_ANSWER; rating 0: 400 INVALID_ANSWER; rating 6: 400 INVALID_ANSWER; rating 1.5: 400 INVALID_ANSWER; rating as text: 400 INVALID_ANSWER; integer 1: 400 INVALID_ANSWER; integer 9: 400 INVALID_ANSWER; integer 2.5: 400 INVALID_ANSWER; date 2025-02-29: 400 INVALID_ANSWER; timestamp as date: 400 INVALID_ANSWER; responses 0 | PASS | 03:24:52 |
| 3 valid boundary values, optional question skipped | accepted; the receipt after reload keeps every value and the date | 10,000 characters on the receipt: true; data has date 2024-02-29: true; screen shows Red, Green, Yes, Agree: true; screen date: 2024-02-29 | PASS | 03:24:56 |
| 4 owner summary | counts and number and date summaries match the one response; no identity | total 1; multi Red,Green at 100%; yes/no Yes; Likert Agree; rating average 5; integer average 8; date 2024-02-29 x1; optional answered 0; identity present: false | PASS | 03:25:59 |
| 5 respondent opens the summary | redirect to /surveys; API 403 FORBIDDEN_ROLE without data | led to /surveys; API 403 FORBIDDEN_ROLE; data: none | PASS | 03:25:01 |
| 6 second, different submission | duplicate message; attempted values kept; receipt not replaced; count 1 | message shown: true; values kept: true; receipt unchanged: true; responses 1 | PASS | 03:25:05 |
| 7 owner closes while the form is open, then submit | closed message; answers kept; no receipt; count unchanged | publish 200, close 200; message "← Available surveys UAT-TH044-20261211-0300-TYPES-CLOSE This survey is no longer accepting responses."; form still shown: true; answers kept: true; went to a receipt: false; responses 0 | PASS | 03:26:03 |

### UAT-S2-03

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 allowlist: add, reload, empty, add again | loading and success feedback; reloads the account; an empty list can be saved | pending: buttons "Saving…,Saving…,Clear schedule", 3 disabled, live text ""; after save "Eligibility list saved."; reload shows "resp1@survey.local"; after emptying "Eligibility list saved.", reload shows "", stored []; added again "Eligibility list saved.", stored ["resp1@survey.local"] | PASS | 03:27:22 |
| 2 schedule on a draft | feedback; same instant after reload; clear gives closesAt null; draft form 400 SURVEY_NOT_ACCEPTING_RESPONSES without questions | entered 2026-12-20T10:30, Time zone: Asia/Bangkok; pending: buttons "Saving…,Saving…,Clear schedule", 3 disabled, live text ""; after save "Schedule saved."; reload shows 2026-12-20T10:30; API closesAt 2026-12-20T03:30:00.000Z; after clear "Schedule cleared.", closesAt null; Resp-2 form 400 SURVEY_NOT_ACCEPTING_RESPONSES, data none; publish 200 | PASS | 03:27:34 |
| 3a schedule on the published survey | set and change a future time; saved value, reload and time zone correct | first "Schedule saved." -> 2026-12-21T02:00:00.000Z; later "Schedule saved.", reload shows 2026-12-22T18:45 -> 2026-12-22T11:45:00.000Z; API with +07:00 200 -> 2026-12-23T01:00:00.000Z | PASS | 03:27:43 |
| 3b rejected eligibility lists | screen validation; 400 VALIDATION_ERROR or 400 INVALID_ELIGIBILITY as listed; saved list unchanged | screen "Validation error: Invalid survey policy data." (aria-invalid null); malformed: 400 VALIDATION_ERROR; duplicate: 400 VALIDATION_ERROR; unknown: 400 INVALID_ELIGIBILITY; owner account: 400 INVALID_ELIGIBILITY; malformed and unknown: 400 VALIDATION_ERROR; list unchanged: true ["resp1@survey.local"] | PASS | 03:27:47 |
| 4 wrong role, other owner, unknown survey | 403 FORBIDDEN_ROLE; 403 FORBIDDEN_OWNERSHIP; 404 NOT_FOUND; no data; generic denial on screen | Resp-1: GET eligibility 403 FORBIDDEN_ROLE, PUT eligibility 403 FORBIDDEN_ROLE, GET schedule 403 FORBIDDEN_ROLE, PATCH schedule 403 FORBIDDEN_ROLE \| Owner-2: GET eligibility 403 FORBIDDEN_OWNERSHIP, PUT eligibility 403 FORBIDDEN_OWNERSHIP, GET schedule 403 FORBIDDEN_OWNERSHIP, PATCH schedule 403 FORBIDDEN_OWNERSHIP \| unknown id: GET eligibility 404 NOT_FOUND, PUT eligibility 404 NOT_FOUND, GET schedule 404 NOT_FOUND, PATCH schedule 404 NOT_FOUND \| Owner-2 screen "← Owner surveys Eligibility and schedule Choose who can respond and when the survey stops accepting responses. Access denied."; settings unchanged: true | PASS | 03:27:50 |
| 5 listed and unlisted respondents | listed sees it; unlisted does not and gets 403 NOT_ELIGIBLE without questions; empty list opens it; restoring excludes again | Resp-1 listed true, form 200; Resp-2 listed false, form 403 NOT_ELIGIBLE data none, screen "You are not eligible to access this survey."; emptied 200 -> Resp-2 listed true, form 200; restored 200 -> listed false, form 403 NOT_ELIGIBLE; stored ["resp1@survey.local"] | PASS | 03:27:58 |
| 6 past and zone-free deadlines | 400 VALIDATION_ERROR twice; last deadline kept; screen validation for an invalid date | past 400 VALIDATION_ERROR; without zone 400 VALIDATION_ERROR; screen "Validation error: Invalid survey policy data."; kept true | PASS | 03:28:02 |
| 7 after the deadline | still listed, not accepting, Start disabled; form 400 SURVEY_NOT_ACCEPTING_RESPONSES for both; count unchanged; clearing the deadline reopens it | deadline 2026-12-10T20:29:02.267Z (200); card "Not submitted UAT-TH044-20261211-0300-POLICY 1 questions Start survey This survey is no longer accepting responses.", Start disabled true, links 0; active item acceptingResponses false; Resp-1 400 SURVEY_NOT_ACCEPTING_RESPONSES, Resp-2 400 SURVEY_NOT_ACCEPTING_RESPONSES; status PUBLISHED; responses 0 -> 0; cleared 200 closesAt null; form again 200 | PASS | 03:29:12 |
| 8 after a manual close | both changes 400 SURVEY_NOT_EDITABLE; list and empty schedule unchanged | close 200; allowlist 400 SURVEY_NOT_EDITABLE; schedule 400 SURVEY_NOT_EDITABLE; stored list ["resp1@survey.local"], closesAt null, status CLOSED; screen "← Owner surveys Eligibility and schedule Choose who can respond and when the survey stops accepting responses. Eligible respondents Leave the list empty to allow any respondent. Enter one respondent email per line. This " | PASS | 03:29:15 |

### UAT-S3-01

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| 1 charts of the identified survey | right type and order per question, zero buckets shown, answered and total counts, two-decimal percentages, text not charted, no NaN | total 2; single: Alpha, first=1/50; Beta "two"=1/50; ตัวเลือก 3=0/0; multi percentages 50,50,50; rating 0,1,0,0,1 average 3.5; integer answered 1; dates 2024-02-29,2026-12-11; NaN on screen: false | PASS | 03:30:45 |
| 2 response browser and cursor pages | rows with respondent and typed answers; limit=1 gives two pages in submit order; the last has no cursor | screen shows both respondents: true; page 1: resp1@survey.local (1 item, cursor given); page 2: resp2@survey.local, cursor null; in submit order: true; page 1 values ["=1+1",5,"2024-02-29"]; page 2 optional [null,null]; bad cursor 400 VALIDATION_ERROR, limit 0 400 VALIDATION_ERROR, limit 101 400 VALIDATION_ERROR | PASS | 03:30:47 |
| 3 other owner, respondent, anonymous browser | 403 FORBIDDEN_OWNERSHIP / FORBIDDEN_ROLE without data; anonymous browser 403 ANONYMOUS_RAW_RESPONSES_DISABLED; no browse control | Owner-2 responses: 403 FORBIDDEN_OWNERSHIP; Owner-2 export?format=csv: 403 FORBIDDEN_OWNERSHIP; Owner-2 export?format=json: 403 FORBIDDEN_OWNERSHIP; Resp-1 responses: 403 FORBIDDEN_ROLE; Resp-1 export?format=csv: 403 FORBIDDEN_ROLE; Resp-1 export?format=json: 403 FORBIDDEN_ROLE; anonymous browser 403 ANONYMOUS_RAW_RESPONSES_DISABLED, data none; browse control on anonymous summary: 0 | PASS | 03:30:49 |
| 4a identified CSV | exact header, one row per response and question in order, typed cells, Unicode and quoting kept, formula text prefixed with an apostrophe | file survey-47f864ea-438c-483e-8200-b169d1234f19-identified.csv; 18 rows; line breaks outside quotes other than CRLF: 0; =1+1 exported as "'=1+1"; checks failed: none | PASS | 03:30:51 |
| 4b identified JSON | schemaVersion 1, responses in submit order, answers in question order, typed values, null where unanswered; saved data unchanged | file survey-47f864ea-438c-483e-8200-b169d1234f19-identified.json; 2 responses; checks failed: none | PASS | 03:30:53 |
| 5 anonymous CSV and JSON | aggregates only: no identity, ids, timestamps or raw text; contract header and schema; percentages empty for text, integer and date rows | files survey-39d00c00-7e22-4241-b004-c1f8c6572542-aggregate.csv, survey-39d00c00-7e22-4241-b004-c1f8c6572542-aggregate.json; header as contract: true; forbidden strings: none; text rows answered_count:1,answered_count:1; integer/date percentages ""; single choice 1@100,0@0,0@0; JSON mode ANONYMOUS, total 1, 9 questions | PASS | 03:30:56 |
| 6 empty surveys: screen and exports | empty state without NaN; identified CSV header only and responses []; anonymous zero rows, totalResponses 0 and questions []; counts unchanged | screen says no responses: true, NaN: false; identified CSV rows 0, header ok true; JSON responses []; anonymous CSV rows 22, non-zero counts 0, percentages ""; JSON total 0, questions 0; response counts 2,1,0,0 -> 2,1,0,0 | PASS | 03:31:04 |

### UAT-S3-02

| Step | Expected | Observed | Status | Time |
|---|---|---|---|---|
| saved data after the restart or redeployment | healthy; the same survey, receipt, summary and export | before 2026-12-12 18:33:15 +07:00, after 2026-12-12 19:54:59 +07:00; health 200; changed: nothing. TH-019's operator redeployed the candidate on 2026-12-12 at 19:50:56 (as told by TH-019): old revision s7c512824-00023-hoj, new revision s7c512824-uat-261212125051-14878, commit d59bf963abea40a15b573be0d0fd675ce5e04a70, checked on the tag URL uat-s3-02-retest. The state before was kept at 18:33:15 on the old revision (77 minutes before the redeployment). The app shows no revision, so the revision is taken from TH-019's message | PASS | 19:55:00 |
