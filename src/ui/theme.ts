import { PlatformColor } from 'react-native';

/** System colours: they follow dark mode and Increase Contrast on their own. */
export const colors = {
  background: PlatformColor('systemBackground'),
  /** Behind grouped lists; the launch screen has the same colour. */
  grouped: PlatformColor('systemGroupedBackground'),
  /** The face of the Daruma in its drawing, the same in light and dark. */
  darumaSkin: '#FFF1DC',
  field: PlatformColor('secondarySystemBackground'),
  placeholder: PlatformColor('placeholderText'),
  label: PlatformColor('label'),
  red: PlatformColor('systemRed'),
  orange: PlatformColor('systemOrange'),
  green: PlatformColor('systemGreen'),
  blue: PlatformColor('systemBlue'),
};
