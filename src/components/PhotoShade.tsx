import React, { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Darkens a photo from top to bottom so what sits on it stays readable. Each stop is [position, opacity], both 0–1. */
export function PhotoShade({ color, stops }: { color: string; stops: [number, number][] }) {
  const id = `shade${useId().replace(/\W/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([at, opacity]) => (
            <Stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
