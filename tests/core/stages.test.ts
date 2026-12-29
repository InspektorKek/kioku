import { kanjiCourse } from '@/courses/kanji';
import { createCourseRepository } from '@/data/courseRepository';
import { createDeckRepository } from '@/data/deckRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { createScheduler } from '@/domain/scheduler';
import { stageChange, stageOf } from '@/domain/stages';
import { CardState, Rating } from '@/domain/types';

import { createTestDatabase } from '../support/nodeDatabase';

const NOW = new Date(2026, 5, 15, 12).getTime();
const review = (scheduledDays: number) => stageOf({ state: CardState.Review, scheduledDays });

it('names the stage by the time until the card returns', () => {
  expect(stageOf({ state: CardState.New, scheduledDays: 0 })).toBeNull();
  expect(stageOf({ state: CardState.Learning, scheduledDays: 0 })).toBe('Apprentice');
  expect([1, 6, 7, 29, 30, 119, 120, 364, 365, 900].map(review)).toEqual([
    'Apprentice', 'Apprentice', 'Guru', 'Guru', 'Master', 'Master', 'Enlightened', 'Enlightened', 'Burned', 'Burned',
  ]);
  expect(stageOf({ state: CardState.Relearning, scheduledDays: 40 })).toBe('Apprentice');
});

it('says when an answer moved the card', () => {
  expect(stageChange(null, 'Apprentice')).toBe('Apprentice');
  expect(stageChange('Guru', 'Guru')).toBe('Guru');
  expect(stageChange('Guru', 'Master')).toBe('Guru → Master');
});

it('counts the cards at each stage, moves them up with right answers and back with a wrong one', async () => {
  const db = await createTestDatabase();
  const courses = createCourseRepository(db);
  const study = createStudyRepository(db);
  await courses.install('kanji', kanjiCourse().collection);
  const [{ scopeIds }] = await createDeckRepository(db).tree(NOW);
  const none = { Apprentice: 0, Guru: 0, Master: 0, Enlightened: 0, Burned: 0 };
  expect(await courses.stages(scopeIds)).toEqual(none);

  const { id } = (await study.nextCard(scopeIds, NOW, 1))!;
  let now = NOW;
  const answer = async (rating: Rating) => {
    const { schedule } = (await study.card(id))!;
    now = Math.max(now, schedule.due);
    const next = createScheduler().preview(schedule, now)[rating].schedule;
    await study.answer({ cardId: id, rating, previous: schedule, next, answeredAt: now, duration: 1 });
    return stageOf(next);
  };
  const path: (string | null)[] = [];
  for (let i = 0; i < 9 && path.at(-1) !== 'Burned'; i++) path.push(await answer(Rating.Good));
  expect([...new Set(path)]).toEqual(['Apprentice', 'Guru', 'Master', 'Enlightened', 'Burned']);
  expect(await courses.stages(scopeIds)).toEqual({ ...none, Burned: 1 });
  await answer(Rating.Again);
  expect(await courses.stages(scopeIds)).toEqual({ ...none, Apprentice: 1 });
});
