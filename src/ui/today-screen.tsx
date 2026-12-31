import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { districtOf, projectsNow } from '../core/city';
import { type Day, weekday } from '../core/day';
import { moodDay, MOODS } from '../core/mood';
import { percentText, plainNumber } from '../core/percent';
import { DUE_SOON, hasDays, isDone, type Plan, type Task, XP_TASK } from '../core/plan';
import { CityPicture, type CityProps, SkyThings } from './city';
import { useData, useDesk } from './desk';
import { Icon, type IconName } from './icons';
import { Item, Press } from './motion';
import type { Tab } from './navigation';
import { OfferReminder } from './reminders-screen';
import { Button, Card, CheckBox, Choice, Dim, IconButton, TierTag, Words } from './parts';
import { NoteRow } from './notes/note-screens';
import { doneSheet } from './sheets';
import { EDGE, useColours } from './theme';
import { dueText, longDate, weekText, words } from './words';

export function TodayScreen() {
  const { plan, day, mood } = useData();
  const { store, open, navigator } = useDesk();
  const onSky = useColours().onSkies[mood];
  const plots = useMemo(() => {
    const projects = projectsNow(plan, day);
    return projects.length > 0 ? [districtOf(plan, projects)] : [];
  }, [plan, day]);
  const { now: today, later, extra } = moodDay(plan, day, mood);
  const habits = today.filter(hasDays);
  const picked = today.filter((it) => !hasDays(it));
  const forTomorrow = plan.toPick(day + 1).filter((it) => it.pickedFor === day + 1).length;
  const pick = (chosen: Day) => navigator.go({ screen: 'pick', day: chosen });
  const left = today.filter((it) => !plan.doneRow(it, day)).length;
  const days = words.days(plan.streak(day));
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Sky city={plots.length > 0 ? { plots, label: words.cityLabel, height: 356, tap: true } : undefined}>
        <View style={styles.row} pointerEvents="box-none">
          <Words kind="h1" colour={onSky} style={styles.grow}>
            {longDate(day)}
          </Words>
          <IconButton icon="menu" label={words.menu} onSky onPress={() => open({ kind: 'menu' })} />
        </View>
        <View style={styles.pills} pointerEvents="box-none">
          <Pill text={words.level(plan.level)} onPress={() => open({ kind: 'level' })} />
          <Pill text={days} icon="fire" label={words.streakLabel(days)} onPress={() => open({ kind: 'level' })} />
        </View>
      </Sky>
      {plan.projects.length === 0 ? (
        <Empty tab="today">
          <Button text={words.firstProject} onPress={() => navigator.go({ screen: 'projectForm', id: 0 })} />
          <Button text={words.importPlan} kind="text" onPress={() => navigator.go({ screen: 'import' })} />
        </Empty>
      ) : (
        <>
          <View style={styles.side}>
            <Choice options={words.moods} selected={mood} onSelect={(it) => store.setMood(MOODS[it])} />
          </View>
          {mood > 0 && <Forgotten />}
          <Item style={[styles.title, styles.row]}>
            <Words kind="h3" style={styles.grow}>
              {mood === 0 ? words.thenStop : words.picked}
            </Words>
            {today.length > 0 && <Dim kind="small">{left > 0 ? words.left(left) : words.allDone}</Dim>}
          </Item>
          {picked.length === 0 && (mood > 0 || habits.length === 0) && (
            <Item style={[styles.side, styles.gap]}>
              <Dim>{later.length > 0 ? words.nothingSmall : words.nothingPicked}</Dim>
              {later.length === 0 && <Button text={words.pickToday} onPress={() => pick(day)} />}
            </Item>
          )}
          {picked.map((it) => (
            <TodayTask key={it.id} task={it} />
          ))}
          <Section title={words.everyDay} tasks={habits} />
          <Section title={words.extra} tasks={extra} />
          <Later tasks={later} />
          <OfferReminder />
          <Item style={styles.tomorrow}>
            {picked.length > 0 && <Button text={words.pickToday} kind="text" onPress={() => pick(day)} />}
            <Button text={forTomorrow > 0 ? words.pickedTomorrow(forTomorrow) : words.pickTomorrow} kind="second" onPress={() => pick(day + 1)} />
          </Item>
          <Evaluate />
        </>
      )}
    </ScrollView>
  );
}

/** The notes of today, one tap to write another, and on Sunday the weekly review. */
function Evaluate() {
  const { notes, day } = useData();
  const { open, navigator } = useDesk();
  const c = useColours();
  return [
    <Item key="title" style={styles.title}>
      <Words kind="h3">{words.evaluateToday}</Words>
    </Item>,
    ...notes
      .filter((it) => it.day === day)
      .map((it) => (
        <Item key={it.id} style={styles.side}>
          <NoteRow note={it} />
        </Item>
      )),
    <Item key="write" style={styles.tomorrow}>
      <Press smallest={0.985} onPress={() => open({ kind: 'note', id: 0 })} style={[styles.write, { borderColor: c.fieldBorder }]}>
        <Dim>{words.whatImprove}</Dim>
      </Press>
      {weekday(day) === 6 && <Button text={words.startReview} kind="second" onPress={() => navigator.go({ screen: 'review' })} />}
    </Item>,
  ];
}

/** Tasks that wait in the list and should not be forgotten. */
function Forgotten() {
  const { plan, day } = useData();
  const { navigator } = useDesk();
  const { dueSoon, notFinished } = plan.forgotten(day);
  if (dueSoon.length + notFinished.length === 0) return null;
  return (
    <Item style={styles.forgotten}>
      <Press smallest={0.985} onPress={() => navigator.go({ screen: 'pick', day })}>
        <Card warm>
          <Words kind="strong">{words.forgotten}</Words>
          {dueSoon.length > 0 && <Words>{words.dueSoon(dueSoon.length)}</Words>}
          {notFinished.length > 0 && <Words>{words.notFinished(notFinished.length)}</Words>}
        </Card>
      </Press>
    </Item>
  );
}

function Section({ title, tasks }: { title: string; tasks: readonly Task[] }) {
  if (tasks.length === 0) return null;
  return [
    <Item key="title" style={styles.title}>
      <Words kind="h3">{title}</Words>
    </Item>,
    ...tasks.map((it) => <TodayTask key={it.id} task={it} />),
  ];
}

/** Picked tasks that the user can leave for another day. The app asks about them again tomorrow. */
function Later({ tasks }: { tasks: readonly Task[] }) {
  const { open } = useDesk();
  const { line } = useColours();
  if (tasks.length === 0) return null;
  return [
    <Item key="title" style={styles.title}>
      <Words kind="h3">{words.canWait}</Words>
    </Item>,
    ...tasks.map((it) => (
      <Item key={it.id} style={styles.side}>
        <Press smallest={0.985} onPress={() => open({ kind: 'task', taskId: it.id })} style={[styles.later, { borderColor: line }]}>
          <Words kind="strong">{it.title}</Words>
          <Dim kind="small">{words.asksTomorrow}</Dim>
        </Press>
      </Item>
    )),
  ];
}

/** One sky. It appears slowly when the mood changes. */
function MoodSky({ sky, on }: { sky: string; on: boolean }) {
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => shown.set(withTiming(on ? 1 : 0, { duration: 700 })), [shown, on]);
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundImage: sky }, useAnimatedStyle(() => ({ opacity: shown.value }))]} />;
}

/** The top of a screen. The page below it starts with round corners. */
type SkyCity = Pick<CityProps, 'plots' | 'label' | 'shows' | 'wait' | 'tap'> & {
  /** The height of the whole sky, without the space for the clock of the phone. */
  height: number;
};

/** The top of a screen. With a [city], the 3D picture stands behind the title. */
export function Sky({ city, children }: { city?: SkyCity; children: ReactNode }) {
  const { mood } = useData();
  const c = useColours();
  const { top } = useSafeAreaInsets();
  const [title, setTitle] = useState(0);
  const height = Math.max((city?.height ?? 0) + top, title + 210);
  return (
    <View style={[{ backgroundImage: c.skies[1] }, city && { height }]}>
      {[0, 2].map((it) => (
        <MoodSky key={it} sky={c.skies[it]} on={mood === it} />
      ))}
      {city && title > 0 && (
        <View style={StyleSheet.absoluteFill}>
          <SkyThings top={title} />
          <CityPicture {...city} height={height} top={title} bottom={BELOW_CITY} />
        </View>
      )}
      <View
        pointerEvents="box-none"
        onLayout={({ nativeEvent }) => setTitle(nativeEvent.layout.height)}
        style={[styles.sky, { paddingTop: top + 16 }, city && styles.overCity]}
      >
        {children}
      </View>
      <View style={[styles.round, { backgroundColor: c.back }, city && styles.end]} />
    </View>
  );
}

function Pill({ text, icon, label = text, onPress }: { text: string; icon?: IconName; label?: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Press onPress={onPress} aria-label={label} style={[styles.pill, { backgroundColor: c.pill }]}>
      {icon && <Icon name={icon} colour={c.onPill} size={19} />}
      <Words kind="strong" colour={c.onPill}>
        {text}
      </Words>
    </Press>
  );
}

function TodayTask({ task }: { task: Task }) {
  const { plan, day, gym } = useData();
  const { open, finish, navigator } = useDesk();
  const c = useColours();
  const project = plan.project(task.projectId);
  if (!project) return null;
  const done = plan.doneRow(task, day);
  const gain = done ? (done.earned ? words.plusPercent(percentText(done.earned)) : words.done) : gainText(plan, task);
  const openResult = () => {
    if (!done) return;
    if (gym?.habit.id === task.id) navigator.go({ screen: 'gymLog', id: done.id });
    else open(doneSheet(plan, done));
  };
  return (
    <Item style={[styles.task, done ? { borderColor: c.line } : { borderColor: c.soft, backgroundColor: c.soft }]}>
      <Press
        onPress={() => (done ? openResult() : finish(task.id))}
        aria-label={done ? words.openResultOf(task.title) : words.finishNamed(task.title)}
        style={styles.tick}
      >
        <CheckBox done={!!done} />
      </Press>
      <Press smallest={0.985} onPress={() => (done ? openResult() : open({ kind: 'task', taskId: task.id }))} style={styles.taskText}>
        <View style={styles.grow}>
          <Words kind="strong" colour={done ? c.dim : c.ink} style={done && styles.crossed}>
            {task.title}
          </Words>
          <View style={styles.under}>
            {!hasDays(task) && <TierTag tier={task.tier} />}
            <Dim kind="small" style={styles.underText}>
              {task.timesAWeek === null ? underTitle(task, project.name, day) : `${project.name}, ${weekText(plan, task, day)}`}
            </Dim>
          </View>
        </View>
        <Dim kind="label">{gain}</Dim>
      </Press>
    </Item>
  );
}

function underTitle(task: Task, project: string, day: number): string {
  if (task.result !== null) return words.withResult(project, task.resultName ?? words.result, plainNumber(task.result));
  if (!isDone(task) && task.due !== null && task.due <= day + DUE_SOON) return `${project}, ${dueText(task.due, day)}`;
  if (task.standard !== null) return words.withStandard(project, plainNumber(task.standard));
  return project;
}

/** What finishing this task gives, such as "+25%", "+25 or 50%" or "+20 XP". */
export function gainText(plan: Plan, task: Task): string {
  const normal = plan.contribution(task);
  if (task.reached !== null) return words.plusPercentOr(percentText(normal), percentText(task.reached));
  return normal > 0 ? words.plusPercent(percentText(normal)) : words.plusXp(XP_TASK);
}

export function Empty({ tab, children }: { tab: Tab; children?: ReactNode }) {
  const [title, text] = words.empty[tab];
  return (
    <View style={styles.empty}>
      <Words kind="h3" style={styles.centre}>
        {title}
      </Words>
      <Dim style={[styles.centre, styles.emptyText]}>{text}</Dim>
      {children}
    </View>
  );
}

/** The round corners of the page, and a little air. */
const BELOW_CITY = 42;

const styles = StyleSheet.create({
  overCity: { paddingBottom: 8 },
  end: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  later: { minHeight: 56, paddingVertical: 9, borderTopWidth: 1 },
  write: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, justifyContent: 'center' },
  page: { paddingBottom: 28 },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  side: { paddingHorizontal: EDGE },
  sky: { paddingHorizontal: EDGE, paddingBottom: 26 },
  round: { height: 26, borderTopLeftRadius: 26, borderTopRightRadius: 26, marginBottom: -1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 5 },
  gap: { gap: 12 },
  forgotten: { marginHorizontal: EDGE, marginTop: 20 },
  tomorrow: { marginHorizontal: EDGE, marginTop: 14, gap: 6 },
  // With large text, the line moves below the tier.
  under: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7, marginTop: 2 },
  underText: { flexShrink: 1 },
  title: { paddingHorizontal: EDGE, marginTop: 24, marginBottom: 11 },
  task: { flexDirection: 'row', alignItems: 'center', marginHorizontal: EDGE, marginBottom: 10, minHeight: 66, borderRadius: 18, borderWidth: 1.5 },
  tick: { width: 56, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  taskText: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingRight: 13 },
  crossed: { textDecorationLine: 'line-through' },
  empty: { paddingHorizontal: EDGE + 8, paddingVertical: 26, gap: 7 },
  emptyText: { marginBottom: 9 },
  centre: { textAlign: 'center' },
});
