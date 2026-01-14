import { randomInt } from 'crypto';
import { Team } from '../models/Team';

export async function generateUniqueJoinCode(length = 6) {
  const maxAttempts = 20;

  for (let i = 0; i < maxAttempts; i++) {
    const code = String(randomInt(0, 10 ** length)).padStart(length, '0');

    const exists = await Team.exists({ joinCode: code });
    if (!exists) return code;
  }

  throw new Error('Failed to generate unique joinCode');
}
