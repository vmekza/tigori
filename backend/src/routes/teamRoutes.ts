import { Router } from 'express';
import { Types } from 'mongoose';
import { Team } from '../models/Team';
import { asyncHandler } from '../utils/asyncHandler';
import { requireAuth } from '../middlewares/requireAuth';

export const teamRoutes = Router();
teamRoutes.use(requireAuth);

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
      return res.status(400).json({ error: 'name is required' });
    }

    const cleanName = name.trim();
    const cleanSport = (sport ?? 'ice_hockey').trim();
    const cleanAgeGroup = ageGroup?.trim();
    const joinCode = String(Math.random()).slice(2, 8).toUpperCase();

    const payload = {
      coachId: new Types.ObjectId(coachIdStr),
      name: cleanName,
      sport: cleanSport,
      joinCode,
      ...(cleanAgeGroup ? { ageGroup: cleanAgeGroup } : {}), // ← ключевой фикс
    };

    const team = await Team.create(payload);

    res.status(201).json({
      teamId: team._id.toString(),
      joinCode: team.joinCode,
    });
  })
);

teamRoutes.get(
  '/',
  requireAuth,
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
  })
);
