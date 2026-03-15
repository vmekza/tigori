import { Types } from 'mongoose';
import { AvatarState, type SkillKey } from '../models/AvatarState';
import { calculateEggStage, calculateLevel } from '../utils/progress';
import { logEvent } from '../utils/logger';
import { Player } from '../models/Player';
import { trackPlayerEvent } from './analyticsService';

const EGG_COST_TO_HATCH = 30;

function ensureSkills(state: any) {
  state.skills = state.skills ?? {
    skating: 2,
    stamina: 2,
    stickSkills: 2,
    focus: 2,
  };

  state.skills.skating = Number(state.skills.skating ?? 2);
  state.skills.stamina = Number(state.skills.stamina ?? 2);
  state.skills.stickSkills = Number(state.skills.stickSkills ?? 2);
  state.skills.focus = Number(state.skills.focus ?? 2);

  state.activeSkill = (state.activeSkill ?? 'skating') as SkillKey;
}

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
  state.avatarSpent = state.avatarSpent ?? 0;

  ensureSkills(state);

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent,
    avatarSpent: state.avatarSpent,
    activeSkill: state.activeSkill,
    skills: state.skills,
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
      avatarSpent: state.avatarSpent,
      activeSkill: state.activeSkill,
      skills: state.skills,
    },
  });

  return state;
}

export async function setActiveSkill(params: {
  playerId: string;
  skill: SkillKey;
}) {
  const { playerId, skill } = params;

  const state = await AvatarState.findOne({
    playerId: new Types.ObjectId(playerId),
  });

  if (!state) return { ok: false as const, error: 'AvatarState not found' };

  ensureSkills(state);

  const allowed: SkillKey[] = ['skating', 'stamina', 'stickSkills', 'focus'];
  if (!allowed.includes(skill)) {
    return { ok: false as const, error: 'Invalid skill' };
  }

  state.activeSkill = skill;
  await state.save();

  logEvent('info', 'active_skill_set', { playerId, skill });

  return { ok: true as const, state };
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
  state.avatarSpent = state.avatarSpent ?? 0;

  ensureSkills(state);

  if (state.pointsAvailable < count) {
    return { ok: false as const, error: 'Not enough points' };
  }

  const before = {
    pointsTotal: state.pointsTotal,
    pointsAvailable: state.pointsAvailable,
    level: state.level,
    eggStage: state.eggStage,
    eggSpent: state.eggSpent,
    avatarSpent: state.avatarSpent,
    activeSkill: state.activeSkill,
    skills: state.skills,
  };

  // spend points
  state.pointsAvailable -= count;

  // split spent counters:
  // - before hatch: goes to eggSpent
  // - after hatch: goes to avatarSpent AND chosen skill
  if (state.eggSpent < EGG_COST_TO_HATCH) {
    const remainingToHatch = EGG_COST_TO_HATCH - state.eggSpent;
    const toEgg = Math.min(remainingToHatch, count);
    const toAvatar = count - toEgg;

    state.eggSpent += toEgg;

    if (toAvatar > 0) {
      state.avatarSpent += toAvatar;

      // spend AFTER hatch should train selected skill
      const key = state.activeSkill as SkillKey;
      state.skills[key] = (state.skills[key] ?? 0) + toAvatar;
    }
  } else {
    state.avatarSpent += count;

    // train selected skill
    const key = state.activeSkill as SkillKey;
    state.skills[key] = (state.skills[key] ?? 0) + count;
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
      await trackPlayerEvent({
        playerId,
        eventType: 'avatar_hatched',
        source: 'backend',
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
      avatarSpent: state.avatarSpent,
      activeSkill: state.activeSkill,
      skills: state.skills,
    },
  });

  return { ok: true as const, state };
}
