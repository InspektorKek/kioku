import { kanaCourse } from '@/courses/kana';
import { kanjiCourse } from '@/courses/kanji';
import { wanikaniCourse } from '@/courses/wanikani';
import type { CourseContent } from '@/courses/course';
import type { CourseId } from '@/domain/courses';
import { useServices } from '@/services';
import { useSingleFlight } from '@/ui/useSingleFlight';

const CONTENT: Record<CourseId, () => CourseContent> = { kana: kanaCourse, kanji: kanjiCourse, wanikani: wanikaniCourse };

export function useAddCourse(onAdded: (deckId: number) => void) {
  const { courses } = useServices();
  const { run, busy } = useSingleFlight('Could Not Add the Course');
  const add = (id: CourseId) =>
    void run(async () => {
      onAdded(await courses.install(id, CONTENT[id]().collection));
    });
  return { add, busy };
}
