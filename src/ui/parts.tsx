import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type StyleProp, StyleSheet, Text, TextInput, type TextStyle, View, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  interpolateColor,
  LinearTransition,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Problem } from '../core/drafts';
import { FULL, type Percent, percentText } from '../core/percent';
import type { Tier } from '../core/plan';
import { CHECK_LENGTH, CHECK_PATH, Icon, type IconName } from './icons';
import { Press, Shake, smooth, Sparks } from './motion';
import { type, useColours } from './theme';
import { problems, words } from './words';

interface TextProps {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  kind?: keyof typeof type;
  colour?: string;
  /** Large text shrinks to one line instead of losing letters. */
  oneLine?: boolean;
  /** The most lines. A longer text ends with three dots. */
  lines?: number;
  /** For a place with a fixed height: the text grows a little with the setting of the phone, but not all the way. */
  fixed?: boolean;
}

export function Words({ children, style, kind = 'body', colour, oneLine, lines, fixed }: TextProps) {
  const { ink } = useColours();
  const isTitle = kind === 'h1' || kind === 'h2' || kind === 'h3';
  return (
    <Text
      style={[type[kind], { color: colour ?? ink }, style]}
      role={isTitle ? 'heading' : undefined}
      // A large title is easy to read already. With more, "Wednesday" would not fit on one line.
      maxFontSizeMultiplier={fixed || kind === 'h1' || kind === 'huge' ? 1.3 : undefined}
      numberOfLines={lines}
      {...(oneLine && { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.6 })}
    >
      {children}
    </Text>
  );
}

export const Dim = (props: TextProps) => <Words colour={useColours().dim} {...props} />;

type ButtonKind = 'main' | 'second' | 'text';

export function Button({ text, kind = 'main', onPress, style }: { text: string; kind?: ButtonKind; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useColours();
  const [back, front] = { main: [c.primary, c.onPrimary], second: [c.tint, c.onTint], text: ['transparent', c.primary] }[kind];
  return (
    <Press onPress={onPress} style={[styles.button, { backgroundColor: back, minHeight: kind === 'text' ? 46 : 52 }, style]}>
      <Words kind="button" colour={front} style={styles.centre}>
        {text}
      </Words>
    </Press>
  );
}

export function IconButton({ icon, label, onSky = false, onPress }: { icon: IconName; label: string; onSky?: boolean; onPress: () => void }) {
  const c = useColours();
  return (
    <Press onPress={onPress} aria-label={label} style={[styles.iconButton, onSky && { backgroundColor: c.pill }]}>
      <Icon name={icon} colour={onSky ? c.onPill : c.ink} />
    </Press>
  );
}

/**
 * A progress bar that fills up to [value]. [before] stays visible as a darker part, so the user sees what the last
 * task added.
 */
export function ProgressBar({ value, colour, before, wait = 160 }: { value: Percent; colour?: string; before?: Percent; wait?: number }) {
  const c = useColours();
  const filled = useSharedValue((before ?? 0) / FULL);
  useEffect(() => filled.set(withDelay(wait, withTiming(Math.min(1, value / FULL), smooth(750)))), [filled, value, wait]);
  const bar = useAnimatedStyle(() => ({ width: `${filled.value * 100}%` }));
  const backgroundColor = colour ?? c.primary;
  return (
    <View style={[styles.track, { backgroundColor: c.track }]} accessible aria-label={words.percent(percentText(value))}>
      <Animated.View style={[styles.fill, { backgroundColor, opacity: before === undefined ? 1 : 0.72 }, bar]} />
      {before !== undefined && <View style={[styles.fill, { backgroundColor, width: `${(Math.min(before, value) / FULL) * 100}%` }]} />}
    </View>
  );
}

/** Two or three choices in one line. The marker slides to the chosen one. */
export function Choice({ options, selected, onSelect }: { options: string[]; selected: number; onSelect: (index: number) => void }) {
  const c = useColours();
  const [width, setWidth] = useState(0);
  const at = useSharedValue(selected);
  useEffect(() => at.set(withSpring(selected, { damping: 20, stiffness: 300 })), [at, selected]);
  const one = width / options.length;
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * one }] }));
  return (
    <View style={[styles.choice, { backgroundColor: c.soft }]}>
      <View style={styles.row} role="radiogroup" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {selected >= 0 && <Animated.View style={[styles.marker, { width: one, backgroundColor: c.primary }, marker]} />}
        {options.map((option, index) => (
          <Press key={option} smallest={0.97} role="radio" aria-checked={index === selected} onPress={() => onSelect(index)} style={styles.option}>
            <Words kind="label" colour={index === selected ? c.onPrimary : c.dim} style={styles.centre}>
              {option}
            </Words>
          </Press>
        ))}
      </View>
    </View>
  );
}

/** Buttons for a choice from a list. With [many], more than one can be on. */
export function Chips({ names, isOn, many = false, onPress }: { names: readonly string[]; isOn: (index: number) => boolean; many?: boolean; onPress: (index: number) => void }) {
  return (
    <View style={styles.chips} role={many ? undefined : 'radiogroup'}>
      {names.map((name, index) => (
        <Chip key={index} name={name} on={isOn(index)} many={many} onPress={() => onPress(index)} />
      ))}
    </View>
  );
}

function Chip({ name, on, many, onPress }: { name: string; on: boolean; many: boolean; onPress: () => void }) {
  const c = useColours();
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => lit.set(withTiming(on ? 1 : 0, smooth(200))), [lit, on]);
  const back = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(lit.value, [0, 1], [c.soft, c.ink]) }));
  return (
    <Press role={many ? 'checkbox' : 'radio'} aria-checked={on} onPress={onPress}>
      <Animated.View style={[styles.chip, back]}>
        <Words kind="strong" colour={on ? c.back : c.ink}>
          {name}
        </Words>
      </Animated.View>
    </Press>
  );
}

export const Label = ({ children }: { children: string }) => (
  <Words kind="strong" style={styles.label}>
    {children}
  </Words>
);

const MAX_TEXT = 200;

interface FieldProps {
  label: string;
  value: string;
  hint?: string;
  number?: boolean;
  focus?: boolean;
  /** More lines, for a whole sentence. */
  long?: boolean;
  maxLength?: number;
  onChange: (value: string) => void;
}

export function Field({ label, value, hint, number = false, focus = false, long = false, maxLength, onChange }: FieldProps) {
  const c = useColours();
  const [active, setActive] = useState(false);
  return (
    <View>
      <Label>{label}</Label>
      <TextInput
        aria-label={label}
        value={value}
        onChangeText={onChange}
        placeholder={hint}
        placeholderTextColor={c.dim}
        maxLength={maxLength ?? (long ? 5 * MAX_TEXT : MAX_TEXT)}
        multiline={long}
        submitBehavior="blurAndSubmit"
        inputMode={number ? 'decimal' : 'text'}
        autoCapitalize="sentences"
        autoFocus={focus}
        returnKeyType="done"
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        selectionColor={c.primary}
        style={[type.body, styles.field, styles.input, { color: c.ink, borderColor: active ? c.primary : c.fieldBorder }, long && styles.long]}
      />
    </View>
  );
}

/** What is wrong in a form. It shakes once for each try. */
export function Mistake({ problem, tries }: { problem?: Problem; tries: number }) {
  const { error } = useColours();
  if (!problem) return null;
  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.mistake} role="alert" aria-live="polite">
      <Shake count={tries}>
        <Words kind="strong" colour={error}>
          {problems[problem]}
        </Words>
      </Shake>
    </Animated.View>
  );
}

/** A part of a form that comes and goes. What is below it slides. */
export const Part = ({ show = true, children }: { show?: boolean; children: ReactNode }) =>
  show && (
    <Animated.View entering={FadeIn.duration(220).delay(60)} exiting={FadeOut.duration(120)} layout={LinearTransition.duration(260)}>
      {children}
    </Animated.View>
  );

interface ListRowProps {
  title: string;
  subtitle?: string;
  end?: string;
  icon?: ReactNode;
  onPress: () => void;
}

/** A line in a list that opens something. */
export function ListRow({ title, subtitle, end, icon, onPress }: ListRowProps) {
  const c = useColours();
  return (
    <Press smallest={0.985} onPress={onPress} style={[styles.listRow, { borderColor: c.line }]}>
      {icon}
      <View style={styles.grow}>
        <Words kind="strong">{title}</Words>
        {!!subtitle && <Dim kind="small">{subtitle}</Dim>}
      </View>
      {!!end && <Dim kind="small">{end}</Dim>}
      <Icon name="go" colour={c.dim} size={20} />
    </Press>
  );
}

/** A name on the left and its value on the right. */
export function ValueRow({ name, value, first = false, colour }: { name: string; value: string; first?: boolean; colour?: string }) {
  const { line } = useColours();
  return (
    <View style={[styles.valueRow, { borderColor: line, borderTopWidth: first ? 0 : 1 }]}>
      <Words style={styles.grow}>{name}</Words>
      <Words kind="strong" colour={colour} style={styles.end}>
        {value}
      </Words>
    </View>
  );
}

export function Card({ warm = false, style, children }: { warm?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const c = useColours();
  return <View style={[styles.card, { backgroundColor: warm ? c.warm : c.soft, borderRadius: warm ? 20 : 16 }, style]}>{children}</View>;
}

/** How important a task is, in one word. */
export function TierTag({ tier }: { tier: Tier }) {
  const c = useColours();
  const [back, front] = [
    [c.primary, c.onPrimary],
    [c.tint, c.onTint],
    [c.track, c.ink],
  ][tier];
  return (
    <View style={[styles.tag, { backgroundColor: back }]}>
      <Words kind="label" colour={front}>
        {words.tiers[tier]}
      </Words>
    </View>
  );
}

export const ColourDot = ({ colour }: { colour: string }) => <View style={[styles.dot, { backgroundColor: colour }]} />;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The square that the user checks. The check mark draws itself, the box jumps, and small blocks fly away. */
export function CheckBox({ done, colour }: { done: boolean; colour: string }) {
  const line = useSharedValue(done ? 1 : 0);
  const size = useSharedValue(1);
  const sparks = useSharedValue(0);
  const was = useRef(done);
  useEffect(() => {
    if (was.current === done) return;
    was.current = done;
    line.set(done ? withDelay(90, withTiming(1, smooth(260))) : withTiming(0, smooth(120)));
    if (done) {
      size.set(0.6);
      size.set(withSpring(1, { damping: 7, stiffness: 420, mass: 0.6 }));
      sparks.set(0);
      sparks.set(withTiming(1, smooth(650)));
    }
  }, [done, line, size, sparks]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - line.value) }));
  return (
    <View style={styles.checkPlace}>
      <Sparks time={sparks} colour={colour} />
      <Animated.View style={[styles.check, { borderColor: colour, backgroundColor: done ? colour : 'transparent' }, jump]}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <AnimatedPath
            d={CHECK_PATH}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[CHECK_LENGTH, CHECK_LENGTH + 10]}
            opacity={done ? 1 : 0}
            animatedProps={drawn}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { textAlign: 'center' },
  end: { textAlign: 'right', flexShrink: 1 },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row' },
  button: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  track: { height: 12, borderRadius: 5, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5 },
  choice: { borderRadius: 16, padding: 4 },
  marker: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 12 },
  option: { flex: 1, minHeight: 44, paddingHorizontal: 6, paddingVertical: 4, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderRadius: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 18, marginBottom: 7 },
  field: { minHeight: 56, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14 },
  // A line height moves the text inside a field on Android.
  long: { minHeight: 84, height: undefined, paddingTop: 13, paddingBottom: 13, textAlignVertical: 'top' },
  input: { lineHeight: undefined, paddingVertical: 0 },
  mistake: { marginTop: 10 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 57, paddingVertical: 9, borderTopWidth: 1 },
  valueRow: { flexDirection: 'row', gap: 12, paddingVertical: 9 },
  card: { paddingHorizontal: 15, paddingVertical: 14 },
  tag: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 1 },
  dot: { width: 14, height: 14, borderRadius: 4 },
  checkPlace: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  check: { width: 28, height: 28, borderRadius: 9, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
});

export const fieldStyle = styles.field;
