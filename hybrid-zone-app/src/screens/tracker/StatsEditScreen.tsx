import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrangeMetricList } from '@/components/tracker/ArrangeMetricList';
import { Overline } from '@/components/tracker/v2';
import { MinusIcon, PlusIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useHomeStore } from '@/store/homeStore';
import { BLOCKS, type BlockId, type BlockSize } from '@/engine/homeStats';

// Home → Stats → Edit: drag to reorder, S / M / L to resize, − to hide, + to add.
export function StatsEditScreen() {
  const navigation = useNavigation();
  const { layout, setLayout, resetLayout } = useHomeStore();
  const shown = new Set(layout.map((b) => b.id));
  const more = (Object.keys(BLOCKS) as BlockId[]).filter((id) => !shown.has(id));

  const setSize = (id: BlockId, size: BlockSize) => setLayout(layout.map((b) => (b.id === id ? { ...b, size } : b)));
  const remove = (id: BlockId) => setLayout(layout.filter((b) => b.id !== id));
  const add = (id: BlockId) => setLayout([...layout, { id, size: BLOCKS[id].sizes[0] }]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable onPress={resetLayout} hitSlop={8}>
          <Text style={styles.side}>Reset</Text>
        </Pressable>
        <Text style={styles.title}>Edit stats</Text>
        <Pressable style={styles.done} onPress={() => navigation.goBack()}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.hint}>Hold ≡ and drag to reorder. Tap S, M or L to resize. Tap − to hide a block.</Text>
        <Overline>On your stats · {layout.length}</Overline>
        <ArrangeMetricList
          items={layout.map((b) => ({ id: b.id, label: BLOCKS[b.id].title, value: BLOCKS[b.id].period }))}
          onReorder={(ids) => setLayout(ids.map((id) => layout.find((b) => b.id === id)!).filter(Boolean))}
          renderRight={(item) => {
            const id = item.id as BlockId;
            const cur = layout.find((b) => b.id === id)?.size;
            return (
              <View style={styles.right}>
                {BLOCKS[id].sizes.map((sz) => (
                  <Pressable key={sz} onPress={() => setSize(id, sz)} style={[styles.size, cur === sz && styles.sizeOn]} accessibilityLabel={`Size ${sz}`}>
                    <Text style={[styles.sizeText, cur === sz && styles.sizeTextOn]}>{sz}</Text>
                  </Pressable>
                ))}
                <Pressable onPress={() => remove(id)} style={styles.minus} accessibilityLabel={`Hide ${item.label}`}>
                  <MinusIcon size={14} color={colors.text} />
                </Pressable>
              </View>
            );
          }}
        />
        {more.length > 0 && (
          <>
            <Overline style={{ marginTop: 12 }}>More blocks · tap + to add</Overline>
            {more.map((id) => (
              <View key={id} style={styles.moreRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moreTitle}>{BLOCKS[id].title}</Text>
                  <Text style={styles.moreSub}>{BLOCKS[id].period}</Text>
                </View>
                <Pressable onPress={() => add(id)} style={styles.plus} accessibilityLabel={`Add ${BLOCKS[id].title}`}>
                  <PlusIcon size={14} color={colors.onLight} />
                </Pressable>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  side: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted },
  title: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  done: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.text, justifyContent: 'center' },
  doneText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.onLight },
  scroll: { padding: 16, gap: 10, paddingBottom: 40 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.subtle },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  size: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  sizeOn: { backgroundColor: colors.text },
  sizeText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.muted },
  sizeTextOn: { color: colors.onLight },
  minus: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  moreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14 },
  moreTitle: { fontFamily: fonts.semiBold, fontSize: 14.5, color: colors.text },
  moreSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 1 },
  plus: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
});
