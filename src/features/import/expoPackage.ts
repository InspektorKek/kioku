import { withExpoDatabase } from '@/data/expoFiles';

import type { WithCollection } from './deckImporter';

export const withExpoCollection: WithCollection = (bytes, task) => withExpoDatabase(bytes, task);
