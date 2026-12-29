import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { strokesOf } from '@/data/strokes';
import { pluralize } from '@/domain/format';
import { BottomButton, EmptyState, HintLine, SegmentBar, ToolRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { colors } from '@/ui/theme';

import { StrokePad, type PadMode } from './StrokePad';

/** Shows how a sign is written, then lets the user trace it and write it from memory. */
export function WritingScreen({ signs }: { signs: readonly string[] }) {
  const [sign, setSign] = useState(signs[0]);
  const insets = useSafeAreaInsets();
  if (!sign) {
    return <EmptyState title="No Stroke Order" symbol="scribble" message="This card has no kana or common kanji." />;
  }
  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 16 }]}>
      {signs.length > 1 ? <SegmentBar options={signs} value={sign} testID={testIDs.writing.signs} onChange={setSign} /> : null}
      {/* The key starts every sign from the beginning. */}
      <Practice key={sign} sign={sign} />
    </View>
  );
}

/** `onDone` makes it a step of a lesson: trace the sign, write it from memory, and go on. */
export function Practice({ sign, onDone }: { sign: string; onDone?: () => void }) {
  const [strokes] = useState(() => strokesOf(sign));
  // `round` starts the same mode again.
  const [{ mode, round }, setStep] = useState<{ mode: PadMode; round: number }>({ mode: 'learn', round: 0 });
  const [played, setPlayed] = useState(false);
  const [done, setDone] = useState(false);
  const go = (next: PadMode) => {
    setPlayed(false);
    setDone(false);
    setStep({ mode: next, round: round + 1 });
  };
  const count = pluralize(strokes.length, 'stroke');
  const hint = done
    ? mode === 'recall'
      ? 'Written from memory.'
      : 'Well done. Now try it without the guide.'
    : mode === 'recall'
      ? `Write it from memory: ${count}.`
      : played
        ? 'Trace the strokes in order.'
        : `Watch the order: ${count}.`;
  return (
    <>
      <HintLine testID={testIDs.writing.hint}>{hint}</HintLine>
      <View style={styles.pad}>
        <StrokePad
          label={`Drawing pad for ${sign}, ${count}`}
          strokes={strokes}
          mode={mode}
          round={round}
          onPlayed={() => setPlayed(true)}
          onStroke={(right) =>
            void (right ? Haptics.selectionAsync() : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))
          }
          onFinished={() => setDone(true)}
        />
      </View>
      {onDone && !(done && mode === 'learn') ? (
        done ? (
          <BottomButton title="Continue" testID={testIDs.writing.next} onPress={onDone} />
        ) : (
          <ToolRow
            tools={[
              { title: 'Replay', symbol: 'arrow.counterclockwise', testID: testIDs.writing.show, onPress: () => go('learn') },
              { title: 'Skip', symbol: 'forward', testID: testIDs.writing.skip, onPress: onDone },
            ]}
          />
        )
      ) : done ? (
        <BottomButton title="Write from Memory" testID={testIDs.writing.recall} onPress={() => go('recall')} />
      ) : (
        <BottomButton title="Show Order" testID={testIDs.writing.show} onPress={() => go('learn')} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, paddingTop: 24, gap: 16, backgroundColor: colors.background },
  pad: { flex: 1 },
});
