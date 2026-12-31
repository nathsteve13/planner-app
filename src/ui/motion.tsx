import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, Text, type TextStyle, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { plainNumber } from '../core/percent';
import { projectColour } from './theme';

// The rules for every movement are in docs/animations.md. When the phone asks for less motion, Reanimated jumps
// to the end of each animation by itself. Only the pauses and the counting numbers here have to look at it.

export const SMOOTH = Easing.bezier(0.2, 0.8, 0.2, 1);
export const smooth = (duration = 320) => ({ duration, easing: SMOOTH });
const QUICK = { damping: 14, stiffness: 420, mass: 0.6 };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PressProps extends Omit<PressableProps, 'style' | 'children'> {
  smallest?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** A button that gets a little smaller under the finger. */
export function Press({ smallest = 0.94, style, ...props }: PressProps) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      role="button"
      {...props}
      onPressIn={() => scale.set(withSpring(smallest, QUICK))}
      onPressOut={() => scale.set(withSpring(1, QUICK))}
      style={[style, pressed]}
    />
  );
}

/** A line of a list. It pops in, leaves, and moves when another line comes or goes. */
export const Item = ({ children, style, wait = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; wait?: number }) => (
  <Animated.View
    layout={LinearTransition.duration(300).easing(SMOOTH)}
    entering={FadeIn.duration(260).delay(wait)}
    exiting={FadeOut.duration(160)}
    style={style}
  >
    {children}
  </Animated.View>
);

/** Counts from [from] to [to], such as "25%" to "50%". Screen readers hear only the end. */
interface CountingProps {
  from?: number;
  to: number;
  wait?: number;
  unit?: string;
  style: StyleProp<TextStyle>;
}

export function CountingText({ from = 0, to, wait = 0, unit = '%', style }: CountingProps) {
  const still = useReducedMotion();
  const [start] = useState(from);
  const [part, setPart] = useState(still || start === to ? 1 : 0);
  useEffect(() => {
    if (still || start === to) return;
    let frame = 0;
    const begin = performance.now() + wait;
    const step = () => {
      const time = Math.min(1, Math.max(0, (performance.now() - begin) / 750));
      setPart(1 - (1 - time) ** 3);
      if (time < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [start, to, wait, still]);
  const end = `${plainNumber(to)}${unit}`;
  return (
    <Text style={style} aria-label={end}>
      {part === 1 ? end : `${plainNumber(unit ? start + (to - start) * part : Math.round(start + (to - start) * part))}${unit}`}
    </Text>
  );
}

/** Shakes once each time [count] grows, for a mistake in a form. */
export function Shake({ count, children }: { count: number; children: ReactNode }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (count > 0) x.set(withSequence(...[-7, 7, -5, 5, 0].map((to) => withTiming(to, { duration: 60, easing: Easing.linear }))));
  }, [count, x]);
  return <Animated.View style={useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))}>{children}</Animated.View>;
}

const SPARKS = 9;

/** Small blocks that fly away from the middle when [time] goes from 0 to 1. */
export const Sparks = ({ time, colour }: { time: SharedValue<number>; colour: string }) => (
  <View style={styles.middle} pointerEvents="none">
    {Array.from({ length: SPARKS }, (_, i) => (
      <Spark key={i} i={i} time={time} colour={colour} />
    ))}
  </View>
);

function Spark({ i, time, colour }: { i: number; time: SharedValue<number>; colour: string }) {
  const angle = (2 * Math.PI * i) / SPARKS + 0.3;
  const far = 34 + 9 * (i % 3);
  const side = 6 + (i % 3) * 2;
  const flying = useAnimatedStyle(() => {
    const t = time.value;
    return {
      opacity: t === 0 ? 0 : 1 - t,
      transform: [
        { translateX: Math.cos(angle) * far * t },
        { translateY: (Math.sin(angle) + 0.3) * far * t },
        { rotate: `${t * 200}deg` },
        { scale: 1 - 0.6 * t },
      ],
    };
  });
  return <Animated.View style={[styles.spark, { width: side, height: side, backgroundColor: colour }, flying]} />;
}

const PAPERS = 34;
/** The same "random" number for the same paper, so a new render never makes the confetti jump. */
const chance = (i: number, n: number) => Math.abs(Math.sin(i * 127.1 + n * 311.7) * 43758.5) % 1;

/** Confetti for a new level and a finished project. It lies over the content and never takes a tap. */
export function Confetti({ wait = 0 }: { wait?: number }) {
  const still = useReducedMotion();
  const [size, setSize] = useState<{ width: number; height: number }>();
  const time = useSharedValue(0);
  useEffect(() => {
    if (!still) time.set(withDelay(wait, withTiming(1, { duration: 2200, easing: Easing.linear })));
  }, [still, time, wait]);
  if (still) return null;
  return (
    <View style={styles.over} pointerEvents="none" onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size && Array.from({ length: PAPERS }, (_, i) => <Paper key={i} i={i} time={time} {...size} />)}
    </View>
  );
}

function Paper({ i, time, width, height }: { i: number; time: SharedValue<number>; width: number; height: number }) {
  const side = 7 + chance(i, 1) * 7;
  const start = chance(i, 2) * 0.2;
  const x = chance(i, 3) * width;
  const drift = (chance(i, 4) - 0.5) * 0.35 * width;
  const fall = (0.55 + chance(i, 5) * 0.45) * height;
  const turn = (chance(i, 6) - 0.5) * 900;
  const falling = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (time.value - start) / (1 - start)));
    return {
      opacity: t === 0 ? 0 : Math.min(1, (1 - t) * 4),
      transform: [{ translateX: x + drift * t }, { translateY: fall * t - side }, { rotate: `${turn * t}deg` }],
    };
  });
  return <Animated.View style={[styles.paper, { width: side, height: side, backgroundColor: projectColour(i) }, falling]} />;
}

const styles = StyleSheet.create({
  middle: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', borderRadius: 2.5 },
  over: { position: 'absolute', inset: 0, overflow: 'hidden' },
  paper: { position: 'absolute', left: 0, top: 0, borderRadius: 2.5 },
});
