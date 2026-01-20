import { Router } from 'express';
import { Types } from 'mongoose';
import { Team } from '../models/Team';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middlewares/requireAuth';
import { logEvent } from '../utils/logger';
import { generateUniqueJoinCode } from '../utils/joinCode';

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

    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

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

// GET team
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
