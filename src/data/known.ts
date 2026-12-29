import { COURSES } from '@/domain/courses';
import { CardState } from '@/domain/types';

/** SQL condition: the card `c` in the deck `d` is known. */
export const IS_KNOWN = `(c.state = ${CardState.Review} AND c.scheduled_days >= CASE d.course ${COURSES.map(
  (course) => `WHEN '${course.id}' THEN ${course.knownDays}`,
).join(' ')} ELSE 1 END)`;
