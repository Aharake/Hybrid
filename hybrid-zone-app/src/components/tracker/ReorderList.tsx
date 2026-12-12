import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { colors } from '@/theme/trackerTokens';

// Six dots: the grip you hold to drag a row.
function Grip() {
  return (
    <View style={styles.grip}>
      {[0, 1, 2].map((r) => (
        <View key={r} style={styles.gripRow}>
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
      ))}
    </View>
  );
}

interface RowProps<T> {
  item: T;
  k: number; // this row's place in the list when it was set up; it never changes
  total: number;
  pitch: number;
  height: number;
  slots: SharedValue<number[]>; // where every row sits right now (row k is in slot slots[k])
  startSlots: SharedValue<number[]>;
  activeK: SharedValue<number>;
  target: SharedValue<number>;
  dragY: SharedValue<number>;
  instant: SharedValue<boolean>;
  onDrop: (from: number, to: number) => void;
  renderItem: (item: T, grip: React.ReactNode) => React.ReactNode;
}

function Row<T extends { id: string }>({ item, k, total, pitch, height, slots, startSlots, activeK, target, dragY, instant, onDrop, renderItem }: RowProps<T>) {
  // Everything that moves is a UI-thread calculation on shared values; the only calls back
  // to JS go through runOnJS (a plain function called from a worklet aborts the app).
  const gesture = Gesture.Pan()
    .activateAfterLongPress(160)
    .onStart(() => {
      const start = slots.value;
      startSlots.value = start;
      activeK.value = k;
      target.value = start[k];
      dragY.value = 0;
    })
    .onUpdate((e) => {
      dragY.value = e.translationY;
      const a = startSlots.value[k];
      const t = Math.max(0, Math.min(total - 1, Math.round(a + e.translationY / pitch)));
      if (t === target.value) return;
      target.value = t;
      // The rows between where it started and where it is now slide one place to make room.
      const next: number[] = [];
      for (let j = 0; j < total; j++) {
        const s = startSlots.value[j];
        if (j === k) next.push(s);
        else if (a < s && s <= t) next.push(s - 1);
        else if (t <= s && s < a) next.push(s + 1);
        else next.push(s);
      }
      slots.value = next;
    })
    .onEnd(() => {
      const a = startSlots.value[k];
      const t = target.value;
      const next = slots.value.slice();
      next[k] = t;
      slots.value = next;
      activeK.value = -1; // the row eases from under the finger into its slot
      runOnJS(onDrop)(a, t);
    })
    .onFinalize((_e, success) => {
      if (!success && activeK.value === k) {
        slots.value = startSlots.value;
        activeK.value = -1;
      }
    });

  const style = useAnimatedStyle(() => {
    const moved = (slots.value[k] - k) * pitch;
    if (activeK.value === k) {
      return { transform: [{ translateY: moved + dragY.value }, { scale: 1.03 }], zIndex: 10, shadowOpacity: 0.45, elevation: 8 };
    }
    // Rows added or removed snap into place; after a drag they ease into it.
    return { transform: [{ translateY: instant.value ? moved : withTiming(moved, { duration: 200 }) }, { scale: instant.value ? 1 : withTiming(1, { duration: 160 }) }], zIndex: 0, shadowOpacity: 0, elevation: 0 };
  });

  const grip = (
    <GestureDetector gesture={gesture}>
      <View hitSlop={10} accessibilityLabel="Hold and drag to reorder">
        <Grip />
      </View>
    </GestureDetector>
  );

  return <Animated.View style={[styles.row, { top: k * pitch, height }, style]}>{renderItem(item, grip)}</Animated.View>;
}

// A vertical list of equal-height rows that can be reordered: hold the grip, drag, and the
// other rows slide out of the way as you go. The rows draw themselves (renderItem gets
// the grip to place); onReorder gets the new id order once you let go.
export function ReorderList<T extends { id: string }>({
  items,
  rowHeight,
  gap = 0,
  onReorder,
  renderItem,
}: {
  items: T[];
  rowHeight: number;
  gap?: number;
  onReorder: (ids: string[]) => void;
  renderItem: (item: T, grip: React.ReactNode) => React.ReactNode;
}) {
  const pitch = rowHeight + gap;
  const key = items.map((i) => i.id).join(',');
  const [baseIds, setBaseIds] = useState(items.map((i) => i.id));
  const orderRef = useRef(baseIds); // ids in the order they are on screen now
  const settled = useRef(key); // the order the parent was last told about
  const slots = useSharedValue<number[]>(baseIds.map((_, i) => i));
  const startSlots = useSharedValue<number[]>(baseIds.map((_, i) => i));
  const activeK = useSharedValue(-1);
  const target = useSharedValue(-1);
  const dragY = useSharedValue(0);
  const instant = useSharedValue(false);

  // Rows added or removed, or put in another order from outside: start over from there.
  useEffect(() => {
    if (key === settled.current) return;
    settled.current = key;
    const ids = items.map((i) => i.id);
    orderRef.current = ids;
    setBaseIds(ids);
    instant.value = true;
    slots.value = ids.map((_, i) => i);
    activeK.value = -1;
    setTimeout(() => {
      instant.value = false;
    }, 80);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDrop = (from: number, to: number) => {
    if (from === to) return;
    const next = [...orderRef.current];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    orderRef.current = next;
    settled.current = next.join(',');
    onReorder(next);
  };

  if (!items.length) return null;
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));

  return (
    <View style={{ height: baseIds.length * pitch - gap }}>
      {baseIds.map((id, k) => {
        const item = byId[id];
        if (!item) return null;
        return (
          <Row
            key={id}
            item={item}
            k={k}
            total={baseIds.length}
            pitch={pitch}
            height={rowHeight}
            slots={slots}
            startSlots={startSlots}
            activeK={activeK}
            target={target}
            dragY={dragY}
            instant={instant}
            onDrop={handleDrop}
            renderItem={renderItem}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, shadowColor: '#000', shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  grip: { gap: 3, padding: 6 },
  gripRow: { flexDirection: 'row', gap: 3 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.neutral500 },
});
