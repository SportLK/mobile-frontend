import React from 'react';
import { Image, View } from 'react-native';
import { MapViewIcon } from './AppIcons';
import { themedStyles, useColors } from '../theme/theme';

/** The venue's own photo, or a neutral panel when it has none. */
export function VenueImage({ uri, height }: { uri?: string | null; height: number }) {
  const styles = useStyles();
  const colors = useColors();
  if (uri) return <Image source={{ uri }} style={[styles.frame, { height }]} resizeMode="cover" />;
  return (
    <View style={[styles.frame, { height }]} accessibilityLabel="No photo of this venue">
      <MapViewIcon size={32} color={colors.faint} />
    </View>
  );
}

const useStyles = themedStyles((c) => ({
  frame: { width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: c.subtle },
}));
