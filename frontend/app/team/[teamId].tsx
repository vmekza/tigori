import { useCallback, useMemo, useState } from 'react';
import {
  View,
  Pressable,
  FlatList,
  Modal,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { AppText } from '@/components/ui/AppText';
import Svg, { Path, Circle, G, Text as SvgText } from 'react-native-svg';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type RangeKey = '7d' | '30d' | 'all';
type MetricKey = 'sleepQuality' | 'stressLoad' | 'energy';

type PlayerOverview = {
  playerId: string;
  name: string;
  avatarTag: string | null;
  count: number;
  lastDateKey: string | null;
  avg: { sleep: number; stress: number; energy: number };
  flags: { highStress: boolean; lowEnergy: boolean; lowSleep: boolean };
};

type OverviewResponse = {
  ok: boolean;
  range: { from: string | null; to: string | null };
  players: PlayerOverview[];
};

type PlayerDetailResponse = {
  ok: boolean;
  player: { playerId: string; name: string; avatarTag: string | null };
  range: { from: string | null; to: string | null };
  count: number;
  currentStreak: number;
  bestStreak: number;
  avg: { sleep: number; stress: number; energy: number };
  flags: { highStress: boolean; lowEnergy: boolean; lowSleep: boolean };
  series: {
    dateKey: string;
    sleepQuality: number;
    stressLoad: number;
    energy: number;
  }[];
};

function formatSport(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtAvg(n: number) {
  return Math.round(n);
}

function formatDMY(dateKey: string | null | undefined) {
  if (!dateKey) return '—';
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}.${m}.${y}`;
}

// chart
function MiniLineChart({
  data,
  metric,
  width,
  height = 130,
  padding = 14,
}: {
  data: {
    dateKey: string;
    sleepQuality: number;
    stressLoad: number;
    energy: number;
  }[];
  metric: MetricKey;
  width: number;
  height?: number;
  padding?: number;
}) {
  const points = data
    .slice()
    .sort((a, b) => (a.dateKey > b.dateKey ? 1 : -1))
    .map((d) => Number((d as any)[metric] ?? 0))
    .filter((v) => Number.isFinite(v));

  if (width <= 20) return null;

  if (points.length < 2) {
    return (
      <View
        style={{
          width,
          height,
          borderRadius: 16,
          backgroundColor: 'rgba(0,0,0,0.03)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AppText className='text-black/50 text-xs'>Not enough data yet</AppText>
      </View>
    );
  }

  const minY = 1;
  const maxY = 5;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const xStep = innerW / (points.length - 1);

  const toY = (v: number) => {
    const clamped = Math.max(minY, Math.min(maxY, v));
    const t = (clamped - minY) / (maxY - minY);
    return padding + (1 - t) * innerH;
  };

  const coords = points.map((v, i) => {
    const x = padding + i * xStep;
    const y = toY(v);
    return { x, y, v };
  });

  const d = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');

  const last = coords[coords.length - 1];
  const labelX = last.x > width - 18 ? width - 12 : last.x;
  const labelY = last.y - 10 < 14 ? 14 : last.y - 10;
  const labelAnchor = last.x > width - 18 ? 'end' : 'middle';

  return (
    <View
      style={{
        width,
        height,
        borderRadius: 16,
        backgroundColor: 'rgba(122,114,184,0.06)',
        overflow: 'hidden',
      }}
    >
      <Svg width={width} height={height}>
        <G>
          {[1, 3, 5].map((v) => {
            const y = toY(v);
            return (
              <SvgText
                key={v}
                x={6}
                y={y + 4}
                fontSize={10}
                fill='rgba(0,0,0,0.35)'
              >
                {v}
              </SvgText>
            );
          })}
        </G>

        <Path
          d={d}
          stroke='#7A72B8'
          strokeWidth={3}
          fill='none'
          strokeLinecap='round'
        />

        {coords.map((p, idx) => (
          <Circle key={idx} cx={p.x} cy={p.y} r={4} fill='#7A72B8' />
        ))}

        <G>
          <Circle cx={last.x} cy={last.y} r={7} fill='rgba(122,114,184,0.18)' />
          <SvgText
            x={labelX}
            y={labelY}
            fontSize={12}
            fontWeight='700'
            fill='rgba(0,0,0,0.65)'
            textAnchor={labelAnchor}
          >
            {last.v}
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

export default function TeamScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    teamId: string;
    name?: string;
    sport?: string;
    ageGroup?: string;
    joinCode?: string;
  }>();

  const teamId = params.teamId;
  const name = params.name ?? 'Team';
  const sport = params.sport ? formatSport(params.sport) : 'Ice Hockey';
  const ageGroup = params.ageGroup ?? '';
  const joinCode = params.joinCode ?? '';

  const [copied, setCopied] = useState(false);

  const [range, setRange] = useState<RangeKey>('7d');
  const [loading, setLoading] = useState(true);
  const [players, setPlayers] = useState<PlayerOverview[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [onlyAttention, setOnlyAttention] = useState(false);
  const [query, setQuery] = useState('');

  // details modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<PlayerDetailResponse | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const [metric, setMetric] = useState<MetricKey>('stressLoad');
  const [chartWidth, setChartWidth] = useState(0);

  const metricButtons: { key: MetricKey; label: string; emoji: string }[] = [
    { key: 'sleepQuality', label: 'Sleep', emoji: '😴' },
    { key: 'stressLoad', label: 'Stress', emoji: '⚡' },
    { key: 'energy', label: 'Energy', emoji: '🔋' },
  ];
  const selectedChipStyle = {
    backgroundColor: '#7A72B8',
    borderColor: '#7A72B8',
  };
  const normalChipStyle = {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(0,0,0,0.10)',
  };

  async function copyCode() {
    if (!joinCode) return;
    await Clipboard.setStringAsync(joinCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const loadOverview = useCallback(
    async (r?: RangeKey) => {
      const nextRange = r ?? range;
      setError(null);
      setLoading(true);

      try {
        if (!API_URL) {
          setError('API URL missing (check .env)');
          setPlayers([]);
          return;
        }

        const token = await SecureStore.getItemAsync('token');
        if (!token) {
          router.replace('/sport-pick');
          return;
        }

        const res = await fetch(
          `${API_URL}/teams/${encodeURIComponent(
            teamId,
          )}/checkins/overview?range=${encodeURIComponent(nextRange)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );

        const data = (await res
          .json()
          .catch(() => ({}))) as OverviewResponse & {
          error?: string;
        };

        if (!res.ok) {
          setPlayers([]);
          setError(data?.error ?? `Error (HTTP ${res.status})`);
          return;
        }

        setPlayers(data.players ?? []);
      } catch (e: any) {
        setPlayers([]);
        setError(`Network error: ${e?.message ?? 'Unknown error'}`);
      } finally {
        setLoading(false);
      }
    },
    [router, teamId, range],
  );

  useFocusEffect(
    useCallback(() => {
      loadOverview();
    }, [loadOverview]),
  );

  const flaggedCount = useMemo(
    () =>
      players.filter(
        (p) => p.flags.highStress || p.flags.lowEnergy || p.flags.lowSleep,
      ).length,
    [players],
  );

  const filteredPlayers = useMemo(() => {
    let list = players;

    if (onlyAttention) {
      list = list.filter(
        (p) => p.flags.highStress || p.flags.lowEnergy || p.flags.lowSleep,
      );
    }

    const q = query.trim().toLowerCase();
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q));

    return list;
  }, [players, onlyAttention, query]);

  const openPlayer = useCallback(
    async (playerId: string) => {
      setSelectedPlayerId(playerId);
      setDetailOpen(true);
      setDetail(null);
      setDetailLoading(true);

      try {
        if (!API_URL) {
          setDetail(null);
          return;
        }

        const token = await SecureStore.getItemAsync('token');
        if (!token) {
          router.replace('/sport-pick');
          return;
        }

        const res = await fetch(
          `${API_URL}/teams/${encodeURIComponent(teamId)}/players/${encodeURIComponent(
            playerId,
          )}/checkins/stats?range=${encodeURIComponent(range)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );

        const data = (await res
          .json()
          .catch(() => ({}))) as PlayerDetailResponse;
        if (!res.ok) {
          setDetail(null);
          return;
        }

        setDetail(data);
      } finally {
        setDetailLoading(false);
      }
    },
    [router, teamId, range],
  );

  const changeRange = useCallback(
    async (r: RangeKey) => {
      setRange(r);
      await loadOverview(r);

      if (detailOpen && selectedPlayerId) {
        setDetailLoading(true);
        try {
          const token = await SecureStore.getItemAsync('token');
          if (!token || !API_URL) return;

          const res = await fetch(
            `${API_URL}/teams/${encodeURIComponent(
              teamId,
            )}/players/${encodeURIComponent(
              selectedPlayerId,
            )}/checkins/stats?range=${encodeURIComponent(r)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );

          const data = (await res
            .json()
            .catch(() => ({}))) as PlayerDetailResponse;
          if (res.ok) setDetail(data);
        } finally {
          setDetailLoading(false);
        }
      }
    },
    [detailOpen, selectedPlayerId, teamId, loadOverview],
  );

  if (loading) {
    return (
      <View className='flex-1 bg-[#F6F2EA] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#F6F2EA] px-6 pt-16'>
      {/* Header */}
      <View className='flex-row items-center justify-between'>
        <AppText weight='bold' className='text-2xl'>
          {name}
        </AppText>

        <Pressable onPress={() => router.back()} className='px-3 py-2'>
          <AppText className='text-black/60'>Back</AppText>
        </Pressable>
      </View>

      {/* Info */}
      <View className='mt-4 bg-white rounded-2xl' style={{ padding: 16 }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <View style={{ flex: 1 }}>
            <AppText className='text-black/60'>Sport</AppText>
            <AppText weight='semibold' className='text-lg mt-1'>
              {sport}
            </AppText>
          </View>

          {!!ageGroup && (
            <View style={{ alignItems: 'flex-end' }}>
              <AppText className='text-black/60'>Age group</AppText>
              <AppText weight='semibold' className='text-lg mt-1'>
                {ageGroup}
              </AppText>
            </View>
          )}
        </View>

        <AppText className='text-black/60' style={{ marginTop: 12 }}>
          Join code
        </AppText>

        <View
          style={{
            marginTop: 8,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 12,
            backgroundColor: '#F0F8FF',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <AppText weight='bold' className='text-xl tracking-widest'>
            {joinCode || '—'}
          </AppText>

          <Pressable
            onPress={copyCode}
            disabled={!joinCode || copied}
            className='px-4 py-2 rounded-full bg-white'
            style={{ opacity: !joinCode ? 0.5 : 1 }}
          >
            <AppText className='text-black/70'>
              {copied ? 'Copied!' : 'Copy'}
            </AppText>
          </Pressable>
        </View>

        <AppText
          className='text-black/45 mt-2 text-center'
          style={{ fontSize: 12 }}
        >
          Share this code with players so they can join the team.
        </AppText>
      </View>

      {/* Check-ins */}
      <View className='mt-4 bg-white rounded-2xl p-5' style={{ flex: 1 }}>
        <View className='flex-row items-center justify-between'>
          <AppText weight='semibold' className='text-lg'>
            Players wellbeing
          </AppText>

          <AppText className='text-black/60'>Attention: {flaggedCount}</AppText>
        </View>

        {!!error && <AppText className='text-red-600 mt-3'>{error}</AppText>}

        {/* Range */}
        <View style={{ marginTop: 12 }}>
          {/* Row day range */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(['7d', '30d', 'all'] as RangeKey[]).map((r) => {
              const selected = range === r;
              const label =
                r === '7d' ? '7 days' : r === '30d' ? '30 days' : 'Season';

              return (
                <Pressable
                  key={r}
                  onPress={() => changeRange(r)}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    borderWidth: 1,
                    ...(selected ? selectedChipStyle : normalChipStyle),
                  }}
                >
                  <AppText
                    className={selected ? 'text-white' : 'text-black/70'}
                  >
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {/* Row filter */}
          <View
            style={{
              marginTop: 10,
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <Pressable
              onPress={() => setOnlyAttention(false)}
              style={{
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 999,
                borderWidth: 1,
                ...(!onlyAttention ? selectedChipStyle : normalChipStyle),
              }}
            >
              <AppText
                className={!onlyAttention ? 'text-white' : 'text-black/70'}
              >
                All
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => setOnlyAttention(true)}
              style={{
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 999,
                borderWidth: 1,
                ...(onlyAttention ? selectedChipStyle : normalChipStyle),
              }}
            >
              <AppText
                className={onlyAttention ? 'text-white' : 'text-black/70'}
              >
                Attention
              </AppText>
            </Pressable>
          </View>
        </View>

        {/* Search */}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder='Type player’s name…'
          placeholderTextColor='#989a9c'
          style={{
            marginTop: 12,
            backgroundColor: '#F3F6FF',
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.06)',
            color: '#111827',
          }}
        />

        {/* Players list */}
        {filteredPlayers.length === 0 ? (
          <View style={{ marginTop: 16 }}>
            <AppText className='text-black/60'>
              {players.length === 0
                ? 'No players yet. When players join, you’ll see them here.'
                : 'No players match filters.'}
            </AppText>
          </View>
        ) : (
          <FlatList
            style={{ marginTop: 14 }}
            data={filteredPlayers}
            keyExtractor={(item) => item.playerId}
            contentContainerStyle={{ paddingBottom: 10 }}
            renderItem={({ item }) => {
              const hasData = item.count > 0;
              const needsAttention =
                item.flags.highStress ||
                item.flags.lowEnergy ||
                item.flags.lowSleep;

              const statusLabel = !hasData
                ? 'No data'
                : needsAttention
                  ? 'Attention'
                  : 'All good';

              return (
                <Pressable
                  onPress={() => openPlayer(item.playerId)}
                  style={{
                    padding: 14,
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: 'rgba(0,0,0,0.08)',
                    marginBottom: 10,
                    backgroundColor: !hasData
                      ? 'rgba(0,0,0,0.02)'
                      : needsAttention
                        ? 'rgba(255, 59, 48, 0.06)'
                        : '#FFFFFF',
                  }}
                >
                  {/* Top row */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <AppText weight='semibold' className='text-black/85'>
                        {item.name}
                      </AppText>

                      {item.avatarTag ? (
                        <AppText className='text-black/55 mt-1'>
                          {item.avatarTag}
                        </AppText>
                      ) : (
                        <AppText className='text-black/35 mt-1'>
                          No avatar tag
                        </AppText>
                      )}
                    </View>

                    <View
                      style={{
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        backgroundColor: !hasData
                          ? 'rgba(0,0,0,0.06)'
                          : needsAttention
                            ? 'rgba(255,59,48,0.12)'
                            : 'rgba(52,199,89,0.12)',
                        borderWidth: 1,
                        borderColor: !hasData
                          ? 'rgba(0,0,0,0.08)'
                          : needsAttention
                            ? 'rgba(255,59,48,0.18)'
                            : 'rgba(52,199,89,0.18)',
                        alignSelf: 'flex-start',
                      }}
                    >
                      <AppText className='text-black/80 text-xs'>
                        {statusLabel}
                      </AppText>
                    </View>
                  </View>

                  {/* Meta row */}
                  <View
                    style={{
                      marginTop: 10,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <AppText className='text-black/60'>
                      Last: {formatDMY(item.lastDateKey)}
                    </AppText>
                    <AppText className='text-black/60'>
                      Count: {item.count}
                    </AppText>
                  </View>

                  {/* Reasons */}
                  <View
                    style={{
                      marginTop: 10,
                      flexDirection: 'row',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    {!hasData ? (
                      <View
                        style={{
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          backgroundColor: 'rgba(0,0,0,0.06)',
                        }}
                      >
                        <AppText className='text-black/70 text-xs'>
                          No check-ins yet
                        </AppText>
                      </View>
                    ) : needsAttention ? (
                      <>
                        {item.flags.highStress && (
                          <View
                            style={{
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderRadius: 999,
                              backgroundColor: 'rgba(255,59,48,0.12)',
                            }}
                          >
                            <AppText className='text-black/80 text-xs'>
                              High stress
                            </AppText>
                          </View>
                        )}

                        {item.flags.lowEnergy && (
                          <View
                            style={{
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderRadius: 999,
                              backgroundColor: 'rgba(255,149,0,0.14)',
                            }}
                          >
                            <AppText className='text-black/80 text-xs'>
                              Low energy
                            </AppText>
                          </View>
                        )}

                        {item.flags.lowSleep && (
                          <View
                            style={{
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderRadius: 999,
                              backgroundColor: 'rgba(90,200,250,0.18)',
                            }}
                          >
                            <AppText className='text-black/80 text-xs'>
                              Low sleep
                            </AppText>
                          </View>
                        )}
                      </>
                    ) : null}
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </View>

      {/* Player detail modal */}
      <Modal visible={detailOpen} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-6'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 16,
              width: '100%',
              maxWidth: 460,
              maxHeight: '88%',
            }}
          >
            <View className='flex-row items-center justify-between'>
              <View style={{ flex: 1 }}>
                <AppText weight='semibold' className='text-black/90 text-lg'>
                  {detail?.player?.name ?? 'Player'}
                </AppText>
                {detail?.player?.avatarTag ? (
                  <AppText className='text-black/55 mt-1'>
                    {detail.player.avatarTag}
                  </AppText>
                ) : null}
              </View>

              <Pressable
                onPress={() => setDetailOpen(false)}
                style={{ padding: 8 }}
              >
                <AppText className='text-black/60'>Close</AppText>
              </Pressable>
            </View>

            {detailLoading ? (
              <View style={{ paddingVertical: 30 }}>
                <ActivityIndicator />
              </View>
            ) : !detail ? (
              <AppText className='text-black/60 mt-6'>No data.</AppText>
            ) : (
              <ScrollView contentContainerStyle={{ paddingBottom: 10 }}>
                {/* Summary */}
                <View
                  style={{
                    marginTop: 12,
                    backgroundColor: '#FFFFFF',
                    borderRadius: 18,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: 'rgba(0,0,0,0.06)',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                    }}
                  >
                    <View>
                      <AppText className='text-black/45 text-xs'>
                        Check-ins in this period
                      </AppText>
                      <AppText weight='bold' className='text-black/85 text-2xl'>
                        {detail.count}
                      </AppText>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <AppText className='text-black/45 text-xs'>
                        Streak
                      </AppText>
                      <AppText weight='bold' className='text-black/85 text-2xl'>
                        {detail.currentStreak}🔥
                      </AppText>
                    </View>
                  </View>

                  <AppText className='text-black/60 mt-2'>
                    Average: 😴 {fmtAvg(detail.avg.sleep)} | ⚡{' '}
                    {fmtAvg(detail.avg.stress)} | 🔋 {fmtAvg(detail.avg.energy)}
                  </AppText>

                  <View
                    style={{
                      marginTop: 10,
                      flexDirection: 'row',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    {detail.flags.highStress && (
                      <View
                        style={{
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          backgroundColor: 'rgba(255,59,48,0.12)',
                        }}
                      >
                        <AppText className='text-black/80 text-xs'>
                          High stress
                        </AppText>
                      </View>
                    )}

                    {detail.flags.lowEnergy && (
                      <View
                        style={{
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          backgroundColor: 'rgba(255,149,0,0.14)',
                        }}
                      >
                        <AppText className='text-black/80 text-xs'>
                          Low energy
                        </AppText>
                      </View>
                    )}

                    {detail.flags.lowSleep && (
                      <View
                        style={{
                          paddingVertical: 6,
                          paddingHorizontal: 10,
                          borderRadius: 999,
                          backgroundColor: 'rgba(90,200,250,0.18)',
                        }}
                      >
                        <AppText className='text-black/80 text-xs'>
                          Low sleep
                        </AppText>
                      </View>
                    )}

                    {!detail.flags.highStress &&
                      !detail.flags.lowEnergy &&
                      !detail.flags.lowSleep && (
                        <View
                          style={{
                            paddingVertical: 6,
                            paddingHorizontal: 10,
                            borderRadius: 999,
                            backgroundColor: 'rgba(52,199,89,0.12)',
                          }}
                        >
                          <AppText className='text-black/80 text-xs'>
                            All good
                          </AppText>
                        </View>
                      )}
                  </View>
                </View>

                {/* Metric chips */}
                <View
                  style={{
                    marginTop: 12,
                    flexDirection: 'row',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  {metricButtons.map((m) => {
                    const selected = metric === m.key;
                    return (
                      <Pressable
                        key={m.key}
                        onPress={() => setMetric(m.key)}
                        style={{
                          paddingVertical: 10,
                          paddingHorizontal: 14,
                          borderRadius: 999,
                          borderWidth: 1,
                          backgroundColor: selected ? '#7A72B8' : '#FFFFFF',
                          borderColor: selected
                            ? '#7A72B8'
                            : 'rgba(0,0,0,0.10)',
                        }}
                      >
                        <AppText
                          className={selected ? 'text-white' : 'text-black/70'}
                        >
                          {m.label} {m.emoji}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Chart */}
                <View
                  onLayout={(e) =>
                    setChartWidth(Math.floor(e.nativeEvent.layout.width))
                  }
                  style={{
                    marginTop: 10,
                    backgroundColor: '#FFFFFF',
                    borderRadius: 18,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: 'rgba(0,0,0,0.06)',
                  }}
                >
                  {chartWidth > 0 && (
                    <MiniLineChart
                      data={detail.series}
                      metric={metric}
                      width={chartWidth - 24}
                    />
                  )}
                </View>

                {/* Days list */}
                <View style={{ marginTop: 12 }}>
                  <AppText weight='semibold' className='text-black/80 mb-2'>
                    Days
                  </AppText>

                  {detail.series.length === 0 ? (
                    <AppText className='text-black/55'>
                      No check-ins in this period.
                    </AppText>
                  ) : (
                    [...detail.series].reverse().map((c) => (
                      <View
                        key={c.dateKey}
                        style={{
                          paddingVertical: 12,
                          paddingHorizontal: 12,
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: 'rgba(0,0,0,0.06)',
                          marginBottom: 10,
                          backgroundColor: '#FFFFFF',
                        }}
                      >
                        <View
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <AppText weight='semibold' className='text-black/80'>
                            {c.dateKey}
                          </AppText>
                          <AppText className='text-black/55'>
                            😴 {c.sleepQuality} | ⚡ {c.stressLoad} | 🔋{' '}
                            {c.energy}
                          </AppText>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
