import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient, QuestionType, Role, SurveyMode, SurveyStatus } from '@prisma/client';
import { expect, test } from '@playwright/test';
import { signIn } from './auth';

test('F-08 response browser traverses 26 synthetic responses across the 25-row UI page', async ({ page }) => {
  const databaseUrl = process.env.DATABASE_URL_TEST;
  if (!databaseUrl) throw new Error('DATABASE_URL_TEST is required for this local UI verification.');
  const database = new URL(databaseUrl);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(database.hostname)) {
    throw new Error('F08 pagination verification refuses a non-local database.');
  }
  if (database.pathname.replace(/^\//, '') !== 'surveyhub_test') {
    throw new Error('F08 pagination verification requires the isolated surveyhub_test database.');
  }

  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  const runId = randomUUID();
  const evidenceDir = process.env.S3_EVIDENCE_DIR;
  const now = new Date('2026-12-01T00:00:00.000Z');
  let surveyId: string | undefined;
  let evidence: Record<string, unknown> = {};

  try {
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: 'owner1@survey.local' } });
    const survey = await prisma.survey.create({
      data: {
        title: `F-08 pagination volume ${runId}`,
        description: 'Local synthetic fixture for UI pagination verification.',
        status: SurveyStatus.PUBLISHED,
        mode: SurveyMode.IDENTIFIED,
        ownerId: owner.id,
        publishedAt: now,
        questions: {
          create: {
            prompt: 'Synthetic response marker',
            questionType: QuestionType.SHORT_TEXT,
            isRequired: false,
            orderIndex: 0,
          },
        },
      },
      include: { questions: true },
    });
    surveyId = survey.id;
    const respondents = Array.from({ length: 26 }, (_, index) => ({
      id: randomUUID(),
      email: `pagination-${runId}-${String(index + 1).padStart(2, '0')}@example.invalid`,
      fullName: `Synthetic Pagination Respondent ${String(index + 1).padStart(2, '0')}`,
      passwordHash: 'not-used-for-authentication',
      role: Role.RESPONDENT,
    }));
    await prisma.user.createMany({ data: respondents });
    const responses = respondents.map((respondent, index) => ({
      id: randomUUID(),
      surveyId: survey.id,
      respondentId: respondent.id,
      submittedAt: new Date(now.getTime() + index * 60_000),
    }));
    await prisma.surveyResponse.createMany({ data: responses });
    await prisma.answer.createMany({
      data: responses.map((response, index) => ({
        responseId: response.id,
        questionId: survey.questions[0].id,
        textValue: `Synthetic answer ${String(index + 1).padStart(2, '0')}`,
      })),
    });

    const responseCount = await prisma.surveyResponse.count({ where: { surveyId: survey.id } });
    expect(responseCount).toBe(26);
    await signIn(page, 'owner1@survey.local', '/owner/surveys');
    await page.goto(`/owner/surveys/${survey.id}/responses`);

    const rows = page.locator('ol > li');
    const emails = () => page.locator('ol > li p.text-xs.text-slate-500').allTextContents();
    await expect(rows).toHaveCount(25);
    await expect(page.getByText('Page 1 · Ordered by submission time ascending')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled();
    const firstPageEmails = await emails();
    expect(firstPageEmails).toEqual(respondents.slice(0, 25).map((item) => item.email));
    await expect(page.getByText('Synthetic answer 01', { exact: true })).toBeVisible();
    await expect(page.getByText('Synthetic answer 25', { exact: true })).toBeVisible();

    if (evidenceDir) {
      await mkdir(evidenceDir, { recursive: true });
      await page.screenshot({ path: path.join(evidenceDir, 'pagination-over-25-page-1.png'), fullPage: false });
    }

    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Page 2 · Ordered by submission time ascending')).toBeVisible();
    await expect(rows).toHaveCount(1);
    await expect(page.getByText(respondents[25].email, { exact: true })).toBeVisible();
    await expect(page.getByText('Synthetic answer 26', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
    if (evidenceDir) {
      await page.screenshot({ path: path.join(evidenceDir, 'pagination-over-25-page-2.png'), fullPage: false });
    }

    await page.getByRole('button', { name: 'Previous' }).click();
    await expect(page.getByText('Page 1 · Ordered by submission time ascending')).toBeVisible();
    await expect(rows).toHaveCount(25);
    expect(await emails()).toEqual(firstPageEmails);

    evidence = {
      testId: 'F08-UI-PAGING-26',
      ...(evidenceDir && {
        sourceCommit: process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      }),
      environment: 'Isolated local PostgreSQL 16 test database; production-built app; Playwright with Google Chrome',
      observedAt: new Date().toISOString(),
      syntheticResponseCount: responseCount,
      pageSize: 25,
      pageOneRows: firstPageEmails.length,
      pageTwoRows: 1,
      orderedPages: '26 records in submittedAt ascending order, with no duplicate or missing row across Next/Previous navigation',
      pageOnePreviousDisabled: true,
      pageOneNextEnabled: true,
      pageTwoPreviousEnabled: true,
      pageTwoNextHidden: true,
      returnedToPageOne: (await emails()).length === 25,
      result: 'PASS - engineering UI verification only; not independent UAT',
      evidenceFiles: evidenceDir
        ? ['pagination-over-25-page-1.png', 'pagination-over-25-page-2.png']
        : [],
    };
    if (evidenceDir) {
      await writeFile(path.join(evidenceDir, 'pagination-over-25-ui.json'), `${JSON.stringify(evidence, null, 2)}\n`);
    }
  } finally {
    try {
      if (surveyId) {
        await prisma.surveyResponse.deleteMany({ where: { surveyId } });
        await prisma.question.deleteMany({ where: { surveyId } });
        await prisma.survey.deleteMany({ where: { id: surveyId } });
      }
      await prisma.user.deleteMany({ where: { email: { startsWith: `pagination-${runId}-` } } });
    } finally {
      await prisma.$disconnect();
    }
  }
  console.log(JSON.stringify(evidence, null, 2));
});
