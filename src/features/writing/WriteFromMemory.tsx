import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { WritingTask } from '@/anki/writingTask';
import { strokesOf } from '@/data/strokes';
import type { WritingScore } from '@/domain/writingScore';
import { BottomButton, HintLine, PromptText } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

import { HELP_AFTER } from './padPage';
import { StrokePad } from './StrokePad';

/** Long enough to see the finished sign. */
const PAUSE = 700;
const nothing = () => {};

/** Asks for the signs of a word one after another and counts the mistakes. */
export function WriteFromMemory({ task, onDone }: { task: WritingTask; onDone: (score: WritingScore) => void }) {
  const [signs] = useState(() => task.signs.map(strokesOf));
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const score = useRef<WritingScore>({ wrongStrokes: 0, helped: false });
  const misses = useRef(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => {
      if (index + 1 === signs.length) return done.current(score.current);
      setIndex(index + 1);
      setFinished(false);
    }, PAUSE);
    return () => clearTimeout(timer);
  }, [finished, index, signs]);

  const judge = (right: boolean) => {
    void (right ? Haptics.selectionAsync() : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
    misses.current = right ? 0 : misses.current + 1;
    if (right) return;
    score.current.wrongStrokes++;
    if (misses.current >= HELP_AFTER) score.current.helped = true;
  };
  return (
    <>
      <PromptText title={task.meaning} detail={task.detail} testID={testIDs.writing.prompt} />
      <HintLine testID={testIDs.writing.hint}>
        {signs.length > 1 ? `Write it from memory: sign ${index + 1} of ${signs.length}.` : 'Write it from memory.'}
      </HintLine>
      <View style={styles.pad}>
        <StrokePad
          label={`Drawing pad, sign ${index + 1} of ${signs.length}`}
          strokes={signs[index]}
          mode="recall"
          round={index}
          onPlayed={nothing}
          onStroke={judge}
          onFinished={() => setFinished(true)}
        />
      </View>
      <BottomButton
        title="Show Answer"
        testID={testIDs.study.showAnswer}
        // After the last stroke there is nothing left to give up.
        onPress={() => onDone({ ...score.current, helped: score.current.helped || !(finished && index + 1 === signs.length) })}
      />
    </>
  );
}

const styles = StyleSheet.create({ pad: { flex: 1 } });
