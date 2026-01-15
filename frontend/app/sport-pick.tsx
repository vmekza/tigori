import { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppText } from '@/components/ui/AppText';

type SportKey = 'basketball' | 'football' | 'hockey' | 'volleyball';

const SPORTS: { key: SportKey; label: string }[] = [
  { key: 'basketball', label: 'Basketball' },
  { key: 'football', label: 'Football' },
  { key: 'hockey', label: 'Ice hockey' },
  { key: 'volleyball', label: 'Volleyball' },
];

const SPORT_COLORS: Record<SportKey, string> = {
  basketball: '#DC5819',
  football: '#518B6E',
  hockey: '#F0F8FF',
  volleyball: '#E7DE1D',
};

const SPORT_IMAGES: Record<SportKey, any> = {
  basketball: require('../assets/images/basketball.png'),
  football: require('../assets/images/football.png'),
  hockey: require('../assets/images/hockey.png'),
  volleyball: require('../assets/images/volleyball.png'),
};

export default function SportPickScreen() {
  const router = useRouter();

  const [selected, setSelected] = useState<SportKey | null>(null);

  //   const selectedColor = useMemo(() => {
  //     if (!selected) return '#E7E7E7';
  //     return SPORT_COLORS[selected];
  //   }, [selected]);

  const selectedImage = useMemo(() => {
    if (!selected) return null;
    return SPORT_IMAGES[selected];
  }, [selected]);

  const isNextEnabled = selected !== null;

  return (
    <View className='flex-1 bg-[#F6F2EA]'>
      <View
        className='absolute right-[64px] top-0 bottom-0 w-[120px]'
        style={{ backgroundColor: selected ? '#E5E4E2' : '#B6E3E6' }}
      />
      {/* Left big circle (only when sport not selected) */}
      {!selected && (
        <View
          style={{
            position: 'absolute',
            left: -220,
            top: 325,
            width: 340,
            height: 340,
            borderRadius: 180,
            backgroundColor: '#E0E0E0',
            borderWidth: 6,
            borderColor: '#9A9A9A',
          }}
        />
      )}

      <View className='pt-20 px-8'>
        <AppText
          weight='semibold'
          className='text-4xl font-extrabold tracking-tight'
        >
          CHOOSE YOUR ARENA{'\n'}TO BEGIN.
        </AppText>

        <AppText weight='medium' className='mt-10 text-xl font-semibold'>
          TIGORI will be tailored to your sport.
        </AppText>
      </View>

      {selectedImage && (
        <Image
          source={selectedImage}
          className='absolute left-[-100px] bottom-[200px] w-[300px] h-[300px]'
          resizeMode='contain'
        />
      )}

      <View className='flex-1 justify-center items-end pr-8'>
        <View className='w-[220px] gap-6'>
          {SPORTS.map((s) => {
            const isActive = s.key === selected;

            return (
              <Pressable
                key={s.key}
                onPress={() => setSelected(s.key)}
                className='rounded-2xl shadow-md'
                style={{
                  backgroundColor: isActive ? SPORT_COLORS[s.key] : '#E7E7E7',
                }}
              >
                <View className='py-5 items-center'>
                  <AppText weight='medium' className='text-lg'>
                    {s.label}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Next */}
      <View className='px-8 pb-10'>
        <Pressable
          disabled={!isNextEnabled}
          onPress={() => {
            if (!selected) return;

            // Only hockey
            if (selected === 'hockey') {
              router.push({
                pathname: '/role-pick',
                params: { sport: selected },
              });
              return;
            }

            // Other sports
            router.push({
              pathname: '/arena-under-construction',
              params: { sport: selected },
            });
          }}
          className='rounded-full py-5 items-center shadow-lg'
          style={{
            backgroundColor: isNextEnabled ? '#7A72B8' : '#CAC8DD',
            opacity: isNextEnabled ? 1 : 0.9,
          }}
        >
          <AppText weight='medium' className='text-white text-lg'>
            Next
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
