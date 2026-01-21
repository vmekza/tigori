import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { AppText } from '@/components/ui/AppText';

function formatSport(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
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

  const name = params.name ?? 'Team';
  const sport = params.sport ? formatSport(params.sport) : 'Ice Hockey';
  const ageGroup = params.ageGroup ?? '';
  const joinCode = params.joinCode ?? '';

  const [copied, setCopied] = useState(false);

  async function copyCode() {
    if (!joinCode) return;

    await Clipboard.setStringAsync(joinCode);

    setCopied(true);

    setTimeout(() => {
      setCopied(false);
    }, 1500);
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
      <View className='mt-6 bg-white rounded-2xl p-5'>
        <AppText className='text-black/60'>Sport</AppText>
        <AppText weight='semibold' className='text-lg mt-1'>
          {sport}
        </AppText>

        {!!ageGroup && (
          <>
            <AppText className='text-black/60 mt-4'>Age group</AppText>
            <AppText weight='semibold' className='text-lg mt-1'>
              {ageGroup}
            </AppText>
          </>
        )}

        {/* Join code */}
        <AppText className='text-black/60 mt-5'>Join code</AppText>

        <View className='mt-2 rounded-2xl px-4 py-4 bg-[#F0F8FF] flex-row items-center justify-between'>
          <AppText weight='bold' className='text-2xl tracking-widest'>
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

        <AppText className='text-black/50 mt-3 text-center'>
          Share this code with players so they can join the team.
        </AppText>
      </View>

      {/* Players placeholder */}
      <View className='mt-6 bg-white rounded-2xl p-5'>
        <AppText weight='semibold' className='text-lg'>
          Players
        </AppText>

        <AppText className='text-black/60 mt-2'>No players yet.</AppText>

        <AppText className='text-black/50 mt-2'>
          When players join using the join code, you’ll see them here.
        </AppText>
      </View>
    </View>
  );
}
