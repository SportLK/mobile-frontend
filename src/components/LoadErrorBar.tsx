import React from 'react';
import { Pressable, Text } from 'react-native';
import { themedStyles } from '../theme/theme';

/** Tells the user that what they see may be missing or old, and lets them try again. */
export default function LoadErrorBar({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  const s = useStyles();
  if (!message) return null;
  return (
    <Pressable style={s.bar} accessibilityRole="button" onPress={onRetry}>
      <Text style={s.text}>{message} Tap to retry.</Text>
    </Pressable>
  );
}

const useStyles = themedStyles((c) => ({
  bar: { backgroundColor: c.dangerSoft, paddingHorizontal: 16, paddingVertical: 10 },
  text: { color: c.danger, fontSize: 12, fontWeight: '600' },
}));
