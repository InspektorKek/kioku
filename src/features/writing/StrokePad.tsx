import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { isSameStroke } from '@/domain/strokeMatch';
import { testIDs } from '@/ui/testIDs';

import { PAD_PAGE, type PadMessage } from './padPage';

/** `learn` plays the order and leaves a pale guide to trace, `recall` starts with an empty pad. */
export type PadMode = 'learn' | 'recall';

interface Props {
  label: string;
  strokes: readonly string[];
  mode: PadMode;
  round: number;
  onPlayed: () => void;
  onStroke: (right: boolean) => void;
  onFinished: () => void;
}

export function StrokePad({ label, strokes, mode, round, onPlayed, onStroke, onFinished }: Props) {
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready) return;
    web.current?.injectJavaScript(`start(${JSON.stringify(strokes)}, ${mode === 'learn'}); true;`);
  }, [ready, strokes, mode, round]);

  const receive = (event: WebViewMessageEvent) => {
    const message = JSON.parse(event.nativeEvent.data) as PadMessage;
    switch (message.type) {
      case 'stroke': {
        const right = isSameStroke(message.drawn, message.expected);
        web.current?.injectJavaScript(`judge(${right}); true;`);
        return onStroke(right);
      }
      case 'played':
        return onPlayed();
      case 'finished':
        return onFinished();
    }
  };

  return (
    <WebView
      ref={web}
      testID={testIDs.writing.pad}
      accessibilityLabel={label}
      source={{ html: PAD_PAGE }}
      originWhitelist={['about:*']}
      scrollEnabled={false}
      onMessage={receive}
      onLoadEnd={() => setReady(true)}
      onContentProcessDidTerminate={() => {
        setReady(false);
        web.current?.reload();
      }}
      style={styles.web}
    />
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } });
