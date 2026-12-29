import { useCallback } from 'react';

import type { DeckNode } from '@/domain/deckTree';
import { formatDuration, pluralize } from '@/domain/format';
import { startOfStudyDay } from '@/domain/studyDay';
import { useServices } from '@/services';
import { BarChart, EmptyState, Group, ProgressRow, Screen, ValueRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useFocusedQuery } from '@/ui/useFocusedQuery';

export function StatsScreen() {
  const { stats, decks } = useServices();
  const { data } = useFocusedQuery(
    useCallback(async () => {
      const now = Date.now();
      const [overview, tree] = await Promise.all([stats.overview(now), decks.tree(now)]);
      return { now, ...overview, courses: tree.filter((deck) => deck.course) };
    }, [stats, decks]),
  );
  if (!data) return null;
  const { now, today, history, forecast, cards } = data;
  if (Object.values(cards).every((count) => count === 0)) {
    return <EmptyState title="No Statistics Yet" symbol="chart.bar" message="Import a deck and study a few cards." />;
  }
  const reviewed = history.reduce((sum, count) => sum + count, 0);
  const upcoming = forecast.reduce((sum, count) => sum + count, 0);
  return (
    <Screen testID={testIDs.stats.screen}>
      <Group title="Today">
        <ValueRow label="Reviews" value={String(today.reviews)} testID={testIDs.stats.reviews} />
        <ValueRow label="Time" value={today.reviews === 0 ? '0 min' : formatDuration(today.duration)} />
        <ValueRow label="Streak" value={pluralize(data.streak, 'day')} />
      </Group>
      <Group title="Memory" footer="The share of learned cards you remembered in the last 30 days.">
        <ValueRow
          label="Remembered"
          value={data.retention === null ? 'Not enough data' : `${Math.round(data.retention * 100)}%`}
        />
      </Group>
      {data.courses.length > 0 ? (
        <Group title="Courses">
          {data.courses.map((course) => (
            <ProgressRow
              key={course.id}
              testID={testIDs.stats.course(course.name)}
              label={`${course.title}: ${course.known} of ${course.total} known, ${levelOf(course)}`}
              value={course.known / course.total}
            />
          ))}
        </Group>
      ) : null}
      <Group title={`Last ${history.length} days: ${pluralize(reviewed, 'review')}`}>
        <BarChart
          testID={testIDs.stats.history}
          label={`Reviews per day, ${reviewed} in ${history.length} days`}
          bars={history.map((y, i) => ({ x: dayLabel(now, i - history.length + 1), y }))}
        />
      </Group>
      <Group title={`Next ${forecast.length} days: ${pluralize(upcoming, 'card')} due`}>
        <BarChart
          testID={testIDs.stats.forecast}
          label={`Cards due per day, ${upcoming} in ${forecast.length} days`}
          bars={forecast.map((y, i) => ({ x: dayLabel(now, i), y }))}
        />
      </Group>
      <Group title="Cards" footer="A mature card has an interval of 21 days or more.">
        <ValueRow label="New" value={String(cards.new)} />
        <ValueRow label="Learning" value={String(cards.learning)} />
        <ValueRow label="Young" value={String(cards.young)} />
        <ValueRow label="Mature" value={String(cards.mature)} />
        <ValueRow label="Suspended" value={String(cards.suspended)} />
      </Group>
    </Screen>
  );
}

const levelOf = ({ children }: DeckNode) =>
  `level ${children.filter((level) => !level.locked).length} of ${children.length}`;

/** Day of the month: short enough for 14 bars and unique within either chart. */
function dayLabel(now: number, offset: number): string {
  return String(new Date(startOfStudyDay(now, offset)).getDate());
}
