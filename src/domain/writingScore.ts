import { Rating } from './types';

export interface WritingScore {
  wrongStrokes: number;
  /** The pad had to show a stroke, or the user gave up. */
  helped: boolean;
}

/** Needing help means it was forgotten. A slip that the user corrects alone means it was hard. */
export function ratingFor({ wrongStrokes, helped }: WritingScore): Rating {
  if (helped) return Rating.Again;
  return wrongStrokes > 0 ? Rating.Hard : Rating.Good;
}
