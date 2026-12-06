import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { NavRunIcon, TrChevRightIcon, TrSwapIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { fmtDistance, type UnitSystem } from '@/engine/units';
import type { RunProgramInfo } from '@/hooks/useRunProgram';

const BLUE = colors.running;

// The "Your program" banner on the Run tab and the Your run program screen: name, week
// and a bar per week. Without a program it invites you to pick one.
export function RunProgramCard({ info, unitSystem, onOpen, onChange }: { info: RunProgramInfo; unitSystem: UnitSystem; onOpen?: () => void; onChange: () => void }) {
  const set = !!info.def;
  return (
    <Pressable style={styles.card} onPress={set ? onOpen : onChange} disabled={set && !onOpen} accessibilityRole="button">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="run-prog-glow" cx="100%" cy="0%" r="75%">
            <Stop offset="0" stopColor={BLUE} stopOpacity={0.32} />
            <Stop offset="1" stopColor={BLUE} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#run-prog-glow)" />
      </Svg>
      <View style={styles.top}>
        <Text style={styles.overline}>Your program</Text>
        <Pressable style={styles.changeBtn} onPress={onChange} accessibilityRole="button">
          <TrSwapIcon size={13} color={colors.text} />
          <Text style={styles.changeText}>{set ? 'Change' : 'Choose'}</Text>
        </Pressable>
      </View>
      <View style={styles.main}>
        <View style={styles.badge}>
          <NavRunIcon size={22} color={BLUE} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {set ? info.name : 'Pick a run program'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {set ? `Week ${info.week} of ${info.weeks} · Goal ${fmtDistance(info.goalKm, unitSystem)}` : 'Couch to 5K, half marathon, marathon or your own'}
          </Text>
        </View>
        {set && !!onOpen && <TrChevRightIcon size={18} color={colors.subtle} />}
      </View>
      {set && (
        <View style={styles.bars}>
          {Array.from({ length: info.weeks }, (_, i) => (
            <View key={i} style={[styles.bar, { backgroundColor: i + 1 < info.week ? BLUE : i + 1 === info.week ? `${BLUE}80` : colors.line }]} />
          ))}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16, gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.muted },
  changeBtn: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', gap: 6 },
  changeText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.text },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 46, height: 46, borderRadius: 23, backgroundColor: `${BLUE}29`, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.44, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
});
