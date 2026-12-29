import { useCallback, useEffect, useRef, useState } from 'react';

import { acceptedAnswers, asksToType, japaneseWord, readingsOf, spokenText } from '@/anki/answers';
import { writingTask, type WritingTask } from '@/anki/writingTask';
import { renderCard, type RenderedCard } from '@/anki/render';
import { courseSpeech } from '@/courses/courseSpeech';
import { wordSound } from '@/data/wordSounds';
import { kanaPicture } from '@/data/kanaPictures';
import { writableSigns } from '@/data/strokes';
import { withKanaPicture } from '@/courses/kanaPictures';
import { cardKanjiPicture, showsDrawing, withDrawing, withKanjiPicture } from '@/courses/kanjiPictures';
import { mnemonicKey, showsMnemonic, withMnemonic, type WanikaniMnemonic } from '@/courses/wanikani';
import { newSignOf } from '@/courses/newSign';
import type { PracticeKind, StudyCard } from '@/data/studyRepository';
import { dueToday, findDeck } from '@/domain/deckTree';
import { createScheduler } from '@/domain/scheduler';
import { endOfStudyDay } from '@/domain/studyDay';
import { CardState, Rating } from '@/domain/types';
import { ratingFor, type WritingScore } from '@/domain/writingScore';
import { useServices } from '@/services';
import { mnemonicOf } from '@/services/courseData';
import { useSingleFlight } from '@/ui/useSingleFlight';

type Preview = ReturnType<ReturnType<typeof createScheduler>['preview']>;

export interface Pronunciation {
  /** Bundled, said by a native speaker. */
  recording?: number;
  /** Japanese for a voice of the system, when there is no recording. */
  text: string;
}

export interface SessionCard {
  card: StudyCard;
  rendered: RenderedCard;
  /** Fixed when the card appears, so the interval on a button is the interval you get. */
  preview: Preview;
  /** For a card that stayed open so long that `preview` is out of date. */
  previewAt: (now: number) => Preview;
  /** How the card's word sounds when the card itself has no audio that plays. */
  speech: Pronunciation;
  /** Kana and kanji of the card's word that can be practised. */
  signs: string[];
  /** Answers that count as right when typed. Empty: this card is not typed. */
  accepted: string[];
  /** Only the reading counts, and it is typed in kana. */
  asksReading: boolean;
  /** The signs to write from memory instead of looking at the front. */
  task: WritingTask | null;
  /** A new card of a course: it is shown with its answer first, then asked. */
  isLesson: boolean;
  /** The sign that this lesson lets you write: the course shows it for the first time. */
  newSign: string | undefined;
  shownAt: number;
}

/** A new card of a course is shown with its answer, then its sign is written, then it is asked. */
type LessonStep = 'meet' | 'write' | 'ask';

interface Session {
  remaining: number;
  current: SessionCard | null;
  autoplay: boolean;
}

const isKanaLesson = (card: StudyCard) => card.isCourse && card.notetype.fields[0] === 'Kana';

/** What to say when no sound of the card plays. A deck with its own words for a voice has decided that already. */
function speechOf(card: StudyCard, { front, back }: RenderedCard, withVoice: boolean): Pronunciation {
  if (card.isCourse) {
    const text = courseSpeech(card);
    return { recording: wordSound(card.fields[0], text), text: withVoice ? text : '' };
  }
  const isDecided = front.spoken.length + back.spoken.length > 0;
  return { text: withVoice && !isDecided ? spokenText(card.notetype, card.fields) : '' };
}

/**
 * Without a `drawing` a kanji of the kanji course has its picture of emoji; the WaniKani course brings its own
 * illustrations: the drawing of a kanji from sonnakanji.com, the illustration of a radical from the app itself.
 */
function render(card: StudyCard, drawing: string | null, mnemonic: WanikaniMnemonic | null): RenderedCard {
  const rendered = renderCard(card.notetype, card.fields, card.ord, { tags: card.tags, deck: card.deck, notetype: card.notetype.name });
  if (!card.isCourse) return rendered;
  if (mnemonic) return { ...rendered, back: { ...rendered.back, html: withMnemonic(rendered.back.html, mnemonic) } };
  if (drawing) return { ...rendered, back: { ...rendered.back, html: withDrawing(rendered.back.html, drawing) } };
  const [sign, meaning] = card.fields;
  // Only the kanji course has emoji pictures: a WaniKani card shows WaniKani's own illustration, if it has one.
  const picture = cardKanjiPicture(card.notetype, card.fields, card.ord);
  if (picture) return { ...rendered, back: { ...rendered.back, html: withKanjiPicture(rendered.back.html, picture, meaning) } };
  if (!isKanaLesson(card)) return rendered;
  return { ...rendered, back: { ...rendered.back, html: withKanaPicture(rendered.back.html, sign, kanaPicture(sign)) } };
}

/** Longer pauses are breaks, not thinking, and would distort the time estimate. */
const MAX_ANSWER_TIME = 60_000;
const PREVIEW_LIFE = 5 * 60_000;

/** A step that just appeared does not take the second tap of a double tap on the button before it. */
const SETTLE = 400;

interface Options {
  /** The user asked for new cards, whatever is left of the daily limit. */
  beyondLimit: boolean;
  /** Goes once through these cards and leaves their schedule alone. */
  practice?: PracticeKind;
}

/** How to take back something the user did. Returns the card to show again. */
interface Undo {
  isAnswer: boolean;
  revert: () => Promise<number | null>;
}

export function useStudySession(deckId: number, { beyondLimit, practice }: Options) {
  const { decks, study, settings, drawings } = useServices();
  const [session, setSession] = useState<Session>();
  const [revealed, setRevealed] = useState(false);
  const [step, setStep] = useState<LessonStep>('meet');
  const [answered, setAnswered] = useState(0);
  const { run } = useSingleFlight('Could Not Continue');
  const steppedAt = useRef(0);
  /** The cards left to practise. */
  const queue = useRef<number[]>(null);
  const undos = useRef<Undo[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  /** Kept with its card, like a typed answer. */
  const [flag, setFlag] = useState<{ card: SessionCard; on: boolean }>();
  /** Kept with its card too. */
  const [written, setWritten] = useState<{ card: SessionCard; score: WritingScore }>();
  /** A tap can arrive after an answer is saved and before the next card is drawn. */
  const lastHandled = useRef<SessionCard>(null);

  /** Shows `cardId`, or the next card in the queue. */
  const advance = useCallback(
    async (cardId?: number) => {
      const now = Date.now();
      const [tree, options] = await Promise.all([decks.tree(now), settings.load()]);
      const found = findDeck(tree, deckId);
      if (!found) throw new Error('This deck no longer exists.');
      const deck = beyondLimit ? { ...found, new: found.unseen } : found;
      const next = async () => {
        if (!practice) return cardId === undefined ? study.nextCard(deck.scopeIds, now, deck.new) : study.card(cardId);
        queue.current ??= await study.practice(deck.scopeIds, practice, now);
        for (; queue.current.length > 0; queue.current = queue.current.slice(1)) {
          const waiting = await study.card(queue.current[0]);
          // A sync may have deleted it in between.
          if (waiting) return waiting;
        }
        return null;
      };
      const card = await next();
      // The drawing of a kanji may take a moment; the illustration of a radical is part of the app.
      const drawing = card && showsDrawing(card) ? await drawings.of(card.fields[0]) : null;
      const mnemonic = card && showsMnemonic(card) ? await mnemonicOf(mnemonicKey(card)).catch(() => null) : null;
      const rendered = card && render(card, drawing, mnemonic ?? null);
      const scheduler = createScheduler(options.desiredRetention);
      // A deck that has a field to type asks for it whatever the setting says, as Anki does.
      const accepted =
        card && (options.typeAnswers || asksToType(card.notetype, card.ord)) ? acceptedAnswers(card.notetype, card.fields, card.ord) : [];
      // The kana course asks for the sound of a sign, and that can only be typed in romaji.
      const inKana = options.typeAnswers && options.typeReadings && !(card && isKanaLesson(card));
      const readings = inKana ? readingsOf(accepted) : [];
      const signs = card ? writableSigns(japaneseWord(card.fields)) : [];
      const previewAt = (time: number) => scheduler.preview(card!.schedule, time);
      setSession({
        remaining: queue.current?.length ?? dueToday(deck),
        autoplay: options.autoplayAudio,
        current: card && rendered && {
          card,
          rendered,
          speech: speechOf(card, rendered, options.speakWords),
          signs,
          accepted: readings.length > 0 ? readings : accepted,
          asksReading: readings.length > 0,
          // Every other time, so that reading the word is still practised. Nobody can write what was never shown.
          task:
            options.writeSigns && card.schedule.state !== CardState.New && card.schedule.reps % 2 === 1
              ? writingTask(card.notetype, card.fields, card.ord, writableSigns)
              : null,
          isLesson: card.isCourse && card.schedule.state === CardState.New,
          newSign: signs.find((sign) => sign === newSignOf(card)),
          preview: previewAt(now),
          previewAt,
          // A drawing may have taken a moment.
          shownAt: Date.now(),
        },
      });
      setRevealed(false);
      setStep('meet');
      steppedAt.current = Date.now();
    },
    [decks, study, settings, drawings, deckId, beyondLimit, practice],
  );

  useEffect(() => {
    void run(() => advance());
  }, [run, advance]);

  const current = session?.current ?? null;
  const flagged = current !== null && (flag?.card === current ? flag.on : current.card.flagged);
  const did = (undo: Undo) => {
    undos.current.push(undo);
    setCanUndo(true);
  };
  /** Takes the card out of this session, in a way that Undo brings back. */
  const setAside = (action: (id: number) => Promise<void>, revert: (id: number) => Promise<void>) =>
    run(async () => {
      if (!current || lastHandled.current === current) return;
      const { id } = current.card;
      const before = queue.current;
      await action(id);
      lastHandled.current = current;
      queue.current = before?.filter((other) => other !== id) ?? null;
      did({
        isAnswer: false,
        revert: async () => {
          await revert(id);
          queue.current = before;
          return id;
        },
      });
      await advance();
    });

  const score = written?.card === current ? written?.score : undefined;
  const rating = score && ratingFor(score);
  const lesson: LessonStep = current?.isLesson ? step : 'ask';
  return {
    loading: session === undefined,
    current,
    revealed,
    teaching: lesson === 'meet',
    /** The sign to write now, between its lesson and its question. */
    writing: lesson === 'write' ? current!.newSign : undefined,
    /** The signs to write from memory now. */
    task: revealed ? null : (current?.task ?? null),
    /** How the writing went, and what it suggests. Practice knows only two ratings. */
    score,
    suggested: practice !== undefined && rating === Rating.Hard ? Rating.Again : rating,
    finishWriting: (result: WritingScore) => {
      if (!current || revealed || Date.now() - steppedAt.current < SETTLE) return;
      steppedAt.current = Date.now();
      setWritten({ card: current, score: result });
      setRevealed(true);
    },
    /** The answer may be seen and heard. */
    open: revealed || lesson !== 'ask',
    continueLesson: () => {
      if (Date.now() - steppedAt.current < SETTLE) return;
      steppedAt.current = Date.now();
      setStep(lesson === 'meet' && current?.newSign ? 'write' : 'ask');
    },
    autoplay: session?.autoplay ?? false,
    remaining: session?.remaining ?? 0,
    answered,
    practicing: practice !== undefined,
    flagged,
    canUndo,
    reveal: () => {
      if (Date.now() - steppedAt.current < SETTLE) return;
      steppedAt.current = Date.now();
      setRevealed(true);
    },
    answer: (rating: Rating) =>
      run(async () => {
        if (!current || lastHandled.current === current || Date.now() - steppedAt.current < SETTLE) return;
        const { id, schedule } = current.card;
        const before = queue.current;
        const answeredAt = Date.now();
        if (before) {
          const rest = before.slice(1);
          queue.current = rating === Rating.Again ? [...rest, id] : rest;
        } else {
          await study.answer({
            cardId: id,
            rating,
            previous: schedule,
            next: (answeredAt - current.shownAt > PREVIEW_LIFE ? current.previewAt(answeredAt) : current.preview)[rating].schedule,
            answeredAt,
            duration: Math.min(answeredAt - current.shownAt, MAX_ANSWER_TIME),
          });
        }
        lastHandled.current = current;
        did({
          isAnswer: true,
          revert: async () => {
            if (!before) return (await study.undo(id, answeredAt)) ? id : null;
            queue.current = before;
            return id;
          },
        });
        setAnswered((count) => count + 1);
        await advance();
      }),
    undo: () =>
      run(async () => {
        const last = undos.current.at(-1);
        if (!last) return;
        const cardId = await last.revert();
        undos.current.pop();
        setCanUndo(undos.current.length > 0);
        if (last.isAnswer) setAnswered((count) => count - 1);
        await advance(cardId ?? undefined);
      }),
    suspend: () => setAside((id) => study.setSuspended(id, true), (id) => study.setSuspended(id, false)),
    /** Not today: the card returns when the next study day starts. */
    bury: () => setAside((id) => study.bury(id, endOfStudyDay(Date.now())), (id) => study.bury(id, 0)),
    toggleFlag: () =>
      run(async () => {
        if (!current) return;
        await study.setFlagged(current.card.id, !flagged);
        setFlag({ card: current, on: !flagged });
      }),
  };
}
