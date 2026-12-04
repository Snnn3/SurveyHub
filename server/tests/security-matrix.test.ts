import { QuestionType, SurveyMode, SurveyStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import apiRouter from '../src/routes';
import { env } from '../src/config/environment';
import { authenticateJWT } from '../src/middleware/auth.middleware';
import { prisma } from '../src/utils/prisma';
import { seedUsers } from '../prisma/seed-users';
import { TABLES_IN_DEPENDENCY_ORDER, truncateTestDatabase } from './setup';

const missingSurveyId = '00000000-0000-4000-a000-000000000099';
const password = 'Password123!';
const respondentOnlyRoutes = new Set([
  'get /api/surveys/active',
  `get /api/surveys/${missingSurveyId}/form`,
  `post /api/surveys/${missingSurveyId}/responses`,
  `get /api/surveys/${missingSurveyId}/responses/${missingSurveyId}`,
]);
const privateDataSamples = [
  'PRIVATE-ANSWER-SENTINEL',
  'Private answer fixture',
  'Private anonymous prompt',
  'Private option',
  'owner1@survey.local',
  'resp1@survey.local',
  'resp2@survey.local',
];

interface ApiRoute {
  method: string;
  path: string;
  isProtected: boolean;
}

interface RegisteredRoute {
  path: string | string[] | RegExp;
  methods: Record<string, boolean>;
  stack: Array<{ handle: unknown }>;
}

interface RegisteredLayer {
  route?: RegisteredRoute;
  handle?: unknown;
  regexp?: RegExp & { fast_slash?: boolean };
}

interface RegisteredRouter {
  stack: RegisteredLayer[];
}

function joinPaths(...parts: string[]): string {
  const path = parts.flatMap((part) => part.split('/')).filter(Boolean).join('/');
  return `/${path}`;
}

function getMountPrefix(regexp?: RegisteredLayer['regexp']): string {
  if (regexp?.fast_slash) return '';
  const source = regexp?.source;
  const suffix = '\\/?(?=\\/|$)';
  if (!source?.startsWith('^') || !source.endsWith(suffix)) {
    throw new Error(`Cannot enumerate mounted API router path from ${source}.`);
  }
  return source.slice(1, -suffix.length).replace(/\\\//g, '/');
}

function isRouter(value: unknown): value is RegisteredRouter {
  return typeof value === 'function' && Array.isArray((value as unknown as RegisteredRouter).stack);
}

function enumerateApiRoutes(router: RegisteredRouter, prefix = '/api'): ApiRoute[] {
  return router.stack.flatMap((layer) => {
    if (layer.route) {
      const route = layer.route;
      const paths = Array.isArray(route.path) ? route.path : [route.path];
      if (paths.some((routePath) => routePath instanceof RegExp)) {
        throw new Error('Security matrix route enumeration does not support RegExp paths.');
      }
      return paths.flatMap((routePath) =>
        Object.keys(route.methods).map((method) => ({
          method,
          path: joinPaths(prefix, routePath as string).replace(/:[A-Za-z0-9_]+/g, missingSurveyId),
          isProtected: route.stack.some((handler) => handler.handle === authenticateJWT),
        }))
      );
    }

    if (isRouter(layer.handle)) {
      return enumerateApiRoutes(layer.handle, joinPaths(prefix, getMountPrefix(layer.regexp)));
    }

    return [];
  });
}

const apiRoutes = enumerateApiRoutes(apiRouter as unknown as RegisteredRouter);
const protectedRoutes = apiRoutes.filter((route) => route.isProtected);

async function callRoute(route: ApiRoute, token?: string) {
  const path = route.path || '/';
  const method = route.method.toLowerCase();
  let call;
  switch (method) {
    case 'get': call = request(app).get(path); break;
    case 'post': call = request(app).post(path); break;
    case 'put': call = request(app).put(path); break;
    case 'patch': call = request(app).patch(path); break;
    case 'delete': call = request(app).delete(path); break;
    default: throw new Error(`Add request support for protected method ${route.method}.`);
  }
  if (token) call.set('Authorization', `Bearer ${token}`);
  if (['post', 'put', 'patch'].includes(method)) call.send({});
  return call;
}

async function login(email: string): Promise<string> {
  const response = await request(app).post('/api/auth/login').send({ email, password });
  expect(response.status).toBe(200);
  return response.body.data.token as string;
}

async function snapshotDatabase(): Promise<string> {
  const tables = await Promise.all(TABLES_IN_DEPENDENCY_ORDER.map(async (table) => {
    const rows = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(`SELECT * FROM "${table}"`);
    return [table, rows.map((row) => JSON.stringify(row)).sort()];
  }));
  return JSON.stringify(tables);
}

function expectPrivateDataAbsent(
  response: { body: Record<string, unknown> },
  additionalPrivateValues: string[] = [],
): void {
  expect(response.body).not.toHaveProperty('data');
  const serialized = JSON.stringify(response.body);
  for (const value of [...privateDataSamples, ...additionalPrivateValues]) {
    expect(serialized).not.toContain(value);
  }
}

function expectForbidden(
  response: { status: number; body: Record<string, any> },
  code: string,
  additionalPrivateValues: string[] = [],
): void {
  expect(response.status).toBe(403);
  expect(response.body.error.code).toBe(code);
  expectPrivateDataAbsent(response, additionalPrivateValues);
}

describe('Security matrix — Sprint 1 through Sprint 3 (STS-SEC-01/02, Issue #102)', () => {
  let ownerId: string;
  let ownerToken: string;
  let otherOwnerToken: string;
  let respondentToken: string;
  let otherRespondentToken: string;

  it('keeps only login and health public and enumerates every protected Sprint 1-3 endpoint', () => {
    expect(apiRoutes.filter((route) => !route.isProtected).map(({ method, path }) => `${method} ${path}`).sort())
      .toEqual(['get /api/health', 'post /api/auth/login']);

    expect(protectedRoutes.map(({ method, path }) => `${method} ${path}`).sort()).toEqual([
      'delete /api/surveys/00000000-0000-4000-a000-000000000099',
      'get /api/auth/me',
      'get /api/surveys',
      'get /api/surveys/00000000-0000-4000-a000-000000000099',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/eligibility',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/export',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/form',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/responses',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/responses/00000000-0000-4000-a000-000000000099',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/schedule',
      'get /api/surveys/00000000-0000-4000-a000-000000000099/summary',
      'get /api/surveys/active',
      'patch /api/surveys/00000000-0000-4000-a000-000000000099/close',
      'patch /api/surveys/00000000-0000-4000-a000-000000000099/metadata',
      'patch /api/surveys/00000000-0000-4000-a000-000000000099/publish',
      'patch /api/surveys/00000000-0000-4000-a000-000000000099/schedule',
      'post /api/auth/logout',
      'post /api/surveys',
      'post /api/surveys/00000000-0000-4000-a000-000000000099/responses',
      'put /api/surveys/00000000-0000-4000-a000-000000000099',
      'put /api/surveys/00000000-0000-4000-a000-000000000099/eligibility',
    ]);
  });

  beforeEach(async () => {
    await truncateTestDatabase();
    const users = await prisma.$transaction((tx) => seedUsers(tx, password));
    ownerId = users['owner1@survey.local'].id;
    [ownerToken, otherOwnerToken, respondentToken, otherRespondentToken] = await Promise.all([
      login('owner1@survey.local'),
      login('owner2@survey.local'),
      login('resp1@survey.local'),
      login('resp2@survey.local'),
    ]);
  });

  it('rejects missing, malformed, expired, and revoked tokens on every protected route without returning data', async () => {
    expect(protectedRoutes.length).toBeGreaterThan(0);
    const expiredToken = jwt.sign({ sub: ownerId, ver: 0 }, env.JWT_SECRET, { expiresIn: -1 });
    const revokedToken = await login('owner1@survey.local');
    const logoutRes = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${revokedToken}`);
    expect(logoutRes.status).toBe(200);
    const before = await snapshotDatabase();

    for (const route of protectedRoutes) {
      for (const [token, expectedCode] of [
        [undefined, 'TOKEN_REQUIRED'],
        ['not-a-valid-token', 'INVALID_TOKEN'],
        [expiredToken, 'INVALID_TOKEN'],
        [revokedToken, 'TOKEN_REVOKED'],
      ] as const) {
        const response = await callRoute(route, token);
        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe(expectedCode);
        expectPrivateDataAbsent(response);
      }
    }

    expect(await snapshotDatabase()).toBe(before);
  });

  it('rejects each wrong role on every survey route without changing the database', async () => {
    const before = await snapshotDatabase();
    const roleRoutes = protectedRoutes.filter((route) =>
      route.path === '/api/surveys' || route.path.startsWith('/api/surveys/')
    );
    expect(roleRoutes.length).toBeGreaterThan(0);

    for (const route of roleRoutes) {
      const [ownerResponse, respondentResponse] = await Promise.all([
        callRoute(route, ownerToken),
        callRoute(route, respondentToken),
      ]);
      const isRespondentRoute = respondentOnlyRoutes.has(`${route.method} ${route.path}`);
      const allowedRoleResponse = isRespondentRoute ? respondentResponse : ownerResponse;
      const wrongRoleResponse = isRespondentRoute ? ownerResponse : respondentResponse;

      expect(allowedRoleResponse.status).not.toBe(401);
      expect(allowedRoleResponse.status).not.toBe(403);
      expectForbidden(wrongRoleResponse, 'FORBIDDEN_ROLE');
    }

    expect(await snapshotDatabase()).toBe(before);
  });

  it('denies non-owner survey operations and cross-respondent receipts without data or database changes', async () => {
    const draft = await prisma.survey.create({
      data: { title: 'PRIVATE-ANSWER-SENTINEL', ownerId, status: SurveyStatus.DRAFT },
    });
    const published = await prisma.survey.create({
      data: {
        title: 'PRIVATE-ANSWER-SENTINEL published',
        ownerId,
        status: SurveyStatus.PUBLISHED,
        publishedAt: new Date(),
        questions: {
          create: {
            prompt: 'Private answer fixture',
            questionType: QuestionType.SINGLE_CHOICE,
            options: { create: { label: 'Private option' } },
          },
        },
      },
      include: { questions: { include: { options: true } } },
    });
    const receipt = await request(app)
      .post(`/api/surveys/${published.id}/responses`)
      .set('Authorization', `Bearer ${respondentToken}`)
      .send({ answers: [{ questionId: published.questions[0].id, selectedOptionIds: [published.questions[0].options[0].id] }] });
    expect(receipt.status).toBe(201);

    const anonymous = await prisma.survey.create({
      data: {
        title: 'PRIVATE-ANSWER-SENTINEL anonymous',
        ownerId,
        mode: SurveyMode.ANONYMOUS,
        status: SurveyStatus.PUBLISHED,
        publishedAt: new Date(),
        questions: {
          create: { prompt: 'Private anonymous prompt', questionType: QuestionType.SHORT_TEXT, isRequired: false },
        },
      },
      include: { questions: true },
    });
    const anonSubmission = await request(app)
      .post(`/api/surveys/${anonymous.id}/responses`)
      .set('Authorization', `Bearer ${respondentToken}`)
      .send({ answers: [{ questionId: anonymous.questions[0].id, textValue: 'PRIVATE-ANSWER-SENTINEL' }] });
    expect(anonSubmission.status).toBe(201);

    const before = await snapshotDatabase();
    const operations = [
      request(app).get(`/api/surveys/${draft.id}`),
      request(app).put(`/api/surveys/${draft.id}`).send({}),
      request(app).delete(`/api/surveys/${draft.id}`),
      request(app).patch(`/api/surveys/${draft.id}/publish`).send({}),
      request(app).patch(`/api/surveys/${published.id}/close`).send({}),
      request(app).get(`/api/surveys/${draft.id}/summary`),
      request(app).get(`/api/surveys/${published.id}/eligibility`),
      request(app).put(`/api/surveys/${published.id}/eligibility`).send({ respondentEmails: [] }),
      request(app).get(`/api/surveys/${published.id}/schedule`),
      request(app).patch(`/api/surveys/${published.id}/schedule`).send({ closesAt: null }),
      request(app).patch(`/api/surveys/${published.id}/metadata`).send({ title: 'Unauthorized title' }),
      request(app).get(`/api/surveys/${published.id}/export?format=csv`),
      request(app).get(`/api/surveys/${published.id}/export?format=json`),
      request(app).get(`/api/surveys/${published.id}/responses`),
    ];
    for (const operation of operations) {
      const response = await operation.set('Authorization', `Bearer ${otherOwnerToken}`);
      expectForbidden(response, 'FORBIDDEN_OWNERSHIP');
    }

    // Anonymous raw response browse denied even for the survey owner (F-08 BR-11/BR-10)
    const anonBrowse = await request(app)
      .get(`/api/surveys/${anonymous.id}/responses`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expectForbidden(anonBrowse, 'ANONYMOUS_RAW_RESPONSES_DISABLED');

    const crossReceipt = await request(app)
      .get(`/api/surveys/${published.id}/responses/${receipt.body.data.responseId}`)
      .set('Authorization', `Bearer ${otherRespondentToken}`);
    expectForbidden(crossReceipt, 'FORBIDDEN_CROSS_RESPONSE_ACCESS', [receipt.body.data.responseId]);

    // Unknown survey ID returns 404 NOT_FOUND across all post-Sprint-1 resource endpoints
    const unknownOwnerOps = [
      request(app).get(`/api/surveys/${missingSurveyId}/eligibility`),
      request(app).put(`/api/surveys/${missingSurveyId}/eligibility`).send({ respondentEmails: [] }),
      request(app).get(`/api/surveys/${missingSurveyId}/schedule`),
      request(app).patch(`/api/surveys/${missingSurveyId}/schedule`).send({ closesAt: null }),
      request(app).patch(`/api/surveys/${missingSurveyId}/metadata`).send({ title: 'Missing survey' }),
      request(app).get(`/api/surveys/${missingSurveyId}/export?format=csv`),
      request(app).get(`/api/surveys/${missingSurveyId}/export?format=json`),
      request(app).get(`/api/surveys/${missingSurveyId}/responses`),
    ];
    for (const operation of unknownOwnerOps) {
      const response = await operation.set('Authorization', `Bearer ${ownerToken}`);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
      expectPrivateDataAbsent(response);
    }

    const unknownRespondentOps = [
      request(app).get(`/api/surveys/${missingSurveyId}/form`),
      request(app).post(`/api/surveys/${missingSurveyId}/responses`).send({ answers: [] }),
      request(app).get(`/api/surveys/${missingSurveyId}/responses/${missingSurveyId}`),
    ];
    for (const operation of unknownRespondentOps) {
      const response = await operation.set('Authorization', `Bearer ${respondentToken}`);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('NOT_FOUND');
      expectPrivateDataAbsent(response);
    }

    expect(await snapshotDatabase()).toBe(before);
  });
});
