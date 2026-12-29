import * as Haptics from 'expo-haptics';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isAccepted, kanaWhenDone, kanaWhileTyping } from '@/anki/answers';
import type { WritingTask } from '@/anki/writingTask';
import { formatInterval, pluralize } from '@/domain/format';
import { stageChange, stageOf } from '@/domain/stages';
import { Rating, RATINGS } from '@/domain/types';
import type { WritingScore } from '@/domain/writingScore';
import { HappyDaruma } from '@/ui/daruma/HappyDaruma';
import { AnswerField, Banner, BottomButton, ChoiceBar, FinishedMessage, HintLine, ProgressLine, ToolRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { colors } from '@/ui/theme';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';

import { CardView } from './CardView';
import { soundFiles, type useSounds } from './useSounds';
import type { SessionCard, useStudySession } from './useStudySession';

const CHOICES: Record<Rating, { title: string; color: typeof colors.red }> = {
  [Rating.Again]: { title: 'Again', color: colors.red },
  [Rating.Hard]: { title: 'Hard', color: colors.orange },
  [Rating.Good]: { title: 'Good', color: colors.green },
  [Rating.Easy]: { title: 'Easy', color: colors.blue },
};

/** The two ratings that most answers need. The buttons have all four. */
const SWIPES = { left: Rating.Again, right: Rating.Good } as const;
const SWIPE_LABELS = { left: CHOICES[SWIPES.left].title, right: CHOICES[SWIPES.right].title };

/** Practice does not plan anything, so it only asks whether to show the card once more. */
const PRACTICE = { [Rating.Again]: 'repeat', [Rating.Good]: 'done' } as const;

const SILENCE = { sounds: [], spoken: [] };
const NO_SPEECH = { text: '' };

interface Props {
  session: ReturnType<typeof useStudySession>;
  sounds: ReturnType<typeof useSounds>;
  /** Practises the signs of a word on a screen of its own. */
  onWrite: (signs: readonly string[]) => void;
  /** The drawing pad for a sign that was just met. */
  renderWriting: (sign: string, onDone: () => void) => ReactNode;
  /** Asks to write the signs of a word from memory. */
  renderTask: (task: WritingTask, onDone: (score: WritingScore) => void) => ReactNode;
  onFinish: () => void;
}

export function StudyScreen({ session, sounds: { play, page }, onWrite, renderWriting, renderTask, onFinish }: Props) {
  const { current, revealed, teaching, writing, task, score, open, autoplay, answered, remaining } = session;
  const side = current && (open ? current.rendered.back : current.rendered.front);
  const mediaKey = current?.card.mediaKey ?? null;
  const speech = open && autoplay && current ? current.speech : NO_SPEECH;
  const insets = useSafeAreaInsets();
  const header = useHeaderHeight();
  const keyboard = useKeyboardHeight();
  // Kept with its card, so the next card starts empty without a reset.
  const [entry, setEntry] = useState<{ card: SessionCard; text: string }>();

  useEffect(() => {
    // Silence still stops the sound of the previous card, also after the last one.
    play(mediaKey, side && autoplay ? side : SILENCE, speech, { unlessHeard: side?.sounds.length === 0 });
  }, [side, autoplay, mediaKey, speech, play]);

  if (session.loading) return null;
  if (!current || !side) {
    return (
      <View style={[styles.finished, { paddingTop: header, paddingBottom: insets.bottom }]}>
        <HappyDaruma size={200} />
        <FinishedMessage
          testID={testIDs.study.finished}
          title={session.practicing ? 'Practice Finished' : 'Done for Today'}
          message={`${pluralize(answered, 'answer')} in this session. ${session.practicing ? 'The schedule of the cards is the same as before.' : 'Cards return when they are about to be forgotten.'}`}
        />
        <View style={styles.finish}>
          <BottomButton title="Finish" testID={testIDs.study.finish} onPress={onFinish} />
        </View>
      </View>
    );
  }
  const reveal = () => {
    if (teaching) session.continueLesson();
    else if (!revealed) session.reveal();
  };
  const text = entry?.card === current ? entry.text : '';
  const typed = revealed && current.asksReading ? kanaWhenDone(text) : text;
  const answer = (rating: Rating) => {
    void Haptics.selectionAsync();
    void session.answer(rating);
  };
  const right = score ? !score.helped : typed !== '' && isAccepted(typed, current.accepted);
  // A course knows whether the answer was right, so it does not ask for a rating.
  const judged = revealed && current.card.isCourse && (score !== undefined || current.accepted.length > 0);
  const result = !right ? Rating.Again : session.practicing ? Rating.Good : (session.suggested ?? Rating.Good);
  const typing = !open && current.accepted.length > 0;
  const { front, back } = current.rendered;
  const isHeard = ({ sounds, spoken }: typeof front) => spoken.length > 0 || soundFiles(mediaKey, sounds).length > 0;
  const inQuestion = isHeard(front);
  const hasSound = inQuestion || current.speech.recording !== undefined || current.speech.text !== '' || isHeard(back);
  // Before the answer is shown, the pronunciation and the signs would give it away.
  const both = { sounds: [...front.sounds, ...back.sounds], spoken: [...front.spoken, ...back.spoken] };
  const listen = () => (open ? play(mediaKey, both, current.speech) : play(mediaKey, front));
  const tools = [
    ...((typing ? inQuestion : hasSound)
      ? [{ title: 'Listen', symbol: 'speaker.wave.2' as const, testID: testIDs.study.replay, disabled: !open && !inQuestion, onPress: listen }]
      : []),
    // The keyboard leaves little room, so a button that cannot be used yet waits.
    ...(current.signs.length > 0 && !typing
      ? [{ title: 'Write', symbol: 'pencil.and.scribble' as const, testID: testIDs.study.strokes, disabled: !open, onPress: () => onWrite(current.signs) }]
      : []),
    // Practice leaves the plan for the day alone, and a judged answer is already given.
    ...(session.practicing || judged
      ? []
      : [{ title: 'Later', symbol: 'moon.zzz' as const, label: 'Later, return tomorrow', testID: testIDs.study.bury, onPress: () => void session.bury() }]),
  ];
  const progress = <ProgressLine value={answered / (answered + remaining)} label={`${answered} answered, ${remaining} left`} />;
  if (writing || task) {
    return (
      <View style={[styles.screen, { paddingTop: header, paddingBottom: insets.bottom }]}>
        {progress}
        <View style={styles.writing}>{writing ? renderWriting(writing, session.continueLesson) : <Fragment key={current.shownAt}>{renderTask(task!, session.finishWriting)}</Fragment>}</View>
      </View>
    );
  }
  return (
    <View style={[styles.screen, { paddingTop: header, paddingBottom: keyboard || insets.bottom }]}>
      {progress}
      <View style={styles.card}>
        <CardView side={side} css={current.card.notetype.css} mediaKey={mediaKey} onTap={teaching ? noTap : reveal} swipe={revealed && !judged ? SWIPE_LABELS : null} onSwipe={(to) => answer(SWIPES[to])} player={page} />
      </View>
      <View style={styles.actions}>
        {revealed && score ? <WritingVerdict score={score} /> : null}
        {revealed && typed ? <Verdict typed={typed} right={right} /> : null}
        {tools.length > 0 ? <ToolRow tools={tools} /> : null}
        {typing ? (
          <AnswerField
            // A new field for each card takes the focus again.
            key={`${current.card.id}-${current.shownAt}`}
            testID={testIDs.study.typed}
            placeholder={current.asksReading ? 'Reading in kana' : current.card.isCourse ? asked(current) : 'Meaning or reading'}
            japanese={current.asksReading}
            value={typed}
            onChange={(next) => setEntry({ card: current, text: current.asksReading ? kanaWhileTyping(next) : next })}
            onSubmit={reveal}
          />
        ) : null}
        {judged && !session.practicing ? <HintLine testID={testIDs.study.stage}>{stageAfter(result, current)}</HintLine> : null}
        {judged && !right ? (
          <ToolRow tools={[{ title: 'I Was Right', symbol: 'checkmark', testID: testIDs.study.wasRight, onPress: () => answer(Rating.Good) }]} />
        ) : null}
        {judged ? (
          <BottomButton title="Next" testID={testIDs.study.next} onPress={() => answer(result)} />
        ) : revealed ? (
          <ChoiceBar
            choices={(session.practicing ? [Rating.Again, Rating.Good] as const : RATINGS).map((rating) => ({
              ...CHOICES[rating],
              ...detailOf(rating, session.practicing, current),
              testID: testIDs.study.rate(CHOICES[rating].title),
              suggested: rating === session.suggested,
              onPress: () => answer(rating),
            }))}
          />
        ) : teaching ? (
          <BottomButton title="Got It" testID={testIDs.study.gotIt} onPress={reveal} />
        ) : (
          <BottomButton title={typed ? 'Check' : 'Show Answer'} testID={testIDs.study.showAnswer} onPress={reveal} />
        )}
      </View>
    </View>
  );
}

function detailOf(rating: Rating, practicing: boolean, { preview }: SessionCard) {
  const { title } = CHOICES[rating];
  if (practicing && (rating === Rating.Again || rating === Rating.Good)) return { detail: PRACTICE[rating], label: `${title}, ${PRACTICE[rating]}` };
  const interval = formatInterval(preview[rating].interval);
  return { detail: interval, label: `${title}, next in ${interval}` };
}

/** A card of a course accepts one thing, and its template says which. */
const asked = ({ card }: SessionCard) => card.notetype.templates.find(({ ord }) => ord === card.ord)?.name ?? 'Answer';

/** The stage that this answer leads to, and when the card returns. */
function stageAfter(rating: Rating, { card, preview }: SessionCard): string {
  const { schedule, interval } = preview[rating];
  return `${stageChange(stageOf(card.schedule), stageOf(schedule))}, returns in ${formatInterval(interval)}`;
}

/** A stray tap must not end a lesson. */
const noTap = () => {};

function WritingVerdict({ score: { wrongStrokes, helped } }: { score: WritingScore }) {
  const right = wrongStrokes === 0 && !helped;
  return (
    <Banner
      testID={testIDs.study.verdict}
      symbol={right ? 'checkmark.circle.fill' : 'xmark.circle.fill'}
      color={right ? colors.green : colors.red}
      text={right ? 'Written without a mistake' : wrongStrokes > 0 ? pluralize(wrongStrokes, 'wrong stroke') : 'Not written'}
    />
  );
}

function Verdict({ typed, right }: { typed: string; right: boolean }) {
  return (
    <Banner
      testID={testIDs.study.verdict}
      symbol={right ? 'checkmark.circle.fill' : 'xmark.circle.fill'}
      color={right ? colors.green : colors.red}
      text={right ? `Correct: ${typed}` : `You typed: ${typed}`}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  card: { flex: 1, overflow: 'hidden' },
  actions: { padding: 16, gap: 12 },
  writing: { flex: 1, padding: 16, paddingTop: 24, gap: 16 },
  finished: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, backgroundColor: colors.background },
  finish: { position: 'absolute', left: 16, right: 16, bottom: 32 },
});
