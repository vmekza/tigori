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
      <View className='h-[220px] bg-[#F0F8FF] rounded-b-[28px] overflow-hidden'>
        <AppText
          weight='bold'
          style={{
            position: 'absolute',
            top: 50,
            left: 5,
            fontSize: 115,
            color: '#FAFFFF',
            letterSpacing: -5,
          }}
        >
          ARENA
        </AppText>

        <View className='pt-56 px-6 flex-row items-center z-10'>
          <Pressable
            onPress={() => router.back()}
            className='w-10 h-10 items-center justify-center'
          >
            <Text className='text-2xl'>←</Text>
          </Pressable>

          <View className='flex-1 items-center pr-5'>
            <Text className='text-lg font-extrabold tracking-widest'>
              {sportTitle}
            </Text>
          </View>
        </View>
      </View>

      {/* Content */}
      <View className='flex-1 px-8 pt-40'>
        <Text className='text-center text-base font-medium text-black/70'>
          Choose your role
        </Text>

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
                  selectedRole === 'coach' ? '#FFFFFF' : '#E7E7E7',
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

            <Text className='mt-3 text-sm font-medium'>I am a coach</Text>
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
                  selectedRole === 'player' ? '#FFFFFF' : '#E7E7E7',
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

            <Text className='mt-3 text-sm font-medium'>I am a player</Text>
          </Pressable>
        </View>
      </View>

      {/* Next button */}
      <View className='px-8 pb-10'>
        <Pressable
          disabled={!isNextEnabled}
          //   onPress={() => {
          //     if (!selectedRole) return;

          //     // ✅ логика переходов (пока простая)
          //     if (selectedRole === 'coach') {
          //       router.push('/coach-auth'); // сделаешь позже
          //       return;
          //     }

          //     router.push('/player-join'); // сделаешь позже
          //   }}
          className='rounded-full py-5 items-center'
          style={{
            backgroundColor: isNextEnabled ? '#7A72B8' : '#CAC8DD',
            opacity: isNextEnabled ? 1 : 0.95,
            shadowOpacity: 0.18,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 7 },
          }}
        >
          <Text className='text-white text-lg font-semibold'>Next</Text>
        </Pressable>
      </View>
    </View>
  );
}
