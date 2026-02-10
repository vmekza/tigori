import { Router } from 'express';
import { Types } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler';
import { requirePlayerAuth } from '../middlewares/requirePlayerAuth';
import { CheckIn } from '../models/CheckIn';
import { AvatarState } from '../models/AvatarState';
import { getTodayKeyUTC } from '../utils/dateKey';
import { logEvent } from '../utils/logger';
import { awardPoints, spendEggPoints } from '../services/progressService';
import { Player } from '../models/Player';

export const playerRoutes = Router();

playerRoutes.use(requirePlayerAuth);

playerRoutes.post(
  '/egg',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const { animal } = req.body as { animal?: string };

    const allowed = ['bear', 'fox', 'wolf', 'lynx', 'elk', 'bison'];

    if (!animal || !allowed.includes(animal)) {
      return res.status(400).json({ error: 'Invalid animal choice' });
    }

    const player = await Player.findById(playerId);

    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    // if egg is selected already
    if (player.hasSelectedEgg) {
      return res.status(409).json({ error: 'Egg already selected' });
    }

    player.avatarAnimal = animal;
    player.hasSelectedEgg = true;

    await player.save();

    logEvent('info', 'egg_selected', {
      playerId,
      animal,
    });

    return res.json({
      ok: true,
      avatarAnimal: player.avatarAnimal,
      hasSelectedEgg: player.hasSelectedEgg,
    });
  }),
);

// egg tap
playerRoutes.post(
  '/egg/tap',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const { count } = req.body as { count?: number };

    const result = await spendEggPoints({ playerId, count });

    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }

    const s = result.state;

    return res.json({
      ok: true,
      progress: {
        pointsTotal: s.pointsTotal,
        pointsAvailable: s.pointsAvailable,
        level: s.level,
        eggStage: s.eggStage,
        eggSpent: s.eggSpent ?? 0,
      },
    });
  }),
);

playerRoutes.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const player = await Player.findById(playerId).select(
      'firstName lastName avatarAnimal hasSelectedEgg hasHatched teamId',
    );

    if (!player) return res.status(404).json({ error: 'Player not found' });

    return res.json({
      firstName: player.firstName,
      lastName: player.lastName,
      avatarAnimal: player.avatarAnimal,
      hasSelectedEgg: player.hasSelectedEgg,
      hasHatched: player.hasHatched,
      teamId: player.teamId,
    });
  }),
);

playerRoutes.post(
  '/checkins',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);
    const teamId = String((req as any).teamId);

    const { sleepQuality, stressLoad, energy } = req.body as {
      sleepQuality?: number;
      stressLoad?: number;
      energy?: number;
    };

    if (sleepQuality == null || stressLoad == null || energy == null) {
      return res
        .status(400)
        .json({ error: 'sleepQuality, stressLoad, energy are required' });
    }

    const dateKey = getTodayKeyUTC();

    logEvent('info', 'checkin_started', { playerId, teamId, dateKey });

    const exists = await CheckIn.findOne({
      playerId: new Types.ObjectId(playerId),
      dateKey,
    });
    if (exists) {
      logEvent('warn', 'checkin_blocked_duplicate', {
        playerId,
        teamId,
        dateKey,
      });
      return res
        .status(409)
        .json({ error: 'Check-in already submitted today' });
    }

    const checkin = await CheckIn.create({
      playerId: new Types.ObjectId(playerId),
      teamId: new Types.ObjectId(teamId),
      dateKey,
      sleepQuality,
      stressLoad,
      energy,
    });

    logEvent('info', 'checkin_submitted', {
      playerId,
      teamId,
      dateKey,
      checkinId: checkin._id.toString(),
    });

    // +10 points
    const state = await awardPoints({ playerId, delta: 10, reason: 'checkin' });

    return res.status(201).json({
      ok: true,
      checkinId: checkin._id.toString(),
      progress: {
        pointsTotal: state.pointsTotal,
        pointsAvailable: state.pointsAvailable,
        level: state.level,
        eggStage: state.eggStage,
      },
    });
  }),
);

playerRoutes.get(
  '/checkins/today',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);
    const dateKey = getTodayKeyUTC();

    const exists = await CheckIn.exists({
      playerId: new Types.ObjectId(playerId),
      dateKey,
    });

    return res.json({
      dateKey,
      done: !!exists,
    });
  }),
);

// get the progress
playerRoutes.get(
  '/progress',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const state = await AvatarState.findOne({
      playerId: new Types.ObjectId(playerId),
    }).select('pointsTotal pointsAvailable level eggStage eggSpent skills');

    if (!state) return res.status(404).json({ error: 'Progress not found' });

    return res.json({
      pointsTotal: state.pointsTotal,
      pointsAvailable: state.pointsAvailable,
      level: state.level,
      eggStage: state.eggStage,
      eggSpent: state.eggSpent ?? 0,
      skills: state.skills,
    });
  }),
);
