import { useCallback, useState } from 'react';
import { Pressable, View, FlatList } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { AppText } from '@/components/ui/AppText';
import * as Clipboard from 'expo-clipboard';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type TeamItem = {
  teamId: string;
  name: string;
  sport: string;
  ageGroup?: string;
  joinCode: string;
};

function formatSport(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function CoachDashboard() {
  const router = useRouter();

  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function loadTeams() {
    setError(null);
    setLoading(true);

    try {
      const token = await SecureStore.getItemAsync('token');
      if (!token) {
        router.replace('/sport-pick');
        return;
      }

      const res = await fetch(`${API_URL}/teams`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error ?? 'Failed to load teams');
        return;
      }

      setTeams(data.teams ?? []);
    } catch (e) {
      setError('Network error (backend not running?)');
    } finally {
      setLoading(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadTeams();
    }, []),
  );

  async function logout() {
    await SecureStore.deleteItemAsync('token');
    await SecureStore.deleteItemAsync('role');
    router.replace('/sport-pick');
  }

  return (
    <View className='flex-1 bg-[#F6F2EA] px-6 pt-16'>
      {/* Header */}
      <View className='flex-row items-center justify-between'>
        <AppText weight='bold' className='text-3xl'>
          Dashboard
        </AppText>

        <Pressable
          onPress={logout}
          className='px-4 py-2 rounded-full bg-[#CAC8DD]'
        >
          <AppText className='text-white'>Logout</AppText>
        </Pressable>
      </View>

      <AppText className='text-black/60 mt-2'>
        Your teams and join codes
      </AppText>

      {/* Create Team */}
      <Pressable
        onPress={() => router.push('/coach-create-team')}
        className='mt-6 rounded-full py-4 items-center'
        style={{ backgroundColor: '#7A72B8' }}
      >
        <AppText weight='semibold' className='text-white text-lg'>
          Create Team
        </AppText>
      </Pressable>

      {/* Content */}
      <View className='flex-1 mt-6'>
        {loading && (
          <AppText className='text-black/60 mt-4'>Loading...</AppText>
        )}

        {!!error && <AppText className='text-red-600 mt-4'>{error}</AppText>}

        {!loading && !error && teams.length === 0 && (
          <View className='mt-10 items-center'>
            <AppText weight='semibold' className='text-lg'>
              No teams yet.
            </AppText>

            <AppText className='text-black/60 mt-2 text-center'>
              Create your first team to get a join code for players.
            </AppText>
          </View>
        )}

        {!loading && teams.length > 0 && (
          <FlatList
            data={teams}
            keyExtractor={(item) => item.teamId}
            contentContainerStyle={{ paddingBottom: 20 }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  router.push({
                    pathname: '/team/[teamId]',
                    params: {
                      teamId: item.teamId,
                      name: item.name,
                      sport: item.sport,
                      ageGroup: item.ageGroup ?? '',
                      joinCode: item.joinCode,
                    },
                  });
                }}
                className='bg-white rounded-2xl p-4 mb-4 shadow-sm'
              >
                <View className='flex-row items-center justify-between'>
                  <AppText weight='semibold' className='text-lg'>
                    {item.name}
                  </AppText>

                  <AppText className='text-black/100 text-xl'>›</AppText>
                </View>

                <AppText className='text-black/60 mt-1'>
                  Sport: {formatSport(item.sport)}
                </AppText>

                {item.ageGroup ? (
                  <AppText className='text-black/60'>
                    Age group: {item.ageGroup}
                  </AppText>
                ) : null}

                <View className='mt-3 rounded-xl px-4 py-3 bg-[#F0F8FF] flex-row items-center justify-between'>
                  <AppText weight='bold' className='tracking-widest'>
                    JOIN CODE: {item.joinCode}
                  </AppText>

                  <Pressable
                    onPress={async () => {
                      await Clipboard.setStringAsync(item.joinCode);

                      setCopiedId(item.teamId);

                      setTimeout(() => {
                        setCopiedId((prev) =>
                          prev === item.teamId ? null : prev,
                        );
                      }, 1500);
                    }}
                    className='px-3 py-1 rounded-full bg-white'
                  >
                    <AppText className='text-black/70'>
                      {copiedId === item.teamId ? 'Copied!' : 'Copy'}
                    </AppText>
                  </Pressable>
                </View>
              </Pressable>
            )}
          />
        )}
      </View>
    </View>
  );
}
