import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Glow } from './Glow';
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
      <Glow glows={[{ color: BLUE, opacity: 0.32, cx: '100%', cy: '0%', r: '75%' }]} />
      <View style={styles.top}>
        <Text style={styles.overline}>Your program</Text>
        <Pressable style={styles.changeBtn} onPress={onChange} accessibilityRole="button">
          <TrSwapIcon size={13} color={colors.text} />
          <Text style={styles.changeText}>{set ? 'Change' : 'Choose'}</Text>
        </Pressable>
      </View>
      <View style={styles.main}>
        <View style={styles.badge}>
          <NavRunIcon size={24} color={BLUE} />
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
  // Same size as the program card on Lift.
  card: { borderRadius: 28, padding: 18, gap: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.muted },
  changeBtn: { height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', gap: 6 },
  changeText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  main: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { width: 54, height: 54, borderRadius: 27, backgroundColor: `${BLUE}29`, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bold, fontSize: 25, letterSpacing: -0.6, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.muted, marginTop: 3 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
});
