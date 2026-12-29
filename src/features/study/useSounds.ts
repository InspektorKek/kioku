import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import type { RenderedSide, Utterance } from '@/anki/render';
import { mediaFolder } from '@/data/expoMediaStore';

import type { Pronunciation } from './useStudySession';
import { bestVoice, type Voice } from './voice';

/** Plays a sound in the page of the card on screen. `onEnd` tells if it could be played. */
export interface PagePlayer {
  play(file: File, onEnd: (played: boolean) => void): void;
  stop(): void;
}

/** Unknown to the audio player of iOS. WebKit plays Opus and WebM; it refuses Vorbis in Ogg, and then `speech` helps. */
const WEB_ONLY = /\.(ogg|oga|opus|webm)$/i;

/** The files that are there: decks name some that they do not contain. */
export const soundFiles = (mediaKey: string | null, names: readonly string[]): File[] =>
  mediaKey ? names.map((name) => new File(mediaFolder(mediaKey), name)).filter((file) => file.exists) : [];

/**
 * Plays a card's sounds and then what its deck gives to a voice, or says `speech` when none of them can be played: decks name
 * files they do not contain, or use formats unknown to iOS. A sound on both sides plays once. A new call replaces the last.
 * `unlessHeard` keeps silent when the previous call did play a sound: the question already said the word.
 */
export function useSounds() {
  const player = useAudioPlayer(null);
  /** The page of the current card, set by CardView. */
  const page = useRef<PagePlayer>(null);
  /** A number is a bundled recording. */
  const queue = useRef<(File | Utterance | number)[]>([]);
  const current = useRef<File | Utterance | number | undefined>(undefined);
  /** The player has reported the current sound: an end that comes earlier belongs to the previous one. */
  const started = useRef(false);
  /** Known a moment after the first card appears, and speech waits for it. */
  const voices = useRef<Promise<Voice[]>>(null);
  /** Counts the calls of `play`, so that speech of an earlier one never starts. */
  const turn = useRef(0);
  /** Emptied as soon as one sound was heard. */
  const fallback = useRef('');
  const heard = useRef(false);

  const playNext = useCallback(() => {
    const next = () => {
      const say = async ({ text, language }: Utterance, onEnd?: () => void) => {
        const mine = turn.current;
        voices.current ??= Speech.getAvailableVoicesAsync().catch(() => []);
        const voice = bestVoice(await voices.current, language);
        if (mine === turn.current) Speech.speak(text, { language, voice, onDone: onEnd, onError: onEnd });
      };
      const file = queue.current.shift();
      current.current = file;
      started.current = false;
      if (file === undefined) {
        if (fallback.current) void say({ text: fallback.current, language: 'ja-JP' });
      } else if (typeof file === 'number') {
        player.replace(file);
        player.play();
      } else if (!(file instanceof File)) {
        void say(file, () => {
          if (current.current === file) next();
        });
      } else if (page.current && WEB_ONLY.test(file.name)) {
        page.current.play(file, (played) => {
          if (current.current !== file) return;
          if (played) {
            heard.current = true;
            fallback.current = '';
          }
          next();
        });
      } else {
        player.replace({ uri: file.uri });
        player.play();
      }
    };
    next();
  }, [player]);

  useEffect(() => {
    // Pronunciation is the point of the card, so it plays with the silent switch on.
    const calls = turn;
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      // A sound in the page is not this player's.
      const sound = current.current;
      if (typeof sound !== 'number' && (!(sound instanceof File) || (page.current && WEB_ONLY.test(sound.name)))) return;
      if (status.playing && !status.error) heard.current = started.current = true;
      // An error is reported with every update, so each file counts once.
      if (!((status.didJustFinish && started.current) || status.error)) return;
      if (!status.error) fallback.current = '';
      playNext();
    });
    // The user may have installed or removed a voice in Settings.
    const visits = AppState.addEventListener('change', (state) => {
      if (state === 'active') voices.current = null;
    });
    return () => {
      calls.current++;
      current.current = undefined;
      queue.current = [];
      fallback.current = '';
      visits.remove();
      subscription.remove();
      void Speech.stop();
    };
  }, [player, playNext]);

  const play = useCallback(
    (mediaKey: string | null, { sounds, spoken }: Pick<RenderedSide, 'sounds' | 'spoken'>, speech: Pronunciation = { text: '' }, { unlessHeard = false } = {}) => {
      turn.current++;
      current.current = undefined;
      player.pause();
      page.current?.stop();
      void Speech.stop();
      const files = soundFiles(mediaKey, [...new Set(sounds)]);
      const isKnown = unlessHeard && heard.current;
      const isNew = ({ text, language }: Utterance, i: number) => spoken.findIndex((other) => other.text === text && other.language === language) === i;
      const recording = files.length === 0 && !isKnown ? speech.recording : undefined;
      queue.current = [...files, ...spoken.filter(isNew), ...(recording === undefined ? [] : [recording])];
      fallback.current = isKnown ? '' : speech.text;
      heard.current = false;
      playNext();
    },
    [player, playNext],
  );
  return { play, page };
}
