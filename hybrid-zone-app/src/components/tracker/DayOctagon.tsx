import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';
import { colors } from '@/theme/trackerTokens';

export const WORKOUT_COLOR = colors.green; // a day with a workout
export const RUN_COLOR = colors.running; // a day with a run

const VIEW = 36;
const OCT_PATH = 'M10.5 1.5 L25.5 1.5 L34.5 10.5 L34.5 25.5 L25.5 34.5 L10.5 34.5 L1.5 25.5 L1.5 10.5 Z';

// A rounded octagon that fills its parent: solid green for a workout, solid blue
// for a run, split down the middle for both. Drawn as an outline with round
// joins so the corners are soft. `idKey` keeps each cell's clip paths separate.
export function DayOctagon({ workout, run, idKey = 'd' }: { workout: boolean; run: boolean; idKey?: string }) {
  const both = workout && run;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`} style={StyleSheet.absoluteFill}>
      {both ? (
        <>
          <Defs>
            <ClipPath id={`${idKey}-l`}>
              <Path d="M0 0 L18 0 L18 36 L0 36 Z" />
            </ClipPath>
            <ClipPath id={`${idKey}-r`}>
              <Path d="M18 0 L36 0 L36 36 L18 36 Z" />
            </ClipPath>
          </Defs>
          <Path d={OCT_PATH} fill={WORKOUT_COLOR} stroke={WORKOUT_COLOR} strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${idKey}-l)`} />
          <Path d={OCT_PATH} fill={RUN_COLOR} stroke={RUN_COLOR} strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${idKey}-r)`} />
        </>
      ) : (
        <Path d={OCT_PATH} fill={workout ? WORKOUT_COLOR : RUN_COLOR} stroke={workout ? WORKOUT_COLOR : RUN_COLOR} strokeWidth={3} strokeLinejoin="round" />
      )}
    </Svg>
  );
}
