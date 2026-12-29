import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { wanikaniCourse } from '@/courses/wanikani';
import type { CourseContent } from '@/courses/course';
import type { CourseId } from '@/domain/courses';
import { useServices } from '@/services';
import { useSingleFlight } from '@/ui/useSingleFlight';

export function useAddCourse(onAdded: (deckId: number) => void) {
  const { courses, courseData } = useServices();
  const { run, busy } = useSingleFlight('Could Not Add the Course');
  /** WaniKani reads its data from an asset of the app, the other courses carry theirs in the bundle. */
  const content: Record<CourseId, () => CourseContent | Promise<CourseContent>> = {
    kana: kanaCourse,
    kanji: kanjiCourse,
    wanikani: async () => wanikaniCourse(await courseData.wanikani()),
  };
  const add = (id: CourseId) =>
    void run(async () => {
      onAdded(await courses.install(id, (await content[id]()).collection));
    });
  return { add, busy };
}
