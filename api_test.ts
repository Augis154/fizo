import db, {
  challenge_results,
  challenges,
  participants,
  refreshTokens,
  spaces,
  templates,
  users,
} from "./backend/src/db";

const API_URL = process.env.API_URL ?? "http://localhost:3000";

const assert = (condition: unknown, message: string) => {
  if (!condition) {
    throw new Error(message);
  }
};

type RequestOptions = { method?: string; body?: unknown; token?: string };

const request = async (path: string, { method = "GET", body, token }: RequestOptions = {}) => {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed: any = null;

  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  return { response, body: parsed };
};

const expectStatus = async (path: string, options: RequestOptions, expected: number) => {
  const result = await request(path, options);
  assert(
    result.response.status === expected,
    `Expected ${options.method ?? "GET"} ${path} to return ${expected}, got ${result.response.status}: ${JSON.stringify(result.body)}`
  );
  return result.body;
};

let body: any;

body = await expectStatus("/openapi", {}, 200);
assert(body?.components?.securitySchemes?.bearerAuth, "OpenAPI should document bearer auth");

body = await expectStatus("/swagger", {}, 200);
assert(typeof body === "string" && body.includes("swagger"), "Swagger should return its HTML page");

await db.delete(challenge_results).execute();
await db.delete(challenges).execute();
await db.delete(refreshTokens).execute();
await db.delete(participants).execute();
await db.delete(templates).execute();
await db.delete(spaces).execute();
await db.delete(users).execute();

// Organizers
const organizerA = { email: "a@test.lt", name: "Organizer A", password: "password123" };
const organizerB = { email: "b@test.lt", name: "Organizer B", password: "password123" };

body = await expectStatus("/auth/register", { method: "POST", body: organizerA }, 201);
assert(
  body.user.email === organizerA.email && body.accessToken && body.refreshToken,
  "Register should log the user in"
);
await expectStatus("/users/me", { token: body.accessToken }, 200);
await expectStatus("/auth/register", { method: "POST", body: organizerB }, 201);
body = await expectStatus("/auth/register", { method: "POST", body: organizerA }, 409);
assert(!("details" in body), "Error responses must not leak database details");

await expectStatus("/auth/login", { method: "POST", body: { email: organizerA.email, password: "wrongpass" } }, 401);

body = await expectStatus(
  "/auth/login",
  { method: "POST", body: { email: organizerA.email, password: organizerA.password } },
  200
);
assert(body.user.email === organizerA.email, "Login returned the wrong user");
const userAId: string = body.user.id;
let tokenA: string = body.accessToken;
let refreshA: string = body.refreshToken;

body = await expectStatus(
  "/auth/login",
  { method: "POST", body: { email: organizerB.email, password: organizerB.password } },
  200
);
const tokenB: string = body.accessToken;
const refreshB: string = body.refreshToken;

const admin = { email: "admin@test.lt", name: "Admin", password: "password123" };
await db.insert(users).values({
  email: admin.email,
  name: admin.name,
  passwordHash: await Bun.password.hash(admin.password),
  role: "admin",
});
body = await expectStatus(
  "/auth/login",
  { method: "POST", body: { email: admin.email, password: admin.password } },
  200
);
assert(body.user.role === "admin", "Admin login should report the admin role");
const tokenAdmin: string = body.accessToken;

await expectStatus("/users", { token: tokenA }, 403);
body = await expectStatus("/users", { token: tokenAdmin }, 200);
assert(body.length === 3 && body.every((u: any) => !("passwordHash" in u)), "Admin should list users without hashes");

await expectStatus("/users/me", {}, 401);
await expectStatus("/users/me", { token: "not-a-jwt" }, 401);
body = await expectStatus("/users/me", { token: tokenA }, 200);
assert(body.name === organizerA.name, "GET /users/me returned the wrong user");

// Refresh rotation: old refresh token is single-use
body = await expectStatus("/auth/refresh", { method: "POST", body: { refreshToken: refreshA } }, 200);
await expectStatus("/auth/refresh", { method: "POST", body: { refreshToken: refreshA } }, 401);
tokenA = body.accessToken;
refreshA = body.refreshToken;

// Templates
// `config` is validated against the shared template schema, so these have to be real configs.
const testConfig = {
  exercises: [
    {
      key: "repetitions",
      name: "Repetitions",
      unit: "reps",
      input: "number",
      higherIsBetter: true,
      required: true,
      passPoints: 60,
      scoring: { kind: "linear", zero: 0, full: 20, maxPoints: 100 },
    },
  ],
  aggregate: { kind: "sum", passTotal: 60 },
};

body = await expectStatus(
  "/templates",
  { method: "POST", token: tokenA, body: { title: "Private", type: "test", isPublic: false, config: testConfig } },
  201
);
const privateTemplateId: string = body.id;
assert(body.config.exercises[0].key === "repetitions", "Template config should be preserved");

body = await expectStatus(
  "/templates",
  { method: "POST", token: tokenA, body: { title: "Public", type: "test", isPublic: true, config: testConfig } },
  201
);
const publicTemplateId: string = body.id;

body = await expectStatus("/templates", { token: tokenB }, 200);
assert(body.length === 1 && body[0].id === publicTemplateId, "Organizer B should only see the public template");
body = await expectStatus("/templates", { token: tokenA }, 200);
assert(body.length === 2, "Organizer A should see both templates");

await expectStatus(`/templates/${privateTemplateId}`, { token: tokenB }, 404);
await expectStatus(`/templates/${publicTemplateId}`, { token: tokenB }, 200);
await expectStatus(
  `/templates/${publicTemplateId}`,
  { method: "PATCH", token: tokenB, body: { title: "Hijack" } },
  403
);
await expectStatus(`/templates/${publicTemplateId}`, { method: "DELETE", token: tokenB }, 403);

body = await expectStatus(
  `/templates/${privateTemplateId}`,
  { method: "PATCH", token: tokenA, body: { title: "Updated Template" } },
  200
);
assert(body.title === "Updated Template", "Template update did not change the title");

body = await expectStatus("/users/me/templates", { token: tokenA }, 200);
assert(body.length === 2, "Organizer A should own two templates");

// Spaces
body = await expectStatus("/spaces", { method: "POST", token: tokenA, body: { title: "Test Space" } }, 201);
const spaceId: string = body.id;
const shortId: string = body.shortId;

await expectStatus(`/spaces/${spaceId}`, { token: tokenB }, 403);
await expectStatus(`/spaces/${spaceId}`, { method: "PATCH", token: tokenB, body: { title: "Hijack" } }, 403);
await expectStatus(`/spaces/${spaceId}`, { method: "DELETE", token: tokenB }, 403);

body = await expectStatus(
  `/spaces/${spaceId}`,
  { method: "PATCH", token: tokenA, body: { title: "Updated Space" } },
  200
);
assert(body.title === "Updated Space", "Space update did not change the title");

body = await expectStatus("/users/me/spaces", { token: tokenA }, 200);
assert(body.length === 1, "Organizer A should have one space");
body = await expectStatus("/users/me/spaces", { token: tokenB }, 200);
assert(body.length === 0, "Organizer B should have no spaces");

body = await expectStatus(`/spaces/join/${shortId}`, {}, 200);
assert(body.title === "Updated Space", "Join link lookup returned the wrong space");
assert(!("id" in body) && !("organizerId" in body), "Public space lookup must not expose internal IDs");
body = await expectStatus("/spaces/join/does-not-exist", {}, 404);
assert(body.code === "space_not_found", "Errors should carry a code for the frontend to translate");

// Challenges
const startDate = new Date().toISOString();
const endDate = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
const challengeBody = { title: "H1 Challenge", templateId: privateTemplateId, startDate, endDate };

await expectStatus(`/spaces/${spaceId}/challenges`, { method: "POST", token: tokenB, body: challengeBody }, 403);
// Dates are exact instants: without a time and an offset they would depend on someone's time zone.
for (const vague of ["2026-12-01", "2026-12-01T00:00:00"]) {
  await expectStatus(
    `/spaces/${spaceId}/challenges`,
    { method: "POST", token: tokenA, body: { ...challengeBody, startDate: vague } },
    400
  );
}
for (const early of [startDate, new Date(Date.now() - 1000 * 60 * 60).toISOString()]) {
  await expectStatus(
    `/spaces/${spaceId}/challenges`,
    { method: "POST", token: tokenA, body: { ...challengeBody, endDate: early } },
    400
  );
}
body = await expectStatus(`/spaces/${spaceId}/challenges`, { method: "POST", token: tokenA, body: challengeBody }, 201);
const challengeId: string = body.id;

body = await expectStatus(`/spaces/${spaceId}/challenges`, { token: tokenA }, 200);
assert(body.length === 1, "Space should have one challenge");

body = await expectStatus(
  `/challenges/${challengeId}`,
  { method: "PATCH", token: tokenA, body: { title: "Updated Challenge" } },
  200
);
assert(body.title === "Updated Challenge", "Challenge update did not change the title");
// One date changed alone is still checked against the other.
for (const dates of [{ endDate: startDate }, { startDate: endDate }]) {
  await expectStatus(`/challenges/${challengeId}`, { method: "PATCH", token: tokenA, body: dates }, 400);
}
await expectStatus(`/challenges/${challengeId}`, { method: "PATCH", token: tokenB, body: { title: "Hijack" } }, 403);

// The template may be swapped while nothing has been submitted.
for (const templateId of [publicTemplateId, privateTemplateId]) {
  body = await expectStatus(
    `/challenges/${challengeId}`,
    { method: "PATCH", token: tokenA, body: { templateId } },
    200
  );
  assert(body.templateId === templateId, "Challenge update did not change the template");
}

// Participants
body = await expectStatus(
  `/spaces/join/${shortId}`,
  { method: "POST", body: { name: "Participant 1", age: 30, gender: "male" } },
  201
);
const participant1Token: string = body.accessToken;
const participant1Refresh: string = body.refreshToken;
const participant1Id: string = body.participant.id;
assert(body.rejoined === false, "A first join should not be reported as a rejoin");

body = await expectStatus(`/spaces/join/${shortId}`, { method: "POST", body: { name: "Participant 2" } }, 201);
const participant2Token: string = body.accessToken;

// Rejoining: the same name returns the same participant, so their results come back with them.
body = await expectStatus(`/spaces/join/${shortId}`, { method: "POST", body: { name: "Participant 1" } }, 200);
assert(body.rejoined === true, "Joining with an existing name should be reported as a rejoin");
assert(body.participant.id === participant1Id, "Rejoining should return the existing participant");
// The access token is a JWT over the same payload, so within one second it is byte-identical;
// the refresh token is the random part and must be new.
assert(body.refreshToken !== participant1Refresh, "Rejoining should issue a fresh refresh token");
// Details left blank on a rejoin must not wipe what was already there.
assert(body.participant.age === 30 && body.participant.gender === "male", "Rejoining wiped the participant's details");

// Matching ignores case, so "participant 1" cannot become a second participant.
body = await expectStatus(`/spaces/join/${shortId}`, { method: "POST", body: { name: "pArTiCiPaNt 1" } }, 200);
assert(body.participant.id === participant1Id, "Name matching should ignore case");

// A rejoin may fill in details that were skipped the first time.
body = await expectStatus(`/spaces/join/${shortId}`, { method: "POST", body: { name: "Participant 2", age: 41 } }, 200);
assert(body.participant.age === 41, "Rejoining should apply details that are supplied");

await expectStatus("/users/me", { token: participant1Token }, 403);
await expectStatus("/spaces", { method: "POST", token: participant1Token, body: { title: "Nope" } }, 403);

body = await expectStatus("/participants/me", { token: participant1Token }, 200);
assert(body.name === "Participant 1", "GET /participants/me returned the wrong participant");

body = await expectStatus(`/spaces/${spaceId}/participants`, { token: tokenA }, 200);
assert(body.length === 2, "Space should have two participants");
await expectStatus(`/spaces/${spaceId}/participants`, { token: tokenB }, 403);

body = await expectStatus(`/spaces/${spaceId}/challenges`, { token: participant1Token }, 200);
assert(body.length === 1, "Participant should see the space's challenges");
await expectStatus(`/challenges/${challengeId}`, { token: participant1Token }, 200);
await expectStatus(`/challenges/${challengeId}`, { method: "DELETE", token: participant1Token }, 403);

// Challenge results
await expectStatus(
  `/challenges/${challengeId}/results`,
  { method: "POST", token: tokenA, body: { rawMetrics: { repetitions: 1 } } },
  403
);
body = await expectStatus(
  `/challenges/${challengeId}/results`,
  { method: "POST", token: participant1Token, body: { rawMetrics: { repetitions: 10 } } },
  201
);
const challengeResultId: string = body.id;
// 10 reps against `zero: 0, full: 20` is half marks, and the scoring snapshot is stored with it.
assert(body.totalScore === "50.00", `Expected a scored result, got totalScore=${body.totalScore}`);
assert(body.scores.exercises[0].points === 50, "Result should carry a per-exercise score breakdown");
assert(body.scores.passed === false, "50 points is below this template's pass mark of 60");

body = await expectStatus(`/challenges/${challengeId}/results`, { token: participant2Token }, 200);
assert(body.items.length === 1 && body.total === 1, "Leaderboard should be visible to other participants");
body = await expectStatus(`/challenges/${challengeId}/results`, { token: tokenA }, 200);
assert(body.items.length === 1 && body.limit === 20, "Leaderboard should be visible to the organizer");
// Hypermedia: every advertised link must resolve.
const advertised = body.items[0]._links.self.href;
await expectStatus(advertised, { token: tokenA }, 200);
assert(!body._links.next && !body._links.prev, "A single page should have no next or prev link");
const linked = await expectStatus(`/challenges/${challengeId}`, { token: participant1Token }, 200);
for (const { href } of Object.values(linked._links) as { href: string }[]) {
  await expectStatus(href, { token: participant1Token }, 200);
}
body = await expectStatus(`/challenges/${challengeId}/results?limit=1&offset=1`, { token: tokenA }, 200);
assert(body.items.length === 0 && body.total === 1, "Offset past the end should return an empty page");
body = await expectStatus(`/challenges/${challengeId}/results?minAge=200`, { token: tokenA }, 400);
body = await expectStatus(`/challenges/${challengeId}/results?limit=0`, { token: tokenA }, 400);
body = await expectStatus(`/challenges/${challengeId}/results?sort=bogus`, { token: tokenA }, 400);
await expectStatus(`/challenges/${challengeId}/results`, { token: tokenB }, 403);

await expectStatus(`/challenge-results/${challengeResultId}`, { token: tokenA }, 200);
await expectStatus(`/challenge-results/${challengeResultId}`, { token: tokenB }, 403);

await expectStatus(
  `/challenge-results/${challengeResultId}`,
  { method: "PATCH", token: participant2Token, body: { rawMetrics: { repetitions: 99 } } },
  403
);
body = await expectStatus(
  `/challenge-results/${challengeResultId}`,
  { method: "PATCH", token: participant1Token, body: { rawMetrics: { repetitions: 12 } } },
  200
);
assert(body.rawMetrics.repetitions === 12, "Result update did not change raw metrics");
assert(body.totalScore === "60.00", "Editing a result should re-score it");
assert(body.scores.passed === true, "60 points should meet the pass mark");

// The space's organizer may correct a result; another organizer may not.
await expectStatus(
  `/challenge-results/${challengeResultId}`,
  { method: "PATCH", token: tokenB, body: { rawMetrics: { repetitions: 99 } } },
  403
);
const participantResultOwner: string = body.participantId;
body = await expectStatus(
  `/challenge-results/${challengeResultId}`,
  { method: "PATCH", token: tokenA, body: { rawMetrics: { repetitions: 12 } } },
  200
);
assert(body.participantId === participantResultOwner, "An organizer edit must not change whose result it is");
assert(body.totalScore === "60.00", "An organizer edit should be scored on the server");

// Once there are results the template is fixed, though sending the current one again is not a change.
body = await expectStatus(
  `/challenges/${challengeId}`,
  { method: "PATCH", token: tokenA, body: { templateId: publicTemplateId } },
  409
);
assert(body.code === "challenge_has_results", "A refused template change should say why");
await expectStatus(
  `/challenges/${challengeId}`,
  { method: "PATCH", token: tokenA, body: { templateId: privateTemplateId } },
  200
);

// Results are accepted only between a challenge's dates; its organizer may still correct them.
const DAY = 1000 * 60 * 60 * 24;
for (const offset of [-10, 10]) {
  const dates = {
    startDate: new Date(Date.now() + offset * DAY).toISOString(),
    endDate: new Date(Date.now() + (offset + 1) * DAY).toISOString(),
  };
  await expectStatus(`/challenges/${challengeId}`, { method: "PATCH", token: tokenA, body: dates }, 200);
  await expectStatus(
    `/challenges/${challengeId}/results`,
    { method: "POST", token: participant1Token, body: { rawMetrics: { repetitions: 15 } } },
    409
  );
  await expectStatus(
    `/challenge-results/${challengeResultId}`,
    { method: "PATCH", token: participant1Token, body: { rawMetrics: { repetitions: 15 } } },
    409
  );
  await expectStatus(
    `/challenge-results/${challengeResultId}`,
    { method: "PATCH", token: tokenA, body: { rawMetrics: { repetitions: 12 } } },
    200
  );
  // After the end a participant cannot withdraw a result either. The organizer can, tested further down.
  if (offset < 0) {
    body = await expectStatus(
      `/challenge-results/${challengeResultId}`,
      { method: "DELETE", token: participant1Token },
      409
    );
    assert(body.code === "challenge_finished", "A refused delete should say why");
  }
}
await expectStatus(`/challenges/${challengeId}`, { method: "PATCH", token: tokenA, body: { startDate, endDate } }, 200);

// A template can be edited at any time, but results scored before its config changed are then frozen.
const resubmit = { method: "PATCH", token: tokenA, body: { rawMetrics: { repetitions: 12 } } };
const editTemplate = (changes: object) =>
  expectStatus(`/templates/${privateTemplateId}`, { method: "PATCH", token: tokenA, body: changes }, 200);
// Neither a rename nor sending the same config again is a change to how results are scored.
body = await editTemplate({ title: "Renamed Template", config: testConfig });
assert(body.configChangedAt === null, "An unchanged config should not be marked as changed");
await expectStatus(`/challenge-results/${challengeResultId}`, resubmit, 200);
body = await editTemplate({ config: { ...testConfig, exercises: [{ ...testConfig.exercises[0], passPoints: 50 }] } });
assert(body.configChangedAt !== null, "A changed config should be marked");
for (const token of [tokenA, participant1Token]) {
  body = await expectStatus(`/challenge-results/${challengeResultId}`, { ...resubmit, token }, 409);
  assert(body.code === "result_template_changed", "A frozen result should say why");
}
// Results submitted under the new config are edited as usual.
body = await expectStatus(
  `/challenges/${challengeId}/results`,
  { method: "POST", token: participant1Token, body: { rawMetrics: { repetitions: 9 } } },
  201
);
await expectStatus(`/challenge-results/${body.id}`, resubmit, 200);
await expectStatus(`/challenge-results/${body.id}`, { method: "DELETE", token: tokenA }, 204);
// The organizer may remove a result even from a finished challenge.
body = await expectStatus(
  `/challenges/${challengeId}/results`,
  { method: "POST", token: participant1Token, body: { rawMetrics: { repetitions: 7 } } },
  201
);
const finished = {
  startDate: new Date(Date.now() - 2 * DAY).toISOString(),
  endDate: new Date(Date.now() - DAY).toISOString(),
};
await expectStatus(`/challenges/${challengeId}`, { method: "PATCH", token: tokenA, body: finished }, 200);
await expectStatus(`/challenge-results/${body.id}`, { method: "DELETE", token: tokenA }, 204);
await expectStatus(`/challenges/${challengeId}`, { method: "PATCH", token: tokenA, body: { startDate, endDate } }, 200);

// Rejoining after losing the session returns the earlier results.
body = await expectStatus(`/spaces/join/${shortId}`, { method: "POST", body: { name: "Participant 1" } }, 200);
const participant1RejoinToken: string = body.accessToken;
body = await expectStatus("/participants/me/results", { token: participant1RejoinToken }, 200);
assert(
  body.length === 1 && body[0].id === challengeResultId,
  "A rejoined participant should see the results they submitted before"
);

// Metrics are validated against the challenge's template.
await expectStatus(
  `/challenges/${challengeId}/results`,
  { method: "POST", token: participant2Token, body: { rawMetrics: { bogus: 1 } } },
  400
);
await expectStatus(
  `/challenges/${challengeId}/results`,
  { method: "POST", token: participant2Token, body: { rawMetrics: {} } },
  400
);

// Admin sees everything
await expectStatus("/spaces", { token: tokenA }, 403);
await expectStatus("/spaces", { token: participant1Token }, 403);
body = await expectStatus("/spaces", { token: tokenAdmin }, 200);
assert(body.length === 1, "Admin should see all spaces");
await expectStatus(`/spaces/${spaceId}`, { token: tokenAdmin }, 200);
await expectStatus(`/templates/${privateTemplateId}`, { token: tokenAdmin }, 200);
body = await expectStatus("/templates", { token: tokenAdmin }, 200);
assert(body.length === 2, "Admin should see private templates too");
body = await expectStatus("/challenges", { token: tokenAdmin }, 200);
assert(body.length === 1, "Admin should see all challenges");
body = await expectStatus("/challenge-results", { token: tokenAdmin }, 200);
assert(body.length === 1, "Admin should see all results");
await expectStatus("/challenge-results", { token: tokenA }, 403);
body = await expectStatus("/participants", { token: tokenAdmin }, 200);
assert(body.length === 2, "Admin should see all participants");
await expectStatus(`/challenges/${challengeId}/results`, { token: tokenAdmin }, 200);
body = await expectStatus(`/users/${userAId}`, { token: tokenAdmin }, 200);
assert(body.email === organizerA.email, "Admin user lookup returned the wrong user");
await expectStatus(`/users/${userAId}`, { token: tokenB }, 403);

body = await expectStatus("/participants/me/results", { token: participant1Token }, 200);
assert(body.length === 1, "Participant 1 should have one result");
body = await expectStatus("/participants/me/results", { token: participant2Token }, 200);
assert(body.length === 0, "Participant 2 should have no results");

await expectStatus(`/challenge-results/${challengeResultId}`, { method: "DELETE", token: participant2Token }, 403);
await expectStatus(`/challenge-results/${challengeResultId}`, { method: "DELETE", token: participant1Token }, 204);

body = await expectStatus(`/challenges/${challengeId}/results`, { token: tokenA }, 200);
assert(body.items.length === 0 && body.total === 0, "Results should be empty after deletion");

// Participant refresh
body = await expectStatus("/auth/refresh", { method: "POST", body: { refreshToken: participant1Refresh } }, 200);
await expectStatus("/participants/me", { token: body.accessToken }, 200);

// Cleanup through the API
body = await expectStatus(`/templates/${privateTemplateId}`, { method: "DELETE", token: tokenA }, 409);
assert(!("details" in body), "Error responses must not leak database details");
await expectStatus(`/challenges/${challengeId}`, { method: "DELETE", token: tokenA }, 204);
await expectStatus(`/spaces/${spaceId}`, { method: "DELETE", token: tokenA }, 204);
await expectStatus(`/templates/${privateTemplateId}`, { method: "DELETE", token: tokenA }, 204);
await expectStatus(`/templates/${publicTemplateId}`, { method: "DELETE", token: tokenA }, 204);

// Logout revokes the refresh token
await expectStatus("/auth/logout", { method: "POST", body: { refreshToken: refreshB } }, 204);
await expectStatus("/auth/refresh", { method: "POST", body: { refreshToken: refreshB } }, 401);

await expectStatus("/users/me", { method: "DELETE", token: tokenA }, 204);
await expectStatus("/users/me", { method: "DELETE", token: tokenB }, 204);
await expectStatus("/users/me", { method: "DELETE", token: tokenAdmin }, 204);

console.log("API smoke test passed.");
await db.$client.end();

export {};
