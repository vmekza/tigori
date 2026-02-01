import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import '../global.css';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

// export const unstable_settings = {
//   anchor: '(playerTabs)',
// };

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!loaded) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* public / auth */}
        <Stack.Screen name='sport-pick' />
        <Stack.Screen name='role-pick' />

        {/* coach */}
        <Stack.Screen name='coach-auth' />
        <Stack.Screen name='coach-dashboard' />
        <Stack.Screen name='coach-create-team' />
        <Stack.Screen name='team/[teamId]' />

        {/* player */}
        <Stack.Screen name='player-join' />
        <Stack.Screen name='player-create-profile' />
        <Stack.Screen name='player-egg-pick' />
        <Stack.Screen name='player-login' />

        {/* tabs group */}
        <Stack.Screen name='(playerTabs)' options={{ headerShown: false }} />

        <Stack.Screen name='arena-under-construction' />
      </Stack>

      <StatusBar style='auto' />
    </ThemeProvider>
  );
}
