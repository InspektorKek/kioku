import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { PracticeKind } from '@/data/studyRepository';
import { StudyScreen } from '@/features/study/StudyScreen';
import { useSounds } from '@/features/study/useSounds';
import { useStudySession } from '@/features/study/useStudySession';
import { WriteFromMemory } from '@/features/writing/WriteFromMemory';
import { Practice } from '@/features/writing/WritingScreen';
import { HeaderButton, HeaderMenu } from '@/ui/kit';
import { testIDs } from '@/ui/testIDs';

export default function StudyRoute() {
  const { id, more, practice } = useLocalSearchParams<{ id: string; more?: string; practice?: PracticeKind }>();
  const navigation = useNavigation();
  const router = useRouter();
  const session = useStudySession(Number(id), { beyondLimit: more !== undefined, practice });
  const sounds = useSounds();
  const { current } = session;
  return (
    <>
      <Stack.Screen
        options={{
          title: current ? `${session.remaining} left` : '',
          headerLeft: () => (
            <HeaderButton label="Close" symbol="xmark" testID={testIDs.study.close} onPress={() => router.back()} />
          ),
          headerRight: () => (
            <View style={styles.bar}>
              <HeaderButton
                label="Undo"
                symbol="arrow.uturn.backward"
                testID={testIDs.study.undo} grouped
                disabled={!session.canUndo}
                onPress={() => void session.undo()}
              />
              {current ? (
                <HeaderButton
                  label={session.flagged ? 'Remove Flag' : 'Flag Card'}
                  symbol={session.flagged ? 'flag.fill' : 'flag'}
                  testID={testIDs.study.flag} grouped
                  onPress={() => void session.toggleFlag()}
                />
              ) : null}
              {current ? (
                <HeaderMenu
                  label="Card Actions"
                  symbol="ellipsis"
                  testID={testIDs.study.menu} grouped
                  items={[{ title: 'Suspend Card', symbol: 'pause', testID: testIDs.study.suspend, onPress: () => void session.suspend() }]}
                />
              ) : null}
            </View>
          ),
        }}
      />
      <StudyScreen
        session={session}
        sounds={sounds}
        onWrite={(signs) => {
          // A second tap can arrive while the first one opens the screen.
          if (navigation.isFocused()) router.push({ pathname: '/writing', params: { text: signs.join('') } });
        }}
        renderWriting={(sign, onDone) => <Practice key={sign} sign={sign} onDone={onDone} />}
        renderTask={(task, onDone) => <WriteFromMemory task={task} onDone={onDone} />}
        onFinish={() => router.back()}
      />
    </>
  );
}

const styles = StyleSheet.create({ bar: { flexDirection: 'row' } });
