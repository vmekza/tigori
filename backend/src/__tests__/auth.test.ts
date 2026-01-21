import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../server';
import { connectDb } from '../db/connectDb';
import { Coach } from '../models/Coach';

beforeAll(async () => {
  await connectDb();
});

beforeEach(async () => {
  await Coach.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();
});

describe('Auth routes', () => {
  test('POST /auth/register -> 201 + coachId', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Kate',
      email: 'kate@test.com',
      password: '123456',
    });

    expect(res.status).toBe(201);
    expect(res.body.coachId).toBeDefined();
  });

  test('POST /auth/register without email -> 400', async () => {
    const res = await request(app).post('/auth/register').send({
      password: '123456',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('POST /auth/register duplicate email -> 409', async () => {
    await request(app).post('/auth/register').send({
      email: 'dup@test.com',
      password: '123456',
    });

    const res2 = await request(app).post('/auth/register').send({
      email: 'dup@test.com',
      password: '123456',
    });

    expect(res2.status).toBe(409);
  });

  test('POST /auth/login -> 200 + token', async () => {
    await request(app).post('/auth/register').send({
      email: 'login@test.com',
      password: '123456',
    });

    const res = await request(app).post('/auth/login').send({
      email: 'login@test.com',
      password: '123456',
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('POST /auth/login wrong password -> 401', async () => {
    await request(app).post('/auth/register').send({
      email: 'wrong@test.com',
      password: '123456',
    });

    const res = await request(app).post('/auth/login').send({
      email: 'wrong@test.com',
      password: 'nope',
    });

    expect(res.status).toBe(401);
  });
});
