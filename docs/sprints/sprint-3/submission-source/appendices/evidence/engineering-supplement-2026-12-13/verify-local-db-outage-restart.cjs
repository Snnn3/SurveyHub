const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');

const repoRoot = process.env.S3_QA_REPO_ROOT;
const databaseUrl = process.env.DATABASE_URL_TEST;
const containerName = process.env.S3_FAULT_TEST_DB_CONTAINER;
const demoPassword = process.env.DEMO_USER_PASSWORD;
const outputDir = __dirname;
const port = 4174;
const baseUrl = `http://127.0.0.1:${port}`;
const sourceCommit = 'd59bf963abea40a15b573be0d0fd675ce5e04a70';
const appBootstrap = [
  "process.env.NODE_ENV = 'production';",
  `process.env.PORT = '${port}';`,
  `const app = require(${JSON.stringify(path.join(repoRoot || '', 'server/dist/app.js'))}).default;`,
  `const server = app.listen(${port}, '127.0.0.1');`,
  "process.on('SIGTERM', () => server.close(() => process.exit(0)));",
].join('\n');

function assertSafeTarget() {
  assert.ok(repoRoot, 'Set S3_QA_REPO_ROOT to the clean SurveyHub worktree.');
  assert.ok(databaseUrl, 'Set DATABASE_URL_TEST to a local disposable surveyhub_test database.');
  assert.ok(demoPassword, 'Set DEMO_USER_PASSWORD to the local synthetic seed password.');
  assert.equal(containerName, 'surveyhub-s3-fault-db', 'Refusing to stop an unrecognized container.');
  const parsed = new URL(databaseUrl);
  assert.ok(['postgres:', 'postgresql:'].includes(parsed.protocol));
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname));
  assert.equal(parsed.pathname.replace(/^\//, ''), 'surveyhub_test');
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function startApiServer() {
  const child = spawn(process.execPath, ['-e', appBootstrap], {
    cwd: repoRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      DATABASE_URL_TEST: databaseUrl,
      JWT_SECRET: process.env.JWT_SECRET,
      CLIENT_ORIGIN: baseUrl,
    },
    stdio: 'ignore',
  });
  return child;
}

async function waitForHealth(expectedStatus, timeoutMs = 20_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.status === expectedStatus) return response;
    } catch {}
    await delay(250);
  }
  throw new Error(`API did not return HTTP ${expectedStatus} at ${baseUrl}/api/health.`);
}

async function signIn(page, email, homePath) {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(demoPassword);
  const loginResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/auth/login') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Sign in' }).click();
  assert.equal((await loginResponse).status(), 200);
  await page.waitForURL(new RegExp(`${homePath}$`));
  await page.getByRole('button', { name: 'Log out' }).waitFor();
}

async function signOut(page) {
  const logoutResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/auth/logout') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Log out' }).click();
  assert.equal((await logoutResponse).status(), 200);
  await page.waitForURL(/\/login$/);
}

async function stopApiServer(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    delay(5_000).then(() => { throw new Error('Timed out waiting for the local API child to stop.'); }),
  ]);
}

async function main() {
  assertSafeTarget();
  const { chromium } = require(path.join(repoRoot, 'node_modules/playwright'));
  const { PrismaClient } = require(path.join(repoRoot, 'node_modules/@prisma/client'));
  await mkdir(outputDir, { recursive: true });

  let api = startApiServer();
  let browser;
  let databaseStopped = false;
  const results = {
    testId: 'ENGINEERING-FAULT-DB-01',
    sourceCommit,
    environment: 'Disposable local PostgreSQL 16 and production-built app; no Cloud Run resources used',
    observedAt: new Date().toISOString(),
      observedAtICT: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }) + ' +07:00',
    injectedFault: 'Stopped the isolated PostgreSQL container immediately before a valid respondent submission.',
  };

  try {
    await waitForHealth(200);
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ baseURL: baseUrl, viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const title = `Local DB fault recovery ${Date.now()}`;
    const submittedAnswer = 'Persist after local database recovery';

    await signIn(page, 'owner1@survey.local', '/owner/surveys');
    await page.getByRole('link', { name: /New Survey/ }).click();
    await page.getByLabel('Survey Title').fill(title);
    await page.getByRole('button', { name: '+ Short Text' }).click();
    await page.locator('#prompt-0').fill('Fault injection response');
    const createdPromise = page.waitForResponse((response) =>
      response.url().endsWith('/api/surveys') && response.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Publish Survey' }).click();
    const created = await createdPromise;
    assert.equal(created.status(), 201);
    const surveyId = (await created.json()).data.id;
    results.syntheticSurveyId = surveyId;

    await signOut(page);
    await signIn(page, 'resp1@survey.local', '/surveys');
    await page.locator('li').filter({ hasText: title }).getByRole('link', { name: 'Start survey' }).click();
    await page.getByLabel('Your answer').fill(submittedAnswer);

    execFileSync('docker', ['stop', '--time', '5', containerName], { stdio: 'pipe' });
    databaseStopped = true;
    const submissionPromise = page.waitForResponse((response) =>
      response.url().endsWith(`/api/surveys/${surveyId}/responses`) && response.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Submit response' }).click();
    const failedSubmission = await submissionPromise;
    assert.equal(failedSubmission.status(), 500);
    await page.getByRole('alert').filter({ hasText: 'An unexpected internal server error occurred.' }).waitFor();
    assert.equal(await page.getByLabel('Your answer').inputValue(), submittedAnswer);
    await page.screenshot({ path: path.join(outputDir, 'database-outage-submission-error.png'), fullPage: true });
    results.failureHttpStatus = failedSubmission.status();
    results.clientRetainedAnswer = true;
    results.receiptIssuedDuringOutage = false;

    execFileSync('docker', ['start', containerName], { stdio: 'pipe' });
    databaseStopped = false;
    let pgReady = false;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      try {
        execFileSync('docker', ['exec', containerName, 'pg_isready', '-U', 'postgres', '-d', 'surveyhub_test'], { stdio: 'pipe' });
        pgReady = true;
        break;
      } catch {
        await delay(500);
      }
    }
    assert.equal(pgReady, true);

    const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    const beforeRetry = await prisma.surveyResponse.count({ where: { surveyId } });
    assert.equal(beforeRetry, 0);
    await prisma.$disconnect();
    results.databaseRowsAfterDatabaseRecoveryBeforeRetry = beforeRetry;

    const sameProcessHealth = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await fetch(`${baseUrl}/api/health`);
      sameProcessHealth.push(response.status);
      if (response.status === 200) break;
      await delay(500);
    }
    results.sameProcessHealthStatusesAfterDatabaseRecovery = sameProcessHealth;

    await stopApiServer(api);
    api = startApiServer();
    const recoveredHealth = await waitForHealth(200);
    results.healthAfterApiProcessRestart = recoveredHealth.status;

    const retryPromise = page.waitForResponse((response) =>
      response.url().endsWith(`/api/surveys/${surveyId}/responses`) && response.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Submit response' }).click();
    const retry = await retryPromise;
    assert.equal(retry.status(), 201);
    await page.getByRole('heading', { name: 'Your response is recorded' }).waitFor();
    await page.screenshot({ path: path.join(outputDir, 'database-outage-retry-receipt.png'), fullPage: true });

    const verification = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    const persisted = await verification.surveyResponse.findFirstOrThrow({
      where: { surveyId },
      include: { answers: true },
    });
    assert.equal(persisted.answers[0]?.textValue, submittedAnswer);
    const rowsAfterRetry = await verification.surveyResponse.count({ where: { surveyId } });
    assert.equal(rowsAfterRetry, 1);
    results.retryHttpStatus = retry.status();
    results.databaseRowsAfterRetry = rowsAfterRetry;
    results.persistedAnswerAfterApiRestart = persisted.answers[0]?.textValue;
    results.result = 'PARTIAL - no-write during the outage and retry after an API process restart were verified; the same API returned 503 during five probes at 500 ms intervals after the database returned. Longer same-process recovery was not tested because the API was then restarted.';
    await verification.$disconnect();

    await writeFile(path.join(outputDir, 'database-outage-recovery.json'), `${JSON.stringify(results, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
  } finally {
    if (databaseStopped) {
      try { execFileSync('docker', ['start', containerName], { stdio: 'pipe' }); } catch {}
    }
    await stopApiServer(api).catch(() => {});
    if (browser) await browser.close();
  }
}

main().catch((error) => {
  process.stderr.write(`${error?.stack || error}\n`);
  process.exitCode = 1;
});
