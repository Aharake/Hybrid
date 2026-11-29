import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TrFlameIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';

// Two quiet cards above the calendar: how many days in a row you've trained, and your record.
export function StreakCards({ current, best }: { current: number; best: number }) {
  const status = current === 0 ? 'Train today to start' : current >= best ? 'New record' : current >= 3 ? 'On fire' : 'Keep it going';
  const record = current >= best && current > 0 ? 'Your longest yet' : best === 0 ? 'Not set yet' : `${best - current} to beat it`;
  return (
    <View style={styles.row}>
      <View style={styles.card}>
        <Text style={styles.label}>CURRENT STREAK</Text>
        <View style={styles.valueRow}>
          <Text style={styles.value}>{current}</Text>
          <Text style={styles.unit}>{current === 1 ? 'day' : 'days'}</Text>
        </View>
        <View style={styles.statusRow}>
          {current > 0 && <TrFlameIcon size={14} color={colors.green} />}
          <Text style={[styles.status, current > 0 && { color: colors.green }]}>{status}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>BEST STREAK</Text>
        <View style={styles.valueRow}>
          <Text style={styles.value}>{best}</Text>
          <Text style={styles.unit}>{best === 1 ? 'day' : 'days'}</Text>
        </View>
        <Text style={styles.status}>{record}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  card: { flex: 1, backgroundColor: '#141416', borderRadius: 26, paddingVertical: 18, paddingHorizontal: 18, gap: 8 },
  label: { fontFamily: fonts.medium, fontSize: 11.5, letterSpacing: 1.4, color: colors.neutral500 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  value: { fontFamily: fonts.semiBold, fontSize: 40, lineHeight: 46, color: colors.text },
  unit: { fontFamily: fonts.regular, fontSize: 15, color: colors.neutral500 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { fontFamily: fonts.medium, fontSize: 13, color: colors.neutral500 },
});
