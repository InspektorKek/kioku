import { tagChoices } from '@/domain/tags';

it('offers parent tags, and only the top ones of a large deck', () => {
  expect(tagChoices(['JLPT::N5', 'animal', 'JLPT::N10'], 9)).toEqual({ choices: ['animal', 'JLPT', 'JLPT::N5', 'JLPT::N10'], isComplete: true });
  const many = Array.from({ length: 5000 }, (_, i) => `Deck::Lesson${i}`);
  expect(tagChoices(['a', ...many], 100)).toEqual({ choices: ['a', 'Deck'], isComplete: false });
  expect(tagChoices(many.map((tag) => tag.replace('::', '')), 100).choices).toHaveLength(100);
});
