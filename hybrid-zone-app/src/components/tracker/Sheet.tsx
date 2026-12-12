import React, { useEffect } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { XIcon } from '@/icons';

interface Props {
  visible: boolean;
  onClose: () => void;
  title?: string;
  tall?: boolean;
  zIndex?: number;
  headerExtra?: React.ReactNode; // for headers with more than a plain title (e.g. swap's subtitle)
  // False for a sheet that has to be answered (no close button, back button ignored).
  dismissible?: boolean;
  // Pinned under the scrolling content, so the main button never has to be scrolled to.
  footer?: React.ReactNode;
  children: React.ReactNode;
}

// Matches Tracker (new).html's .sheet-scrim / .sheet — the bottom-sheet chrome
// shared by every overlay/sheet in the new design.
export function Sheet({ visible, onClose, title, tall, zIndex = 30, headerExtra, dismissible = true, footer, children }: Props) {
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dismissible) onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose, dismissible]);

  if (!visible) return null;
  return (
    // Lifts the sheet with the keyboard (the scrim is absolutely positioned, so
    // nothing else would move it) and shrinks its %-based height to fit above it.
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.scrim, { zIndex }]}>
      <View style={[styles.sheet, tall && styles.sheetTall]}>
        <View style={styles.grabber} />
        <View style={styles.head}>
          {headerExtra ?? (title ? <Text style={styles.title}>{title}</Text> : <View />)}
          {dismissible && (
            <Pressable style={styles.closeBtn} onPress={onClose}>
              <XIcon size={14} color={colors.text} />
            </Pressable>
          )}
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(19,19,21,0.45)', justifyContent: 'flex-end' },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#2a2a2e', marginBottom: 14 },
  sheet: { width: '100%', backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, paddingHorizontal: 20, paddingBottom: 24, maxHeight: '88%' },
  sheetTall: { height: '80%' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.6, color: colors.text },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 16, paddingBottom: 8 },
  footer: { paddingTop: 12 },
});
