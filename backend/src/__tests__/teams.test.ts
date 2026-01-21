import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../server';
import { connectDb } from '../db/connectDb';
import { Coach } from '../models/Coach';
import { Team } from '../models/Team';

async function registerAndLogin() {
  const reg = await request(app)
    .post('/auth/register')
    .send({
      name: 'Coach',
      email: `coach${Date.now()}@test.com`,
      password: '123456',
    });

  return reg.body.token as string;
}

beforeAll(async () => {
  await connectDb();
});

beforeEach(async () => {
  await Coach.deleteMany({});
  await Team.deleteMany({});
});

afterAll(async () => {
  await mongoose.connection.close();
});

describe('Team routes', () => {
  test('POST /teams -> 201 + teamId + joinCode', async () => {
    const token = await registerAndLogin();

    const res = await request(app)
      .post('/teams')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Tigers',
        sport: 'ice_hockey',
        ageGroup: 'U16',
      });

    expect(res.status).toBe(201);
    expect(res.body.teamId).toBeDefined();
    expect(res.body.joinCode).toBeDefined();
  });

  test('GET /teams -> 200 + list of teams', async () => {
    const token = await registerAndLogin();

    await request(app)
      .post('/teams')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Tigers',
        sport: 'ice_hockey',
        ageGroup: 'U16',
      });

    const res = await request(app)
      .get('/teams')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.teams)).toBe(true);
    expect(res.body.teams.length).toBe(1);
    expect(res.body.teams[0].joinCode).toBeDefined();
  });

  test('POST /teams without token -> 401', async () => {
    const res = await request(app).post('/teams').send({
      name: 'NoAuth',
      sport: 'ice_hockey',
      ageGroup: 'U16',
    });

    expect(res.status).toBe(401);
  });

  test('POST /teams missing name -> 400', async () => {
    const token = await registerAndLogin();

    const res = await request(app)
      .post('/teams')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sport: 'ice_hockey',
        ageGroup: 'U16',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});
