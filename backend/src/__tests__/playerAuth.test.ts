import request from 'supertest';
import { app } from '../server';

import mongoose from 'mongoose';
import { connectDb } from '../db/connectDb';

jest.setTimeout(20000);

beforeAll(async () => {
  await connectDb();
});

afterAll(async () => {
  await mongoose.connection.close();
});

describe('Player Auth routes', () => {
  async function registerCoachAndCreateTeam() {
    const email = `coach_${Date.now()}@test.com`;

    const registerRes = await request(app).post('/auth/register').send({
      email,
      password: '123456',
      name: 'Coach Test',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.token).toBeDefined();

    const coachToken = registerRes.body.token as string;

    const teamRes = await request(app)
      .post('/teams')
      .set('Authorization', `Bearer ${coachToken}`)
      .send({
        name: 'TIGORI Team',
        sport: 'ice hockey',
        ageGroup: 'U14',
      });

    expect(teamRes.status).toBe(201);
    expect(teamRes.body.joinCode).toBeDefined();

    const joinCode = teamRes.body.joinCode as string;
    return { joinCode };
  }

  test('POST /auth/player/register -> 201 + token + onboarding points (10)', async () => {
    const { joinCode } = await registerCoachAndCreateTeam();

    const firstName = `Kate_${Date.now()}`;
    const lastName = 'Z';

    const res = await request(app).post('/auth/player/register').send({
      joinCode,
      firstName,
      lastName,
      pin: '1111',
      pinConfirm: '1111',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.playerId).toBeDefined();
    expect(res.body.teamId).toBeDefined();

    // progress after onboarding
    expect(res.body.progress).toBeDefined();
    expect(res.body.progress.pointsTotal).toBe(10);
    expect(res.body.progress.pointsAvailable).toBe(10);
    expect(res.body.progress.level).toBe(0);
    expect(res.body.progress.eggStage).toBe(0);
  });

  test('POST /auth/player/login -> 200 + token', async () => {
    const { joinCode } = await registerCoachAndCreateTeam();

    const firstName = `Kate_${Date.now()}`;
    const lastName = 'Z';

    // register
    const registerRes = await request(app).post('/auth/player/register').send({
      joinCode,
      firstName,
      lastName,
      pin: '1111',
      pinConfirm: '1111',
    });

    expect(registerRes.status).toBe(201);

    // login
    const loginRes = await request(app).post('/auth/player/login').send({
      joinCode,
      firstName,
      lastName,
      pin: '1111',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeDefined();
    expect(loginRes.body.playerId).toBeDefined();
    expect(loginRes.body.teamId).toBeDefined();
  });
});
