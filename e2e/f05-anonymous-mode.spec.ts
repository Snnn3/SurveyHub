import { expect, test } from '@playwright/test';
import { signIn, signOut } from './auth';

test('STS-F05-09: owner publishes anonymous survey and respondent submits/reloads a metadata-only receipt', async ({ page }) => {
  const title = `F-05 anonymous flow ${Date.now()}`;
  const prompt = 'What should improve?';
  let surveyId = '';

  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.getByRole('link', { name: /New Survey/ }).click();
  await page.getByLabel('Survey Title').fill(title);
  const mode = page.getByLabel('Response privacy');
  await expect(mode).toHaveValue('IDENTIFIED');
  await mode.selectOption('ANONYMOUS');
  await page.getByRole('button', { name: '+ Short Text' }).click();
  await page.locator('#prompt-0').fill(prompt);

  const createResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/surveys') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Save Draft' }).click();
  const created = await createResponse;
  expect(created.status()).toBe(201);
  surveyId = (await created.json()).data.id;
  await expect(page).toHaveURL(/\/owner\/surveys$/);

  await page.goto(`/owner/surveys/${surveyId}/edit`);
  await expect(page.getByLabel('Response privacy')).toHaveValue('ANONYMOUS');
  await expect(page.locator('#prompt-0')).toHaveValue(prompt);
  const publishResponse = page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/publish`) && response.request().method() === 'PATCH'
  );
  await page.getByRole('button', { name: 'Publish Survey' }).click();
  expect((await publishResponse).ok()).toBe(true);
  await expect(page).toHaveURL(/\/owner\/surveys$/);
  await signOut(page);

  await signIn(page, 'resp1@survey.local', '/surveys');
  const survey = page.locator('li').filter({ hasText: title });
  await expect(survey).toBeVisible();
  await survey.getByRole('link', { name: 'Start survey' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText(prompt)).toBeVisible();
  await expect(page.getByRole('note')).toContainText('Your response will not be linked to your identity.');
  await page.getByLabel('Your answer').fill('Anonymous feedback without an identity link.');

  const submitResponse = page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/responses`) && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Submit response' }).click();
  const submitted = await submitResponse;
  expect(submitted.status()).toBe(201);
  const responseId = (await submitted.json()).data.responseId as string;

  await expect(page).toHaveURL(new RegExp(`/surveys/${surveyId}/confirmation/${responseId}$`));
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();
  await expect(page.getByText('This anonymous confirmation contains no answers. Keep the response ID for your records.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your answers' })).toHaveCount(0);

  const loadReceipt = () => page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/responses/${responseId}`) && response.request().method() === 'GET'
  );
  const firstReceiptResponse = loadReceipt();
  await page.getByRole('button', { name: 'View receipt' }).click();
  const firstReceipt = await firstReceiptResponse;
  expect(firstReceipt.status()).toBe(200);
  const receipt = (await firstReceipt.json()).data;
  expect(receipt).toMatchObject({ responseId, surveyId, mode: 'ANONYMOUS', answers: [] });
  expect(Object.keys(receipt).sort()).toEqual(['answers', 'mode', 'responseId', 'submittedAt', 'surveyId'].sort());

  const reloadReceiptResponse = loadReceipt();
  await page.reload();
  const reloaded = await reloadReceiptResponse;
  expect(reloaded.status()).toBe(200);
  expect((await reloaded.json()).data).toMatchObject({ responseId, surveyId, mode: 'ANONYMOUS', answers: [] });
  await expect(page.getByRole('heading', { name: 'Your response is recorded' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your answers' })).toHaveCount(0);

  await page.goto(`/surveys/${surveyId}/take`);
  await expect(page.getByRole('note')).toContainText('Your response will not be linked to your identity.');
  await page.getByLabel('Your answer').fill('Attempted duplicate feedback.');
  const duplicateResponse = page.waitForResponse((response) =>
    response.url().endsWith(`/api/surveys/${surveyId}/responses`) && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Submit response' }).click();
  const duplicate = await duplicateResponse;
  expect(duplicate.status()).toBe(409);
  expect((await duplicate.json()).error.code).toBe('DUPLICATE_SUBMISSION');
  await expect(page.getByRole('alert')).toContainText('You have already submitted a response to this survey.');

  await signOut(page);
  await signIn(page, 'owner1@survey.local', '/owner/surveys');
  await page.goto(`/owner/surveys/${surveyId}/summary`);
  await expect(page.getByText('Total responses', { exact: true }).locator('..')).toContainText('1');
});
