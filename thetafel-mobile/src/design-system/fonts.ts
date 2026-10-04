import {
  Jost_300Light,
  Jost_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
} from '@expo-google-fonts/jost';
import {
  Raleway_400Regular,
  Raleway_500Medium,
  Raleway_700Bold,
} from '@expo-google-fonts/raleway';
import { useFonts } from 'expo-font';

// Keys mirror what `typography` in tokens.ts references.
export const fontMap = {
  Jost_300Light,
  Jost_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
  Raleway_400Regular,
  Raleway_500Medium,
  Raleway_700Bold,
};

export function useTafelFonts() {
  return useFonts(fontMap);
}
