import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startTestDB, stopTestDB, clearDB, registerUser } from './setup.js';
import { Application } from '../src/models/Application.js';

let app;
let token;
const auth = () => ({ Authorization: `Bearer ${token}` });

const sample = (overrides = {}) => ({
  company: 'Acme Corp',
  role: 'Frontend Developer',
  status: 'applied',
  location: 'Pune',
  ...overrides,
});

before(async () => { app = await startTestDB(); });
after(stopTestDB);
beforeEach(async () => {
  await clearDB();
  ({ token } = await registerUser(app));
});

describe('create', () => {
  it('creates an application and stores it in MongoDB', async () => {
    const res = await request(app).post('/api/applications').set(auth()).send(sample());
    assert.equal(res.status, 201);
    assert.equal(res.body.company, 'Acme Corp');

    const inDb = await Application.findById(res.body._id);
    assert.ok(inDb);
    assert.equal(inDb.role, 'Frontend Developer');
  });

  it('defaults status to "applied"', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set(auth())
      .send({ company: 'X', role: 'Y' });
    assert.equal(res.body.status, 'applied');
  });

  it('rejects missing required fields, bad status and bad URL', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set(auth())
      .send({ status: 'ghosted', jobUrl: 'not a url' });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field);
    for (const f of ['company', 'role', 'status', 'jobUrl']) assert.ok(fields.includes(f), f);
  });

  it('gives a readable message when a required field is missing entirely', async () => {
    const res = await request(app).post('/api/applications').set(auth()).send({ company: 'X' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.error.details, [{ field: 'role', message: 'Role is required' }]);
  });

  it('requires authentication', async () => {
    const res = await request(app).post('/api/applications').send(sample());
    assert.equal(res.status, 401);
  });

  it('ignores a "user" field in the body (cannot create for someone else)', async () => {
    const other = await registerUser(app);
    const res = await request(app)
      .post('/api/applications')
      .set(auth())
      .send({ ...sample(), user: other.user._id });
    assert.equal(res.status, 201);
    assert.notEqual(res.body.user, other.user._id);
  });
});

describe('list, filter, search, paginate', () => {
  beforeEach(async () => {
    const items = [
      sample({ company: 'Google', role: 'SDE', status: 'interview' }),
      sample({ company: 'Microsoft', role: 'Backend Engineer', status: 'applied' }),
      sample({ company: 'Amazon', role: 'SDE II', status: 'rejected' }),
      sample({ company: 'Zoho', role: 'React Developer', status: 'applied' }),
    ];
    for (const item of items) {
      await request(app).post('/api/applications').set(auth()).send(item);
    }
  });

  it('lists only the current user\'s applications', async () => {
    const other = await registerUser(app);
    await request(app)
      .post('/api/applications')
      .set({ Authorization: `Bearer ${other.token}` })
      .send(sample({ company: 'Secret Co' }));

    const res = await request(app).get('/api/applications').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.total, 4);
    assert.ok(!res.body.items.some((a) => a.company === 'Secret Co'));
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/applications?status=applied').set(auth());
    assert.equal(res.body.items.length, 2);
    assert.ok(res.body.items.every((a) => a.status === 'applied'));
  });

  it('searches company/role case-insensitively', async () => {
    const res = await request(app).get('/api/applications?search=sde').set(auth());
    assert.equal(res.body.items.length, 2);
  });

  it('treats regex characters in search literally', async () => {
    const res = await request(app).get('/api/applications?search=.*').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 0);
  });

  it('sorts by company and paginates', async () => {
    const res = await request(app)
      .get('/api/applications?sort=company&limit=2&page=2')
      .set(auth());
    assert.deepEqual(res.body.items.map((a) => a.company), ['Microsoft', 'Zoho']);
    assert.deepEqual(res.body.pagination, { page: 2, limit: 2, total: 4, pages: 2 });
  });

  it('rejects invalid query params', async () => {
    const res = await request(app).get('/api/applications?limit=1000').set(auth());
    assert.equal(res.status, 400);
  });
});

describe('get, update, delete', () => {
  let id;
  beforeEach(async () => {
    const res = await request(app).post('/api/applications').set(auth()).send(sample());
    id = res.body._id;
  });

  it('gets one application', async () => {
    const res = await request(app).get(`/api/applications/${id}`).set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body._id, id);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    const bad = await request(app).get('/api/applications/123').set(auth());
    assert.equal(bad.status, 400);
    const missing = await request(app)
      .get('/api/applications/507f1f77bcf86cd799439011')
      .set(auth());
    assert.equal(missing.status, 404);
  });

  it('updates only the fields sent (partial update)', async () => {
    const res = await request(app)
      .patch(`/api/applications/${id}`)
      .set(auth())
      .send({ status: 'interview' });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'interview');
    assert.equal(res.body.company, 'Acme Corp'); // untouched

    const inDb = await Application.findById(id);
    assert.equal(inDb.status, 'interview');
    assert.equal(inDb.location, 'Pune');
  });

  it('can clear a date by sending an empty string', async () => {
    await request(app).patch(`/api/applications/${id}`).set(auth()).send({ followUpDate: '2027-01-10' });
    const res = await request(app).patch(`/api/applications/${id}`).set(auth()).send({ followUpDate: '' });
    assert.equal(res.status, 200);
    assert.equal(res.body.followUpDate, null);
  });

  it('rejects an empty update', async () => {
    const res = await request(app).patch(`/api/applications/${id}`).set(auth()).send({});
    assert.equal(res.status, 400);
  });

  it('does not let another user read, update or delete it', async () => {
    const other = await registerUser(app);
    const h = { Authorization: `Bearer ${other.token}` };
    assert.equal((await request(app).get(`/api/applications/${id}`).set(h)).status, 404);
    assert.equal((await request(app).patch(`/api/applications/${id}`).set(h).send({ status: 'offer' })).status, 404);
    assert.equal((await request(app).delete(`/api/applications/${id}`).set(h)).status, 404);
    assert.equal((await Application.findById(id)).status, 'applied');
  });

  it('deletes an application', async () => {
    const res = await request(app).delete(`/api/applications/${id}`).set(auth());
    assert.equal(res.status, 204);
    assert.equal(await Application.findById(id), null);
  });

  it('ignores a "user" field on update (cannot transfer ownership)', async () => {
    const owner = String((await Application.findById(id)).user);
    const other = await registerUser(app);

    const res = await request(app)
      .patch(`/api/applications/${id}`)
      .set(auth())
      .send({ status: 'offer', user: other.user._id });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'offer');
    assert.equal(String(res.body.user), owner);

    const inDb = await Application.findById(id);
    assert.equal(String(inDb.user), owner);

    const asOther = await request(app)
      .get(`/api/applications/${id}`)
      .set({ Authorization: `Bearer ${other.token}` });
    assert.equal(asOther.status, 404);
  });

  it('rejects an update whose only field is "user" (stripped, so nothing to update)', async () => {
    const other = await registerUser(app);
    const res = await request(app)
      .patch(`/api/applications/${id}`)
      .set(auth())
      .send({ user: other.user._id });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.error.details, [
      { field: null, message: 'Provide at least one field to update' },
    ]);
  });

  it('validates fields on update and leaves the document unchanged', async () => {
    const before = (await Application.findById(id)).toObject();

    const badStatus = await request(app).patch(`/api/applications/${id}`).set(auth()).send({ status: 'ghosted' });
    assert.equal(badStatus.status, 400);
    assert.ok(badStatus.body.error.details.some((d) => d.field === 'status'));

    const badUrl = await request(app).patch(`/api/applications/${id}`).set(auth()).send({ jobUrl: 'not a url' });
    assert.equal(badUrl.status, 400);
    assert.ok(badUrl.body.error.details.some((d) => d.field === 'jobUrl'));

    const after = (await Application.findById(id)).toObject();
    assert.equal(after.status, before.status);
    assert.equal(after.jobUrl, before.jobUrl);
    assert.equal(String(after.updatedAt), String(before.updatedAt));
  });
});

describe('GET /api/applications/stats', () => {
  it('returns counts for every status (including zero) and upcoming follow-ups', async () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await request(app).post('/api/applications').set(auth()).send(sample({ status: 'interview', followUpDate: tomorrow }));
    await request(app).post('/api/applications').set(auth()).send(sample({ status: 'applied' }));
    await request(app).post('/api/applications').set(auth()).send(sample({ status: 'applied' }));

    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 3);
    assert.deepEqual(res.body.counts, { wishlist: 0, applied: 2, interview: 1, offer: 0, rejected: 0 });
    assert.equal(res.body.upcomingFollowUps.length, 1);
  });

  it('includes a follow-up due today (date-only value stored as UTC midnight)', async () => {
    const today = new Date().toISOString().slice(0, 10); // what <input type="date"> sends
    await request(app).post('/api/applications').set(auth()).send(sample({ followUpDate: today }));
    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.body.upcomingFollowUps.length, 1);
  });

  it('excludes follow-ups for offers/rejections and ones more than a week away', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString();
    await request(app).post('/api/applications').set(auth()).send(sample({ status: 'rejected', followUpDate: tomorrow }));
    await request(app).post('/api/applications').set(auth()).send(sample({ followUpDate: nextMonth }));
    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.body.upcomingFollowUps.length, 0);
  });

  it('only counts the logged-in user\'s applications and follow-ups', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const other = await registerUser(app);
    const h = { Authorization: `Bearer ${other.token}` };
    await request(app).post('/api/applications').set(h).send(sample({ company: 'Other Co A', status: 'interview', followUpDate: tomorrow }));
    await request(app).post('/api/applications').set(h).send(sample({ company: 'Other Co B', status: 'wishlist' }));
    await request(app).post('/api/applications').set(h).send(sample({ company: 'Other Co C', status: 'offer' }));

    await request(app).post('/api/applications').set(auth()).send(sample({ company: 'Mine', status: 'applied', followUpDate: tomorrow }));

    const res = await request(app).get('/api/applications/stats').set(auth());
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.deepEqual(res.body.counts, { wishlist: 0, applied: 1, interview: 0, offer: 0, rejected: 0 });
    assert.deepEqual(res.body.upcomingFollowUps.map((a) => a.company), ['Mine']);
  });
});

describe('GET /api/applications/export', () => {
  const HEADER = '"Company","Role","Status","Location","Job URL","Salary","Applied Date","Follow-up Date","Notes"';
  const rows = (text) => text.split('\r\n').filter(Boolean);

  it('requires authentication', async () => {
    const res = await request(app).get('/api/applications/export');
    assert.equal(res.status, 401);
  });

  it('returns a CSV attachment and is not treated as an :id', async () => {
    const res = await request(app).get('/api/applications/export').set(auth());
    assert.equal(res.status, 200); // not 400 "Invalid application id"
    assert.match(res.headers['content-type'], /^text\/csv/);
    assert.equal(res.headers['content-disposition'], 'attachment; filename="applications.csv"');
    assert.deepEqual(rows(res.text), [HEADER]);
  });

  it('only includes the logged-in user\'s applications, with salary, notes and YYYY-MM-DD dates', async () => {
    const other = await registerUser(app);
    await request(app)
      .post('/api/applications')
      .set({ Authorization: `Bearer ${other.token}` })
      .send(sample({ company: 'Secret Co' }));
    await request(app)
      .post('/api/applications')
      .set(auth())
      .send(sample({ salary: '12 LPA', notes: 'Call back', appliedDate: '2026-03-05', followUpDate: '2026-03-12' }));

    const res = await request(app).get('/api/applications/export').set(auth());
    const lines = rows(res.text);
    assert.equal(lines.length, 2);
    assert.ok(!res.text.includes('Secret Co'));
    assert.equal(
      lines[1],
      '"Acme Corp","Frontend Developer","applied","Pune","","12 LPA","2026-03-05","2026-03-12","Call back"'
    );
  });

  it('escapes commas, quotes and newlines, and neutralises formulas', async () => {
    await request(app)
      .post('/api/applications')
      .set(auth())
      .send(sample({ company: 'Acme, "The Best" Inc', role: '=HYPERLINK("x")', notes: 'line1\nline2' }));

    const res = await request(app).get('/api/applications/export').set(auth());
    assert.ok(res.text.includes('"Acme, ""The Best"" Inc"'));
    assert.ok(res.text.includes('"\'=HYPERLINK(""x"")"'));
    assert.ok(res.text.includes('"line1\nline2"'));
  });
});
