import { Router } from 'express';
import { Types } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler';
import { requirePlayerAuth } from '../middlewares/requirePlayerAuth';
import { CheckIn } from '../models/CheckIn';
import { AvatarState } from '../models/AvatarState';
import { getTodayKeyUTC } from '../utils/dateKey';
import { logEvent } from '../utils/logger';
import {
  awardPoints,
  spendEggPoints,
  setActiveSkill,
} from '../services/progressService';
import { Player } from '../models/Player';

export const playerRoutes = Router();
playerRoutes.use(requirePlayerAuth);

// egg pick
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
    if (!player) return res.status(404).json({ error: 'Player not found' });

    if (player.hasSelectedEgg) {
      return res.status(409).json({ error: 'Egg already selected' });
    }

    player.avatarAnimal = animal;
    player.hasSelectedEgg = true;
    await player.save();

    logEvent('info', 'egg_selected', { playerId, animal });

    return res.json({
      ok: true,
      avatarAnimal: player.avatarAnimal,
      hasSelectedEgg: player.hasSelectedEgg,
    });
  }),
);

// ✅ set which skill will get points when tapping bear
playerRoutes.post(
  '/avatar/active-skill',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);
    const { skill } = req.body as {
      skill?: 'skating' | 'stamina' | 'stickSkills' | 'focus';
    };

    if (!skill) return res.status(400).json({ error: 'skill is required' });

    const result = await setActiveSkill({ playerId, skill });
    if (!result.ok) return res.status(400).json({ error: result.error });

    const s: any = result.state;
    return res.json({
      ok: true,
      activeSkill: s.activeSkill,
      skills: s.skills,
    });
  }),
);

// egg/bear tap (spend points)
// - before hatch: eggSpent
// - after hatch: avatarSpent + skills[activeSkill]
playerRoutes.post(
  '/egg/tap',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);
    const { count } = req.body as { count?: number };

    const result = await spendEggPoints({ playerId, count });
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }

    const s: any = result.state;

    return res.json({
      ok: true,
      progress: {
        pointsTotal: s.pointsTotal,
        pointsAvailable: s.pointsAvailable,
        level: s.level,
        eggStage: s.eggStage,
        eggSpent: s.eggSpent ?? 0,
        avatarSpent: s.avatarSpent ?? 0,
        activeSkill: s.activeSkill ?? 'skating',
        skills: s.skills,
      },
    });
  }),
);

// profile
playerRoutes.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const player = await Player.findById(playerId).select(
      'firstName lastName avatarAnimal hasSelectedEgg hasHatched teamId avatarName avatarNumber',
    );
    if (!player) return res.status(404).json({ error: 'Player not found' });

    return res.json({
      firstName: player.firstName,
      lastName: player.lastName,
      avatarAnimal: player.avatarAnimal,
      hasSelectedEgg: player.hasSelectedEgg,
      hasHatched: player.hasHatched,
      teamId: player.teamId,
      avatarName: player.avatarName ?? null,
      avatarNumber: player.avatarNumber ?? null,
    });
  }),
);

// customize avatar identity
playerRoutes.post(
  '/avatar/customize',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const { avatarName, avatarNumber } = req.body as {
      avatarName?: string;
      avatarNumber?: number;
    };

    if (!avatarName || avatarName.trim().length < 1) {
      return res.status(400).json({ error: 'avatarName is required' });
    }
    const cleanName = avatarName.trim().slice(0, 20);

    const num = Number(avatarNumber);
    if (!Number.isFinite(num) || num < 1 || num > 99) {
      return res.status(400).json({ error: 'avatarNumber must be 1..99' });
    }

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });

    if (!player.hasHatched) {
      return res.status(409).json({ error: 'Avatar not hatched yet' });
    }

    player.avatarName = cleanName;
    player.avatarNumber = Math.floor(num);
    await player.save();

    return res.json({
      ok: true,
      avatarName: player.avatarName,
      avatarNumber: player.avatarNumber,
    });
  }),
);

// checkins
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

    const exists = await CheckIn.findOne({
      playerId: new Types.ObjectId(playerId),
      dateKey,
    });
    if (exists) {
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

    const state: any = await awardPoints({
      playerId,
      delta: 10,
      reason: 'checkin',
    });

    return res.status(201).json({
      ok: true,
      checkinId: checkin._id.toString(),
      progress: {
        pointsTotal: state.pointsTotal,
        pointsAvailable: state.pointsAvailable,
        level: state.level,
        eggStage: state.eggStage,
        eggSpent: state.eggSpent ?? 0,
        avatarSpent: state.avatarSpent ?? 0,
        activeSkill: state.activeSkill ?? 'skating',
        skills: state.skills,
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

    return res.json({ dateKey, done: !!exists });
  }),
);

playerRoutes.get(
  '/progress',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const state: any = await AvatarState.findOne({
      playerId: new Types.ObjectId(playerId),
    }).select(
      'pointsTotal pointsAvailable level eggStage eggSpent avatarSpent skills activeSkill',
    );

    if (!state) return res.status(404).json({ error: 'Progress not found' });

    return res.json({
      pointsTotal: state.pointsTotal,
      pointsAvailable: state.pointsAvailable,
      level: state.level,
      eggStage: state.eggStage,
      eggSpent: state.eggSpent ?? 0,
      avatarSpent: state.avatarSpent ?? 0,
      skills: state.skills,
      activeSkill: state.activeSkill ?? 'skating',
    });
  }),
);
