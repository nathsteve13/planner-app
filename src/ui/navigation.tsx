import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Day } from '../core/day';
import type { Data } from '../data/store';
import { DataContext, useData } from './desk';
import { smooth } from './motion';
import type { PickTarget } from './gym/choose-screens';
import { useColours } from './theme';

// The app has few screens, so a list of open places does the job of a navigation library.

export type Tab = 'today' | 'milestones' | 'evaluate' | 'gym';
export const TABS: Tab[] = ['today', 'milestones', 'evaluate', 'gym'];

/** One screen with what it shows. An [id] of 0 means something new. */
export type Place =
  | { screen: Tab | 'backup' | 'reminders' }
  | { screen: 'milestone' | 'milestoneForm'; id: number }
  | { screen: 'project'; id: number; isNew?: boolean }
  | { screen: 'gymSession' | 'gymHistory' | 'exercises' }
  | { screen: 'import'; text?: string }
  | { screen: 'ownExercise'; exercise?: string }
  | { screen: 'review' }
  | { screen: 'note'; id: number }
  | { screen: 'gymSets' | 'exercise'; exercise: string }
  | { screen: 'gymPick'; target: PickTarget }
  | { screen: 'gymRoutine'; day?: number }
  | { screen: 'gymLog'; id: number }
  | { screen: 'gymDone'; rowId: number; newLevel: number | null }
  | { screen: 'pick'; day: Day }
  | { screen: 'projectForm'; id: number; milestoneId?: number }
  | { screen: 'taskForm'; id: number; projectId: number };

export const tabOf = (place: Place): Tab | null => {
  if (place.screen === 'project' || place.screen === 'milestone') return 'milestones';
  return TABS.find((it) => it === place.screen) ?? null;
};

/** Where a new screen comes from. */
type Move = 'forward' | 'back' | 'left' | 'right';

interface Open {
  readonly key: number;
  readonly place: Place;
}

interface Way {
  readonly stack: readonly Open[];
  readonly move: Move;
}

let lastKey = 0;
const open = (place: Place): Open => ({ key: ++lastKey, place });

export interface Navigator {
  readonly way: Way;
  readonly place: Place;
  readonly canGoBack: boolean;
  go: (place: Place) => void;
  back: () => void;
  tab: (tab: Tab) => void;
  /** Opens something new with the tab behind it, and not the form. */
  land: (tab: Tab, ...places: Place[]) => void;
  /** Goes to a place beside this one, so Back returns to the same list. */
  swap: (place: Place) => void;
}

export function useNavigator(): Navigator {
  const [way, setWay] = useState<Way>(() => ({ stack: [open({ screen: 'today' })], move: 'forward' }));
  const place = way.stack[way.stack.length - 1].place;
  return useMemo(
    () => ({
      way,
      place,
      canGoBack: way.stack.length > 1 || place.screen !== 'today',
      go: (to) => setWay(({ stack }) => ({ stack: [...stack, open(to)], move: 'forward' })),
      // From another tab, the first Back returns to Today.
      back: () =>
        setWay(({ stack }) => ({ stack: stack.length > 1 ? stack.slice(0, -1) : [open({ screen: 'today' })], move: 'back' })),
      tab: (tab) =>
        setWay((old) => {
          const now = old.stack[old.stack.length - 1].place;
          if (now.screen === tab) return old;
          const step = TABS.indexOf(tab) - TABS.indexOf(tabOf(now) ?? tab);
          return { stack: [open({ screen: tab })], move: step > 0 ? 'right' : step < 0 ? 'left' : 'back' };
        }),
      land: (tab, ...places) => setWay({ stack: [open({ screen: tab }), ...places.map(open)], move: 'forward' }),
      swap: (to) => setWay(({ stack }) => ({ stack: [...stack.slice(0, -1), open(to)], move: 'forward' })),
    }),
    [way, place],
  );
}

/** How far a screen moves, as a part of its width: where the new one starts and where the old one ends. */
const DISTANCE: Record<Move, [number, number]> = {
  forward: [0.26, -0.1],
  back: [-0.1, 0.26],
  right: [0.14, -0.14],
  left: [-0.14, 0.14],
};

/**
 * Shows the top screen. The screens below it stay ready, so they are where the user left them.
 * The screen that leaves keeps showing what it showed, also when its project was just deleted.
 */
export function Stage({ way, width, render }: { way: Way; width: number; render: (place: Place) => ReactNode }) {
  const data = useData();
  const top = way.stack[way.stack.length - 1];
  const [shown, setShown] = useState<{ top: Open; data: Data; leaving?: Open & { data: Data } }>({ top, data });
  if (shown.top.key !== top.key) setShown({ top, data, leaving: { ...shown.top, data: shown.data } });
  else if (shown.data !== data) setShown({ ...shown, data });

  const { leaving } = shown;
  const isBelow = way.stack.some((it) => it.key === leaving?.key);
  return [...way.stack, ...(leaving && !isBelow ? [leaving] : [])].map(({ key, place }) => {
    const isLeaving = key === leaving?.key && key !== top.key;
    return (
      <Layer
        key={key}
        role={key === top.key ? 'top' : isLeaving ? 'leaving' : 'below'}
        move={way.move}
        width={width}
        isFirst={!leaving && way.stack.length === 1}
        onGone={() => setShown((now) => (now.leaving?.key === key ? { ...now, leaving: undefined } : now))}
      >
        <DataContext value={isLeaving ? leaving.data : data}>{render(place)}</DataContext>
      </Layer>
    );
  });
}

interface LayerProps {
  role: 'top' | 'leaving' | 'below';
  move: Move;
  width: number;
  isFirst: boolean;
  onGone: () => void;
  children: ReactNode;
}

function Layer({ role, move, width, isFirst, onGone, children }: LayerProps) {
  const { back } = useColours();
  const [startsHere] = useState(isFirst);
  const time = useSharedValue(startsHere ? 1 : 0);
  useEffect(() => {
    if (role === 'top' && time.get() < 1) time.set(withTiming(1, smooth(320)));
    if (role === 'leaving') {
      time.set(0);
      time.set(
        withTiming(1, smooth(240), (finished) => {
          if (finished) scheduleOnRN(onGone);
        }),
      );
    }
    if (role === 'below') time.set(0);
    // Only a new role starts a movement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);
  const [from, to] = DISTANCE[move];
  const isTop = role === 'top';
  const moving = useAnimatedStyle(() => ({
    opacity: isTop ? Math.min(1, time.value * 1.3) : 1 - time.value,
    transform: [{ translateX: width * (isTop ? from * (1 - time.value) : to * time.value) }],
  }));
  const zIndex = isTop === (move === 'back') ? 0 : 1;
  return (
    <Animated.View
      pointerEvents={isTop ? 'auto' : 'none'}
      aria-hidden={!isTop}
      style={[StyleSheet.absoluteFill, { backgroundColor: back, zIndex }, moving, role === 'below' && styles.hidden]}
    >
      <LayoutAnimationConfig skipEntering skipExiting>
        {children}
      </LayoutAnimationConfig>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ hidden: { display: 'none' } });
