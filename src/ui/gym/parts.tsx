import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { Exercise } from '../../core/exercises';
import { KG, type WorkSet } from '../../core/gym';
import { parseNumber, plainNumber } from '../../core/percent';
import { Icon } from '../icons';
import { Press, smooth } from '../motion';
import { Dim, Words } from '../parts';
import { type, useColours } from '../theme';
import { words } from '../words';
import { Figure } from './figures';

/** Quarter kilos need 2 decimals, such as 16.25. */
export const kilos = (weight: number) => String(weight / KG);
const weightText = (weight: number) => (weight === 0 ? words.bodyWeight : words.kg(kilos(weight)));
/** Such as "50 kg × 8" or "body weight, 40 sec". */
export function setText([weight, reps]: WorkSet, { unit }: Exercise): string {
  if (unit === 'sec') return weight === 0 ? words.seconds(reps) : `${weightText(weight)}, ${words.seconds(reps)}`;
  return weight === 0 ? words.reps(reps) : `${weightText(weight)} × ${reps}`;
}

export function ExerciseRow({ id, name, subtitle, end, onPress, ...props }: { id: string; name: string; subtitle: string; end?: ReactNode; onPress: () => void; role?: 'checkbox'; 'aria-checked'?: boolean }) {
  const c = useColours();
  return (
    <Press smallest={0.985} onPress={onPress} aria-label={name} {...props} style={[styles.row, { borderColor: c.line }]}>
      <View style={[styles.figure, { backgroundColor: c.soft }]}>
        <Figure id={id} finish width={76} />
      </View>
      <View style={styles.grow}>
        <Words kind="strong">{name}</Words>
        <Dim kind="small">{subtitle}</Dim>
      </View>
      {end ?? <Icon name="go" colour={c.dim} size={20} />}
    </Press>
  );
}

/** Start and finish of an exercise, side by side. */
export function Poses({ id }: { id: string }) {
  const { soft } = useColours();
  return (
    <View style={styles.poses}>
      {[false, true].map((finish) => (
        <View key={String(finish)} style={[styles.pose, { backgroundColor: soft }]}>
          <Figure id={id} finish={finish} width={140} />
          <Words kind="label">{finish ? words.finishPose : words.startPose}</Words>
        </View>
      ))}
    </View>
  );
}

interface StepperProps {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  /** What it shows instead of the number, such as "Body" for 0 kg. */
  text?: string;
  /** Numbers stay a multiple of this. */
  round?: number;
  /** Reads what the user types, when it is not a plain number. */
  read?: (text: string) => number | null;
  onChange: (value: number) => void;
}

/** A number with − and +. A tap on the number itself opens the keyboard. */
export function Stepper({ label, value, step, min, max, text, round = 1, read = parseNumber, onChange }: StepperProps) {
  const c = useColours();
  const [typed, setTyped] = useState<string | null>(null);
  const set = (next: number) => {
    const fits = Math.min(max, Math.max(min, Math.round(next / round) * round));
    if (fits !== value) onChange(fits);
  };
  const stop = () => {
    const number = read(typed ?? '');
    if (number !== null) set(number);
    setTyped(null);
  };
  return (
    <View style={[styles.stepper, { backgroundColor: c.soft }]}>
      <Press onPress={() => set(value - step)} aria-label={words.less(label)} style={styles.step}>
        <Words kind="h3" colour={c.primary}>
          −
        </Words>
      </Press>
      <TextInput
        aria-label={label}
        value={typed ?? text ?? plain(value)}
        onFocus={() => setTyped('')}
        onChangeText={setTyped}
        onEndEditing={stop}
        onBlur={stop}
        placeholder={text ?? plain(value)}
        placeholderTextColor={c.dim}
        inputMode="decimal"
        returnKeyType="done"
        maxLength={6}
        maxFontSizeMultiplier={1.2}
        selectionColor={c.primary}
        style={[type.strong, styles.number, { color: c.ink }]}
      />
      <Press onPress={() => set(value + step)} aria-label={words.more(label)} style={styles.step}>
        <Words kind="h3" colour={c.primary}>
          +
        </Words>
      </Press>
    </View>
  );
}

const plain = (value: number) => String(Math.round(value * 100) / 100);

/** A small bar chart. Each bar grows from the bottom. */
export function Columns({ values, label, colour }: { values: readonly number[]; label: string; colour?: string }) {
  const most = Math.max(1, ...values);
  return (
    <View style={styles.columns} accessible aria-label={`${label}: ${values.map(plainNumber).join(', ')}`}>
      {values.map((it, index) => (
        <Column key={index} part={it / most} index={index} colour={colour} />
      ))}
    </View>
  );
}

function Column({ part, index, colour }: { part: number; index: number; colour?: string }) {
  const { primary } = useColours();
  const height = useSharedValue(3);
  useEffect(() => height.set(withDelay(150 + index * 40, withTiming(Math.max(3, part * 80), smooth(480)))), [height, part, index]);
  return <Animated.View style={[styles.column, { backgroundColor: colour ?? primary }, useAnimatedStyle(() => ({ height: height.value }))]} />;
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 8, borderTopWidth: 1 },
  figure: { borderRadius: 13, paddingHorizontal: 4, paddingVertical: 3 },
  poses: { flexDirection: 'row', gap: 10 },
  pose: { flex: 1, borderRadius: 18, paddingTop: 12, paddingBottom: 10, alignItems: 'center', gap: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, minHeight: 48 },
  step: { width: 36, height: 48, alignItems: 'center', justifyContent: 'center' },
  number: { flex: 1, minWidth: 0, padding: 0, textAlign: 'center', lineHeight: undefined },
  columns: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 84 },
  column: { flex: 1, maxWidth: 40, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
});
