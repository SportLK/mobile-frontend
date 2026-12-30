import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { MapViewIcon } from './AppIcons';

/** The venue's own photo, or a neutral panel when it has none. */
export function VenueImage({ uri, height }: { uri?: string | null; height: number }) {
  if (uri) return <Image source={{ uri }} style={[styles.frame, { height }]} resizeMode="cover" />;
  return (
    <View style={[styles.frame, { height }]} accessibilityLabel="No photo of this venue">
      <MapViewIcon size={32} color="#9CA3AF" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F2' },
});
