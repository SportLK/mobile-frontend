import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

/** Tells the user that what they see may be missing or old, and lets them try again. */
export default function LoadErrorBar({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  if (!message) return null;
  return (
    <Pressable style={s.bar} accessibilityRole="button" onPress={onRetry}>
      <Text style={s.text}>{message} Tap to retry.</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: '#FFF1F2', paddingHorizontal: 16, paddingVertical: 10 },
  text: { color: '#BE123C', fontSize: 12, fontWeight: '600' },
});
