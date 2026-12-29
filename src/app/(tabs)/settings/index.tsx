import * as DocumentPicker from 'expo-document-picker';

import { SettingsScreen } from '@/features/settings/SettingsScreen';

async function chooseBackup() {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  return result.canceled ? null : result.assets[0].uri;
}

export default function SettingsRoute() {
  return <SettingsScreen chooseBackup={chooseBackup} />;
}
