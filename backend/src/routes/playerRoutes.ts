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
import { Team } from '../models/Team';
import { trackPlayerEvent } from '../services/analyticsService';

export const playerRoutes = Router();
playerRoutes.use(requirePlayerAuth);

// POST analytic events
playerRoutes.post(
  '/analytics/event',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);
    const teamId = String((req as any).teamId);

    const { eventType, screen, meta } = req.body as {
      eventType?: string;
      screen?: string;
      meta?: Record<string, unknown>;
    };

    const allowed = [
      'home_opened',
      'checkin_opened',
      'stats_opened',
      'profile_opened',
    ];

    if (!eventType || !allowed.includes(eventType)) {
      return res.status(400).json({ error: 'Invalid eventType' });
    }

    await trackPlayerEvent({
      playerId,
      teamId,
      eventType: eventType as
        | 'home_opened'
        | 'checkin_opened'
        | 'stats_opened'
        | 'profile_opened',
      source: 'frontend',
      screen,
      meta,
    });

    return res.status(201).json({ ok: true });
  }),
);

// frontend analytics events
playerRoutes.post(
  '/analytics/event',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);
    const teamId = String((req as any).teamId);

    const { eventType, screen, meta } = req.body as {
      eventType?: string;
      screen?: string;
      meta?: Record<string, unknown>;
    };

    const allowed = [
      'home_opened',
      'checkin_opened',
      'stats_opened',
      'profile_opened',
    ];

    if (!eventType || !allowed.includes(eventType)) {
      return res.status(400).json({ error: 'Invalid eventType' });
    }

    await trackPlayerEvent({
      playerId,
      teamId,
      eventType: eventType as
        | 'home_opened'
        | 'checkin_opened'
        | 'stats_opened'
        | 'profile_opened',
      source: 'frontend',
      screen,
      meta,
    });

    return res.status(201).json({ ok: true });
  }),
);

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

    await trackPlayerEvent({
      playerId,
      teamId: player.teamId.toString(),
      eventType: 'egg_selected',
      source: 'backend',
      meta: { animal },
    });

    return res.json({
      ok: true,
      avatarAnimal: player.avatarAnimal,
      hasSelectedEgg: player.hasSelectedEgg,
    });
  }),
);

// set which skill will get points when tapping bear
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

    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    const team = await Team.findById(player.teamId).select('name ageGroup');

    return res.json({
      firstName: player.firstName,
      lastName: player.lastName,
      teamName: team?.name ?? '',
      ageGroup: team?.ageGroup ?? null,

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

    await trackPlayerEvent({
      playerId,
      teamId: player.teamId.toString(),
      eventType: 'avatar_customized',
      source: 'backend',
      meta: {
        avatarName: player.avatarName,
        avatarNumber: player.avatarNumber,
      },
    });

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

    await trackPlayerEvent({
      playerId,
      teamId,
      eventType: 'checkin_submitted',
      source: 'backend',
      meta: {
        dateKey,
        sleepQuality,
        stressLoad,
        energy,
      },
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
  '/checkins/stats',
  asyncHandler(async (req, res) => {
    const playerId = String((req as any).playerId);

    const range = String(req.query.range ?? '');
    const fromQ = String(req.query.from ?? '');
    const toQ = String(req.query.to ?? '');

    const toDateKeyUTC = (d: Date) => d.toISOString().slice(0, 10);
    const parseDateKeyUTC = (k: string) => new Date(`${k}T00:00:00.000Z`);

    const todayKey = getTodayKeyUTC();

    let fromKey: string | null = null;
    let toKey: string | null = null;

    const rangeDaysMap: Record<string, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
    };

    if (range && range !== 'all') {
      const days = rangeDaysMap[range];
      if (!days) return res.status(400).json({ error: 'Invalid range' });

      const to = parseDateKeyUTC(todayKey);
      const from = new Date(to);
      from.setUTCDate(from.getUTCDate() - (days - 1));

      fromKey = toDateKeyUTC(from);
      toKey = todayKey;
    } else if (range === 'all') {
      fromKey = null;
      toKey = null;
    } else {
      const re = /^\d{4}-\d{2}-\d{2}$/;
      if (!re.test(fromQ) || !re.test(toQ)) {
        return res.status(400).json({ error: 'from/to must be YYYY-MM-DD' });
      }
      fromKey = fromQ;
      toKey = toQ;
      if (fromKey > toKey) {
        return res.status(400).json({ error: 'from must be <= to' });
      }
    }

    // range data
    const rangeQuery: any = { playerId: new Types.ObjectId(playerId) };
    if (fromKey && toKey) {
      rangeQuery.dateKey = { $gte: fromKey, $lte: toKey };
    }

    const checkins = await CheckIn.find(rangeQuery)
      .select('dateKey sleepQuality stressLoad energy')
      .sort({ dateKey: 1 })
      .lean();

    const count = checkins.length;

    const sum = checkins.reduce(
      (acc, c: any) => {
        acc.sleep += Number(c.sleepQuality ?? 0);
        acc.stress += Number(c.stressLoad ?? 0);
        acc.energy += Number(c.energy ?? 0);
        return acc;
      },
      { sleep: 0, stress: 0, energy: 0 },
    );

    const avgSleep = count ? Math.round((sum.sleep / count) * 10) / 10 : 0;
    const avgStress = count ? Math.round((sum.stress / count) * 10) / 10 : 0;
    const avgEnergy = count ? Math.round((sum.energy / count) * 10) / 10 : 0;

    // full history
    const allCheckins = await CheckIn.find({
      playerId: new Types.ObjectId(playerId),
    })
      .select('dateKey')
      .sort({ dateKey: 1 })
      .lean();

    let bestStreak = 0;
    let cur = 0;

    for (let i = 0; i < allCheckins.length; i++) {
      if (i === 0) {
        cur = 1;
      } else {
        const prev = parseDateKeyUTC((allCheckins[i - 1] as any).dateKey);
        const now = parseDateKeyUTC((allCheckins[i] as any).dateKey);
        const diffDays = Math.round((+now - +prev) / (24 * 3600 * 1000));
        cur = diffDays === 1 ? cur + 1 : 1;
      }

      bestStreak = Math.max(bestStreak, cur);
    }

    let currentStreak = 0;

    if (allCheckins.length > 0) {
      const lastDateKey = (allCheckins[allCheckins.length - 1] as any).dateKey;
      const lastDate = parseDateKeyUTC(lastDateKey);
      const today = parseDateKeyUTC(todayKey);

      const diffFromToday = Math.round(
        (+today - +lastDate) / (24 * 3600 * 1000),
      );

      // streak is active if the latest check-in was today or yesterday
      if (diffFromToday === 0 || diffFromToday === 1) {
        currentStreak = 1;

        for (let i = allCheckins.length - 2; i >= 0; i--) {
          const next = parseDateKeyUTC((allCheckins[i + 1] as any).dateKey);
          const now = parseDateKeyUTC((allCheckins[i] as any).dateKey);

          const diffDays = Math.round((+next - +now) / (24 * 3600 * 1000));

          if (diffDays === 1) currentStreak += 1;
          else break;
        }
      }
    }

    return res.json({
      ok: true,
      range: { from: fromKey, to: toKey },
      count,
      currentStreak,
      bestStreak,
      avg: { sleep: avgSleep, stress: avgStress, energy: avgEnergy },
      series: checkins,
    });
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
