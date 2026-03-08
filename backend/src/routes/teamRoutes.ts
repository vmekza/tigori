import { Router } from 'express';
import { Types } from 'mongoose';
import { Team } from '../models/Team';
import { Player } from '../models/Player';
import { CheckIn } from '../models/CheckIn';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middlewares/requireAuth';
import { logEvent } from '../utils/logger';
import { generateUniqueJoinCode } from '../utils/joinCode';
import { getTodayKeyUTC } from '../utils/dateKey';

export const teamRoutes = Router();

// Player checks team by join code
teamRoutes.get(
  '/join/:joinCode',
  asyncHandler(async (req, res) => {
    const joinCode = String(req.params.joinCode ?? '').trim();

    if (!joinCode) {
      logEvent('warn', 'validation_failed', {
        route: 'GET /teams/join/:joinCode',
        reason: 'missing_joinCode',
      });
      return res.status(400).json({ error: 'joinCode is required' });
    }

    const team = await Team.findOne({ joinCode }).select(
      '_id name sport ageGroup joinCode',
    );

    if (!team) return res.status(404).json({ error: 'Team not found' });

    return res.json({
      teamId: team._id.toString(),
      name: team.name,
      sport: team.sport,
      ageGroup: team.ageGroup,
      joinCode: team.joinCode,
    });
  }),
);

teamRoutes.use(requireAuth);

function toDateKeyUTC(d: Date) {
  return d.toISOString().slice(0, 10);
}
function parseDateKeyUTC(k: string) {
  return new Date(`${k}T00:00:00.000Z`);
}

function getRangeFromQuery(req: any) {
  const range = String(req.query.range ?? '7d');
  const todayKey = getTodayKeyUTC();

  if (range === 'all')
    return { fromKey: null as string | null, toKey: null as string | null };

  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    const to = parseDateKeyUTC(todayKey);
    const from = new Date(to);
    from.setUTCDate(from.getUTCDate() - (days - 1));
    return { fromKey: toDateKeyUTC(from), toKey: todayKey };
  }

  throw new Error('range must be 7d | 30d | all');
}

// calculate players' streaks
function calcStreaks(checkinsAsc: { dateKey: string }[], todayKey: string) {
  let bestStreak = 0;
  let cur = 0;

  for (let i = 0; i < checkinsAsc.length; i++) {
    if (i === 0) {
      cur = 1;
    } else {
      const prev = parseDateKeyUTC(checkinsAsc[i - 1].dateKey);
      const now = parseDateKeyUTC(checkinsAsc[i].dateKey);
      const diff = Math.round((+now - +prev) / (24 * 3600 * 1000));
      cur = diff === 1 ? cur + 1 : 1;
    }

    bestStreak = Math.max(bestStreak, cur);
  }

  let currentStreak = 0;

  if (checkinsAsc.length > 0) {
    const lastDateKey = checkinsAsc[checkinsAsc.length - 1].dateKey;
    const lastDate = parseDateKeyUTC(lastDateKey);
    const today = parseDateKeyUTC(todayKey);

    const diffFromToday = Math.round((+today - +lastDate) / (24 * 3600 * 1000));

    // streak is active only if latest check-in was today or yesterday
    if (diffFromToday === 0 || diffFromToday === 1) {
      currentStreak = 1;

      for (let i = checkinsAsc.length - 2; i >= 0; i--) {
        const next = parseDateKeyUTC(checkinsAsc[i + 1].dateKey);
        const now = parseDateKeyUTC(checkinsAsc[i].dateKey);
        const diff = Math.round((+next - +now) / (24 * 3600 * 1000));

        if (diff === 1) currentStreak += 1;
        else break;
      }
    }
  }

  return { bestStreak, currentStreak };
}

// POST team
teamRoutes.post(
  '/',
  asyncHandler(async (req, res) => {
    const coachIdStr = (req as any).coachId as string;

    const { name, sport, ageGroup } = req.body as {
      name?: string;
      sport?: string;
      ageGroup?: string;
    };

    if (!name?.trim()) {
      logEvent('warn', 'validation_failed', {
        route: 'POST /teams',
        reason: 'missing_name',
        coachId: coachIdStr,
      });
      return res.status(400).json({ error: 'name is required' });
    }

    const cleanName = name.trim();
    const cleanSport = (sport ?? 'ice hockey').trim();
    const cleanAgeGroup = ageGroup?.trim();
    const joinCode = await generateUniqueJoinCode(6);

    const payload = {
      coachId: new Types.ObjectId(coachIdStr),
      name: cleanName,
      sport: cleanSport,
      joinCode,
      ...(cleanAgeGroup ? { ageGroup: cleanAgeGroup } : {}),
    };

    const team = await Team.create(payload);

    logEvent('info', 'team_created', {
      coachId: coachIdStr,
      teamId: team._id.toString(),
      joinCode: team.joinCode,
    });

    res.status(201).json({
      teamId: team._id.toString(),
      joinCode: team.joinCode,
    });
  }),
);

// GET teams for coach
teamRoutes.get(
  '/',
  asyncHandler(async (req, res) => {
    const coachIdStr = (req as any).coachId as string | undefined;
    if (!coachIdStr) return res.status(401).json({ error: 'Unauthorized' });

    const teams = await Team.find({ coachId: new Types.ObjectId(coachIdStr) })
      .sort({ createdAt: -1 })
      .select('_id name sport ageGroup joinCode createdAt');

    res.json({
      teams: teams.map((t) => ({
        teamId: t._id.toString(),
        name: t.name,
        sport: t.sport,
        ageGroup: t.ageGroup,
        joinCode: t.joinCode,
      })),
    });
  }),
);

// overview list for coach
teamRoutes.get(
  '/:teamId/checkins/overview',
  asyncHandler(async (req, res) => {
    const coachIdStr = (req as any).coachId as string | undefined;
    if (!coachIdStr) return res.status(401).json({ error: 'Unauthorized' });

    const teamId = String(req.params.teamId ?? '');
    if (!teamId) return res.status(400).json({ error: 'teamId is required' });

    const team = await Team.findOne({
      _id: new Types.ObjectId(teamId),
      coachId: new Types.ObjectId(coachIdStr),
    }).select('_id');

    if (!team) return res.status(404).json({ error: 'Team not found' });

    let fromKey: string | null = null;
    let toKey: string | null = null;
    try {
      const r = getRangeFromQuery(req);
      fromKey = r.fromKey;
      toKey = r.toKey;
    } catch (e: any) {
      return res.status(400).json({ error: e?.message ?? 'Invalid range' });
    }

    const players = await Player.find({ teamId: new Types.ObjectId(teamId) })
      .select('_id firstName lastName avatarName avatarNumber')
      .sort({ firstName: 1, lastName: 1 });

    const match: any = { teamId: new Types.ObjectId(teamId) };
    if (fromKey && toKey) match.dateKey = { $gte: fromKey, $lte: toKey };

    const agg = await CheckIn.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$playerId',
          count: { $sum: 1 },
          lastDateKey: { $max: '$dateKey' },
          avgSleep: { $avg: '$sleepQuality' },
          avgStress: { $avg: '$stressLoad' },
          avgEnergy: { $avg: '$energy' },
          highStressCount: {
            $sum: { $cond: [{ $gte: ['$stressLoad', 4] }, 1, 0] },
          },
        },
      },
    ]);

    const map = new Map<string, any>();
    agg.forEach((a) => map.set(String(a._id), a));

    const out = players.map((p) => {
      const a = map.get(String(p._id));

      const avgSleep = a?.avgSleep ? Math.round(a.avgSleep * 10) / 10 : 0;
      const avgStress = a?.avgStress ? Math.round(a.avgStress * 10) / 10 : 0;
      const avgEnergy = a?.avgEnergy ? Math.round(a.avgEnergy * 10) / 10 : 0;

      const flags = {
        highStress: avgStress >= 4 || (a?.highStressCount ?? 0) >= 3,
        lowEnergy: avgEnergy > 0 && avgEnergy <= 2.5,
        lowSleep: avgSleep > 0 && avgSleep <= 2.5,
      };

      return {
        playerId: String(p._id),
        name: `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || 'Player',
        avatarTag:
          p.avatarName && p.avatarNumber != null
            ? `${p.avatarName} #${p.avatarNumber}`
            : null,
        count: a?.count ?? 0,
        lastDateKey: a?.lastDateKey ?? null,
        avg: { sleep: avgSleep, stress: avgStress, energy: avgEnergy },
        flags,
      };
    });

    return res.json({
      ok: true,
      range: { from: fromKey, to: toKey },
      players: out,
    });
  }),
);

// player details stats for coach
teamRoutes.get(
  '/:teamId/players/:playerId/checkins/stats',
  asyncHandler(async (req, res) => {
    const coachIdStr = (req as any).coachId as string | undefined;
    if (!coachIdStr) return res.status(401).json({ error: 'Unauthorized' });

    const teamId = String(req.params.teamId ?? '');
    const playerId = String(req.params.playerId ?? '');
    if (!teamId || !playerId) {
      return res.status(400).json({ error: 'teamId/playerId required' });
    }

    const team = await Team.findOne({
      _id: new Types.ObjectId(teamId),
      coachId: new Types.ObjectId(coachIdStr),
    }).select('_id');

    if (!team) return res.status(404).json({ error: 'Team not found' });

    const player = await Player.findOne({
      _id: new Types.ObjectId(playerId),
      teamId: new Types.ObjectId(teamId),
    }).select('_id firstName lastName avatarName avatarNumber');

    if (!player) {
      return res.status(404).json({ error: 'Player not found in this team' });
    }

    let fromKey: string | null = null;
    let toKey: string | null = null;

    try {
      const r = getRangeFromQuery(req);
      fromKey = r.fromKey;
      toKey = r.toKey;
    } catch (e: any) {
      return res.status(400).json({ error: e?.message ?? 'Invalid range' });
    }

    const todayKey = getTodayKeyUTC();

    // range data -> for count / avg / flags / chart / list
    const q: any = {
      teamId: new Types.ObjectId(teamId),
      playerId: new Types.ObjectId(playerId),
    };

    if (fromKey && toKey) {
      q.dateKey = { $gte: fromKey, $lte: toKey };
    }

    const checkins = await CheckIn.find(q)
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

    const highStressCount = checkins.filter(
      (c: any) => Number(c.stressLoad) >= 4,
    ).length;

    const flags = {
      highStress: avgStress >= 4 || highStressCount >= 3,
      lowEnergy: avgEnergy > 0 && avgEnergy <= 2.5,
      lowSleep: avgSleep > 0 && avgSleep <= 2.5,
    };

    // full history for streaks
    const allCheckins = await CheckIn.find({
      teamId: new Types.ObjectId(teamId),
      playerId: new Types.ObjectId(playerId),
    })
      .select('dateKey')
      .sort({ dateKey: 1 })
      .lean();

    const { bestStreak, currentStreak } = calcStreaks(
      allCheckins as any,
      todayKey,
    );

    return res.json({
      ok: true,
      player: {
        playerId: String(player._id),
        name:
          `${player.firstName ?? ''} ${player.lastName ?? ''}`.trim() ||
          'Player',
        avatarTag:
          player.avatarName && player.avatarNumber != null
            ? `${player.avatarName} #${player.avatarNumber}`
            : null,
      },
      range: { from: fromKey, to: toKey },
      count,
      currentStreak,
      bestStreak,
      avg: { sleep: avgSleep, stress: avgStress, energy: avgEnergy },
      flags,
      series: checkins,
    });
  }),
);
