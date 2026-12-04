// Plays the bundled new-order chime in the app (APP-11), via expo-audio
// (expo-av is deprecated). One long-lived player, created lazily on first
// use and rewound for each play, so repeated chimes never overlap.
//
// The audio session is set to play even with the ringer on silent/vibrate
// (`playsInSilentMode`, honoured on iOS and Android) and to briefly duck
// other audio. On Android the in-app chime uses the media stream, so its
// loudness follows the media volume; player volume is always 1.0 (full).

import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const CHIME_SOURCE = require('../../assets/sounds/new_order.wav');

let player: AudioPlayer | null = null;
let modeSet = false;

function getPlayer(): AudioPlayer | null {
  if (player) return player;
  try {
    player = createAudioPlayer(CHIME_SOURCE);
    player.volume = 1;
    return player;
  } catch (err) {
    console.warn('[chime] could not create player', err);
    return null;
  }
}

/** Plays the chime once from the start. Never throws. */
export async function playChimeSound(): Promise<boolean> {
  try {
    if (!modeSet) {
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'duckOthers',
        shouldPlayInBackground: false,
      });
      modeSet = true;
    }
    const p = getPlayer();
    if (!p) return false;
    p.volume = 1;
    await p.seekTo(0);
    p.play();
    if (__DEV__) console.log('[chime] played new_order.wav');
    return true;
  } catch (err) {
    console.warn('[chime] play failed', err);
    return false;
  }
}
