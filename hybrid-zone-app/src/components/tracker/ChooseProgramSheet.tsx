import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Sheet } from './Sheet';
import { PrimaryButton } from './v2';
import { BoltIcon, HeartIcon, NavRunIcon, NavWorkoutIcon, TrCheckIcon, TrFlameIcon, TrTrophyIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { PROGRAMS, type ProgramDef } from '@/engine/programs';
import { useProgramStore } from '@/hooks/useProgramInfo';
import { useTrackerStore } from '@/store/trackerStore';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';
import { isBuiltin, weekPlan } from '@/engine/programEngine';
import { PROGRAM_DISCLAIMER } from '@/engine/programData';
import { useFoodStore } from '@/store/foodStore';
import { buildTarget } from '@/engine/nutrition';

export function programIcon(p: ProgramDef, size = 20) {
  const c = p.accent;
  switch (p.icon) {
    case 'runner':
      return <NavRunIcon size={size} color={c} />;
    case 'trophy':
      return <TrTrophyIcon size={size} color={c} />;
    case 'flame':
      return <TrFlameIcon size={size} color={c} />;
    case 'bolt':
      return <BoltIcon size={size} color={c} />;
    case 'heart':
      return <HeartIcon size={size} color={c} />;
    default:
      return <NavWorkoutIcon size={size} color={c} />;
  }
}

// Workout → Change: pick a program. The plan and schedule update straight away.
export function ChooseProgramSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { meta, setMeta } = useProgramStore();
  const { applyProgramPlan, openProgramEditor, workout, workoutLogs } = useTrackerStore();
  const [picked, setPicked] = useState<string | null>(null);
  const current = meta?.id ?? null;
  const sel = picked ?? current;
  const selDef = PROGRAMS.find((p) => p.id === sel) ?? null;

  const confirm = () => {
    if (!selDef || selDef.id === current) {
      onClose();
      return;
    }
    if (selDef.id === 'custom') {
      setMeta('custom');
      onClose();
      openProgramEditor();
      navigation.navigate('ProgramEditor');
      return;
    }
    if (workout.active) {
      Alert.alert('Finish your workout first', 'You can change program once the workout in progress is saved or discarded.');
      return;
    }
    Alert.alert(`Switch to ${selDef.name}?`, `Your weekly sessions and runs are replaced with this program, starting at week 1. Your history is kept.

${PROGRAM_DISCLAIMER}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Switch',
        onPress: () => {
          if (isBuiltin(selDef.id)) applyProgramPlan(weekPlan(selDef.id, 1, workoutLogs), 'replace');
          setMeta(selDef.id, 1);
          setPicked(null);
          onClose();
          offerNutritionGoal(selDef.id);
        },
      },
    ]);
  };

  // Fat loss pairs with a Cut, Muscle gain with a Bulk — offer to match the calorie target.
  const offerNutritionGoal = (id: string) => {
    const goal = id === 'fat_loss' ? 'cut' : id === 'muscle_gain' ? 'bulk' : null;
    const { target, body, saveTarget } = useFoodStore.getState();
    if (!goal || !target || !body || target.goal === goal) return;
    Alert.alert(goal === 'cut' ? 'Set your calories to Cut?' : 'Set your calories to Bulk?', goal === 'cut' ? 'Fat loss works with about 500 kcal under maintenance and 2.0–2.2 g protein per kg.' : 'Muscle gain works with about 300 kcal over maintenance and 1.8–2.2 g protein per kg.', [
      { text: 'Not now', style: 'cancel' },
      { text: goal === 'cut' ? 'Use Cut' : 'Use Bulk', onPress: () => saveTarget({ ...buildTarget(body, target.activity, goal), waterMl: target.waterMl }) },
    ]);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose your program" tall zIndex={60} footer={
      <PrimaryButton label={!selDef || selDef.id === current ? `Keep ${selDef?.name ?? 'current program'}` : selDef.id === 'custom' ? 'Build my own' : `Switch to ${selDef.name}`} onPress={confirm} />
    }>
      <Text style={styles.lead}>Your plan and schedule update instantly. You can edit any program after.</Text>
      <View style={styles.grid}>
        {PROGRAMS.map((p) => {
          const on = sel === p.id;
          return (
            <Pressable key={p.id} onPress={() => setPicked(p.id)} style={[styles.tile, on && { borderColor: `${p.accent}80` }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                  <RadialGradient id={`g-${p.id}`} cx="90%" cy="0%" r="60%">
                    <Stop offset="0" stopColor={p.accent} stopOpacity={0.35} />
                    <Stop offset="1" stopColor={p.accent} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#g-${p.id})`} />
              </Svg>
              <View style={[styles.icon, { backgroundColor: `${p.accent}26` }]}>{programIcon(p, 18)}</View>
              {on && (
                <View style={[styles.check, { backgroundColor: p.accent }]}>
                  <TrCheckIcon size={11} color={colors.onLight} />
                </View>
              )}
              <View style={{ flex: 1 }} />
              <Text style={styles.name}>{p.name}</Text>
              <Text style={styles.tag} numberOfLines={2}>
                {p.tag}
              </Text>
              <Text style={styles.blurb} numberOfLines={2}>
                {p.blurb}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: colors.muted, marginTop: -8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { width: '48.5%', height: 168, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, padding: 14, overflow: 'hidden' },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', top: 12, right: 12, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bold, fontSize: 17, letterSpacing: -0.2, color: colors.text },
  tag: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted, marginTop: 2 },
  blurb: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 15, color: colors.subtle, marginTop: 4 },
});
