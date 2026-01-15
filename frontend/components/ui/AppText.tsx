import { Text, TextProps } from 'react-native';

type Weight = 'regular' | 'medium' | 'semibold' | 'bold';

type AppTextProps = TextProps & {
  weight?: Weight;
};

const fontMap: Record<Weight, string> = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

export function AppText({ weight = 'regular', style, ...props }: AppTextProps) {
  return <Text {...props} style={[{ fontFamily: fontMap[weight] }, style]} />;
}
