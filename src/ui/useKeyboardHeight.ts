import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Height that the keyboard takes from the bottom of the screen, 0 while it is hidden. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', (event) => setHeight(event.endCoordinates.height)),
      Keyboard.addListener('keyboardWillHide', () => setHeight(0)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return height;
}
