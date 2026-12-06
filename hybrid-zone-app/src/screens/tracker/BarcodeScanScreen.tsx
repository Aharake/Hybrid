import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { PrimaryButton } from '@/components/tracker/v2';
import { XIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { lookupBarcode } from '@/api/food';
import { useFoodStore } from '@/store/foodStore';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

// Point the camera at a barcode; the food opens as soon as it's found.
export function BarcodeScanScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const setSelected = useFoodStore((s) => s.setSelected);
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<'scanning' | 'looking' | 'notfound' | 'offline'>('scanning');
  const busy = useRef(false);

  const onScan = async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    setStatus('looking');
    try {
      const item = await lookupBarcode(code);
      setSelected(item);
      navigation.replace('FoodItem');
    } catch (e) {
      setStatus(e instanceof TypeError ? 'offline' : 'notfound');
    }
  };

  const retry = () => {
    busy.current = false;
    setStatus('scanning');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Text style={styles.title}>Scan barcode</Text>
        <Pressable style={styles.close} onPress={() => navigation.goBack()} accessibilityLabel="Close">
          <XIcon size={14} color={colors.text} />
        </Pressable>
      </View>

      {!permission ? (
        <View style={styles.center} />
      ) : !permission.granted ? (
        <View style={styles.center}>
          <Text style={styles.msg}>Hyvo needs the camera to read barcodes on food packaging.</Text>
          <PrimaryButton label={permission.canAskAgain ? 'Allow camera' : 'Camera is off in Settings'} onPress={() => requestPermission()} disabled={!permission.canAskAgain} />
        </View>
      ) : (
        <View style={styles.cameraWrap}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={status === 'scanning' ? (r) => onScan(r.data) : undefined}
          />
          <View style={styles.frame} pointerEvents="none" />
          <View style={styles.bottom}>
            {status === 'scanning' && <Text style={styles.msg}>Line the barcode up inside the frame</Text>}
            {status === 'looking' && <ActivityIndicator color={colors.text} />}
            {(status === 'notfound' || status === 'offline') && (
              <>
                <Text style={styles.msg}>{status === 'offline' ? 'No connection — barcode lookup needs the internet.' : "We couldn't find that product. Try again, or search for it by name."}</Text>
                <PrimaryButton label="Scan again" onPress={retry} />
              </>
            )}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  title: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  cameraWrap: { flex: 1, overflow: 'hidden', borderRadius: 26, marginHorizontal: 16, marginBottom: 16, backgroundColor: '#000' },
  frame: { position: 'absolute', left: '12%', right: '12%', top: '32%', height: 150, borderRadius: 18, borderWidth: 2, borderColor: colors.text },
  bottom: { position: 'absolute', left: 16, right: 16, bottom: 20, gap: 12, alignItems: 'stretch' },
  msg: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text, textAlign: 'center' },
});
