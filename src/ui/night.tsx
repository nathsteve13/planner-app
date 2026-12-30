import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Day } from '../core/day';

/** When a new day comes while the app is open, a short night passes over the screen with its moon. A tap goes through it. */
export function Night({ day, width }: { day: Day; width: number }) {
  const still = useReducedMotion();
  const [last, setLast] = useState(day);
  const time = useSharedValue(0);
  const passes = last !== day;
  useEffect(() => {
    if (!passes) return;
    time.set(0);
    time.set(withTiming(1, { duration: still ? 0 : 1200 }, () => scheduleOnRN(setLast, day)));
  }, [passes, day, still, time]);
  const sky = useAnimatedStyle(() => ({ opacity: Math.sin(Math.PI * time.value) }));
  const moon = useAnimatedStyle(() => ({
    transform: [{ translateX: width * (1.1 * time.value - 0.1) }, { translateY: 260 - 170 * Math.sin(Math.PI * time.value) }],
  }));
  if (!passes || still) return null;
  return (
    <Animated.View style={[styles.sky, sky]} pointerEvents="none" aria-hidden>
      <Animated.View style={[styles.moon, moon]}>
        <View style={styles.shade} />
      </Animated.View>
    </Animated.View>
  );
}

const SKY = '#0F1A44';
const styles = StyleSheet.create({
  sky: { position: 'absolute', inset: 0, backgroundColor: SKY },
  moon: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#F6E9D2', overflow: 'hidden' },
  shade: { position: 'absolute', left: 16, top: -6, width: 50, height: 50, borderRadius: 25, backgroundColor: SKY },
});
