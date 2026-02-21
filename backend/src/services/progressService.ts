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

  state.pointsTotal = state.pointsTotal ?? 0;
  state.pointsAvailable = state.pointsAvailable ?? 0;
  state.eggSpent = state.eggSpent ?? 0;
  state.avatarSpent = (state as any).avatarSpent ?? 0;

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent,
    avatarSpent: (state as any).avatarSpent ?? 0,
  };

  state.pointsTotal += delta;
  state.pointsAvailable += delta;

  state.level = calculateLevel(state.pointsTotal);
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
      avatarSpent: (state as any).avatarSpent ?? 0,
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

  state.pointsAvailable = state.pointsAvailable ?? 0;
  state.pointsTotal = state.pointsTotal ?? 0;
  state.eggSpent = state.eggSpent ?? 0;
  (state as any).avatarSpent = (state as any).avatarSpent ?? 0;

  if (state.pointsAvailable < count) {
    return { ok: false as const, error: 'Not enough points' };
  }

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent,
    avatarSpent: (state as any).avatarSpent ?? 0,
  };

  // spend points
  state.pointsAvailable -= count;

  // split spent counters
  if (state.eggSpent < EGG_COST_TO_HATCH) {
    const remainingToHatch = EGG_COST_TO_HATCH - state.eggSpent;
    const toEgg = Math.min(remainingToHatch, count);
    const toAvatar = count - toEgg;

    state.eggSpent += toEgg;
    if (toAvatar > 0) {
      (state as any).avatarSpent = ((state as any).avatarSpent ?? 0) + toAvatar;
    }
  } else {
    (state as any).avatarSpent = ((state as any).avatarSpent ?? 0) + count;
  }

  state.level = calculateLevel(state.pointsTotal);
  state.eggStage = calculateEggStage(state.eggSpent);

  await state.save();

  // mark hatched in Player when reached 30+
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

  logEvent('info', 'points_spent', {
    playerId,
    count,
    before,
    after: {
      pointsTotal: state.pointsTotal,
      pointsAvailable: state.pointsAvailable,
      level: state.level,
      eggStage: state.eggStage,
      eggSpent: state.eggSpent,
      avatarSpent: (state as any).avatarSpent ?? 0,
    },
  });

  return { ok: true as const, state };
}
