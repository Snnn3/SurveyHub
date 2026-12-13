import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { signIn, signOut } from './auth';

const evidenceDir = process.env.D2_EVIDENCE_DIR;
type DemoCapture = {
  filename?: string;
  feature: string;
  testId: string;
  role: string;
  observation: string;
  candidateSha: string;
};
type CaptureDetails = Omit<DemoCapture, 'candidateSha'>;

const captures: DemoCapture[] = [];
let candidateSha: string | undefined;

function getCandidateSha(): string {
  candidateSha ??= execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  return candidateSha;
}

function recordCapture(details: CaptureDetails): void {
  captures.push({ ...details, candidateSha: getCandidateSha() });
}

async function capture(page: Page, details: CaptureDetails & { filename: string }): Promise<void> {
  if (!evidenceDir) return;
  await mkdir(evidenceDir, { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(evidenceDir, details.filename), fullPage: true });
  recordCapture(details);
}

async function createAndPublishSurvey(
  page: Page,
  title: string,
  prompt: string,
  beforePublish?: (page: Page) => Promise<void>,
): Promise<string> {
  await page.getByRole('link', { name: /New Survey/ }).click();
  await page.getByLabel('Survey Title').fill(title);
  await page.getByRole('button', { name: '+ Single Choice' }).click();
  await page.locator('#prompt-0').fill(prompt);
  await page.getByRole('textbox', { name: 'Question 1 Option 1' }).fill('Yes');
  await page.getByRole('textbox', { name: 'Question 1 Option 2' }).fill('No');
  await beforePublish?.(page);

  const createResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/surveys') && response.request().method() === 'POST' && response.status() === 201
  );
  const publishResponse = page.waitForResponse((response) =>
    response.url().match(/\/api\/surveys\/[0-9a-f-]+\/publish$/) !== null && response.request().method() === 'PATCH'
  );
  await page.getByRole('button', { name: 'Publish Survey' }).click();
  const created = await createResponse;
  const surveyId = (await created.json()).data.id as string;
  const published = await publishResponse;
  expect(published.status()).toBe(200);
  await expect(page).toHaveURL(/\/owner\/surveys$/);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  return surveyId;
}

test.afterAll(async () => {
  if (!evidenceDir) return;
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(path.join(evidenceDir, 'capture-manifest.json'), `${JSON.stringify({
    candidateSha: getCandidateSha(),
    capturedAt: new Date().toISOString(),
    screenshots: captures,
  }, null, 2)}\n`);
});

test('D2 demo: F-06 authoring, typed response, and persisted summary', async ({ page }) => {
  test.skip(!evidenceDir, 'Set D2_EVIDENCE_DIR to run the D2 evidence-capture suite.');
  const title = `D2 F-06 ${Date.now()}`;
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  const surveyId = await createAndPublishSurvey(page, title, 'Was this survey useful?', async (editorPage) => {
    await editorPage.getByLabel('Additional question type').selectOption('RATING');
    await editorPage.locator('#prompt-1').fill('How would you rate this?');
    await capture(editorPage, {
      filename: 'd2-f06-authoring.png',
      feature: 'F-06',
      testId: 'AC-F06-01 (single-choice/rating subset), AC-F06-06',
      role: 'Survey owner',
      observation: 'Configured a required single-choice question and a required 1–5 rating question before publishing.',
    });
  });
  await signOut(page);

  await signIn(page, 'resp1@survey.local', '/surveys');
  await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
  await page.getByLabel('Yes', { exact: true }).check();
  await page.getByRole('group', { name: 'Rating from 1 to 5' }).getByLabel('5', { exact: true }).check();
  const submitResponse = page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/responses`) && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Submit response' }).click();
  expect((await submitResponse).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();

  await signOut(page);
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/summary`);
  await expect(page.getByText('Total responses', { exact: true }).locator('..')).toContainText('1');
  await expect(page.locator('[aria-label="How would you rate this? numeric summary"]')).toContainText('Average');
  await expect(page.locator('[aria-label="How would you rate this? numeric summary"]')).toContainText('5');
  await capture(page, {
    filename: 'd2-f06-persisted-summary.png',
    feature: 'F-06',
    testId: 'AC-F06-06, AC-F06-09',
    role: 'Survey owner',
    observation: 'A fresh owner summary read shows the saved response count and rating value (average 5).',
  });
});

test('D2 demo: F-07 eligibility rejection and owner-role denial', async ({ page }) => {
  test.skip(!evidenceDir, 'Set D2_EVIDENCE_DIR to run the D2 evidence-capture suite.');
  const title = `D2 F-07 ${Date.now()}`;
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  const surveyId = await createAndPublishSurvey(page, title, 'May I submit this survey?');
  await page.goto(`/owner/surveys/${surveyId}/policies`);
  await expect(page.getByRole('heading', { name: 'Eligible respondents' })).toBeVisible();
  await page.getByLabel('Respondent emails').fill('resp2@survey.local');
  const savePolicy = page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/eligibility`) && response.request().method() === 'PUT'
  );
  await page.getByRole('button', { name: 'Save eligibility list' }).click();
  expect((await savePolicy).status()).toBe(200);
  await expect(page.getByRole('status')).toContainText('Eligibility list saved.');
  await page.reload();
  await expect(page.getByLabel('Respondent emails')).toHaveValue('resp2@survey.local');
  await capture(page, {
    filename: 'd2-f07-eligibility-saved.png',
    feature: 'F-07 eligibility',
    testId: 'AC-S2-03-02, AC-S2-03-06',
    role: 'Survey owner',
    observation: 'The published survey retains the saved allowlist after a fresh policy-page load.',
  });
  await signOut(page);

  await signIn(page, 'resp1@survey.local', '/surveys');
  const rejectedForm = page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/form`) && response.request().method() === 'GET'
  );
  await page.goto(`/surveys/${surveyId}/take`);
  const rejected = await rejectedForm;
  expect(rejected.status()).toBe(403);
  const rejectionBody = await rejected.json();
  expect(rejectionBody.error.code).toBe('NOT_ELIGIBLE');
  await expect(page.getByRole('alert')).toContainText('not eligible');
  await capture(page, {
    filename: 'd2-f07-ineligible-respondent.png',
    feature: 'F-07 eligibility',
    testId: 'AC-S2-03-03, AC-S2-03-07',
    role: 'Respondent not on the allowlist',
    observation: 'The actual form request is rejected by the API with HTTP 403 NOT_ELIGIBLE; no survey form is shown.',
  });

  const respondentToken = await page.evaluate(() => localStorage.getItem('token'));
  const denied = await page.request.get(new URL(`/api/surveys/${surveyId}/summary`, page.url()).toString(), {
    headers: { Authorization: `Bearer ${respondentToken}` },
  });
  expect(denied.status()).toBe(403);
  const deniedBody = await denied.json();
  expect(deniedBody.error.code).toBe('FORBIDDEN_ROLE');
  expect(deniedBody.data).toBeUndefined();
  if (evidenceDir) {
    await writeFile(path.join(evidenceDir, 'd2-f07-forbidden-role.json'), `${JSON.stringify({
      request: `GET /api/surveys/${surveyId}/summary`,
      callerRole: 'RESPONDENT',
      status: denied.status(),
      errorCode: deniedBody.error.code,
      responseContainsSurveyData: Object.hasOwn(deniedBody, 'data'),
      candidateSha: getCandidateSha(),
    }, null, 2)}\n`);
  }
  recordCapture({ filename: 'd2-f07-forbidden-role.json', feature: 'F-07 authorization', testId: 'AC-S2-03-01', role: 'Respondent requesting owner summary', observation: 'Live API request returns HTTP 403 FORBIDDEN_ROLE with no survey data.' });

  await signOut(page);
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  const summaryResponse = await page.request.get(new URL(`/api/surveys/${surveyId}/summary`, page.url()).toString(), {
    headers: { Authorization: `Bearer ${await page.evaluate(() => localStorage.getItem('token'))}` },
  });
  expect(summaryResponse.status()).toBe(200);
  expect((await summaryResponse.json()).data.totalResponses).toBe(0);
  recordCapture({ feature: 'F-07 eligibility', testId: 'AC-S2-03-03, AC-S2-03-07', role: 'Automated API/database verification', observation: 'After the rejected attempt, owner summary still reports zero responses; the rejected request wrote no submission.' });
});

test('D2 demo: F-08 identified CSV export and inspectable downloaded data', async ({ page }) => {
  test.skip(!evidenceDir, 'Set D2_EVIDENCE_DIR to run the D2 evidence-capture suite.');
  const title = `D2 F-08 CSV ${Date.now()}`;
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  const surveyId = await createAndPublishSurvey(page, title, 'Which option best describes the result?');
  await signOut(page);

  await signIn(page, 'resp1@survey.local', '/surveys');
  await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
  await page.getByLabel('Yes', { exact: true }).check();
  await page.getByRole('button', { name: 'Submit response' }).click();
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();
  await signOut(page);

  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/summary`);
  await expect(page.getByText('Total responses', { exact: true }).locator('..')).toContainText('1');
  await capture(page, {
    filename: 'd2-f08-csv-summary.png',
    feature: 'F-08 CSV slice',
    testId: 'AC-S3-02; STS-S3-01 (identified CSV slice)',
    role: 'Survey owner',
    observation: 'The owner summary is re-read from the API and displays the saved response before export.',
  });
  const downloadReady = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download identified CSV with raw answers' }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe(`survey-${surveyId}-identified.csv`);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const csv = await readFile(downloadPath!, 'utf8');
  expect(csv.split('\r\n')[0]).toContain('survey_id,survey_title,response_id,submitted_at,respondent_id');
  expect(csv).toContain(title);
  expect(csv).toContain('Which option best describes the result?');
  expect(csv).toContain('Yes');
  if (evidenceDir) {
    await copyFile(downloadPath!, path.join(evidenceDir, 'd2-f08-export.csv'));
    const outputPage = await page.context().newPage();
    await outputPage.setViewportSize({ width: 1600, height: 1000 });
    const escapedCsv = csv.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    await outputPage.setContent(`<html><body style="font: 16px/1.5 ui-monospace, monospace; margin: 24px"><h1 style="font: 700 24px/1.3 system-ui">Downloaded identified CSV</h1><pre style="white-space: pre-wrap; overflow-wrap: anywhere">${escapedCsv}</pre></body></html>`);
    await outputPage.screenshot({ path: path.join(evidenceDir, 'd2-f08-csv-output.png'), fullPage: true });
    await outputPage.close();
    recordCapture({ filename: 'd2-f08-csv-output.png', feature: 'F-08 CSV slice', testId: 'AC-S3-02; STS-S3-01 (identified CSV slice)', role: 'Survey owner', observation: 'Browser-rendered view of the actual downloaded CSV; the companion CSV file is d2-f08-export.csv.' });
  }
});

test('D2 demo: Sprint 1 owner-to-respondent journey and receipt survives reload', async ({ page }) => {
  test.skip(!evidenceDir, 'Set D2_EVIDENCE_DIR to run the D2 evidence-capture suite.');
  const title = `D2 Sprint 1 continuity ${Date.now()}`;
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  const surveyId = await createAndPublishSurvey(page, title, 'Was this survey useful?');
  await signOut(page);

  await signIn(page, 'resp1@survey.local', '/surveys');
  await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
  await page.getByLabel('Yes', { exact: true }).check();
  await page.getByRole('button', { name: 'Submit response' }).click();
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();
  await expect(page.getByText('Yes', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();
  await expect(page.getByText('Yes', { exact: true })).toBeVisible();
  await capture(page, {
    filename: 'd2-sprint1-receipt-reloaded.png',
    feature: 'Sprint 1 continuity',
    testId: 'STS-E2E-01; AC-F02-02, AC-F02-06, AC-F03-03',
    role: 'Respondent',
    observation: 'The identified receipt and answer are reloaded from the persisted response.',
  });

  await signOut(page);
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/summary`);
  await expect(page.getByText('Total responses', { exact: true }).locator('..')).toContainText('1');
  await capture(page, {
    filename: 'd2-sprint1-owner-summary.png',
    feature: 'Sprint 1 continuity',
    testId: 'STS-E2E-01; AC-F04-01',
    role: 'Survey owner',
    observation: 'The owner summary shows the single saved respondent submission after the end-to-end journey.',
  });
});
