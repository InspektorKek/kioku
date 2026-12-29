import { FieldRow, Group, Screen, TextRow } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

export function LinkForm(props: { error: string | null; onChange: (link: string) => void; onDownload: () => void }) {
  return (
    <Screen>
      <Group footer="The page of a deck on GitHub, or a link that ends in “.apkg”. Kioku can look for new versions of decks from GitHub later.">
        <FieldRow
          kind="link"
          testID={testIDs.importLink.address}
          placeholder="github.com/donkuri/Kaishi"
          autoFocus
          onChange={props.onChange}
          returnKey="go"
          onReturn={props.onDownload}
        />
        {props.error ? <TextRow testID={testIDs.importLink.error}>{props.error}</TextRow> : null}
      </Group>
    </Screen>
  );
}
