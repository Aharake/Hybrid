import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { MetricIcon } from './iconMap';
import { ReorderList } from './ReorderList';

export interface ArrangeItem {
  id: string;
  icon?: string;
  label: string;
  value: string;
  // When the list has an on/off switch (onToggle), whether this row is on.
  on?: boolean;
}

const ROW_H = 56;
const ROW_GAP = 8;

// A vertical drag-to-reorder list — hold the grip on the right of a row, drag it, and the
// other rows slide out of the way. `items` is the page's currently-visible tiles in their
// current order; `onReorder` gets the new id order whenever a drag changes it.
export function ArrangeMetricList({
  items,
  onReorder,
  onToggle,
  renderRight,
}: {
  items: ArrangeItem[];
  onReorder: (ids: string[]) => void;
  onToggle?: (id: string) => void;
  renderRight?: (item: ArrangeItem) => React.ReactNode;
}) {
  return (
    <ReorderList
      items={items}
      rowHeight={ROW_H}
      gap={ROW_GAP}
      onReorder={onReorder}
      renderItem={(item, grip) => (
        <View style={styles.row}>
          {!!item.icon && <MetricIcon id={item.icon} size={14} color={colors.neutral500} />}
          <Text style={[styles.label, onToggle && item.on === false && styles.labelOff]} numberOfLines={1}>
            {item.label}
          </Text>
          {renderRight ? (
            renderRight(item)
          ) : (
            <Text style={styles.value} numberOfLines={1}>
              {item.value}
            </Text>
          )}
          {onToggle && (
            <Switch
              value={item.on !== false}
              onValueChange={() => onToggle(item.id)}
              trackColor={{ false: colors.neutral300, true: colors.green }}
              thumbColor="#ededef"
              ios_backgroundColor={colors.neutral300}
              accessibilityLabel={`${item.label} ${item.on === false ? 'off' : 'on'}`}
            />
          )}
          {grip}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 14 },
  label: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, color: colors.text },
  labelOff: { color: colors.neutral500 },
  value: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.neutral500, maxWidth: 90 },
});
