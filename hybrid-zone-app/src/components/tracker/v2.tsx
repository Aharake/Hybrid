// Small building blocks shared by the v2 screens (Home, Workout, Run, Food).
import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fonts } from '@/theme/trackerTokens';

// Two-line page title, 34/700, with one word in colour.
export function PageTitle({ line1, line2, accent, accentOnLine1, right }: { line1: string; line2: string; accent?: string; accentOnLine1?: boolean; right?: React.ReactNode }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.title}>
        <Text style={accentOnLine1 && accent ? { color: accent } : undefined}>{line1}</Text>
        {'\n'}
        <Text style={!accentOnLine1 && accent ? { color: accent } : undefined}>{line2}</Text>
      </Text>
      {right}
    </View>
  );
}

// "Build" / "your " + coloured "strength": a second line with plain and coloured parts.
export function PageTitleParts({ line1, line2, right }: { line1: React.ReactNode; line2: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.title}>
        {line1}
        {'\n'}
        {line2}
      </Text>
      {right}
    </View>
  );
}

export function RoundButton({ onPress, children, label, size = 48, bordered }: { onPress: () => void; children: React.ReactNode; label: string; size?: number; bordered?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.round, { width: size, height: size, borderRadius: size / 2 }, bordered && styles.roundBorder]}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
    >
      {children}
    </Pressable>
  );
}

export function Overline({ children, style }: { children: React.ReactNode; style?: StyleProp<any> }) {
  return <Text style={[styles.overline, style]}>{children}</Text>;
}

export function Segmented<T extends string>({ options, value, onChange, style }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.seg, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} style={[styles.segItem, on && styles.segItemOn]} onPress={() => onChange(o.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Text style={[styles.segText, on && styles.segTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Ring({ size, stroke, progress, color = colors.text, track = colors.line, children }: { size: number; stroke: number; progress: number; color?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {p > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c * p} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      {children}
    </View>
  );
}

export function Bar({ progress, color, height = 5, track = colors.track }: { progress: number; color: string; height?: number; track?: string }) {
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${p * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function PrimaryButton({ label, onPress, icon, disabled, dark, height = 52 }: { label: string; onPress: () => void; icon?: React.ReactNode; disabled?: boolean; dark?: boolean; height?: number }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.primary, { height, borderRadius: height / 2 }, dark && styles.primaryDark, disabled && { opacity: 0.4 }]}
      accessibilityRole="button"
    >
      {icon}
      <Text style={[styles.primaryText, dark && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, icon, light }: { label: string; onPress: () => void; icon?: React.ReactNode; light?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.secondary, light && styles.secondaryLight]} accessibilityRole="button">
      {icon}
      <Text style={[styles.secondaryText, light && { color: colors.onLight }]}>{label}</Text>
    </Pressable>
  );
}

// A circle in an accent's tint with the icon in the full accent (lift green, run blue…).
export function TintIcon({ tint, children, size = 40 }: { tint: string; children: React.ReactNode; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

export const card: ViewStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20 };

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 4 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 34, lineHeight: 37, letterSpacing: -1, color: colors.text },
  round: { backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  roundBorder: { borderWidth: 1, borderColor: colors.line },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted },
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 3 },
  segItem: { flex: 1, height: 36, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  segItemOn: { backgroundColor: colors.segmentOn },
  segText: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  segTextOn: { color: colors.text, fontFamily: fonts.semiBold },
  primary: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, paddingHorizontal: 20 },
  primaryDark: { backgroundColor: colors.onLight },
  primaryText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.onLight },
  secondary: { flexDirection: 'row', gap: 6, alignItems: 'center', height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.raised },
  secondaryLight: { backgroundColor: colors.text, height: 38, borderRadius: 19, paddingHorizontal: 16 },
  secondaryText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.text },
});
