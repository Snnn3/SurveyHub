import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { signIn, signOut } from './auth';

async function downloadExport(page: Page, buttonName: string, expectedFilename: string): Promise<string> {
  const downloadWait = page.waitForEvent('download');
  await page.getByRole('button', { name: buttonName }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe(expectedFilename);
  return readFile((await download.path())!, 'utf8');
}

async function publishAndGetSurveyId(page: Page): Promise<string> {
  const createResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/surveys') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Publish Survey' }).click();
  const created = await createResponse;
  expect(created.status()).toBe(201);
  const surveyId = (await created.json()).data.id as string;
  expect(surveyId).toMatch(/^[0-9a-f-]{36}$/i);
  return surveyId;
}

test('F-08 E2E normal: owner views charts, downloads CSV/JSON exports, and browses identified responses', async ({ page }) => {
  const title = `F-08 Identified E2E ${Date.now()}`;

  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.getByRole('link', { name: /New Survey/ }).click();
  await page.getByLabel('Survey Title').fill(title);
  await page.getByRole('button', { name: '+ Single Choice' }).click();
  await page.getByPlaceholder('e.g. How satisfied are you with the course?').first().fill('Preferred track?');
  await page.getByRole('textbox', { name: 'Question 1 Option 1' }).fill('Backend');
  await page.getByRole('textbox', { name: 'Question 1 Option 2' }).fill('Frontend');

  await page.getByRole('button', { name: '+ Short Text' }).click();
  await page.getByPlaceholder('e.g. How satisfied are you with the course?').nth(1).fill('Optional comment');
  await page.getByLabel('Required').nth(1).uncheck();

  const surveyId = await publishAndGetSurveyId(page);
  await expect(page.getByText(title)).toBeVisible();

  // Respondent 1 submits both questions
  await signOut(page);
  await signIn(page, 'resp1@survey.local', '/surveys');
  await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
  await page.getByLabel('Backend', { exact: true }).check();
  await page.getByLabel('Your answer').fill('Great sprint 3 analytics');
  await page.getByRole('button', { name: 'Submit response' }).click();
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();

  // Respondent 2 submits choice only (leaves optional text unanswered)
  await signOut(page);
  await signIn(page, 'resp2@survey.local', '/surveys');
  await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
  await page.getByLabel('Frontend', { exact: true }).check();
  await page.getByRole('button', { name: 'Submit response' }).click();
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();

  // Owner views charts, downloads CSV and JSON, and browses individual responses
  await signOut(page);
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/summary`);

  await expect(page.getByText('Total responses', { exact: true }).locator('..').getByText('2', { exact: true })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Backend percentage' })).toHaveAttribute('aria-valuenow', '50');
  await expect(page.getByRole('progressbar', { name: 'Frontend percentage' })).toHaveAttribute('aria-valuenow', '50');
  await expect(page.getByText('Great sprint 3 analytics')).toBeVisible();

  // Identified CSV download
  const csv = await downloadExport(page, 'Download identified CSV with raw answers', `survey-${surveyId}-identified.csv`);
  expect(csv).toContain('resp1@survey.local');
  expect(csv).toContain('resp2@survey.local');
  expect(csv).toContain('Great sprint 3 analytics');

  // Identified JSON download
  const jsonRaw = await downloadExport(page, 'Download identified JSON with raw answers', `survey-${surveyId}-identified.json`);
  const exported = JSON.parse(jsonRaw) as {
    schemaVersion: number;
    survey: { id: string; mode: string };
    responses: Array<{ respondent: { email: string }; answers: Array<{ value: unknown }> }>;
  };
  expect(exported.schemaVersion).toBe(1);
  expect(exported.survey).toMatchObject({ id: surveyId, mode: 'IDENTIFIED' });
  expect(exported.responses).toHaveLength(2);
  expect(exported.responses[0].respondent.email).toBe('resp1@survey.local');
  expect(exported.responses[0].answers[1].value).toBe('Great sprint 3 analytics');
  expect(exported.responses[1].respondent.email).toBe('resp2@survey.local');
  expect(exported.responses[1].answers[1].value).toBeNull();

  // Browse identified responses UI
  await page.getByRole('link', { name: 'Browse responses' }).click();
  await expect(page).toHaveURL(new RegExp(`/owner/surveys/${surveyId}/responses$`));
  await expect(page.getByRole('heading', { name: 'Individual Responses' })).toBeVisible();
  await expect(page.getByText('resp1@survey.local')).toBeVisible();
  await expect(page.getByText('Great sprint 3 analytics')).toBeVisible();
  await expect(page.getByText('resp2@survey.local')).toBeVisible();
  await expect(page.getByText('Unanswered')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
});

test('F-08 E2E rejection: anonymous raw browse and non-owner export/browse are denied without private data', async ({ page }) => {
  const title = `F-08 Anonymous E2E ${Date.now()}`;
  const secretText = 'ANON-SECRET-TEXT-102';

  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.getByRole('link', { name: /New Survey/ }).click();
  await page.getByLabel('Survey Title').fill(title);
  await page.getByLabel('Response privacy').selectOption('ANONYMOUS');
  await page.getByRole('button', { name: '+ Short Text' }).click();
  await page.locator('#prompt-0').fill('Private anonymous feedback');

  const surveyId = await publishAndGetSurveyId(page);
  await expect(page.getByText(title)).toBeVisible();

  // Respondent submits anonymous answer
  await signOut(page);
  await signIn(page, 'resp1@survey.local', '/surveys');
  await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
  await page.getByLabel('Your answer').fill(secretText);
  await page.getByRole('button', { name: 'Submit response' }).click();
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();

  // Owner1 summary loads, hides Browse responses, and labels exports aggregate-only
  await signOut(page);
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/summary`);
  await expect(page.getByRole('button', { name: 'Download aggregate only JSON; raw text answers are omitted' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Browse responses' })).toHaveCount(0);

  const anonJsonRaw = await downloadExport(
    page,
    'Download aggregate only JSON; raw text answers are omitted',
    `survey-${surveyId}-aggregate.json`
  );
  expect(anonJsonRaw).not.toContain(secretText);
  expect(anonJsonRaw).not.toContain('resp1@survey.local');

  // Owner1 navigating directly to anonymous response browser is denied
  await page.goto(`/owner/surveys/${surveyId}/responses`);
  await expect(page.getByRole('heading', { name: 'Individual responses disabled' })).toBeVisible();
  await expect(page.getByText(secretText)).toHaveCount(0);
  await expect(page.getByText('resp1@survey.local')).toHaveCount(0);

  // Non-owner (owner2) is denied on response browser UI and export API
  await signOut(page);
  await signIn(page, 'owner2@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/responses`);
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByText(secretText)).toHaveCount(0);
  await expect(page.getByText(title)).toHaveCount(0);
  await expect(page.getByText('resp1@survey.local')).toHaveCount(0);

  const owner2Token = await page.evaluate(() => localStorage.getItem('token'));
  for (const format of ['csv', 'json'] as const) {
    const res = await page.request.get(new URL(`/api/surveys/${surveyId}/export?format=${format}`, page.url()).toString(), {
      headers: { Authorization: `Bearer ${owner2Token}` },
    });
    expect(res.status()).toBe(403);
    const body = await res.text();
    expect(body).toContain('FORBIDDEN_OWNERSHIP');
    expect(body).not.toContain(secretText);
    expect(body).not.toContain(title);
    expect(body).not.toContain('resp1@survey.local');
  }
});
