import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { themedStyles, useColors } from '../theme/theme';
import { ImageKind, pickImage } from '../utils/images';
import { ImageIcon } from './AppIcons';

/** Chooses, previews and removes the picture of a team or tournament. An empty value means none. */
export function ImageField({ kind, value, onChange }: { kind: ImageKind; value: string; onChange: (dataUrl: string) => void }) {
  const s = useStyles();
  const colors = useColors();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noun = kind === 'logo' ? 'logo' : 'image';

  const choose = async () => {
    setBusy(true);
    setError(null);
    try {
      const picked = await pickImage(kind);
      if (picked) onChange(picked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This picture could not be used.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <View style={kind === 'logo' ? s.logoRow : s.bannerColumn}>
        <View style={[s.frame, kind === 'logo' ? s.logo : s.banner]}>
          {busy ? (
            <ActivityIndicator color={colors.muted} />
          ) : value ? (
            <Image source={{ uri: value }} style={s.fill} resizeMode="cover" accessibilityLabel={`Chosen ${noun}`} />
          ) : (
            <ImageIcon size={22} color={colors.faint} />
          )}
        </View>
        <View style={s.actions}>
          <Pressable style={s.button} onPress={choose} disabled={busy} accessibilityRole="button">
            <Text style={s.buttonText}>{value ? `Change ${noun}` : `Choose ${noun}`}</Text>
          </Pressable>
          {Boolean(value) && (
            <Pressable style={s.button} onPress={() => onChange('')} disabled={busy} accessibilityRole="button">
              <Text style={[s.buttonText, { color: colors.danger }]}>{`Remove ${noun}`}</Text>
            </Pressable>
          )}
        </View>
      </View>
      {error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bannerColumn: { gap: 8 },
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.subtle,
  },
  logo: { width: 64, height: 64, borderRadius: 16 },
  banner: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12 },
  fill: { width: '100%', height: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flexShrink: 1 },
  button: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, borderWidth: 1, borderColor: c.lineStrong, backgroundColor: c.card },
  buttonText: { fontSize: 12, fontWeight: '700', color: c.text },
  error: { marginTop: 6, fontSize: 12, color: c.danger },
}));
