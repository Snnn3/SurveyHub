import { Prisma, QuestionType, Role, SurveyMode, SurveyStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app';
import { env } from '../src/config/environment';
import { prisma } from '../src/utils/prisma';
import { seedUsers } from '../prisma/seed-users';
import { TABLES_IN_DEPENDENCY_ORDER, truncateTestDatabase } from './setup';

const password = 'Password123!';
const R1_ID = '00000000-0000-4000-8000-000000000001';
const R2_ID = '00000000-0000-4000-8000-000000000002';
const R3_ID = '00000000-0000-4000-8000-000000000003';
const MISSING_SURVEY_ID = '00000000-0000-4000-a000-000000000099';

const definitions: Array<{ type: QuestionType; prompt: string; options?: string[] }> = [
  { type: QuestionType.SINGLE_CHOICE, prompt: 'Single choice', options: ['Alpha', 'Beta'] },
  { type: QuestionType.MULTI_CHOICE, prompt: 'Multi choice', options: ['One', 'Two', 'Three'] },
  { type: QuestionType.SHORT_TEXT, prompt: 'Short text' },
  { type: QuestionType.LONG_TEXT, prompt: 'Long text' },
  { type: QuestionType.YES_NO, prompt: 'Yes or no', options: ['Yes', 'No'] },
  { type: QuestionType.LIKERT, prompt: 'Agreement', options: [
    'Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree',
  ] },
  { type: QuestionType.RATING, prompt: 'Rating' },
  { type: QuestionType.INTEGER, prompt: 'Integer' },
  { type: QuestionType.DATE, prompt: 'Date' },
];

async function loginAs(email: string): Promise<string> {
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

async function createAllTypesSurvey(ownerId: string, mode: SurveyMode = SurveyMode.IDENTIFIED) {
  return prisma.survey.create({
    data: {
      title: `Browser ${mode} Survey`,
      ownerId,
      mode,
      status: SurveyStatus.PUBLISHED,
      publishedAt: new Date('2030-01-01T09:00:00.000Z'),
      questions: {
        create: definitions.map((definition, orderIndex) => ({
          prompt: definition.prompt,
          questionType: definition.type,
          orderIndex,
          isRequired: false,
          ...(definition.type === QuestionType.INTEGER ? { numberMin: 0, numberMax: 100 } : {}),
          ...(definition.options
            ? { options: { create: definition.options.map((label, optionIndex) => ({ label, orderIndex: optionIndex })) } }
            : {}),
        })),
      },
    },
    include: {
      questions: {
        orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
        include: { options: { orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }] } },
      },
    },
  });
}

describe('F-08 Identified response browser (STS-S3-06, STS-S3-07, STS-S3-08, STS-S3-11)', () => {
  let ownerId: string;
  let resp1Id: string;
  let resp2Id: string;
  let resp3Id: string;
  let ownerToken: string;
  let otherOwnerToken: string;
  let respondentToken: string;

  beforeEach(async () => {
    await truncateTestDatabase();
    const users = await prisma.$transaction((tx) => seedUsers(tx, password));
    ownerId = users['owner1@survey.local'].id;
    resp1Id = users['resp1@survey.local'].id;
    resp2Id = users['resp2@survey.local'].id;

    const passwordHash = await bcrypt.hash(password, 10);
    const resp3 = await prisma.user.create({
      data: {
        email: 'resp3@survey.local',
        fullName: 'Student Respondent Three',
        role: Role.RESPONDENT,
        passwordHash,
      },
    });
    resp3Id = resp3.id;

    [ownerToken, otherOwnerToken, respondentToken] = await Promise.all([
      loginAs('owner1@survey.local'),
      loginAs('owner2@survey.local'),
      loginAs('resp1@survey.local'),
    ]);
  });

  it('STS-S3-07 & STS-S3-11: paginates across a timestamp tie with exact typed answers, null unanswered values, and zero DB mutations', async () => {
    const survey = await createAllTypesSurvey(ownerId, SurveyMode.IDENTIFIED);
    const q = survey.questions;

    // R1: all 9 question types populated
    await prisma.surveyResponse.create({
      data: {
        id: R1_ID,
        surveyId: survey.id,
        respondentId: resp1Id,
        submittedAt: new Date('2030-01-01T10:00:00.000Z'),
        answers: {
          create: [
            { questionId: q[0].id, selectedOptions: { create: [{ optionId: q[0].options[1].id }] } },
            { questionId: q[1].id, selectedOptions: { create: [{ optionId: q[1].options[2].id }, { optionId: q[1].options[0].id }] } },
            { questionId: q[2].id, textValue: 'Short answer' },
            { questionId: q[3].id, textValue: 'Long\nmultiline answer' },
            { questionId: q[4].id, selectedOptions: { create: [{ optionId: q[4].options[0].id }] } },
            { questionId: q[5].id, selectedOptions: { create: [{ optionId: q[5].options[3].id }] } },
            { questionId: q[6].id, numberValue: 5 },
            { questionId: q[7].id, numberValue: 42 },
            { questionId: q[8].id, dateValue: new Date('2030-01-15T00:00:00.000Z') },
          ],
        },
      },
    });

    // R2 & R3 share identical submittedAt (timestamp tie across page boundary)
    await prisma.surveyResponse.create({
      data: {
        id: R2_ID,
        surveyId: survey.id,
        respondentId: resp2Id,
        submittedAt: new Date('2030-01-01T10:01:00.000Z'),
        answers: { create: [{ questionId: q[2].id, textValue: 'Only short text answered' }] },
      },
    });
    await prisma.surveyResponse.create({
      data: {
        id: R3_ID,
        surveyId: survey.id,
        respondentId: resp3Id,
        submittedAt: new Date('2030-01-01T10:01:00.000Z'),
        answers: { create: [] },
      },
    });

    const before = await snapshotDatabase();

    const page1 = await request(app)
      .get(`/api/surveys/${survey.id}/responses?limit=2`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(page1.status).toBe(200);
    expect(page1.body.success).toBe(true);
    expect(page1.body.data.items.map((item: { responseId: string }) => item.responseId)).toEqual([R1_ID, R2_ID]);
    expect(typeof page1.body.data.nextCursor).toBe('string');
    expect(page1.body.data.nextCursor.length).toBeGreaterThan(0);

    // Verify R1 respondent and all 9 typed answer shapes in exact question order
    const r1 = page1.body.data.items[0];
    expect(r1.submittedAt).toBe('2030-01-01T10:00:00.000Z');
    expect(r1.respondent).toEqual({
      id: resp1Id,
      fullName: 'Student Respondent One',
      email: 'resp1@survey.local',
    });
    expect(r1.answers).toEqual([
      { questionId: q[0].id, order: 0, prompt: 'Single choice', questionType: 'SINGLE_CHOICE', value: { optionId: q[0].options[1].id, label: 'Beta' } },
      { questionId: q[1].id, order: 1, prompt: 'Multi choice', questionType: 'MULTI_CHOICE', value: [
        { optionId: q[1].options[0].id, label: 'One' },
        { optionId: q[1].options[2].id, label: 'Three' },
      ] },
      { questionId: q[2].id, order: 2, prompt: 'Short text', questionType: 'SHORT_TEXT', value: 'Short answer' },
      { questionId: q[3].id, order: 3, prompt: 'Long text', questionType: 'LONG_TEXT', value: 'Long\nmultiline answer' },
      { questionId: q[4].id, order: 4, prompt: 'Yes or no', questionType: 'YES_NO', value: { optionId: q[4].options[0].id, label: 'Yes' } },
      { questionId: q[5].id, order: 5, prompt: 'Agreement', questionType: 'LIKERT', value: { optionId: q[5].options[3].id, label: 'Agree' } },
      { questionId: q[6].id, order: 6, prompt: 'Rating', questionType: 'RATING', value: 5 },
      { questionId: q[7].id, order: 7, prompt: 'Integer', questionType: 'INTEGER', value: 42 },
      { questionId: q[8].id, order: 8, prompt: 'Date', questionType: 'DATE', value: '2030-01-15' },
    ]);

    // Verify R2 unanswered optional questions appear with value: null
    const r2 = page1.body.data.items[1];
    expect(r2.answers).toHaveLength(9);
    expect(r2.answers[2].value).toBe('Only short text answered');
    for (const index of [0, 1, 3, 4, 5, 6, 7, 8]) {
      expect(r2.answers[index].value).toBeNull();
    }

    // Page 2 using exact returned nextCursor
    const page2 = await request(app)
      .get(`/api/surveys/${survey.id}/responses`)
      .query({ limit: 2, cursor: page1.body.data.nextCursor })
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(page2.status).toBe(200);
    expect(page2.body.success).toBe(true);
    expect(page2.body.data.items.map((item: { responseId: string }) => item.responseId)).toEqual([R3_ID]);
    expect(page2.body.data.nextCursor).toBeNull();
    expect(page2.body.data.items[0].answers.every((answer: { value: unknown }) => answer.value === null)).toBe(true);

    // Exact page boundary (limit=3 with 3 responses -> nextCursor is null)
    const allOnePage = await request(app)
      .get(`/api/surveys/${survey.id}/responses?limit=3`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(allOnePage.status).toBe(200);
    expect(allOnePage.body.data.items.map((item: { responseId: string }) => item.responseId)).toEqual([R1_ID, R2_ID, R3_ID]);
    expect(allOnePage.body.data.nextCursor).toBeNull();

    expect(await snapshotDatabase()).toBe(before);
  });

  it('returns empty items and null nextCursor for an identified survey with no responses', async () => {
    const survey = await createAllTypesSurvey(ownerId, SurveyMode.IDENTIFIED);
    const response = await request(app)
      .get(`/api/surveys/${survey.id}/responses`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { items: [], nextCursor: null },
    });
  });

  it('STS-S3-06 & STS-S3-08: enforces auth, role, ownership, anonymous block, 404, and 400 validation without private data or DB changes', async () => {
    const identified = await createAllTypesSurvey(ownerId, SurveyMode.IDENTIFIED);
    const anonymous = await createAllTypesSurvey(ownerId, SurveyMode.ANONYMOUS);

    await prisma.surveyResponse.create({
      data: {
        id: R1_ID,
        surveyId: identified.id,
        respondentId: resp1Id,
        submittedAt: new Date('2030-01-01T10:00:00.000Z'),
        answers: { create: [{ questionId: identified.questions[2].id, textValue: 'PRIVATE-IDENTIFIED-SECRET' }] },
      },
    });
    await prisma.surveyResponse.create({
      data: {
        id: R2_ID,
        surveyId: anonymous.id,
        respondentId: null,
        submittedAt: new Date('2030-01-01T10:00:00.000Z'),
        answers: { create: [{ questionId: anonymous.questions[2].id, textValue: 'PRIVATE-ANONYMOUS-SECRET' }] },
      },
    });
    await prisma.responseClaim.create({ data: { surveyId: anonymous.id, userId: resp1Id } });

    const before = await snapshotDatabase();

    // Missing, malformed, expired tokens -> 401
    const expiredToken = jwt.sign({ sub: ownerId, ver: 0 }, env.JWT_SECRET, { expiresIn: -1 });
    for (const [token, expectedCode] of [
      [undefined, 'TOKEN_REQUIRED'],
      ['bad-token', 'INVALID_TOKEN'],
      [expiredToken, 'INVALID_TOKEN'],
    ] as const) {
      const req = request(app).get(`/api/surveys/${identified.id}/responses`);
      if (token) req.set('Authorization', `Bearer ${token}`);
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(expectedCode);
      expect(res.body).not.toHaveProperty('data');
      expect(JSON.stringify(res.body)).not.toContain('PRIVATE-IDENTIFIED-SECRET');
    }

    // Respondent role -> 403 FORBIDDEN_ROLE
    const respRes = await request(app)
      .get(`/api/surveys/${identified.id}/responses`)
      .set('Authorization', `Bearer ${respondentToken}`);
    expect(respRes.status).toBe(403);
    expect(respRes.body.error.code).toBe('FORBIDDEN_ROLE');
    expect(JSON.stringify(respRes.body)).not.toContain('PRIVATE-IDENTIFIED-SECRET');

    // Non-owner -> 403 FORBIDDEN_OWNERSHIP
    const otherOwnerRes = await request(app)
      .get(`/api/surveys/${identified.id}/responses`)
      .set('Authorization', `Bearer ${otherOwnerToken}`);
    expect(otherOwnerRes.status).toBe(403);
    expect(otherOwnerRes.body.error.code).toBe('FORBIDDEN_OWNERSHIP');
    expect(JSON.stringify(otherOwnerRes.body)).not.toContain('PRIVATE-IDENTIFIED-SECRET');

    // Anonymous survey -> 403 ANONYMOUS_RAW_RESPONSES_DISABLED
    const anonRes = await request(app)
      .get(`/api/surveys/${anonymous.id}/responses`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(anonRes.status).toBe(403);
    expect(anonRes.body.error.code).toBe('ANONYMOUS_RAW_RESPONSES_DISABLED');
    expect(anonRes.body).not.toHaveProperty('data');
    expect(JSON.stringify(anonRes.body)).not.toContain('PRIVATE-ANONYMOUS-SECRET');
    expect(JSON.stringify(anonRes.body)).not.toContain(R2_ID);

    // Unknown and malformed survey ID -> 404 NOT_FOUND
    for (const badId of [MISSING_SURVEY_ID, 'not-a-uuid']) {
      const res = await request(app)
        .get(`/api/surveys/${badId}/responses`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }

    // Out-of-range / malformed limit -> 400 VALIDATION_ERROR
    for (const badLimit of ['0', '-1', '101', 'abc', '1.5', '']) {
      const res = await request(app)
        .get(`/api/surveys/${identified.id}/responses`)
        .query({ limit: badLimit })
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body)).not.toContain('PRIVATE-IDENTIFIED-SECRET');
    }

    // Malformed cursors -> 400 VALIDATION_ERROR
    const badCursors = [
      '',
      'not*valid*base64url!',
      Buffer.from('not-json', 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ submittedAt: '2030-01-01T10:00:00.000Z' }), 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ submittedAt: '2030-01-01T10:00:00.000Z', responseId: R1_ID, extra: true }), 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ submittedAt: '2030-01-01T10:00:00.000Z', responseId: 'not-a-uuid' }), 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ submittedAt: '2030-02-31T10:00:00.000Z', responseId: R1_ID }), 'utf8').toString('base64url'),
      Buffer.from(JSON.stringify({ submittedAt: '2030-01-01T10:00:00+07:00', responseId: R1_ID }), 'utf8').toString('base64url'),
    ];
    for (const badCursor of badCursors) {
      const res = await request(app)
        .get(`/api/surveys/${identified.id}/responses`)
        .query({ cursor: badCursor })
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body)).not.toContain('PRIVATE-IDENTIFIED-SECRET');
    }

    expect(await snapshotDatabase()).toBe(before);

    // Revoked token re-checked on subsequent page request -> 401 TOKEN_REVOKED
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${ownerToken}`);
    const revokedRes = await request(app)
      .get(`/api/surveys/${identified.id}/responses`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(revokedRes.status).toBe(401);
    expect(revokedRes.body.error.code).toBe('TOKEN_REVOKED');
  });
});
