import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDesk } from './desk';
import { Icon } from './icons';
import { Press } from './motion';
import { type Tab } from './navigation';
import { Words } from './parts';
import { useColours } from './theme';
import { words } from './words';

export function TabBar({ selected, adding }: { selected: Tab | null; adding: boolean }) {
  const c = useColours();
  const { bottom } = useSafeAreaInsets();
  if (!selected) return null;
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOutDown.duration(160)}
      style={[styles.bar, { borderColor: c.line, backgroundColor: c.back, paddingBottom: bottom + 6 }]}
      role="tablist"
    >
      <TabButton tab="today" selected={selected} />
      <TabButton tab="milestones" selected={selected} />
      <Plus adding={adding} />
      <TabButton tab="evaluate" selected={selected} />
      <TabButton tab="gym" selected={selected} />
    </Animated.View>
  );
}

/** The + turns into a cross while the Add sheet is open. */
function Plus({ adding }: { adding: boolean }) {
  const c = useColours();
  const { open } = useDesk();
  const turn = useSharedValue(0);
  useEffect(() => turn.set(withSpring(adding ? 135 : 0, { damping: 13, stiffness: 260 })), [adding, turn]);
  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Press onPress={() => open({ kind: 'add' })} aria-label={words.add} style={[styles.plus, { backgroundColor: c.primary }]}>
      <Animated.View style={turned}>
        <Icon name="plus" colour={c.onPrimary} size={26} />
      </Animated.View>
    </Press>
  );
}

function TabButton({ tab, selected }: { tab: Tab; selected: Tab }) {
  const c = useColours();
  const { navigator } = useDesk();
  const on = tab === selected;
  const lit = useSharedValue(on ? 1 : 0);
  const jump = useSharedValue(0);
  useEffect(() => {
    lit.set(withSpring(on ? 1 : 0, { damping: 18, stiffness: 320 }));
    if (on) {
      jump.set(-5);
      jump.set(withSpring(0, { damping: 6, stiffness: 320, mass: 0.6 }));
    }
  }, [on, lit, jump]);
  const marker = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ scaleX: 0.4 + 0.6 * lit.value }] }));
  const icon = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }] }));
  const colour = on ? c.primary : c.dim;
  return (
    <Press role="tab" aria-selected={on} aria-label={words.tabs[tab]} onPress={() => navigator.tab(tab)} style={styles.tab}>
      <Animated.View style={[styles.marker, { backgroundColor: c.tint }, marker]} />
      <Animated.View style={[styles.icon, icon]}>
        <Icon name={tab} colour={colour} />
      </Animated.View>
      <View>
        <Words kind="label" colour={colour} oneLine>
          {words.tabs[tab]}
        </Words>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 6, paddingHorizontal: 6 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 },
  marker: { position: 'absolute', top: 1, width: 56, height: 28, borderRadius: 11 },
  icon: { height: 28, justifyContent: 'center' },
  plus: { width: 54, height: 54, borderRadius: 17, marginHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
});
