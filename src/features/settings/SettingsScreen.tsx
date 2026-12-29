import { useCallback } from 'react';
import { Alert, Linking } from 'react-native';

import type { Settings } from '@/data/settingsRepository';
import { useServices } from '@/services';
import { ActionRow, Group, MenuRow, ProgressRow, Screen, StepperRow, TextRow, TimeRow, ToggleRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { useFocusedQuery } from '@/ui/useFocusedQuery';
import { messageOf, useSingleFlight } from '@/ui/useSingleFlight';

import { SyncGroup } from './SyncGroup';

const TYPING = {
  off: { title: 'Off', change: { typeAnswers: false } },
  any: { title: 'Any Answer', change: { typeAnswers: true, typeReadings: false } },
  reading: { title: 'Reading in Kana', change: { typeAnswers: true, typeReadings: true } },
};

/** `chooseBackup` returns the file's address, or null when the user cancels. */
export function SettingsScreen({ chooseBackup }: { chooseBackup: () => Promise<string | null> }) {
  const { settings, reminders, backup, sync } = useServices();
  const { data, reload } = useFocusedQuery(useCallback(() => settings.load(), [settings]));
  const { run: runBackup, busy } = useSingleFlight('Backup Problem');
  if (!data) return null;

  // No single flight here: a second quick change must not be lost. The repository saves them in order.
  const attempt = (action: () => Promise<void>) =>
    void action().catch((error: unknown) => Alert.alert('Could Not Save', messageOf(error)));
  const store = async (change: Partial<Settings>) => {
    await settings.save(change);
    await reload();
  };
  const save = (change: Partial<Settings>) => attempt(() => store(change));
  const saveReminder = (change: Partial<Settings>) =>
    attempt(async () => {
      if (change.reminderEnabled && !(await reminders.requestPermission())) {
        // The switch has already moved on screen; loading again moves it back.
        await reload();
        askForNotifications();
        return;
      }
      await store(change);
      await reminders.sync(Date.now());
    });
  const restore = () =>
    void runBackup(async () => {
      const uri = await chooseBackup();
      const isSynced = (await sync?.status())?.enabled ?? false;
      if (!uri || !(await confirmRestore(isSynced))) return;
      await backup.restore(uri, isSynced);
      // The backup may come from another device, where notifications were allowed.
      const { reminderEnabled } = await settings.load();
      if (reminderEnabled && !(await reminders.requestPermission())) await settings.save({ reminderEnabled: false });
      await reload();
      Alert.alert('Backup Restored');
      attempt(() => reminders.sync(Date.now()));
    });

  return (
    <Screen testID={testIDs.settings.screen}>
      <Group title="Reminders" footer="Once a day, with the number of cards. No reminder comes when nothing is due.">
        <ToggleRow
          testID={testIDs.settings.reminder}
          label="Daily Reminder"
          value={data.reminderEnabled}
          onChange={(reminderEnabled) => saveReminder({ reminderEnabled })}
        />
        {data.reminderEnabled ? (
          <TimeRow
            testID={testIDs.settings.reminderTime}
            label="Time"
            value={data.reminderTime}
            onChange={(reminderTime) => saveReminder({ reminderTime })}
          />
        ) : null}
      </Group>
      <Group
        title="Study"
        footer="Tap a card to see its answer, then swipe right for Good or left for Again. Any Answer accepts a meaning or a reading, Reading in Kana only the reading. Write Signs from Memory asks you every other time to draw a word you have already seen. The Kana, Kanji and WaniKani courses always ask you to type, and rate the answer themselves.">
        <MenuRow
          opens="choices"
          testID={testIDs.settings.typeAnswers}
          title="Type Answers"
          value={TYPING[data.typeAnswers ? (data.typeReadings ? 'reading' : 'any') : 'off'].title}
          items={Object.entries(TYPING).map(([choice, { title, change }]) => ({
            title,
            testID: testIDs.settings.typeAnswersChoice(choice),
            onPress: () => save(change),
          }))}
        />
        <ToggleRow
          testID={testIDs.settings.writeSigns}
          label="Write Signs from Memory"
          value={data.writeSigns}
          onChange={(writeSigns) => save({ writeSigns })}
        />
        <ToggleRow
          testID={testIDs.settings.autoplay}
          label="Play Audio Automatically"
          value={data.autoplayAudio}
          onChange={(autoplayAudio) => save({ autoplayAudio })}
        />
        <ToggleRow
          testID={testIDs.settings.speak}
          label="Speak Cards Without Audio"
          value={data.speakWords}
          onChange={(speakWords) => save({ speakWords })}
        />
      </Group>
      <Group
        title="Scheduling"
        footer="How many cards you want to remember when they return. Higher means more reviews every day; 90% suits most people.">
        <StepperRow
          testID={testIDs.settings.retention}
          label={`Target memory: ${Math.round(data.desiredRetention * 100)}%`}
          value={Math.round(data.desiredRetention * 100)}
          min={80}
          max={97}
          step={1}
          onChange={(percent) => save({ desiredRetention: percent / 100 })}
        />
      </Group>
      <SyncGroup />
      <Group title="Backup" footer="One file with your cards, progress, images and sounds.">
        <ActionRow
          testID={testIDs.settings.backUp}
          title="Back Up…"
          symbol="square.and.arrow.up"
          onPress={() => void runBackup(() => backup.share(new Date()))}
        />
        {busy ? <ProgressRow label="Working…" value={null} /> : null}
        <ActionRow testID={testIDs.settings.restore} title="Restore…" symbol="arrow.counterclockwise" onPress={restore} />
      </Group>
      <Group title="About">
        <TextRow>Reviews are scheduled with FSRS (ts-fsrs, MIT licence). Kioku is not affiliated with Anki.</TextRow>
        <TextRow>Stroke order: KanjiVG © Ulrich Apel, kanjivg.tagaini.net, CC BY-SA 3.0, made smaller for this app.</TextRow>
        <TextRow>Kanji drawings belong to SonnaKanji and are loaded from sonnakanji.com when you open a card. Offline, emoji take their place.</TextRow>
        <TextRow>Words of the Kanji course: recordings by Tofugu and WaniKani, tofugu.com, wanikani.com, CC BY-SA 4.0, made equally loud and shorter for this app.</TextRow>
        <TextRow>WaniKani course: radicals, kanji, words, readings, stories, illustrations and sentences from WaniKani by Tofugu, wanikani.com, collected in github.com/naqerl/wanikani-data.</TextRow>
        <TextRow>Kana pictures: Japanese Kana Mnemonic Chart by B. Domangue, illustrations by LeafPiece, commons.wikimedia.org, CC BY-SA 4.0, cut out and coloured for this app.</TextRow>
      </Group>
    </Screen>
  );
}

function askForNotifications() {
  Alert.alert('Notifications Are Off', 'Allow notifications for Kioku in Settings to get reminders.', [
    { text: 'Not Now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => void Linking.openSettings() },
  ]);
}

const confirmRestore = (isSynced: boolean) =>
  new Promise<boolean>((resolve) =>
    Alert.alert('Replace Everything?', `The backup replaces all decks and progress ${isSynced ? 'here, and its progress goes to your other devices through iCloud' : 'in the app'}. It cannot be undone.`, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Replace', style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
