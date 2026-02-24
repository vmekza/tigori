import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ActivityIndicator, Pressable } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type SkillKey = 'skating' | 'stamina' | 'stickSkills' | 'focus';
type Skills = Record<SkillKey, number>;

type Progress = {
  avatarSpent: number;
  eggSpent: number;
  skills: Skills;
  activeSkill: SkillKey;
};

type Profile = {
  avatarName: string | null;
  avatarNumber: number | null;
  hasHatched: boolean;
};

const AVATAR_GROW_COST = 200;

export default function PlayerAvatarStatsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      const [pRes, profRes] = await Promise.all([
        fetch(`${API_URL}/player/progress`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/player/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const pData = await pRes.json().catch(() => ({}));
      const profData = await profRes.json().catch(() => ({}));

      if (pRes.ok) {
        setProgress({
          avatarSpent: pData.avatarSpent ?? 0,
          eggSpent: pData.eggSpent ?? 0,
          activeSkill: (pData.activeSkill ?? 'skating') as SkillKey,
          skills: pData.skills ?? {
            skating: 2,
            stamina: 2,
            stickSkills: 2,
            focus: 2,
          },
        });
      } else setProgress(null);

      if (profRes.ok) {
        setProfile({
          hasHatched: !!profData.hasHatched,
          avatarName: profData.avatarName ?? null,
          avatarNumber: profData.avatarNumber ?? null,
        });
      } else setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const totalSkills = useMemo(() => {
    const s = progress?.skills;
    if (!s) return 0;
    return s.skating + s.stamina + s.stickSkills + s.focus;
  }, [progress?.skills]);

  const growthPercent = useMemo(() => {
    const spent = progress?.avatarSpent ?? 0;
    const inside = spent % AVATAR_GROW_COST;
    return Math.floor((inside / AVATAR_GROW_COST) * 100);
  }, [progress?.avatarSpent]);

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-16'>
      <AppText weight='bold' className='text-3xl text-black/80'>
        Avatar Stats
      </AppText>

      <View className='mt-3'>
        <AppText className='text-black/60'>
          {profile?.avatarName && profile?.avatarNumber != null
            ? `${profile.avatarName} #${profile.avatarNumber}`
            : 'No avatar name yet'}
        </AppText>

        <AppText className='text-black/45 mt-1'>
          Growth progress: {growthPercent}% (spent: {progress?.avatarSpent ?? 0}
          )
        </AppText>

        <AppText className='text-black/45 mt-1'>
          Total skill points: {totalSkills}
        </AppText>
      </View>

      <View
        className='mt-6 bg-white rounded-3xl'
        style={{
          padding: 18,
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
        }}
      >
        <AppText weight='semibold' className='text-black/80'>
          Skills
        </AppText>

        <View className='mt-4' style={{ gap: 10 }}>
          {(['skating', 'stamina', 'stickSkills', 'focus'] as SkillKey[]).map(
            (k) => {
              const v = progress?.skills?.[k] ?? 0;
              const pct =
                totalSkills > 0 ? Math.round((v / totalSkills) * 100) : 0;

              return (
                <View
                  key={k}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: 'rgba(0,0,0,0.06)',
                    backgroundColor:
                      progress?.activeSkill === k
                        ? 'rgba(122,114,184,0.10)'
                        : 'white',
                  }}
                >
                  <AppText className='text-black/80'>
                    {k}: {v}
                  </AppText>
                  {progress?.activeSkill === k && (
                    <AppText className='text-black/45 text-xs mt-1'>
                      Active training skill
                    </AppText>
                  )}
                </View>
              );
            },
          )}
        </View>

        <Pressable
          onPress={() => router.back()}
          style={{
            marginTop: 18,
            backgroundColor: '#7A72B8',
            borderRadius: 999,
            paddingVertical: 12,
            alignItems: 'center',
          }}
        >
          <AppText weight='medium' className='text-white'>
            Back
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
