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
  };

  state.pointsTotal += delta;
  state.pointsAvailable += delta;
  state.level = calculateLevel(state.pointsTotal);
  state.eggStage = calculateEggStage(state.pointsTotal);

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
    },
  });

  return state;
}
