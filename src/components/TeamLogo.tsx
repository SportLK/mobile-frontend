import React from 'react';
import { Image, Text, View } from 'react-native';
import { themedStyles } from '../theme/theme';

/** The team's own logo, or its initials when it has none. */
export function TeamLogo({ team, size }: { team?: { teamName: string; logoUrl?: string | null } | null; size: number }) {
  const s = useStyles();
  const frame = { width: size, height: size, borderRadius: size / 4 };
  const name = team?.teamName ?? '';
  if (team?.logoUrl) {
    return <Image source={{ uri: team.logoUrl }} style={[s.frame, frame]} resizeMode="cover" accessibilityLabel={`${name} logo`} />;
  }
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (
    <View style={[s.frame, frame]}>
      <Text style={[s.text, { fontSize: size * 0.34 }]}>{initials || 'TM'}</Text>
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  frame: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.slateSoft },
  text: { fontWeight: '800', color: c.slate },
}));
