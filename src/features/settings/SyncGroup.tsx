import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { formatInterval } from '@/domain/format';
import { useServices, type Services } from '@/services';
import { ActionRow, Group, ProgressRow, TextRow, ToggleRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { refreshQueries, useFocusedQuery } from '@/ui/useFocusedQuery';
import { useSingleFlight } from '@/ui/useSingleFlight';

/** Shows nothing where the platform has no iCloud. */
export function SyncGroup() {
  const { sync } = useServices();
  return sync ? <SyncRows sync={sync} /> : null;
}

function SyncRows({ sync }: { sync: NonNullable<Services['sync']> }) {
  const { data, reload } = useFocusedQuery(
    useCallback(async () => ({ status: await sync.status(), now: Date.now() }), [sync]),
  );
  const { run, busy } = useSingleFlight('Sync Problem');
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((count) => count + 1), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (!data) return null;
  const { enabled, finishedAt, problem } = data.status;

  const exchange = async () => {
    if (await sync.run(Date.now())) refreshQueries();
    await reload();
  };
  // Not in the single flight: turning it off must work during a long sync.
  const toggle = async (next: boolean) => {
    if (next && !(await sync.isAvailable())) {
      // The switch has already moved on screen; loading again moves it back.
      await reload();
      Alert.alert('iCloud Is Off', 'Sign in to iCloud and turn on iCloud Drive for Kioku in the Settings app.');
      return;
    }
    await sync.setEnabled(next);
    await reload();
    if (next) void run(exchange);
  };
  return (
    <Group
      title="iCloud"
      footer="Keeps cards, progress, images and sounds the same on your devices. Settings stay on each device.">
      <ToggleRow testID={testIDs.settings.sync} label="Sync with iCloud" value={enabled} onChange={(next) => void toggle(next)} />
      {enabled ? (
        <TextRow testID={testIDs.settings.syncStatus}>{problem ?? describe(finishedAt)}</TextRow>
      ) : null}
      {enabled && busy ? <ProgressRow label="Syncing…" value={null} /> : null}
      {enabled && !busy ? (
        <ActionRow testID={testIDs.settings.syncNow} title="Sync Now" symbol="arrow.triangle.2.circlepath" onPress={() => void run(exchange)} />
      ) : null}
    </Group>
  );
}

function describe(finishedAt: number | null): string {
  if (finishedAt === null) return 'Not synced yet.';
  const age = Date.now() - finishedAt;
  return age < 60_000 ? 'Synced just now.' : `Synced ${formatInterval(age)} ago.`;
}
