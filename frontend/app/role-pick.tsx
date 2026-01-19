import { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';

type RoleKey = 'coach' | 'player';

export default function RolePickScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sport?: string }>();

  const [selectedRole, setSelectedRole] = useState<RoleKey | null>(null);

  const sportTitle = useMemo(() => {
    const s = params.sport ?? 'hockey';
    if (s === 'hockey') return 'ICE HOCKEY';
    return String(s).toUpperCase();
  }, [params.sport]);

  const isNextEnabled = selectedRole !== null;

  return (
    <View className='flex-1 bg-[#F0F8FF]'>
      <View className='relative'>
        <View
          style={{
            position: 'absolute',
            top: 50,
            left: 5,
            transform: [{ scaleY: 2.5 }],
          }}
        >
          <AppText
            weight='bold'
            style={{
              fontSize: 115,
              color: '#FAFFFF',
              letterSpacing: -5,
            }}
          >
            ARENA
          </AppText>
        </View>
        <View className='h-[140px]' />
        <View
          className='px-6 pt-10 pb-8'
          style={{
            top: 65,
            backgroundColor: '#FAFFFF',
            borderBottomLeftRadius: 40,
            borderBottomRightRadius: 40,
            overflow: 'hidden',
          }}
        >
          <View className='flex-row items-center justify-center'>
            <Pressable
              onPress={() => router.back()}
              className='w-10 h-10 items-center justify-center'
              style={{
                left: -100,
              }}
            >
              <Text className='text-2xl'>←</Text>
            </Pressable>

            <AppText
              weight='semibold'
              className='text-lg font-extrabold tracking-widest'
              style={{
                left: -10,
              }}
            >
              {sportTitle}
            </AppText>
          </View>
        </View>
      </View>

      {/* Content */}
      <View className='flex-1 px-6 pt-40'>
        <AppText className='text-center text-base font-medium text-black/70'>
          Choose your role
        </AppText>

        {/* Role buttons */}
        <View className='mt-10 flex-row justify-center gap-10'>
          {/* COACH */}
          <Pressable
            onPress={() => setSelectedRole('coach')}
            className='items-center'
          >
            <View
              style={{
                width: 92,
                height: 92,
                borderRadius: 46,
                backgroundColor:
                  selectedRole === 'coach' ? '#B9D9EB' : '#D9D9D9',
                shadowOpacity: 0.2,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 6 },
              }}
              className='items-center justify-center'
            >
              <Image
                source={require('../assets/images/jersey-coach.png')}
                style={{ width: 55, height: 55 }}
                resizeMode='contain'
              />
            </View>

            <AppText className='mt-3 text-sm font-medium'>I am a coach</AppText>
          </Pressable>

          {/* PLAYER */}
          <Pressable
            onPress={() => setSelectedRole('player')}
            className='items-center'
          >
            <View
              style={{
                width: 92,
                height: 92,
                borderRadius: 46,
                backgroundColor:
                  selectedRole === 'player' ? '#B9D9EB' : '#D9D9D9',
                shadowOpacity: 0.2,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 6 },
              }}
              className='items-center justify-center'
            >
              <Image
                source={require('../assets/images/jersey-player.png')}
                style={{ width: 55, height: 55 }}
                resizeMode='contain'
              />
            </View>

            <AppText className='mt-3 text-sm font-medium'>
              I am a player
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Next button */}
      <View className='px-8 pb-10'>
        <Pressable
          disabled={!isNextEnabled}
          onPress={() => {
            if (!selectedRole) return;

            if (selectedRole === 'coach') {
              router.push({
                pathname: '/coach-auth',
                params: { sport: params.sport },
              });
              return;
            }

            router.push({
              pathname: '/player-join',
              params: { sport: params.sport },
            });
          }}
          className='rounded-full py-5 items-center'
          style={{
            backgroundColor: isNextEnabled ? '#7A72B8' : '#CAC8DD',
            opacity: isNextEnabled ? 1 : 0.95,
            shadowOpacity: 0.18,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 7 },
          }}
        >
          <AppText weight='medium' className='text-white text-lg font-semibold'>
            Next
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
