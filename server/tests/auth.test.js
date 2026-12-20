import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { startTestDB, stopTestDB, clearDB, registerUser } from './setup.js';
import { User } from '../src/models/User.js';

let app;

before(async () => { app = await startTestDB(); });
after(stopTestDB);
beforeEach(clearDB);

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123' });

    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'asha@example.com'); // normalised
    assert.equal(res.body.user.password, undefined); // never returned

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    assert.notEqual(stored.password, 'secret123');
    assert.match(stored.password, /^\$2[aby]\$/); // bcrypt hash
  });

  it('rejects a duplicate email with 409', async () => {
    await registerUser(app, { email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'dup@example.com', password: 'secret123' });
    assert.equal(res.status, 409);
  });

  it('returns field-level validation errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('name'));
    assert.ok(fields.includes('email'));
    assert.ok(fields.includes('password'));
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const { body } = await registerUser(app);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: body.email, password: body.password });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  it('uses the same 401 message for wrong password and unknown email', async () => {
    const { body } = await registerUser(app);
    const wrongPw = await request(app)
      .post('/api/auth/login')
      .send({ email: body.email, password: 'wrongpass1' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrongpass1' });

    assert.equal(wrongPw.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrongPw.body.error.message, unknown.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('requires a token', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    assert.equal(res.status, 401);
  });

  it('returns the current user', async () => {
    const { token, user } = await registerUser(app);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user._id, user._id);
  });

  it('rejects a well-formed token signed with a different secret', async () => {
    const { user } = await registerUser(app);
    const forged = jwt.sign({ sub: user._id }, 'wrong-secret');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.message, 'Invalid or expired token');
  });

  it('rejects an expired token', async () => {
    const { user } = await registerUser(app);
    const expired = jwt.sign({ sub: user._id, exp: Math.floor(Date.now() / 1000) - 10 }, 'test-secret');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.message, 'Invalid or expired token');
  });

  it('rejects a valid token sent with a non-Bearer scheme', async () => {
    const { token } = await registerUser(app);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Basic ${token}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.message, 'Authentication required');
  });

  it('rejects a valid token for a user that has since been deleted', async () => {
    const { token, user } = await registerUser(app);
    await User.deleteOne({ _id: user._id });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.message, 'User no longer exists');
  });
});

describe('general error handling', () => {
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.ok(res.body.error.message);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Malformed JSON in request body');
  });
});
