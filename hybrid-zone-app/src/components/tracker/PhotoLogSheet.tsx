import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as SecureStore from 'expo-secure-store';
import { Sheet } from './Sheet';
import { PrimaryButton } from './v2';
import { TrCheckIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { readMealPhoto, type PhotoFood } from '@/api/food';
import { useFoodStore } from '@/store/foodStore';
import { MEAL_LABEL } from '@/engine/nutrition';

// The person agrees once before any photo leaves the phone.
const CONSENT_KEY = 'hyvo.photoLog.consent.openai.v1';

// Add food → Photo: take or pick a picture of a meal, check what was found, log it.
export function PhotoLogSheet({ visible, onClose, onAdded }: { visible: boolean; onClose: () => void; onAdded: () => void }) {
  const { meal, addEntry } = useFoodStore();
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [foods, setFoods] = useState<PhotoFood[] | null>(null);
  const [off, setOff] = useState<Set<number>>(new Set()); // unticked rows
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(CONSENT_KEY)
      .then((v) => setAgreed(v === 'yes'))
      .catch(() => setAgreed(false));
  }, []);

  const reset = () => {
    setUri(null);
    setFoods(null);
    setOff(new Set());
    setError(null);
    setBusy(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  const agree = () => {
    setAgreed(true);
    SecureStore.setItemAsync(CONSENT_KEY, 'yes').catch(() => {});
  };

  const pick = async (from: 'camera' | 'library') => {
    try {
      if (from === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Camera is off', 'Allow the camera for Hyvo in Settings to take a photo of your meal.', [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]);
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
      const res = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (res.canceled || !res.assets[0]) return;
      reset();
      setBusy(true);
      // Shrunk before sending: quicker to upload and plenty to recognise food.
      const small = await ImageManipulator.manipulateAsync(res.assets[0].uri, [{ resize: { width: 1024 } }], {
        compress: 0.7,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      });
      setUri(small.uri);
      const result = await readMealPhoto(small.base64 ?? '');
      setFoods(result.foods);
      if (!result.foods.length) setError("Couldn't find any food in that photo. Try a closer, brighter one.");
    } catch (e) {
      setError(e instanceof TypeError ? 'No connection — photo logging needs the internet.' : e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const chosen = (foods ?? []).filter((_, i) => !off.has(i));
  const total = chosen.reduce((n, f) => n + f.kcal, 0);

  const addAll = () => {
    chosen.forEach((f) =>
      addEntry({ meal, name: f.name, brand: null, amount: f.amount, grams: f.grams || null, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat, source: 'photo', sourceId: null }),
    );
    reset();
    onAdded();
  };

  if (!visible) return null;

  return (
    <Sheet
      visible
      onClose={close}
      title="Log from a photo"
      tall
      zIndex={60}
      footer={chosen.length ? <PrimaryButton height={54} label={`Add to ${MEAL_LABEL[meal].toLowerCase()} · ${total} kcal`} onPress={addAll} /> : undefined}
    >
      {agreed === false ? (
        <View style={{ gap: 14 }}>
          <Text style={styles.body}>
            To estimate your meal, Hyvo sends the photo to OpenAI, an AI company, which returns the foods and their calories. Hyvo doesn't keep the photo.
          </Text>
          <Text style={styles.note}>The numbers are estimates and can be wrong, so check them before you add them.</Text>
          <PrimaryButton label="Allow and continue" onPress={agree} />
          <Pressable style={styles.ghost} onPress={close}>
            <Text style={styles.ghostText}>Not now</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {uri && <Image source={{ uri }} style={styles.preview} />}
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.text} />
              <Text style={styles.note}>Looking at your meal…</Text>
            </View>
          ) : (
            <View style={styles.buttons}>
              <Pressable style={styles.choose} onPress={() => pick('camera')} accessibilityRole="button">
                <Text style={styles.chooseText}>{uri ? 'Take another' : 'Take a photo'}</Text>
              </Pressable>
              <Pressable style={styles.choose} onPress={() => pick('library')} accessibilityRole="button">
                <Text style={styles.chooseText}>Choose a photo</Text>
              </Pressable>
            </View>
          )}
          {error && <Text style={styles.error}>{error}</Text>}
          {!!foods?.length && <Text style={styles.note}>Estimates — untick anything that's wrong.</Text>}
          {foods?.map((f, i) => {
            const on = !off.has(i);
            return (
              <Pressable
                key={`${f.name}-${i}`}
                style={styles.row}
                onPress={() =>
                  setOff((cur) => {
                    const next = new Set(cur);
                    if (next.has(i)) next.delete(i);
                    else next.add(i);
                    return next;
                  })
                }
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <View style={[styles.tick, on && styles.tickOn]}>{on && <TrCheckIcon size={14} color={colors.bg} />}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.name}>{f.name}</Text>
                  <Text style={styles.note}>
                    {f.amount}
                    {f.grams ? ` · ${Math.round(f.grams)} g` : ''} · P {Math.round(f.protein)} · C {Math.round(f.carbs)} · F {Math.round(f.fat)}
                  </Text>
                </View>
                <Text style={styles.kcal}>{f.kcal} kcal</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  note: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17, color: colors.muted },
  ghost: { alignItems: 'center', paddingVertical: 8 },
  ghostText: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  preview: { width: '100%', height: 180, borderRadius: 18, backgroundColor: colors.card },
  busy: { alignItems: 'center', gap: 8, paddingVertical: 14 },
  buttons: { flexDirection: 'row', gap: 8 },
  choose: { flex: 1, height: 48, borderRadius: 24, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  chooseText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  error: { fontFamily: fonts.regular, fontSize: 13, color: colors.red },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#3a3a3e', alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.green, borderColor: colors.green },
  name: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  kcal: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
});
