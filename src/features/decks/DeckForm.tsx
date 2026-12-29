import { useServices } from '@/services';
import { FieldRow, Group, Screen, TextRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';
import { messageOf } from '@/ui/useSingleFlight';

/** Creates a deck, or renames `id` when it is given. Returns a message to show, or null on success. */
export function useSaveDeck(id: number | undefined) {
  const { decks } = useServices();
  return async (name: string): Promise<string | null> => {
    try {
      if (id === undefined) await decks.create(name.trim());
      else await decks.rename(id, name.trim());
      return null;
    } catch (error) {
      return messageOf(error);
    }
  };
}

export function DeckForm(props: { initial?: string; error: string | null; onChange: (name: string) => void; onSave: () => void }) {
  return (
    <Screen>
      <Group>
        <FieldRow
          kind="name"
          testID={testIDs.deckForm.name}
          placeholder="Deck name"
          initial={props.initial}
          autoFocus
          onChange={props.onChange}
          returnKey="done"
          onReturn={props.onSave}
        />
        {props.error ? <TextRow testID={testIDs.deckForm.error}>{props.error}</TextRow> : null}
      </Group>
    </Screen>
  );
}
