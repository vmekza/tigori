import Constants from 'expo-constants';

function getDevHost(): string {
  const hostUri = Constants.expoConfig?.hostUri; // например "192.168.1.130:8081"
  const host = hostUri?.split(':')?.[0];
  return host ?? 'localhost';
}

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${getDevHost()}:4000`;
