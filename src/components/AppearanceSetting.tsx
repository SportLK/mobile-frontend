import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { themedStyles, ThemePreference, useTheme } from '../theme/theme';

const OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

export function AppearanceSetting() {
  const s = useStyles();
  const { preference, setPreference } = useTheme();
  return (
    <View style={s.card}>
      <Text style={s.title}>Appearance</Text>
      <Text style={s.subtitle}>System follows the setting of your device.</Text>
      <View style={s.track} accessibilityRole="radiogroup">
        {OPTIONS.map(({ id, label }) => {
          const chosen = preference === id;
          return (
            <Pressable
              key={id}
              style={[s.option, chosen && s.optionChosen]}
              onPress={() => setPreference(id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              aria-checked={chosen}
              accessibilityLabel={label}
            >
              <Text style={[s.optionText, chosen && s.optionTextChosen]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  card: { marginTop: 12, padding: 14, borderWidth: 1, borderColor: c.line, borderRadius: 12, backgroundColor: c.card },
  title: { fontSize: 14, fontWeight: '700', color: c.text },
  subtitle: { marginTop: 2, fontSize: 12, color: c.muted },
  track: { flexDirection: 'row', gap: 4, marginTop: 12, padding: 4, borderRadius: 10, backgroundColor: c.subtle },
  option: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  optionChosen: { backgroundColor: c.text },
  optionText: { fontSize: 13, fontWeight: '600', color: c.textSoft },
  optionTextChosen: { color: c.card },
}));
