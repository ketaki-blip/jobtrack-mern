import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';

process.env.NODE_ENV = 'test';

const testConfig = {
  jwtSecret: 'test-secret',
  jwtExpiresIn: '1h',
  clientOrigin: 'http://localhost:5173',
};

let mongo;

export async function startTestDB() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  return createApp(testConfig);
}

export async function stopTestDB() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export async function clearDB() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

/** Registers a user and returns its auth token. */
export async function registerUser(app, overrides = {}) {
  const body = {
    name: 'Test User',
    email: `user${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, body };
}
