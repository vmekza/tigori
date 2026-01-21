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

describe('Player Check-in routes', () => {
  async function setupPlayerAndGetToken() {
    const email = `coach_${Date.now()}@test.com`;

    const registerCoachRes = await request(app).post('/auth/register').send({
      email,
      password: '123456',
      name: 'Coach Test',
    });

    expect(registerCoachRes.status).toBe(201);

    const coachToken = registerCoachRes.body.token as string;

    const teamRes = await request(app)
      .post('/teams')
      .set('Authorization', `Bearer ${coachToken}`)
      .send({
        name: 'TIGORI Team',
        sport: 'ice hockey',
        ageGroup: 'U14',
      });

    expect(teamRes.status).toBe(201);

    const joinCode = teamRes.body.joinCode as string;

    const firstName = `Kate_${Date.now()}`;
    const lastName = 'Z';

    const playerRegisterRes = await request(app)
      .post('/auth/player/register')
      .send({
        joinCode,
        firstName,
        lastName,
        pin: '1111',
        pinConfirm: '1111',
      });

    expect(playerRegisterRes.status).toBe(201);

    const playerToken = playerRegisterRes.body.token as string;

    return { playerToken };
  }

  test('POST /player/checkins -> 201 + points updated to 20 + eggStage 1', async () => {
    const { playerToken } = await setupPlayerAndGetToken();

    const res = await request(app)
      .post('/player/checkins')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        sleepQuality: 4,
        stressLoad: 2,
        energy: 5,
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.checkinId).toBeDefined();

    expect(res.body.progress.pointsTotal).toBe(20);
    expect(res.body.progress.pointsAvailable).toBe(20);
    expect(res.body.progress.level).toBe(0);
    expect(res.body.progress.eggStage).toBe(1);
  });

  test('POST /player/checkins -> 409 on duplicate same day', async () => {
    const { playerToken } = await setupPlayerAndGetToken();

    const first = await request(app)
      .post('/player/checkins')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        sleepQuality: 4,
        stressLoad: 2,
        energy: 5,
      });

    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/player/checkins')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        sleepQuality: 3,
        stressLoad: 3,
        energy: 3,
      });

    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/already submitted/i);
  });

  test('GET /player/progress -> returns progress + skills', async () => {
    const { playerToken } = await setupPlayerAndGetToken();

    const res = await request(app)
      .get('/player/progress')
      .set('Authorization', `Bearer ${playerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.pointsTotal).toBe(10);
    expect(res.body.pointsAvailable).toBe(10);
    expect(res.body.level).toBe(0);
    expect(res.body.eggStage).toBe(0);

    expect(res.body.skills).toBeDefined();
    expect(res.body.skills.skating).toBe(2);
    expect(res.body.skills.stamina).toBe(2);
    expect(res.body.skills.stickSkills).toBe(2);
    expect(res.body.skills.focus).toBe(2);
  });
});
