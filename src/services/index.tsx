import { createContext, use, type ReactNode } from 'react';

import type { Database } from '@/data/database';
import { createCourseRepository } from '@/data/courseRepository';
import { removeLostMedia } from '@/data/cleanMedia';
import { createDeckRepository } from '@/data/deckRepository';
import { openAppDatabase } from '@/data/expoDatabase';
import { expoMediaStore } from '@/data/expoMediaStore';
import { createNoteRepository } from '@/data/noteRepository';
import { createSettingsRepository } from '@/data/settingsRepository';
import { createStatsRepository } from '@/data/statsRepository';
import { createStudyRepository } from '@/data/studyRepository';
import { createSyncStateRepository } from '@/data/syncStateRepository';

import { deckDownloads } from './deckDownloads';
import { createDrawings } from './drawings';
import { createBackup } from './expoBackup';
import { expoCourseData } from './expoCourseData';
import { createCloud, hasCloud } from './expoCloud';
import { expoDrawingCache } from './expoDrawings';
import { expoNotifier } from './expoNotifier';
import { expoPhotos } from './expoPhotos';
import { temporaryFiles } from './expoTemporary';
import { showInWidget } from './expoWidget';
import { createReminders } from './reminders';
import { createSync } from './sync';
import { createWidgetFeed } from './widget';

/** The composition root: the only place that knows which implementation stands behind a port. */
function createServices(db: Database) {
  const decks = createDeckRepository(db);
  const stats = createStatsRepository(db);
  const settings = createSettingsRepository(db);
  return {
    decks,
    stats,
    settings,
    notes: createNoteRepository(db),
    courses: createCourseRepository(db),
    study: createStudyRepository(db),
    media: expoMediaStore,
    photos: expoPhotos,
    drawings: createDrawings(expoDrawingCache),
    courseData: expoCourseData,
    downloads: deckDownloads,
    temporary: temporaryFiles,
    reminders: createReminders({ decks, stats, settings, notifier: expoNotifier }),
    widget: createWidgetFeed({ decks, stats, show: showInWidget }),
    backup: createBackup(db, expoMediaStore),
    /** Null where the platform has no iCloud. */
    sync: hasCloud
      ? createSync({ db, state: createSyncStateRepository(db), media: expoMediaStore, cloud: createCloud(expoMediaStore) })
      : null,
  };
}

export type Services = ReturnType<typeof createServices>;

export async function openServices(): Promise<Services> {
  // Before the first screen, so that nothing can be in use yet. Only space is lost when it fails.
  const failed = (error: unknown) => console.warn('Could not clean up', error);
  // Before the database: an upgrade takes time, and another app can send a file meanwhile.
  await temporaryFiles.clear().catch(failed);
  const db = await openAppDatabase();
  await removeLostMedia({ db, state: createSyncStateRepository(db), media: expoMediaStore }).catch(failed);
  return createServices(db);
}

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ services, children }: { services: Services; children: ReactNode }) {
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

export function useServices(): Services {
  const services = use(ServicesContext);
  if (!services) throw new Error('useServices needs ServicesProvider above it.');
  return services;
}
