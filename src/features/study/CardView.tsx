import type { File } from 'expo-file-system';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, useColorScheme, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';

import type { RenderedSide } from '@/anki/render';
import { mediaFolder, NO_MEDIA, writeCardPage } from '@/data/expoMediaStore';
import { testIDs } from '@/ui/testIDs';

import { CARD_PAGE, GESTURES_SCRIPT, playSoundScript, showSideScript, STOP_SOUND_SCRIPT, type SwipeLabels } from './cardDocument';
import type { PagePlayer } from './useSounds';

interface Props {
  side: RenderedSide;
  css: string;
  mediaKey: string | null;
  onTap: () => void;
  /** Null while a swipe has nothing to say. */
  swipe: SwipeLabels | null;
  onSwipe: (side: keyof SwipeLabels) => void;
  player: RefObject<PagePlayer | null>;
}

export function CardView({ mediaKey, ...props }: Props) {
  const folder = mediaKey ?? NO_MEDIA;
  // Written before every use: a deck could carry a file with the same name.
  const pageUri = useMemo(() => writeCardPage(folder, CARD_PAGE), [folder]);
  // One page per folder: the web view may read this deck's files and nothing else.
  return <CardPage key={pageUri} {...props} pageUri={pageUri} folderUri={mediaFolder(folder).uri} />;
}

function CardPage(props: Omit<Props, 'mediaKey'> & { pageUri: string; folderUri: string }) {
  const { side, css, pageUri, folderUri, onTap, swipe, onSwipe, player } = props;
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const dark = useColorScheme() === 'dark';
  const { fontScale } = useWindowDimensions();
  const sound = useRef<{ id: number; file: File; onEnd: (played: boolean) => void } | null>(null);
  const lastSound = useRef(0);

  const finishSound = (id: number, played: boolean) => {
    if (id !== sound.current?.id) return;
    const { onEnd } = sound.current;
    sound.current = null;
    onEnd(played);
  };
  const startSound = () => {
    const next = sound.current;
    if (!next) return;
    next.file.base64().then(
      (data) => {
        if (sound.current === next) web.current?.injectJavaScript(playSoundScript(`data:audio/${next.file.name.toLowerCase().endsWith('webm') ? 'webm' : 'ogg'};base64,${data}`, next.id));
      },
      () => finishSound(next.id, false),
    );
  };
  useImperativeHandle(player, () => ({
    play(file, onEnd) {
      sound.current = { id: ++lastSound.current, file, onEnd };
      // Otherwise it starts with the page.
      if (ready) startSound();
    },
    stop() {
      sound.current = null;
      if (ready) web.current?.injectJavaScript(STOP_SOUND_SCRIPT);
    },
  }));
  const receive = (message: string) => {
    if (message === 'tap') return onTap();
    if (message === 'swipe:left') return onSwipe('left');
    if (message === 'swipe:right') return onSwipe('right');
    const [, id, played] = /^sound:(\d+):([01])$/.exec(message) ?? [];
    if (id) finishSound(Number(id), played === '1');
  };

  useEffect(() => {
    if (ready) web.current?.injectJavaScript(showSideScript(side, { css, dark, fontScale, swipe }));
  }, [ready, side, css, dark, fontScale, swipe]);

  return (
    <WebView
      ref={web}
      testID={testIDs.study.card}
      source={{ uri: pageUri }}
      allowingReadAccessToURL={folderUri}
      // A narrower list would hand other links to the system; this way the check below blocks them all.
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(request) => request.url === pageUri}
      injectedJavaScript={GESTURES_SCRIPT}
      onMessage={(event) => receive(event.nativeEvent.data)}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      onLoadEnd={() => {
        setReady(true);
        startSound();
      }}
      onContentProcessDidTerminate={() => {
        setReady(false);
        web.current?.reload();
      }}
      // StudyScreen places the card below the bar; an automatic inset would shift it again.
      contentInsetAdjustmentBehavior="never"
      style={styles.web}
    />
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } });
