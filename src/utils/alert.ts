import { Alert as NativeAlert, AlertButton, AlertOptions, Platform } from 'react-native';

/** React Native's Alert does nothing on the web, where messages would be lost. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions) {
    if (Platform.OS !== 'web') {
      NativeAlert.alert(title, message, buttons, options);
      return;
    }
    const text = [title, message].filter(Boolean).join('\n\n');
    const cancel = buttons?.find((button) => button.style === 'cancel');
    const action = buttons?.find((button) => button.style !== 'cancel');
    if (cancel && action) {
      (window.confirm(text) ? action : cancel).onPress?.();
    } else {
      window.alert(text);
      (action ?? cancel)?.onPress?.();
    }
  },
};
