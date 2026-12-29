import { useEffect, useRef, useState } from 'react';

import { rootNameOf } from '@/domain/deckTree';
import { normalizeDeckLink } from '@/data/deckSource';
import { withFileSource } from '@/data/expoFiles';
import type { ImportSummary } from '@/data/noteRepository';
import { useServices } from '@/services';
import { messageOf } from '@/ui/useSingleFlight';

import { prepareImport, type DeckPreview, type PreparedImport } from './deckImporter';
import { withExpoCollection } from './expoPackage';

export interface ImportChoice {
  keepProgress: boolean;
}

export type ImportState =
  | { step: 'downloading'; progress: number | null }
  | { step: 'reading' }
  | { step: 'preview'; preview: DeckPreview; start: (options: ImportChoice) => void }
  | { step: 'importing'; progress: number }
  | { step: 'done'; summary: ImportSummary; deckId: number | undefined }
  | { step: 'failed'; message: string };

/**
 * The file stays open from preview to the end of the import. Leaving the screen aborts the import,
 * and the importer removes what it had written.
 */
export function useImport({ uri, link }: { uri?: string; link?: string }): ImportState {
  const services = useServices();
  const [state, setState] = useState<ImportState>({ step: 'reading' });
  const abort = useRef<AbortController>(null);

  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    const { signal } = controller;
    const show = (next: ImportState) => {
      if (!signal.aborted) setState(next);
    };
    const confirmed = (prepared: PreparedImport) =>
      new Promise<ImportChoice>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
        show({ step: 'preview', preview: prepared.preview, start: resolve });
      });

    /** From the preview to the result. `source` is where to look for a newer version later. */
    const importFile = (address: string, source?: { link: string; version: string | null }) =>
      withFileSource(address, async (file) => {
        const prepared = await prepareImport(file, { ...services, withCollection: withExpoCollection });
        signal.throwIfAborted();
        const choice = await confirmed(prepared);
        show({ step: 'importing', progress: 0 });
        const summary = await prepared.run(choice, (progress) => show({ step: 'importing', progress }), signal);
        const root = rootNameOf(summary.deck);
        if (source) await services.decks.setSource(root, source.link, source.version);
        const deck = (await services.decks.tree(Date.now())).find((node) => node.name === root);
        show({ step: 'done', summary, deckId: deck?.id });
      });
    const importLink = async (text: string) => {
      show({ step: 'downloading', progress: null });
      const source = normalizeDeckLink(text);
      const { url, version } = await services.downloads.newest(source);
      signal.throwIfAborted();
      const file = await services.downloads.download(url, (progress) => show({ step: 'downloading', progress }), signal);
      try {
        show({ step: 'reading' });
        await importFile(file, { link: source, version });
      } finally {
        services.downloads.discard(file);
      }
    };
    const importChosen = async (address: string) => {
      try {
        await importFile(address);
      } finally {
        services.temporary.discard(address);
      }
    };
    (link ? importLink(link) : importChosen(uri ?? '')).catch((error: unknown) => show({ step: 'failed', message: messageOf(error) }));

    return () => controller.abort();
  }, [uri, link, services]);

  return state;
}
