import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Pressable,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useFocusEffect } from '@react-navigation/native';
import { AppText } from '@/components/ui/AppText';
import Svg, { Path, Circle, G, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

type RangeKey = '7d' | '30d' | 'all' | 'custom';
type MetricKey = 'sleepQuality' | 'stressLoad' | 'energy';

type CheckinRow = {
  dateKey: string;
  sleepQuality: number;
  stressLoad: number;
  energy: number;
};

type StatsResponse = {
  ok: boolean;
  range: { from: string | null; to: string | null };
  count: number;
  currentStreak: number;
  bestStreak: number;
  avg: { sleep: number; stress: number; energy: number };
  series: CheckinRow[];
};

function isDateKey(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function prettyRangeLabel(range: RangeKey) {
  if (range === '7d') return 'Last 7 days';
  if (range === '30d') return 'Last 30 days';
  if (range === 'all') return 'Season';
  return 'Custom';
}

function MiniLineChart({
  data,
  metric,
  width,
  height = 130,
  padding = 14,
}: {
  data: CheckinRow[];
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

  // ratings 1..5
  const minY = 1;
  const maxY = 5;

  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const xStep = innerW / (points.length - 1);

  const toY = (v: number) => {
    const clamped = Math.max(minY, Math.min(maxY, v));
    const t = (clamped - minY) / (maxY - minY); // 0..1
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
        {/* y labels */}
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

        {/* line */}
        <Path
          d={d}
          stroke='#7A72B8'
          strokeWidth={3}
          fill='none'
          strokeLinecap='round'
        />

        {/* dots */}
        {coords.map((p, idx) => (
          <Circle key={idx} cx={p.x} cy={p.y} r={4} fill='#7A72B8' />
        ))}

        {/* last value label */}
        <G>
          <Circle cx={last.x} cy={last.y} r={7} fill='rgba(122,114,184,0.18)' />
          <SvgText
            x={last.x}
            y={last.y - 10}
            fontSize={12}
            fontWeight='700'
            fill='rgba(0,0,0,0.65)'
            textAnchor='middle'
          >
            {last.v}
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

export default function PlayerStatsScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<RangeKey>('7d');

  const [metric, setMetric] = useState<MetricKey>('energy');

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [chartWidth, setChartWidth] = useState(0);

  const [customOpen, setCustomOpen] = useState(false);
  const [fromKey, setFromKey] = useState('');
  const [toKey, setToKey] = useState('');

  const [dayModal, setDayModal] = useState<CheckinRow | null>(null);

  const metricButtons: { key: MetricKey; label: string; emoji: string }[] = [
    { key: 'sleepQuality', label: 'Sleep', emoji: '😴' },
    { key: 'stressLoad', label: 'Stress', emoji: '🕷️' },
    { key: 'energy', label: 'Energy', emoji: '🔋' },
  ];

  const fetchStats = useCallback(
    async (nextRange: RangeKey, custom?: { from: string; to: string }) => {
      setLoading(true);
      setError(null);

      try {
        if (!API_URL) {
          setError('API URL missing (check .env)');
          setStats(null);
          return;
        }

        const token = await SecureStore.getItemAsync('token');
        if (!token) {
          router.replace('/sport-pick');
          return;
        }

        let url = `${API_URL}/player/checkins/stats`;
        if (nextRange === 'custom') {
          url += `?from=${encodeURIComponent(custom?.from ?? '')}&to=${encodeURIComponent(
            custom?.to ?? '',
          )}`;
        } else {
          url += `?range=${encodeURIComponent(nextRange)}`;
        }

        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = (await res.json().catch(() => ({}))) as StatsResponse & {
          error?: string;
        };

        if (!res.ok) {
          setStats(null);
          setError(data?.error ?? `Error (HTTP ${res.status})`);
          return;
        }

        setStats(data);
      } catch (e: any) {
        setStats(null);
        setError(`Network error: ${e?.message ?? 'Unknown error'}`);
      } finally {
        setLoading(false);
      }
    },
    [router],
  );

  // load on focus / range change
  useFocusEffect(
    useCallback(() => {
      if (range === 'custom') {
        if (isDateKey(fromKey) && isDateKey(toKey)) {
          fetchStats('custom', { from: fromKey, to: toKey });
        } else {
          setLoading(false);
        }
      } else {
        fetchStats(range);
      }
    }, [range, fromKey, toKey, fetchStats]),
  );

  useEffect(() => {
    // initial
    fetchStats('7d');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const series = useMemo(() => stats?.series ?? [], [stats]);
  const title = useMemo(() => prettyRangeLabel(range), [range]);

  const metricTitle = useMemo(() => {
    const m = metricButtons.find((x) => x.key === metric);
    return m ? `${m.label} ${m.emoji}` : 'Trend';
  }, [metric, metricButtons]);

  if (loading) {
    return (
      <View className='flex-1 bg-[#F0F8FF] items-center justify-center'>
        <ActivityIndicator />
      </View>
    );
  }

  const selectedChipStyle = {
    backgroundColor: '#7A72B8',
    borderColor: '#7A72B8',
  };

  const normalChipStyle = {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(0,0,0,0.08)',
  };

  return (
    <View className='flex-1 bg-[#F0F8FF] px-6 pt-16'>
      {/* Header */}
      <View className='flex-row items-center justify-between'>
        <View>
          <AppText weight='bold' className='text-3xl text-black/80'>
            Stats
          </AppText>
          <AppText className='text-black/50 mt-1'>{title}</AppText>
        </View>

        <Pressable
          onPress={() => router.push('/(playerTabs)/player-home')}
          style={{
            backgroundColor: '#BFE7E6',
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 999,
          }}
        >
          <AppText className='text-black/75'>Home</AppText>
        </Pressable>
      </View>

      {/* Range chips: only 7D / 30D / Season + More */}
      <View
        style={{
          marginTop: 14,
          flexDirection: 'row',
          gap: 10,
          alignItems: 'center',
        }}
      >
        <Pressable
          onPress={() => setRange('7d')}
          style={{
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 999,
            borderWidth: 1,
            ...(range === '7d' ? selectedChipStyle : normalChipStyle),
          }}
        >
          <AppText className={range === '7d' ? 'text-white' : 'text-black/70'}>
            7D
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => setRange('30d')}
          style={{
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 999,
            borderWidth: 1,
            ...(range === '30d' ? selectedChipStyle : normalChipStyle),
          }}
        >
          <AppText className={range === '30d' ? 'text-white' : 'text-black/70'}>
            30D
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => setRange('all')}
          style={{
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 999,
            borderWidth: 1,
            ...(range === 'all' ? selectedChipStyle : normalChipStyle),
          }}
        >
          <AppText className={range === 'all' ? 'text-white' : 'text-black/70'}>
            Season
          </AppText>
        </Pressable>

        <Pressable
          onPress={() => setCustomOpen(true)}
          style={{
            marginLeft: 'auto',
            width: 44,
            height: 44,
            borderRadius: 999,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
            ...normalChipStyle,
          }}
        >
          <Ionicons
            name='ellipsis-horizontal'
            size={18}
            color='rgba(0,0,0,0.65)'
          />
        </Pressable>
      </View>

      {!!error && <AppText className='text-[#FF3B30] mt-4'>{error}</AppText>}

      {/* Summary */}
      <View
        className='mt-5 bg-white rounded-3xl'
        style={{
          padding: 16,
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
        }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <AppText className='text-black/45 text-xs'>Check-ins</AppText>
            <AppText weight='bold' className='text-black/85 text-2xl'>
              {stats?.count ?? 0}
            </AppText>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            <AppText className='text-black/45 text-xs'>Streak</AppText>
            <AppText weight='bold' className='text-black/85 text-2xl'>
              {stats?.currentStreak ?? 0}🔥
            </AppText>
          </View>
        </View>

        <View
          style={{
            marginTop: 12,
            flexDirection: 'row',
            justifyContent: 'space-between',
          }}
        >
          <View>
            <AppText className='text-black/45 text-xs'>Best streak</AppText>
            <AppText weight='semibold' className='text-black/80'>
              {stats?.bestStreak ?? 0} days
            </AppText>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            <AppText className='text-black/45 text-xs'>Averages</AppText>
            <AppText className='text-black/70'>
              Sleep {stats?.avg.sleep ?? 0} • Stress {stats?.avg.stress ?? 0} •
              Energy {stats?.avg.energy ?? 0}
            </AppText>
          </View>
        </View>
      </View>

      {/* Metric chips */}
      <View
        style={{
          marginTop: 16,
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
                ...(selected ? selectedChipStyle : normalChipStyle),
              }}
            >
              <AppText className={selected ? 'text-white' : 'text-black/70'}>
                {m.label} {m.emoji}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Chart */}
      <View style={{ marginTop: 10 }}>
        <AppText weight='semibold' className='text-black/80 mb-2'>
          {metricTitle}
        </AppText>

        <View
          onLayout={(e) =>
            setChartWidth(Math.floor(e.nativeEvent.layout.width))
          }
          style={{
            backgroundColor: 'white',
            borderRadius: 22,
            padding: 12,
            shadowColor: '#000',
            shadowOpacity: 0.04,
            shadowRadius: 10,
            elevation: 2,
          }}
        >
          {chartWidth > 0 && (
            <MiniLineChart
              data={series}
              metric={metric}
              width={chartWidth - 24}
            />
          )}
        </View>
      </View>

      {/* List */}
      <View className='mt-5' style={{ flex: 1 }}>
        <AppText weight='semibold' className='text-black/80 mb-2'>
          Your check-ins
        </AppText>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 24 }}
          style={{
            backgroundColor: 'white',
            borderRadius: 22,
            padding: 12,
            shadowColor: '#000',
            shadowOpacity: 0.04,
            shadowRadius: 10,
            elevation: 2,
          }}
        >
          {series.length === 0 ? (
            <AppText
              className='text-black/55 text-center'
              style={{ paddingVertical: 18 }}
            >
              No check-ins in this period yet.
            </AppText>
          ) : (
            [...series].reverse().map((c) => (
              <Pressable
                key={c.dateKey}
                onPress={() => setDayModal(c)}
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
                    😴 {c.sleepQuality} • 🕷️ {c.stressLoad} • 🔋 {c.energy}
                  </AppText>
                </View>
              </Pressable>
            ))
          )}
        </ScrollView>
      </View>

      {/* More / Custom modal */}
      <Modal visible={customOpen} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-8'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 18,
              width: '100%',
              maxWidth: 380,
            }}
          >
            <AppText
              weight='semibold'
              className='text-black/90 text-lg text-center'
            >
              More options
            </AppText>

            <AppText className='text-black/60 text-center mt-2'>
              Custom period (YYYY-MM-DD)
            </AppText>

            <View style={{ marginTop: 14 }}>
              <AppText className='text-black/70 mb-2'>From</AppText>
              <TextInput
                value={fromKey}
                onChangeText={setFromKey}
                placeholder='2026-02-01'
                autoCapitalize='none'
                style={{
                  backgroundColor: 'white',
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.08)',
                }}
              />

              <AppText className='text-black/70 mb-2' style={{ marginTop: 10 }}>
                To
              </AppText>
              <TextInput
                value={toKey}
                onChangeText={setToKey}
                placeholder='2026-02-27'
                autoCapitalize='none'
                style={{
                  backgroundColor: 'white',
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.08)',
                }}
              />
            </View>

            <Pressable
              onPress={() => {
                if (!isDateKey(fromKey) || !isDateKey(toKey)) return;
                setCustomOpen(false);
                setRange('custom');
                fetchStats('custom', { from: fromKey, to: toKey });
              }}
              style={{
                marginTop: 14,
                backgroundColor:
                  isDateKey(fromKey) && isDateKey(toKey)
                    ? '#7A72B8'
                    : '#CAC8DD',
                borderRadius: 999,
                paddingVertical: 12,
                alignItems: 'center',
              }}
              disabled={!(isDateKey(fromKey) && isDateKey(toKey))}
            >
              <AppText weight='medium' className='text-white'>
                Apply
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => setCustomOpen(false)}
              style={{
                marginTop: 10,
                borderRadius: 999,
                paddingVertical: 12,
                alignItems: 'center',
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: 'rgba(0,0,0,0.08)',
              }}
            >
              <AppText className='text-black/70'>Close</AppText>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Day details modal */}
      <Modal visible={!!dayModal} transparent animationType='fade'>
        <View className='flex-1 bg-black/50 items-center justify-center px-8'>
          <View
            style={{
              backgroundColor: '#F6FAFF',
              borderRadius: 18,
              padding: 18,
              width: '100%',
              maxWidth: 380,
              alignItems: 'center',
            }}
          >
            <AppText weight='semibold' className='text-black/90 text-lg'>
              {dayModal?.dateKey}
            </AppText>

            <AppText className='text-black/70 mt-4'>
              Sleep 😴: {dayModal?.sleepQuality ?? 0}
            </AppText>
            <AppText className='text-black/70 mt-2'>
              Stress 🕷️: {dayModal?.stressLoad ?? 0}
            </AppText>
            <AppText className='text-black/70 mt-2'>
              Energy 🔋: {dayModal?.energy ?? 0}
            </AppText>

            <Pressable
              onPress={() => setDayModal(null)}
              style={{
                marginTop: 16,
                backgroundColor: '#7A72B8',
                borderRadius: 999,
                paddingVertical: 10,
                paddingHorizontal: 28,
              }}
            >
              <AppText weight='medium' className='text-white'>
                Close
              </AppText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
