
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/festival_test';
process.env.JWT_SECRET = 'test-secret';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');
const Session = require('../models/Session');

const reg = (o = {}) => ({
  name: 'Ayesha Khan',
  email: 'ayesha@uni.edu.pk',
  password: 'Passw0rdOK',
  university: 'LUMS',
  academicDivision: 'A',
  ...o,
});

const login = (agent, email, password) =>
  agent.post('/api/auth/login').send({ email, password });

const signedIn = async (email, password) => {
  const a = request.agent(app);
  const r = await login(a, email, password);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return a;
};

// Prepare the test database
before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  // Prevent accidental deletion of application data
  if (mongoose.connection.name !== 'festival_test') {
    await mongoose.disconnect();
    throw new Error('Unsafe database: tests must use festival_test');
  }

  // Clear existing test records
  await User.deleteMany({});
  await Session.deleteMany({});

  await User.init();
  await Session.init();

  const hash = await bcrypt.hash('AdminPass1', 4);

  await User.create({
    name: 'Admin',
    email: 'admin@fest.pk',
    password: hash,
    role: 'administrator',
  });
});

// Clean up after all tests
after(async () => {
  if (mongoose.connection.readyState === 1) {
    try {
      if (mongoose.connection.name === 'festival_test') {
        await User.deleteMany({});
        await Session.deleteMany({});
      }
    } finally {
      await mongoose.disconnect();
    }
  }
});

test('T1 register creates participant, no hash leaked, stored hashed', async () => {
  const r = await request(app).post('/api/auth/register').send(reg());
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'participant');
  assert.equal(r.body.user.password, undefined);

  const raw = await User.findOne({
    email: 'ayesha@uni.edu.pk',
  }).select('+password');

  assert.notEqual(raw.password, 'Passw0rdOK');
  assert.match(raw.password, /^\$2[aby]\$/);
});

test('T2 duplicate email rejected regardless of case/whitespace', async () => {
  const r = await request(app)
    .post('/api/auth/register')
    .send(reg({ email: '  AYESHA@Uni.edu.PK ' }));

  assert.equal(r.status, 409);
  assert.ok(r.body.fields.email);

  assert.equal(
    await User.countDocuments({ email: 'ayesha@uni.edu.pk' }),
    1
  );
});

test('T2b duplicate across roles (admin email) rejected', async () => {
  const r = await request(app)
    .post('/api/auth/register')
    .send(reg({ email: 'ADMIN@fest.pk' }));

  assert.equal(r.status, 409);
});

test('T3 role escalation rejected on public registration', async () => {
  for (const role of ['administrator', 'organizer', 'judge', 'participant']) {
    const r = await request(app)
      .post('/api/auth/register')
      .send(reg({ email: `x${role}@uni.pk`, role }));

    assert.equal(r.status, 403);

    assert.equal(
      await User.countDocuments({ email: `x${role}@uni.pk` }),
      0
    );
  }
});

test('registration validation', async () => {
  const bad = [
    [{ name: '' }, 'name'],
    [{ email: 'nope' }, 'email'],
    [{ password: 'short1' }, 'password'],
    [{ password: 'allletters' }, 'password'],
    [{ university: '  ' }, 'university'],
    [{ academicDivision: 'D' }, 'academicDivision'],
    [{ academicDivision: '' }, 'academicDivision'],
  ];

  for (const [o, f] of bad) {
    const r = await request(app)
      .post('/api/auth/register')
      .send(reg({ email: 'v@uni.pk', ...o }));

    assert.equal(r.status, 400, f);
    assert.ok(r.body.fields[f], f);
  }
});

test('T4 login works, cookie is httpOnly; /me restores state (T10)', async () => {
  const a = request.agent(app);
  const r = await login(a, ' Ayesha@uni.edu.pk', 'Passw0rdOK');

  assert.equal(r.status, 200);
  assert.equal(r.body.user.role, 'participant');

  const cookie = r.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/i);

  const me = await a.get('/api/auth/me');

  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'ayesha@uni.edu.pk');
});

test('T5 wrong password and unknown email give the same generic error', async () => {
  const a = await login(
    request(app),
    'ayesha@uni.edu.pk',
    'WrongPass1'
  );

  const b = await login(
    request(app),
    'ghost@uni.edu.pk',
    'WrongPass1'
  );

  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.equal(a.body.message, b.body.message);
});

test('T13 protected APIs without token -> 401; tampered/expired token -> 401', async () => {
  assert.equal(
    (await request(app).get('/api/auth/me')).status,
    401
  );

  assert.equal(
    (await request(app).post('/api/admin/users').send({})).status,
    401
  );

  assert.equal(
    (
      await request(app)
        .get('/api/auth/me')
        .set('Cookie', 'festival_token=garbage')
    ).status,
    401
  );

  const user = await User.findOne({
    email: 'ayesha@uni.edu.pk',
  });

  const expired = jwt.sign(
    { sub: String(user._id), jti: 'x' },
    'test-secret',
    { expiresIn: -10 }
  );

  const r = await request(app)
    .get('/api/auth/me')
    .set('Cookie', `festival_token=${expired}`);

  assert.equal(r.status, 401);
  assert.match(r.body.message, /expired/i);

  const forged = jwt.sign(
    { sub: String(user._id), jti: 'x' },
    'other-secret'
  );

  assert.equal(
    (
      await request(app)
        .get('/api/auth/me')
        .set('Cookie', `festival_token=${forged}`)
    ).status,
    401
  );
});

test('T6 participant cannot call admin API (403)', async () => {
  const a = await signedIn('ayesha@uni.edu.pk', 'Passw0rdOK');

  const r = await a.post('/api/admin/users').send({
    name: 'X',
    email: 'x@x.pk',
    password: 'Passw0rd1',
    role: 'organizer',
  });

  assert.equal(r.status, 403);

  assert.equal(
    await User.countDocuments({ email: 'x@x.pk' }),
    0
  );
});

test('T8 admin creates organizer and judge; only those roles', async () => {
  const admin = await signedIn('admin@fest.pk', 'AdminPass1');

  const o = await admin.post('/api/admin/users').send({
    name: 'Org A',
    email: 'orga@fest.pk',
    password: 'OrgPass123',
    role: 'organizer',
  });

  assert.equal(o.status, 201);
  assert.equal(o.body.user.role, 'organizer');
  assert.equal(o.body.user.password, undefined);

  const j = await admin.post('/api/admin/users').send({
    name: 'Judge J',
    email: 'judge@fest.pk',
    password: 'JudgePass1',
    role: 'judge',
  });

  assert.equal(j.status, 201);

  for (const role of ['administrator', 'participant', '', undefined]) {
    const r = await admin.post('/api/admin/users').send({
      name: 'Bad',
      email: `bad${role}@fest.pk`,
      password: 'BadPass123',
      role,
    });

    assert.equal(r.status, 400, String(role));
  }

  const dup = await admin.post('/api/admin/users').send({
    name: 'Dup',
    email: 'ORGA@fest.pk ',
    password: 'OrgPass123',
    role: 'judge',
  });

  assert.equal(dup.status, 409);

  const raw = await User.findOne({
    email: 'orga@fest.pk',
  }).select('+password');

  assert.match(raw.password, /^\$2/);
});

test('T7/T12 organizer and judge get 403 on admin API', async () => {
  for (const [e, p] of [
    ['orga@fest.pk', 'OrgPass123'],
    ['judge@fest.pk', 'JudgePass1'],
  ]) {
    const a = await signedIn(e, p);

    const r = await a.post('/api/admin/users').send({
      name: 'Z',
      email: 'z@fest.pk',
      password: 'ZPass1234',
      role: 'judge',
    });

    assert.equal(r.status, 403);
  }
});

test('T9 logout invalidates the old token server-side', async () => {
  const a = request.agent(app);

  const r = await login(
    a,
    'ayesha@uni.edu.pk',
    'Passw0rdOK'
  );

  const stolen = r.headers['set-cookie'][0].split(';')[0];

  assert.equal(
    (await a.get('/api/auth/me')).status,
    200
  );

  const out = await a.post('/api/auth/logout');

  assert.equal(out.status, 200);

  assert.equal(
    (await a.get('/api/auth/me')).status,
    401
  );

  // Replaying the old cookie must not work
  const replay = await request(app)
    .get('/api/auth/me')
    .set('Cookie', stolen);

  assert.equal(replay.status, 401);
});

test('role cannot be changed on a persisted user (immutable)', async () => {
  const u = await User.findOne({
    email: 'ayesha@uni.edu.pk',
  });

  u.role = 'administrator';

  await u.save();

  assert.equal(
    (await User.findById(u._id)).role,
    'participant'
  );
});

test('unknown API route -> 404 JSON; malformed JSON -> 400', async () => {
  assert.equal(
    (await request(app).get('/api/nope')).status,
    404
  );

  const r = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{bad');

  assert.equal(r.status, 400);
});
