import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

export interface GlowSpec {
  color: string;
  opacity: number;
  cx: string; // e.g. '100%'
  cy: string;
  r: string;
}

// Soft coloured glow behind a card. It measures the card and draws at that exact pixel
// size, so the gradient always covers the whole card (a "100%" SVG can come out short).
export function Glow({ glows }: { glows: GlowSpec[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((s) => (s && s.w === width && s.h === height ? s : { w: width, h: height }));
      }}
    >
      {size && size.w > 0 && size.h > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            {glows.map((g, i) => (
              <RadialGradient key={i} id={`${uid}g${i}`} cx={g.cx} cy={g.cy} r={g.r}>
                <Stop offset="0" stopColor={g.color} stopOpacity={g.opacity} />
                <Stop offset="1" stopColor={g.color} stopOpacity={0} />
              </RadialGradient>
            ))}
          </Defs>
          {glows.map((_, i) => (
            <Rect key={i} x="0" y="0" width={size.w} height={size.h} fill={`url(#${uid}g${i})`} />
          ))}
        </Svg>
      )}
    </View>
  );
}
