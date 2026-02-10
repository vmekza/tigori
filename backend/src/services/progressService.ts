import { Types } from 'mongoose';
import { AvatarState } from '../models/AvatarState';
import { calculateEggStage, calculateLevel } from '../utils/progress';
import { logEvent } from '../utils/logger';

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

  // level depends on TOTAL earned
  state.level = calculateLevel(state.pointsTotal);

  // egg stage depends on SPENT points
  state.eggStage = calculateEggStage(state.eggSpent ?? 0);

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
      eggSpent: state.eggSpent ?? 0,
    },
  });

  return state;
}

// spend points by tapping egg
export async function spendEggPoints(params: {
  playerId: string;
  count?: number;
}) {
  const playerId = params.playerId;
  const count = Math.max(1, Math.min(10, Number(params.count ?? 1)));

  const state = await AvatarState.findOne({
    playerId: new Types.ObjectId(playerId),
  });
  if (!state) throw new Error('AvatarState not found');

  if (state.pointsAvailable < count) {
    return { ok: false as const, error: 'Not enough points' as const, state };
  }

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent ?? 0,
  };

  state.pointsAvailable -= count;
  state.eggSpent = (state.eggSpent ?? 0) + count;

  // level still only from earned points
  state.level = calculateLevel(state.pointsTotal);

  // egg stage from spent
  state.eggStage = calculateEggStage(state.eggSpent);

  await state.save();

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
