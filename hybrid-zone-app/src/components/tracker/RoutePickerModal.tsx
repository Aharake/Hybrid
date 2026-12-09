import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme/trackerTokens';
import { pathDistanceKm, type PathPoint } from '@/engine/gps';
import { fmtDistance, type UnitSystem } from '@/engine/units';

const ROUTE_BLUE = '#2f8cff';
const ANDROID_MAPS_AVAILABLE = Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY);
// Where the map opens when there's no route yet and no known position (roughly central Europe).
const FALLBACK_REGION: Region = { latitude: 50, longitude: 15, latitudeDelta: 20, longitudeDelta: 20 };

interface Props {
  visible: boolean;
  initialPath: PathPoint[];
  unitSystem: UnitSystem;
  onCancel: () => void;
  onDone: (path: PathPoint[]) => void;
}

// Full-screen map for drawing the route of an activity you didn't record: tap
// along where you went and the points are joined up, with the distance worked
// out for you. It never asks for location access itself, it just opens on your
// last known position if the app already has permission.
export function RoutePickerModal({ visible, initialPath, unitSystem, onCancel, onDone }: Props) {
  const [path, setPath] = useState<PathPoint[]>(initialPath);
  const [region, setRegion] = useState<Region | null>(null);
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    if (!visible) return;
    setPath(initialPath);
    let cancelled = false;
    (async () => {
      if (initialPath.length) {
        setRegion({ latitude: initialPath[0].latitude, longitude: initialPath[0].longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 });
        return;
      }
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.granted) {
          const last = await Location.getLastKnownPositionAsync();
          if (last && !cancelled) {
            setRegion({ latitude: last.coords.latitude, longitude: last.coords.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 });
            return;
          }
        }
      } catch {
        // fall through to the default region
      }
      if (!cancelled) setRegion(FALLBACK_REGION);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const km = pathDistanceKm(path);
  const mapAvailable = Platform.OS !== 'android' || ANDROID_MAPS_AVAILABLE;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.topRow}>
          <Pressable onPress={onCancel} hitSlop={10}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
          <Text style={styles.title}>Draw your route</Text>
          <Pressable onPress={() => onDone(path)} hitSlop={10}>
            <Text style={[styles.link, styles.linkStrong]}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.mapWrap}>
          {mapAvailable && region ? (
            <MapView
              ref={mapRef}
              style={StyleSheet.absoluteFill}
              provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              userInterfaceStyle="dark"
              initialRegion={region}
              showsUserLocation
              showsCompass={false}
              onPress={(e) => setPath((p) => [...p, e.nativeEvent.coordinate])}
            >
              {path.length > 1 && <Polyline coordinates={path} strokeColor={ROUTE_BLUE} strokeWidth={5} lineCap="round" lineJoin="round" />}
              {path.map((p, i) => (
                <Marker
                  key={`${i}-${p.latitude}-${p.longitude}`}
                  coordinate={p}
                  anchor={{ x: 0.5, y: 0.5 }}
                  pinColor={i === 0 ? 'green' : i === path.length - 1 ? 'red' : 'blue'}
                  tracksViewChanges={false}
                />
              ))}
            </MapView>
          ) : (
            <View style={styles.noMap}>
              <Text style={styles.noMapText}>{mapAvailable ? 'Loading map…' : 'Maps aren’t available on this build. Enter the distance by hand instead.'}</Text>
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Text style={styles.distance}>{path.length > 1 ? fmtDistance(km, unitSystem, 2) : '—'}</Text>
            <Text style={styles.hint}>{path.length < 2 ? 'Tap the map where you started, then along your route.' : `${path.length} points. Tap more points on bends for a closer distance.`}</Text>
          </View>
          <Pressable style={[styles.btn, !path.length && styles.btnOff]} onPress={() => setPath((p) => p.slice(0, -1))} disabled={!path.length}>
            <Text style={styles.btnText}>Undo</Text>
          </Pressable>
          <Pressable style={[styles.btn, !path.length && styles.btnOff]} onPress={() => setPath([])} disabled={!path.length}>
            <Text style={styles.btnText}>Clear</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  title: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  link: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.accent200 },
  linkStrong: { fontFamily: fonts.semiBold, color: colors.text },
  mapWrap: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  noMap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  noMapText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.neutral500, textAlign: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 10 },
  distance: { fontFamily: fonts.semiBold, fontSize: 22, color: colors.text },
  hint: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.neutral500, marginTop: 2 },
  btn: { backgroundColor: colors.raised, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16 },
  btnOff: { opacity: 0.4 },
  btnText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
});
