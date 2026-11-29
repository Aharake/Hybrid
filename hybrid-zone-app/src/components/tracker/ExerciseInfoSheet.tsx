import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { guideFor, guideImageUrls } from '@/engine/exerciseGuide';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Photo({ uri, label }: { uri: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={styles.photoWrap}>
      {failed ? (
        <View style={[styles.photo, styles.photoFailed]}>
          <Text style={styles.photoFailedText}>Photo unavailable</Text>
        </View>
      ) : (
        <Image source={{ uri }} style={styles.photo} resizeMode="cover" onError={() => setFailed(true)} accessibilityLabel={label} />
      )}
      <Text style={styles.photoLabel}>{label}</Text>
    </View>
  );
}

// "How it's done" for one exercise: start and finish photos, the muscles it works,
// and the steps. Exercises without a guide (e.g. ones typed in by hand) say so.
export function ExerciseInfoSheet({ exerciseName, onClose }: { exerciseName: string | null; onClose: () => void }) {
  const guide = exerciseName ? guideFor(exerciseName) : null;
  const urls = guide ? guideImageUrls(guide) : [];

  return (
    <Sheet visible={!!exerciseName} onClose={onClose} title={exerciseName ?? ''} tall zIndex={70}>
      {guide ? (
        <View style={{ gap: 16 }}>
          {urls.length > 0 && (
            <View style={styles.photoRow}>
              {urls.slice(0, 2).map((u, i) => (
                <Photo key={u} uri={u} label={i === 0 ? 'Start' : 'Finish'} />
              ))}
            </View>
          )}
          <View style={styles.chips}>
            {guide.primary.map((m) => (
              <View key={`p-${m}`} style={[styles.chip, styles.chipMain]}>
                <Text style={[styles.chipText, styles.chipMainText]}>{cap(m)}</Text>
              </View>
            ))}
            {guide.secondary.map((m) => (
              <View key={`s-${m}`} style={styles.chip}>
                <Text style={styles.chipText}>{cap(m)}</Text>
              </View>
            ))}
            {!!guide.equipment && (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{cap(guide.equipment)}</Text>
              </View>
            )}
          </View>
          <View style={{ gap: 10 }}>
            <Text style={styles.heading}>How to do it</Text>
            {guide.steps.map((step, i) => (
              <View key={i} style={styles.stepRow}>
                <Text style={styles.stepNum}>{i + 1}</Text>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.credit}>Guide: {guide.name}, from the public-domain free-exercise-db.</Text>
        </View>
      ) : (
        <Text style={styles.none}>There's no how-to guide for this exercise yet.</Text>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  photoRow: { flexDirection: 'row', gap: 10 },
  photoWrap: { flex: 1, gap: 6 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.neutral200 },
  photoFailed: { alignItems: 'center', justifyContent: 'center' },
  photoFailedText: { fontFamily: fonts.regular, fontSize: 12, color: colors.neutral500 },
  photoLabel: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 11.5, letterSpacing: 0.6, color: colors.neutral500 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: colors.neutral200, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  chipMain: { backgroundColor: 'rgba(34,197,94,0.16)' },
  chipText: { fontFamily: fonts.medium, fontSize: 12, color: colors.accent200 },
  chipMainText: { color: colors.strength },
  heading: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  stepRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepNum: { width: 22, fontFamily: fonts.semiBold, fontSize: 13.5, color: colors.neutral500, paddingTop: 1 },
  stepText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.accent200 },
  credit: { fontFamily: fonts.regular, fontSize: 11, color: colors.neutral500 },
  none: { fontFamily: fonts.regular, fontSize: 14, color: colors.neutral500 },
});
