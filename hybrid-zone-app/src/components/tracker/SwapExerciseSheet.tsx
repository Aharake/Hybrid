import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, radius, typography } from '@/theme/trackerTokens';
import { TrChevRightIcon } from '@/icons';
import { Sheet } from './Sheet';
import { useTrackerStore, EXERCISE_POOL, MuscleGroupKey } from '@/store/trackerStore';

// Swap one exercise for another. With nothing typed it suggests the same muscle group;
// typing searches the whole library (and the person's own exercises), so a swap is never
// limited to one muscle group.
export function SwapExerciseSheet() {
  const swapContext = useTrackerStore((s) => s.swapContext);
  const ex = useTrackerStore((s) => (s.swapContext ? s.sessions[s.swapContext.sessionKey]?.exercises.find((e) => e.id === s.swapContext!.exId) : undefined));
  if (!swapContext || !ex) return null;
  // Mounted only while a swap is open, so the search box starts empty every time.
  return <SwapSheetBody exName={ex.name} exGroup={ex.group} />;
}

function SwapSheetBody({ exName, exGroup }: { exName: string; exGroup: string }) {
  const { closeSwapExercise, performSwap, customExercises } = useTrackerStore();
  const [search, setSearch] = useState('');
  const rawQuery = search.trim();
  const query = rawQuery.toLowerCase();

  const sameGroup = exGroup === 'Custom' ? Object.values(EXERCISE_POOL).flat() : EXERCISE_POOL[exGroup as MuscleGroupKey] ?? [];
  const suggestions = sameGroup.filter((n) => n !== exName);

  // Searching covers every group, plus exercises this person typed in before.
  const groups = (Object.keys(EXERCISE_POOL) as MuscleGroupKey[])
    .map((group) => ({ group, filtered: EXERCISE_POOL[group].filter((n) => n !== exName && n.toLowerCase().includes(query)) }))
    .filter((g) => g.filtered.length > 0);
  const mine = customExercises.filter((e) => e.name !== exName && e.name.toLowerCase().includes(query));
  const knownLower = [...Object.values(EXERCISE_POOL).flat(), ...customExercises.map((e) => e.name), exName].map((n) => n.toLowerCase());
  const showCustom = !!query && !knownLower.includes(query);

  return (
    <Sheet
      visible
      onClose={closeSwapExercise}
      tall
      headerExtra={
        <View>
          <Text style={styles.kicker}>Swap Exercise</Text>
          <Text style={styles.title}>{exName}</Text>
        </View>
      }
    >
      <TextInput
        style={styles.search}
        placeholder="Search all exercises..."
        placeholderTextColor={colors.neutral500}
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        returnKeyType="search"
      />

      {!query ? (
        <>
          <Text style={styles.sub}>{exGroup === 'Custom' ? 'Pick a replacement, or search for any exercise.' : `Suggested: same muscle group (${exGroup}). Search to pick from any group.`}</Text>
          <View style={{ gap: 8 }}>
            {suggestions.map((name) => (
              <Option key={name} name={name} onPress={() => performSwap(name)} />
            ))}
          </View>
        </>
      ) : (
        <>
          {showCustom && (
            <Pressable style={styles.customRow} onPress={() => performSwap(rawQuery)}>
              <Text style={styles.customRowText}>Use "{rawQuery}"</Text>
              <TrChevRightIcon size={14} color={colors.strength} />
            </Pressable>
          )}
          {mine.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={typography.kicker}>Your exercises</Text>
              {mine.map((e) => (
                <Option key={e.name} name={e.name} onPress={() => performSwap(e.name)} />
              ))}
            </View>
          )}
          {groups.map(({ group, filtered }) => (
            <View key={group} style={{ gap: 8 }}>
              <Text style={typography.kicker}>{group}</Text>
              {filtered.map((name) => (
                <Option key={name} name={name} onPress={() => performSwap(name)} />
              ))}
            </View>
          ))}
          {groups.length === 0 && mine.length === 0 && !showCustom && <Text style={styles.empty}>No matches for "{rawQuery}".</Text>}
        </>
      )}
    </Sheet>
  );
}

function Option({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <Pressable style={styles.option} onPress={onPress}>
      <Text style={styles.optionText}>{name}</Text>
      <TrChevRightIcon size={14} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kicker: { fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.accent200, marginBottom: 4, fontFamily: fonts.regular },
  title: { fontFamily: fonts.medium, fontSize: 17, color: colors.text },
  sub: { fontSize: 12, color: colors.neutral500, fontFamily: fonts.regular },
  search: { width: '100%', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14, color: colors.text, fontFamily: fonts.regular },
  customRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(34,197,94,0.14)', borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16 },
  customRowText: { fontSize: 14.5, color: colors.strength, fontFamily: fonts.medium },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16 },
  optionText: { fontSize: 14.5, color: colors.text, fontFamily: fonts.medium },
  empty: { fontSize: 12.5, color: colors.neutral500, textAlign: 'center', paddingVertical: 16, fontFamily: fonts.regular },
});
