import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { wanikaniCourse } from '@/courses/wanikani';
import type { CourseContent } from '@/courses/course';
import type { CourseId } from '@/domain/courses';
import { useServices } from '@/services';
import { wanikaniData } from '@/services/courseData';
import { useSingleFlight } from '@/ui/useSingleFlight';

/** WaniKani reads its data from an asset of the app, the other courses carry theirs in the bundle. */
const CONTENT: Record<CourseId, () => CourseContent | Promise<CourseContent>> = {
  kana: kanaCourse,
  kanji: kanjiCourse,
  wanikani: async () => wanikaniCourse(await wanikaniData()),
};

export function useAddCourse(onAdded: (deckId: number) => void) {
  const { courses } = useServices();
  const { run, busy } = useSingleFlight('Could Not Add the Course');
  const add = (id: CourseId) =>
    void run(async () => {
      onAdded(await courses.install(id, (await CONTENT[id]()).collection));
    });
  return { add, busy };
}
