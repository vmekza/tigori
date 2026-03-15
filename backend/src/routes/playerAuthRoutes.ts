import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Team } from '../models/Team';
import { Player } from '../models/Player';
import { AvatarState } from '../models/AvatarState';
import { asyncHandler } from '../utils/asyncHandler';
import { logEvent } from '../utils/logger';
import { awardPoints } from '../services/progressService';
import { trackPlayerEvent } from '../services/analyticsService';

export const playerAuthRoutes = Router();

type RegisterBody = {
  joinCode?: string;
  firstName?: string;
  lastName?: string;
  pin?: string;
  pinConfirm?: string;
};

type LoginBody = {
  joinCode?: string;
  firstName?: string;
  lastName?: string;
  pin?: string;
};

type LoginPinBody = {
  playerId?: string;
  pin?: string;
};

function signPlayerToken(payload: { playerId: string; teamId: string }) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');
  return jwt.sign(payload, secret, { expiresIn: '30d' });
}

playerAuthRoutes.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { joinCode, firstName, lastName, pin, pinConfirm } =
      req.body as RegisterBody;

    if (!joinCode || !firstName || !lastName || !pin || !pinConfirm) {
      return res.status(400).json({
        error: 'joinCode, firstName, lastName, pin, pinConfirm are required',
      });
    }

    if (!/^\d{4}$/.test(pin))
      return res.status(400).json({ error: 'PIN must be 4 digits' });
    if (pin !== pinConfirm)
      return res.status(400).json({ error: 'PIN confirmation does not match' });

    const team = await Team.findOne({ joinCode: joinCode.trim() });
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();

    const existing = await Player.findOne({
      teamId: team._id,
      firstName: cleanFirst,
      lastName: cleanLast,
    });
    if (existing) {
      return res
        .status(409)
        .json({ error: 'Player already exists in this team' });
    }

    const pinHash = await bcrypt.hash(pin, 10);

    const player = await Player.create({
      teamId: team._id,
      firstName: cleanFirst,
      lastName: cleanLast,
      pinHash,
      hasSelectedEgg: false,
      hasHatched: false,
    });

    await trackPlayerEvent({
      playerId: player._id.toString(),
      teamId: team._id.toString(),
      eventType: 'player_joined_team',
      source: 'backend',
    });

    await AvatarState.create({
      playerId: player._id,
      pointsTotal: 0,
      pointsAvailable: 0,
      level: 0,
      eggStage: 0,
      skills: { skating: 2, stamina: 2, stickSkills: 2, focus: 2 },
    });

    logEvent('info', 'player_joined_team', {
      playerId: player._id.toString(),
      teamId: team._id.toString(),
      joinCode: team.joinCode,
    });

    logEvent('info', 'pin_set', { playerId: player._id.toString() });

    // onboarding points +10
    const state = await awardPoints({
      playerId: player._id.toString(),
      delta: 10,
      reason: 'onboarding',
    });

    const token = signPlayerToken({
      playerId: player._id.toString(),
      teamId: team._id.toString(),
    });

    return res.status(201).json({
      token,
      playerId: player._id.toString(),
      teamId: team._id.toString(),
      progress: {
        pointsTotal: state.pointsTotal,
        pointsAvailable: state.pointsAvailable,
        level: state.level,
        eggStage: state.eggStage,
      },
    });
  }),
);

playerAuthRoutes.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { joinCode, firstName, lastName, pin } = req.body as LoginBody;

    if (!joinCode || !firstName || !lastName || !pin) {
      return res
        .status(400)
        .json({ error: 'joinCode, firstName, lastName, pin are required' });
    }

    const team = await Team.findOne({ joinCode: joinCode.trim() });
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const player = await Player.findOne({
      teamId: team._id,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
    });

    if (!player) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(pin, player.pinHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signPlayerToken({
      playerId: player._id.toString(),
      teamId: team._id.toString(),
    });

    logEvent('info', 'player_logged_in', { playerId: player._id.toString() });

    await trackPlayerEvent({
      playerId: player._id.toString(),
      teamId: team._id.toString(),
      eventType: 'player_logged_in',
      source: 'backend',
    });

    return res.json({
      token,
      playerId: player._id.toString(),
      teamId: team._id.toString(),
    });
  }),
);

playerAuthRoutes.post(
  '/login-pin',
  asyncHandler(async (req, res) => {
    const { playerId, pin } = req.body as LoginPinBody;

    if (!playerId || !pin) {
      return res.status(400).json({ error: 'playerId and pin are required' });
    }

    if (!/^\d{4}$/.test(pin)) {
      return res.status(400).json({ error: 'PIN must be 4 digits' });
    }

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });

    const ok = await bcrypt.compare(pin, player.pinHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = signPlayerToken({
      playerId: player._id.toString(),
      teamId: player.teamId.toString(),
    });

    logEvent('info', 'player_logged_in_pin', {
      playerId: player._id.toString(),
    });

    await trackPlayerEvent({
      playerId: player._id.toString(),
      teamId: player.teamId.toString(),
      eventType: 'player_logged_in',
      source: 'backend',
    });

    return res.json({
      token,
      playerId: player._id.toString(),
      teamId: player.teamId.toString(),
    });
  }),
);
