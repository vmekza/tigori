import { Types } from 'mongoose';
import { AvatarState } from '../models/AvatarState';
import { calculateEggStage, calculateLevel } from '../utils/progress';
import { logEvent } from '../utils/logger';
import { Player } from '../models/Player';

const EGG_COST_TO_HATCH = 30;

export async function awardPoints(params: {
  playerId: string;
  delta: number;
  reason: 'onboarding' | 'checkin';
}) {
  const { playerId, delta, reason } = params;

  const state = await AvatarState.findOne({
    playerId: new Types.ObjectId(playerId),
  });
  if (!state) throw new Error('AvatarState not found');

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent ?? 0,
  };

  state.pointsTotal += delta;
  state.pointsAvailable += delta;

  // level по pointsTotal
  state.level = calculateLevel(state.pointsTotal);

  // eggStage по eggSpent
  state.eggSpent = state.eggSpent ?? 0;
  state.eggStage = calculateEggStage(state.eggSpent);

  await state.save();

  logEvent('info', 'progress_updated', {
    playerId,
    reason,
    delta,
    before,
    after: {
      pointsTotal: state.pointsTotal,
      pointsAvailable: state.pointsAvailable,
      level: state.level,
      eggStage: state.eggStage,
      eggSpent: state.eggSpent,
    },
  });

  return state;
}

export async function spendEggPoints(params: {
  playerId: string;
  count?: number;
}) {
  const { playerId } = params;
  const count = Math.max(1, Math.min(10, Math.floor(params.count ?? 1)));

  const state = await AvatarState.findOne({
    playerId: new Types.ObjectId(playerId),
  });
  if (!state) return { ok: false as const, error: 'AvatarState not found' };

  state.eggSpent = state.eggSpent ?? 0;
  state.pointsAvailable = state.pointsAvailable ?? 0;

  if (state.pointsAvailable < count) {
    return { ok: false as const, error: 'Not enough points' };
  }

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent,
  };

  state.pointsAvailable -= count;
  state.eggSpent += count;

  state.level = calculateLevel(state.pointsTotal);
  state.eggStage = calculateEggStage(state.eggSpent);

  await state.save();

  if (state.eggSpent >= EGG_COST_TO_HATCH) {
    const r = await Player.updateOne(
      { _id: new Types.ObjectId(playerId), hasHatched: false },
      { $set: { hasHatched: true } },
    );

    if (r.modifiedCount > 0) {
      logEvent('info', 'avatar_hatched', {
        playerId,
        eggSpent: state.eggSpent,
      });
    }
  }

  logEvent('info', 'egg_points_spent', {
    playerId,
    count,
    before,
    after: {
      pointsTotal: state.pointsTotal,
      pointsAvailable: state.pointsAvailable,
      level: state.level,
      eggStage: state.eggStage,
      eggSpent: state.eggSpent,
    },
  });

  return { ok: true as const, state };
}
