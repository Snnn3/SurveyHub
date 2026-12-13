// Extracted from server/tests/security-matrix.test.ts (d59bf963).
// Shared synthetic fixture setup, imports, and helper declarations are omitted.
// Run 48542559255 logged this suite PASS and the wrong-role test PASS.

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
