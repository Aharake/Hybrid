import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme/trackerTokens';
import { Bar, Ring } from './v2';
import { dayKey } from '@/engine/dates';
import { fmtPaceFromSecPerKm, fmtWeight, type UnitSystem } from '@/engine/units';
import {
  BLOCKS,
  caloriesStats,
  goalStats,
  muscleStats,
  paceStats,
  periodLabel,
  prStats,
  splitStats,
  streakStats,
  volumeStats,
  weightStats,
  type BlockId,
  type BlockSize,
  type Range,
  type StatsData,
} from '@/engine/homeStats';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
const hm = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;

function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

// One block on Home → Stats. S = half width, M = full width, L = full width with a chart.
export function StatBlock({ id, size, data, range, unitSystem, onPress }: { id: BlockId; size: BlockSize; data: StatsData; range: Range; unitSystem: UnitSystem; onPress?: () => void }) {
  const def = BLOCKS[id];
  const rangeBound = ['volume', 'calories', 'split', 'muscles'].includes(id);
  const period = rangeBound ? periodLabel(range) : def.period;
  const h = data.health;
  let body: React.ReactNode = null;

  switch (id) {
    case 'volume': {
      const v = volumeStats(data, range);
      const max = Math.max(1, ...v.bars.map((b) => b.lift / 1000 + b.run));
      body = (
        <>
          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.small}>Lifted</Text>
              <Text style={styles.big}>
                {fmt(v.kg)}
                <Text style={styles.unit}> kg</Text>
              </Text>
              {v.kgPct !== null && <Text style={[styles.delta, { color: v.kgPct >= 0 ? colors.strength : colors.heart }]}>{v.kgPct >= 0 ? `↑ ${v.kgPct}%` : `↓ ${-v.kgPct}%`}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.small}>Ran</Text>
              <Text style={styles.big}>
                {v.km.toFixed(1)}
                <Text style={styles.unit}> km</Text>
              </Text>
              {v.kmDelta !== null && <Text style={[styles.delta, { color: v.kmDelta >= 0 ? colors.running : colors.heart }]}>{v.kmDelta >= 0 ? `↑ ${v.kmDelta}` : `↓ ${-v.kmDelta}`}</Text>}
            </View>
          </View>
          {size === 'L' && (
            <View style={styles.bars}>
              {v.bars.map((b, i) => (
                <View key={i} style={styles.barCol}>
                  <View style={styles.barStack}>
                    <View style={{ height: `${((b.run || 0) / max) * 100}%`, backgroundColor: colors.running, borderRadius: 3, minHeight: b.run ? 3 : 0 }} />
                    <View style={{ height: `${(b.lift / 1000 / max) * 100}%`, backgroundColor: colors.strength, borderRadius: 3, minHeight: b.lift ? 3 : 0 }} />
                  </View>
                  <Text style={styles.barLbl}>{b.label}</Text>
                </View>
              ))}
            </View>
          )}
        </>
      );
      break;
    }
    case 'calories': {
      const c = caloriesStats(data, range);
      if (!c.logged) {
        body = <Empty text="Log food on the Food tab to see your calories here." />;
        break;
      }
      const max = Math.max(c.goal, ...c.bars.map((b) => b.value), 1);
      body = (
        <>
          <Text style={styles.big}>
            {fmt(c.avg)}
            <Text style={styles.unit}> kcal a day</Text>
          </Text>
          {c.goal > 0 && (
            <Text style={styles.small}>
              {c.onTarget} of {c.logged} on target · target {fmt(c.goal)}
            </Text>
          )}
          {size === 'L' && (
            <View style={styles.bars}>
              {c.goal > 0 && <View style={[styles.targetLine, { bottom: 18 + (c.goal / max) * 70 }]} />}
              {c.bars.map((b, i) => (
                <View key={i} style={styles.barCol}>
                  <View style={styles.barStack}>
                    <View style={{ height: `${(b.value / max) * 100}%`, backgroundColor: c.goal && Math.abs(b.value - c.goal) <= c.goal * 0.1 ? colors.strength : colors.text2, borderRadius: 3, minHeight: b.value ? 3 : 0 }} />
                  </View>
                  <Text style={styles.barLbl}>{b.label}</Text>
                </View>
              ))}
            </View>
          )}
        </>
      );
      break;
    }
    case 'steps': {
      const steps = h?.steps ?? null;
      body =
        steps === null ? (
          <Empty text="Connect Health to see steps." />
        ) : (
          <>
            <Text style={styles.big}>{fmt(steps)}</Text>
            <Text style={styles.small}>of {fmt(data.stepGoal)}</Text>
            <Bar progress={steps / data.stepGoal} color={colors.text} />
          </>
        );
      break;
    }
    case 'goal': {
      const g = goalStats(data);
      body = (
        <View style={styles.ringRow}>
          <Ring size={size === 'S' ? 54 : 64} stroke={6} progress={g.planned ? g.done / g.planned : 0}>
            <Text style={styles.ringTxt}>
              {g.done}/{g.planned || '–'}
            </Text>
          </Ring>
          <Text style={[styles.small, { flex: 1 }]}>{g.planned ? (g.done >= g.planned ? 'Week done' : `${g.planned - g.done} to go`) : 'No plan set'}</Text>
        </View>
      );
      break;
    }
    case 'streak': {
      const s = streakStats(data);
      body = (
        <>
          <Text style={styles.big}>
            {s.current}
            <Text style={styles.unit}> {s.current === 1 ? 'day' : 'days'}</Text>
          </Text>
          <Text style={styles.small}>Best: {s.best}</Text>
        </>
      );
      break;
    }
    case 'sleep':
      body = h?.sleepMinutes ? <Text style={styles.big}>{hm(h.sleepMinutes)}</Text> : <Empty text="No sleep data last night." />;
      break;
    case 'avgSleep':
      body = h?.avgSleepMinutes ? <Text style={styles.big}>{hm(h.avgSleepMinutes)}</Text> : <Empty text="No sleep data this week." />;
      break;
    case 'burned':
      body =
        h?.activeCalories != null ? (
          <>
            <Text style={styles.big}>
              {fmt(h.activeCalories)}
              <Text style={styles.unit}> kcal</Text>
            </Text>
            <Text style={styles.small}>Active today</Text>
          </>
        ) : (
          <Empty text="Connect Health to see this." />
        );
      break;
    case 'split': {
      const s = splitStats(data, range);
      body = !s.total ? (
        <Empty text="No training yet in this period." />
      ) : (
        <>
          <View style={styles.twoCol}>
            <Text style={[styles.big, { color: colors.strength, flex: 1 }]}>
              {s.liftPct}%<Text style={styles.unit}> Lift</Text>
            </Text>
            <Text style={[styles.big, { color: colors.running, flex: 1 }]}>
              {s.runPct}%<Text style={styles.unit}> Run</Text>
            </Text>
          </View>
          <View style={styles.splitBar}>
            <View style={{ flex: s.liftPct || 0.0001, backgroundColor: colors.strength }} />
            <View style={{ flex: s.runPct || 0.0001, backgroundColor: colors.running }} />
          </View>
          <Text style={styles.small}>By training time</Text>
        </>
      );
      break;
    }
    case 'prs': {
      const rows = prStats(data, (kg) => fmtWeight(kg, unitSystem, kg % 1 ? 1 : 0));
      body = rows.length ? (
        <View style={{ gap: 10, marginTop: 4 }}>
          {rows.map((r, i) => (
            <View key={i} style={styles.prRow}>
              <Text style={styles.prName} numberOfLines={1}>
                {r.name}
                {r.isNew && <Text style={styles.newTag}> NEW</Text>}
              </Text>
              <Text style={styles.prVal}>{r.value}</Text>
              <Text style={styles.prWhen}>{whenShort(r.date, data.now)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Empty text="Log workouts and runs to set your first records." />
      );
      break;
    }
    case 'rhr':
      body = h?.restingHeartRate ? (
        <Text style={styles.big}>
          {Math.round(h.restingHeartRate)}
          <Text style={styles.unit}> bpm</Text>
        </Text>
      ) : (
        <Empty text="No resting heart rate yet." />
      );
      break;
    case 'avgHr':
      body = h?.latestHeartRate ? (
        <>
          <Text style={styles.big}>
            {Math.round(h.latestHeartRate.bpm)}
            <Text style={styles.unit}> bpm</Text>
          </Text>
          <Text style={styles.small}>{whenShort(h.latestHeartRate.at, data.now, true)}</Text>
        </>
      ) : (
        <Empty text="No heart rate in the last day." />
      );
      break;
    case 'weight': {
      const w = weightStats(data);
      body = w.latest ? (
        <>
          <Text style={styles.big}>{fmtWeight(w.latest.kg, unitSystem, 1)}</Text>
          {w.change !== null && <Text style={styles.small}>{w.change === 0 ? 'No change this week' : `${w.change < 0 ? '↓' : '↑'} ${Math.abs(w.change)} kg this week`}</Text>}
        </>
      ) : (
        <Empty text="Log your weight from the Food tab's daily target." />
      );
      break;
    }
    case 'muscles': {
      const m = muscleStats(data, range);
      const max = Math.max(1, ...m.list.map((x) => x.sets));
      body = m.total ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.small}>{m.total} sets</Text>
          {m.list.map((x) => (
            <View key={x.group} style={styles.muscleRow}>
              <Text style={styles.muscleName}>{x.group}</Text>
              <View style={{ flex: 1 }}>
                <Bar progress={x.sets / max} color={colors.strength} />
              </View>
              <Text style={styles.muscleSets}>{x.sets}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Empty text="No sets logged in this period." />
      );
      break;
    }
    case 'protein': {
      const today = data.food(dayKey(data.now));
      const t = data.foodTarget?.protein ?? 0;
      body = (
        <>
          <Text style={styles.big}>
            {Math.round(today?.protein ?? 0)}
            <Text style={styles.unit}>{t ? ` / ${t} g` : ' g'}</Text>
          </Text>
          {t > 0 && <Bar progress={(today?.protein ?? 0) / t} color={colors.protein} />}
        </>
      );
      break;
    }
    case 'water': {
      const today = data.food(dayKey(data.now));
      const goal = data.foodTarget?.waterMl ?? 3000;
      body = (
        <>
          <Text style={styles.big}>
            {((today?.waterMl ?? 0) / 1000).toFixed(1)}
            <Text style={styles.unit}> / {(goal / 1000).toFixed(1)} L</Text>
          </Text>
          <Bar progress={(today?.waterMl ?? 0) / goal} color={colors.water} />
        </>
      );
      break;
    }
    case 'pace': {
      const p = paceStats(data);
      body = p ? (
        <Text style={styles.big}>
          {fmtPaceFromSecPerKm(p, unitSystem)}
          <Text style={styles.unit}> /{unitSystem === 'imperial' ? 'mi' : 'km'}</Text>
        </Text>
      ) : (
        <Empty text="No runs in the last 30 days." />
      );
      break;
    }
  }

  return (
    <Pressable style={[styles.card, size === 'S' ? styles.half : styles.full]} onPress={onPress} disabled={!onPress}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {def.title}
        </Text>
        <Text style={styles.period} numberOfLines={1}>
          {period}
        </Text>
      </View>
      {body}
    </Pressable>
  );
}

function whenShort(t: number, now: number, withTime?: boolean): string {
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) {
    if (!withTime) return 'Today';
    const mins = Math.round((now - t) / 60000);
    return mins < 60 ? `${Math.max(1, mins)}m ago` : `${Math.round(mins / 60)}h ago`;
  }
  if (days === 1) return 'Yesterday';
  if (days < 7) return new Date(t).toLocaleDateString('en-GB', { weekday: 'short' });
  if (days < 14) return '1 week ago';
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 24, padding: 16, gap: 6 },
  half: { width: '48.5%', minHeight: 132 },
  full: { width: '100%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 2 },
  title: { flexShrink: 1, fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  period: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.subtle },
  big: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: colors.text },
  unit: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 0, color: colors.muted },
  small: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  delta: { fontFamily: fonts.semiBold, fontSize: 12 },
  empty: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.subtle },
  twoCol: { flexDirection: 'row', gap: 12 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 92, gap: 6, marginTop: 10 },
  barCol: { flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' },
  barStack: { width: '70%', height: 70, justifyContent: 'flex-end', gap: 2 },
  barLbl: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.subtle },
  targetLine: { position: 'absolute', left: 0, right: 0, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.faint },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ringTxt: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  splitBar: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2, marginTop: 4 },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prName: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  newTag: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.strength },
  prVal: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  prWhen: { width: 78, textAlign: 'right', fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { width: 82, fontFamily: fonts.medium, fontSize: 13, color: colors.text2 },
  muscleSets: { width: 26, textAlign: 'right', fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
});
