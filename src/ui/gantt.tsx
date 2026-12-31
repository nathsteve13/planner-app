import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { type Day, monthStarts, parts } from '../core/day';
import { FULL, type Percent, percentText } from '../core/percent';
import { SMOOTH, smooth } from './motion';
import { Choice, Words } from './parts';
import { EDGE, useColours } from './theme';
import { fullDate, shortMonth, words } from './words';

/** One line of the chart: a milestone, or a project inside it. */
export interface GanttRow {
  readonly key: string;
  readonly title: string;
  readonly start: Day;
  readonly end: Day;
  readonly progress: Percent;
  /** Its bar is thinner. */
  readonly isMilestone: boolean;
  readonly late?: boolean;
  /** A gym goes on for years, so it does not decide how much time the chart shows. */
  readonly isEndless?: boolean;
  /** Due dates of open tasks, as small marks on the bar. */
  readonly due?: readonly Day[];
  readonly onPress: () => void;
}

/** How many days fit on the screen. The first one shows the whole plan. */
const ZOOMS = [Infinity, 365, 92];
const MONTH_LABEL = 62;
const BAR = 16;

/** Milestones and projects as bars on a time line. The names stay in place while the time moves below them. */
export function Gantt({ rows, today }: { rows: GanttRow[]; today: Day }) {
  const c = useColours();
  const { width: screen, fontScale } = useWindowDimensions();
  const [zoom, setZoom] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);
  const planned = rows.filter((it) => !it.isEndless);
  const last = planned.length > 0 ? Math.max(today, ...planned.map((it) => it.end)) : today + 365;
  const months = monthStarts(Math.min(today, ...rows.map((it) => it.start)), last);
  const from = months[0];
  const starts = months.slice(0, -1);
  const days = months[months.length - 1] - from;
  const room = screen - 2 * EDGE;
  const zooms = ZOOMS.filter((it, index) => index === 0 || days > it * 1.3);
  const oneDay = room / Math.min(days, zooms[Math.min(zoom, zooms.length - 1)]);
  const width = days * oneDay;
  const x = (day: Day) => (day - from) * oneDay;
  const everyMonths = [1, 3, 6, 12].find((it) => it * 30 * oneDay >= MONTH_LABEL) ?? 12;
  const title = 21 * Math.min(fontScale, 1.3);
  const head = 28 + 18 * Math.min(fontScale, 1.3);
  const row = title + BAR + 16;

  // A closer look starts a little before today, because that is what the user works on now.
  const showToday = (animated: boolean) => scroll.current?.scrollTo({ x: Math.max(0, x(today) - room / 5), animated });
  const first = useRef(true);
  useEffect(() => {
    showToday(!first.current);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oneDay]);

  return (
    <View>
      {zooms.length > 1 && (
        <View style={styles.zoom}>
          <Choice options={words.zooms.slice(0, zooms.length)} selected={Math.min(zoom, zooms.length - 1)} onSelect={setZoom} />
        </View>
      )}
      <View>
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.side}>
          <View style={{ width, height: head + rows.length * row }}>
            <View pointerEvents="none" style={[styles.today, { left: x(today) + oneDay / 2 - 1, backgroundColor: c.primary }]} />
            {starts.map((month, index) => (
              <View key={month} style={[styles.month, { left: x(month), borderColor: index % everyMonths === 0 ? c.line : c.soft }]} />
            ))}
            {starts.map((month, index) => {
              const { month: number, year } = parts(month);
              if (index % everyMonths !== 0) return null;
              return (
                <View key={month} style={[styles.monthName, { left: x(month) + 1, backgroundColor: c.back }]}>
                  <Words kind="label" colour={c.dim} fixed>
                    {index === 0 ? `${shortMonth(number)} ${year}` : number === 1 ? String(year) : shortMonth(number)}
                  </Words>
                </View>
              );
            })}
            {rows.map((it, index) => (
              <Pressable
                key={it.key}
                role="button"
                aria-label={words.ganttLabel(it.title, fullDate(it.start), fullDate(it.end), percentText(it.progress))}
                onPress={it.onPress}
                style={({ pressed }) => [styles.line, { top: head + index * row, height: row, paddingTop: title + 3, opacity: pressed ? 0.6 : 1 }]}
              >
                <Bar row={it} index={index} x={x(it.start)} width={Math.max(8, Math.min(width, x(it.end + 1)) - x(it.start))} />
                {it.due?.map((day, n) => (
                  <View key={n} style={[styles.due, { left: x(day) + oneDay / 2 - 4, top: title + BAR - 1, borderColor: c.back, backgroundColor: c.ink }]} />
                ))}
              </Pressable>
            ))}
            <View pointerEvents="none" style={[styles.todayName, { left: Math.min(width - 54, Math.max(0, x(today) - 24)), backgroundColor: c.primary }]}>
              <Words kind="label" colour={c.onPrimary} fixed>
                {words.today}
              </Words>
            </View>
          </View>
        </ScrollView>
        <View pointerEvents="none" style={styles.names} aria-hidden>
          {rows.map((it, index) => (
            <View key={it.key} style={[styles.name, { top: head + index * row, height: title }]}>
              <View style={[styles.behind, { backgroundColor: c.back }]}>
                <Words kind={it.isMilestone ? 'button' : 'small'} colour={it.late ? c.error : c.ink} lines={1} fixed>
                  {it.late ? words.lateNamed(it.title) : it.title}
                </Words>
              </View>
              <View style={styles.grow} />
              <View style={{ backgroundColor: c.back }}>
                <Words kind="label" colour={c.dim} fixed>
                  {words.percent(percentText(it.progress))}
                </Words>
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** It grows from its start, and its dark part shows the progress. */
function Bar({ row, index, x, width }: { row: GanttRow; index: number; x: number; width: number }) {
  const c = useColours();
  const grown = useSharedValue(0);
  useEffect(() => grown.set(withDelay(Math.min(index, 10) * 45, withTiming(1, smooth(520)))), [grown, index]);
  const growing = useAnimatedStyle(() => ({ transform: [{ scaleX: grown.value }] }));
  return (
    <Animated.View layout={LinearTransition.duration(320).easing(SMOOTH)} style={[styles.bar, row.isMilestone && styles.thin, { left: x, width }, growing]}>
      <View style={[styles.fill, styles.rest, { backgroundColor: c.ink }]} />
      <View style={[styles.fill, { backgroundColor: c.ink, width: `${(row.progress / FULL) * 100}%` }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  zoom: { paddingHorizontal: EDGE, marginBottom: 14 },
  side: { paddingHorizontal: EDGE },
  grow: { flex: 1 },
  month: { position: 'absolute', top: 24, bottom: 0, borderLeftWidth: 1 },
  monthName: { position: 'absolute', top: 25, paddingHorizontal: 3 },
  line: { position: 'absolute', left: 0, right: 0 },
  bar: { height: BAR, borderRadius: 6, overflow: 'hidden', transformOrigin: 'left' },
  thin: { height: 8, marginTop: 4, borderRadius: 3 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  rest: { right: 0, opacity: 0.28 },
  due: { position: 'absolute', width: 9, height: 9, borderRadius: 2, borderWidth: 1.5, transform: [{ rotate: '45deg' }] },
  today: { position: 'absolute', top: 18, bottom: 0, width: 2, borderRadius: 1 },
  todayName: { position: 'absolute', top: 0, height: 20, borderRadius: 7, paddingHorizontal: 8, justifyContent: 'center' },
  names: { position: 'absolute', left: EDGE, right: EDGE, top: 0, bottom: 0 },
  name: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  behind: { flexShrink: 1, paddingRight: 8 },
});
