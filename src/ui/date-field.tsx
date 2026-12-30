import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { type Day, dayOf, parts, WEEK, weekday } from '../core/day';
import { Press } from './motion';
import { fieldStyle, IconButton, Label, Words } from './parts';
import { SHADE, useColours } from './theme';
import { fullDate, monthName, weekdayName, words } from './words';

/** A date with a calendar. Both phones get the same one, so the app needs no library for it. */
interface DateFieldProps {
  label: string;
  value: Day;
  /** Later days can't be chosen. */
  latest?: Day;
  onChange: (day: Day) => void;
}

export function DateField({ label, value, latest = Infinity, onChange }: DateFieldProps) {
  const c = useColours();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Label>{label}</Label>
      <Press
        smallest={0.98}
        aria-label={`${label}, ${fullDate(value)}`}
        onPress={() => setOpen(true)}
        style={[fieldStyle, styles.middle, { borderColor: c.fieldBorder }]}
      >
        <Words>{fullDate(value)}</Words>
      </Press>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={styles.shade}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} aria-label={words.close} />
          <Calendar
            value={value}
            latest={latest}
            onChoose={(day) => {
              setOpen(false);
              onChange(day);
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function Calendar({ value, latest, onChoose }: { value: Day; latest: Day; onChoose: (day: Day) => void }) {
  const c = useColours();
  const [shown, setShown] = useState(parts(value));
  const first = dayOf(shown.year, shown.month, 1);
  const length = dayOf(shown.year, shown.month + 1, 1) - first;
  const cells = [...Array<null>(weekday(first)).fill(null), ...Array.from({ length }, (_, i) => first + i)];
  const move = (months: number) => setShown(parts(dayOf(shown.year, shown.month + months, 1)));
  return (
    <Animated.View entering={ZoomIn.duration(200)} style={[styles.card, { backgroundColor: c.back }]}>
      <View style={styles.row}>
        <IconButton icon="back" label={words.monthBefore} onPress={() => move(-1)} />
        <Words kind="h3" style={styles.month}>
          {monthName(shown.month, shown.year)}
        </Words>
        <IconButton icon="go" label={words.monthAfter} onPress={() => move(1)} />
      </View>
      <View style={styles.row}>
        {WEEK.map((it) => (
          <Words key={it} kind="label" colour={c.dim} style={styles.name}>
            {weekdayName(it)}
          </Words>
        ))}
      </View>
      <View style={styles.days}>
        {cells.map((day, i) =>
          day === null ? (
            <View key={i} style={styles.cell} />
          ) : (
            <Press
              key={i}
              aria-label={fullDate(day)}
              aria-selected={day === value}
              disabled={day > latest}
              onPress={() => onChoose(day)}
              style={[styles.cell, day === value && { backgroundColor: c.primary }, day > latest && styles.off]}
            >
              <Words colour={day === value ? c.onPrimary : c.ink}>{parts(day).date}</Words>
            </Press>
          ),
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  middle: { justifyContent: 'center' },
  shade: { flex: 1, backgroundColor: SHADE, alignItems: 'center', justifyContent: 'center', padding: 18 },
  card: { width: '100%', maxWidth: 380, borderRadius: 24, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1, textAlign: 'center' },
  name: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 8 },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  off: { opacity: 0.3 },
  cell: { width: `${100 / 7}%`, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
