import { requireOptionalNativeModule } from 'expo';

import type { WidgetDay } from './widget';

/** From modules/due-widget; missing on Android. */
const bridge = requireOptionalNativeModule<{ show(days: string): void }>('DueWidgetBridge');

export const showInWidget = (days: readonly WidgetDay[]): void => bridge?.show(JSON.stringify(days));
