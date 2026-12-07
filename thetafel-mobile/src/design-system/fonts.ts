import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  Jost_300Light,
  Jost_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
} from '@expo-google-fonts/jost';
import { Raleway_700Bold } from '@expo-google-fonts/raleway';
import { useFonts } from 'expo-font';

// Keys mirror what `fontFamily` in tokens.ts references.
//
// Archivo Condensed ExtraBold is a static instance (wdth 62, wght 800) of the
// OFL Archivo variable font, the same cut the web dashboard renders with
// `font-stretch: 62%`. React Native can't drive variable-font axes, so the
// instance ships as a file (assets/fonts, licence alongside).
export const fontMap = {
  'ArchivoCondensed-ExtraBold': require('../../assets/fonts/ArchivoCondensed-ExtraBold.ttf'),
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
  Jost_300Light,
  Jost_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
  Raleway_700Bold,
};

export function useTafelFonts() {
  return useFonts(fontMap);
}
