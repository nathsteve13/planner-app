import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Linking, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { type Muscle } from '../core/exercises';
import { linksIn, readGuide } from '../core/guide';
import { FULL, parseNumber, type Percent, percentText, plainNumber } from '../core/percent';
import {
  hasDays, isDone, isHabit, isWeekly, isOpen as isOpenProject, type Plan, reachedStandard, type Task, XP_PROJECT, XP_STANDARD_REACHED, XP_TASK, xpForLevel, xpOf,
} from '../core/plan';
import { version as VERSION } from '../../package.json';
import type { Backup } from '../data/backup';
import type { Data } from '../data/store';
import { addWidget } from '../widget/home-screen';
import { exportAll } from './backup-screen';
import { BuildingPicture } from './city';
import { DataContext, useData, useDesk } from './desk';
import { WhenChoice } from './pick-screen';
import { MuscleSheet } from './gym/muscle-sheet';
import { CategorySheet, NoteSheet } from './notes/note-sheets';
import { Confetti, CountingText, Press, smooth } from './motion';
import { Button, Card, CheckBox, Dim, Field, ListRow, Mistake, ProgressBar, ValueRow, Words } from './parts';
import { EDGE, GOLD, ON_GOLD, SHADE, type, useColours } from './theme';
import { dueText, fullDate, repeatText, weekText, words } from './words';

/** What can slide up over a screen. */
export type Sheet =
  | { kind: 'add' | 'menu' | 'level' | 'widget' }
  | { kind: 'restore'; backup: Backup }
  | { kind: 'note'; id: number; category?: string; projectId?: number }
  | { kind: 'category' }
  | { kind: 'muscle'; muscle: Muscle }
  | { kind: 'task' | 'result'; taskId: number }
  | { kind: 'done'; rowId: number; before: Percent; newLevel: number | null }
  | { kind: 'complete' | 'delete'; projectId: number };

/** Opens the result of a task that was finished before. */
export const doneSheet = (plan: Plan, row: Task): Sheet => ({
  kind: 'done',
  rowId: row.id,
  before: Math.max(0, plan.progress(row.projectId) - (row.earned ?? 0)),
  newLevel: null,
});

/** The sheet slides up, and it can be pulled down to close. While it leaves, it keeps showing what it showed. */
export function SheetHost({ sheet }: { sheet: Sheet | null }) {
  const data = useData();
  const [kept, setKept] = useState<{ sheet: Sheet; data: Data } | null>(null);
  if (sheet && (kept?.sheet !== sheet || kept.data !== data)) setKept({ sheet, data });
  if (!kept) return null;
  return (
    <DataContext value={kept.data}>
      <Panel sheet={kept.sheet} leaving={!sheet} onGone={() => setKept(null)} />
    </DataContext>
  );
}

function Panel({ sheet, leaving, onGone }: { sheet: Sheet; leaving: boolean; onGone: () => void }) {
  const c = useColours();
  const { close } = useDesk();
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  /** How far the sheet is below its place. */
  const y = useSharedValue(height);
  useEffect(() => {
    if (!leaving) y.set(withTiming(0, smooth(380)));
    else {
      y.set(
        withTiming(height, { duration: 240 }, (finished) => {
          if (finished) scheduleOnRN(onGone);
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);
  const pull = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_, { dy }) => y.set(Math.max(0, dy)),
        onPanResponderRelease: (_, { dy, vy }) => {
          if (dy > 110 || (vy > 0.6 && dy > 24)) close();
          else y.set(withSpring(0, { damping: 18, stiffness: 260 }));
        },
        onPanResponderTerminate: () => y.set(withSpring(0)),
      }),
    [close, y],
  );
  const shade = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, y.value / (height * 0.6)) }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const party = sheet.kind === 'complete' || (sheet.kind === 'done' && sheet.newLevel !== null);
  return (
    <View style={styles.over} pointerEvents={leaving ? 'none' : 'auto'} aria-modal>
      <Animated.View style={[styles.over, { backgroundColor: SHADE }, shade]}>
        <Pressable style={styles.grow} onPress={close} aria-label={words.close} />
      </Animated.View>
      <Animated.View style={[styles.place, panel]} pointerEvents="box-none">
        <Animated.View layout={LinearTransition.duration(260)} style={[styles.panel, { backgroundColor: c.back, maxHeight: height - top - 24 }]}>
          <View style={styles.pull} {...pull.panHandlers}>
            <View style={[styles.grip, { backgroundColor: c.fieldBorder }]} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: bottom + 20 }]}>
            <Animated.View key={keyOf(sheet)} entering={FadeIn.duration(260)}>
              {contentOf(sheet)}
            </Animated.View>
          </ScrollView>
          {party && <Confetti wait={700} />}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const keyOf = (sheet: Sheet) => `${sheet.kind} ${'rowId' in sheet ? `${sheet.rowId} ${sheet.before}` : ''}`;

function contentOf(sheet: Sheet): ReactNode {
  switch (sheet.kind) {
    case 'add':
      return <AddSheet />;
    case 'menu':
      return <MenuSheet />;
    case 'widget':
      return <WidgetSheet />;
    case 'level':
      return <LevelSheet />;
    case 'note':
      return <NoteSheet {...sheet} />;
    case 'category':
      return <CategorySheet />;
    case 'muscle':
      return <MuscleSheet muscle={sheet.muscle} />;
    case 'restore':
      return <RestoreSheet backup={sheet.backup} />;
    case 'task':
      return <TaskSheet id={sheet.taskId} />;
    case 'result':
      return <ResultSheet id={sheet.taskId} />;
    case 'done':
      return <DoneSheet {...sheet} />;
    case 'complete':
      return <CompleteSheet id={sheet.projectId} />;
    case 'delete':
      return <DeleteSheet id={sheet.projectId} />;
  }
}

function AddSheet() {
  const { plan } = useData();
  const { navigator, open, close } = useDesk();
  const { place } = navigator;
  const project = place.screen === 'project' ? plan.project(place.id) : undefined;
  const here = project && isOpenProject(project) ? project.id : 0;
  const milestoneId = place.screen === 'milestone' ? place.id : project?.milestoneId;
  return (
    <>
      <Words kind="h1" style={styles.title}>
        {words.add}
      </Words>
      {plan.projects.some(isOpenProject) && (
        <ListRow
          title={words.task}
          subtitle={words.addTaskText}
          onPress={() => {
            close();
            navigator.go({ screen: 'taskForm', id: 0, projectId: here });
          }}
        />
      )}
      <ListRow title={words.note} subtitle={words.whatImprove} onPress={() => open({ kind: 'note', id: 0, projectId: here || undefined })} />
      <ListRow
        title={words.project}
        subtitle={words.addProjectText}
        onPress={() => {
          close();
          navigator.go({ screen: 'projectForm', id: 0, milestoneId: milestoneId ?? undefined });
        }}
      />
      <ListRow
        title={words.milestone}
        subtitle={words.addMilestoneText}
        onPress={() => {
          close();
          navigator.go({ screen: 'milestoneForm', id: 0 });
        }}
      />
      <ListRow
        title={words.importPlan}
        subtitle={words.importText}
        onPress={() => {
          close();
          navigator.go({ screen: 'import' });
        }}
      />
    </>
  );
}

function MenuSheet() {
  const { navigator, close, open } = useDesk();
  return (
    <>
      <Words kind="h1" style={styles.title}>
        {words.menu}
      </Words>
      <ListRow
        title={words.weeklyReview}
        subtitle={words.weeklyReviewText}
        onPress={() => {
          close();
          navigator.go({ screen: 'review' });
        }}
      />
      <ListRow
        title={words.backup}
        subtitle={words.backupText}
        onPress={() => {
          close();
          navigator.go({ screen: 'backup' });
        }}
      />
      {/* The iPhone has no reminders yet, and there are no other settings. */}
      {Platform.OS !== 'ios' && (
        <ListRow
          title={words.settings}
          subtitle={words.settingsText}
          onPress={() => {
            close();
            navigator.go({ screen: 'reminders' });
          }}
        />
      )}
      {Platform.OS === 'android' && (
        <ListRow title={words.widget} subtitle={words.widgetText} onPress={() => open({ kind: 'widget' })} />
      )}
      <Dim kind="small" style={styles.gap}>
        {words.version(VERSION)}
        {'\n'}
        {words.bodyCredit}
      </Dim>
    </>
  );
}

function WidgetSheet() {
  const { close, say } = useDesk();
  const add = async (name: 'PlannerWide' | 'PlannerTall') => {
    close();
    if (!(await addWidget(name))) say(words.widgetByHand);
  };
  return (
    <>
      <Words kind="h1" style={styles.title}>
        {words.widget}
      </Words>
      <ListRow title={words.widgetWide} subtitle={words.widgetWideText} onPress={() => add('PlannerWide')} />
      <ListRow title={words.widgetTall} subtitle={words.widgetTallText} onPress={() => add('PlannerTall')} />
      <Dim kind="small" style={styles.gap}>
        {words.widgetHelp}
      </Dim>
    </>
  );
}

function LevelSheet() {
  const { plan, day } = useData();
  const start = xpForLevel(plan.level);
  const size = xpForLevel(plan.level + 1) - start;
  const inside = plan.xp - start;
  return (
    <>
      <Words kind="h1">{words.level(plan.level)}</Words>
      <Dim style={styles.under}>{words.xpToLevel(inside, size, plan.level + 1)}</Dim>
      <ProgressBar value={Math.round((inside / size) * FULL)} wait={200} />
      <View style={styles.gap}>
        <ValueRow first name={words.streak} value={words.days(plan.streak(day))} />
        <ValueRow name={words.xpTask} value={words.xp(XP_TASK)} />
        <ValueRow name={words.xpStandard} value={words.xp(XP_STANDARD_REACHED)} />
        <ValueRow name={words.xpProject} value={words.xp(XP_PROJECT)} />
      </View>
      <Dim style={styles.gap}>{words.levelHelp}</Dim>
    </>
  );
}

function TaskSheet({ id }: { id: number }) {
  const { plan, day, gym } = useData();
  const { store, navigator, close, finish, startGym } = useDesk();
  const isGym = gym?.habit.id === id;
  const task = plan.task(id);
  const project = task && plan.project(task.projectId);
  if (!project) return null;
  const { standard, reached, contribution } = task;
  const normal = plan.contribution(task);
  const name = task.resultName ?? words.result;
  const when = hasDays(task) ? repeatText(task.repeat) : isWeekly(task) ? weekText(plan, task, day) : dueText(task.due, day);
  const isToday = !hasDays(task) || plan.isDue(task, day);
  const { place } = navigator;
  return (
    <>
      <Words kind="h1">{task.title}</Words>
      <Dim style={styles.under}>{`${project.name}, ${when}`}</Dim>
      {!hasDays(task) && !isDone(task) && (
        <View style={styles.when}>
          <WhenChoice pickedFor={task.pickedFor} onChange={(it) => store.pick(id, it)} />
        </View>
      )}
      {standard !== null && reached !== null ? (
        <>
          <ValueRow first name={words.below(name, plainNumber(standard))} value={words.plusPercent(percentText(normal))} />
          <ValueRow name={words.orHigher(name, plainNumber(standard))} value={words.plusPercent(percentText(reached))} />
        </>
      ) : (
        normal > 0 && (
          <ValueRow first name={isHabit(task) ? words.eachTimeAdds : words.finishingAdds} value={words.plusPercent(percentText(normal))} />
        )
      )}
      {isHabit(task) && !!contribution && (
        <ValueRow name={words.wholeHabit} value={words.habitOf(percentText(plan.habitEarned(id)), percentText(contribution))} />
      )}
      {!isGym && <GuideOf task={task} />}
      <View style={styles.buttons}>
        {!isToday && <Dim style={styles.centre}>{words.notToday}</Dim>}
        {isToday && !plan.doneRow(task, day) && (
          <Button
            text={isGym ? words.startSession : standard === null ? words.finishNow : words.finishWithResult}
            onPress={() => (isGym ? startGym() : finish(id))}
          />
        )}
        <Button
          text={words.editTask}
          kind="second"
          onPress={() => {
            close();
            navigator.go({ screen: 'taskForm', id, projectId: project.id });
          }}
        />
        {!(place.screen === 'project' && place.id === project.id) && (
          <Button
            text={words.openProject}
            kind="text"
            onPress={() => {
              close();
              navigator.go({ screen: 'project', id: project.id });
            }}
          />
        )}
      </View>
    </>
  );
}

/** What the task explains, with its links, and its boxes. A tick is saved at once. */
function GuideOf({ task }: { task: Task }) {
  const { store, say } = useDesk();
  const { line } = useColours();
  const { about, steps } = readGuide(task.details);
  return (
    <>
      {about !== '' && (
        <Words style={styles.gap}>
          {linksIn(about).map(({ text, link }, i) =>
            link ? (
              <Text key={i} role="link" style={styles.link} onPress={() => void Linking.openURL(link).catch(() => say(words.noBrowser))}>
                {text}
              </Text>
            ) : (
              text
            ),
          )}
        </Words>
      )}
      {steps.length > 0 && (
        <View style={styles.gap}>
          <View style={styles.stepsHead}>
            <Words kind="strong">{words.doneWhen}</Words>
            <Dim kind="small">{words.stepsDone(steps.filter((it) => it.done).length, steps.length)}</Dim>
          </View>
          {steps.map((it, i) => (
            <Press
              key={i}
              smallest={0.985}
              role="checkbox"
              aria-checked={it.done}
              aria-label={it.text}
              onPress={() => store.tickStep(task.id, i)}
              style={[styles.step, { borderColor: line }]}
            >
              <CheckBox done={it.done} />
              <Words style={styles.grow}>{it.text}</Words>
            </Press>
          ))}
        </View>
      )}
    </>
  );
}

function ResultSheet({ id }: { id: number }) {
  const { plan } = useData();
  const { store, open, close } = useDesk();
  const task = plan.task(id);
  const [text, setText] = useState(task?.result == null ? '' : plainNumber(task.result));
  const [tries, setTries] = useState(0);
  if (!task || task.standard === null) return null;
  const { standard } = task;
  const name = task.resultName ?? words.result;
  const result = parseNumber(text);
  const normal = plan.contribution(task);
  const save = () => {
    if (result === null) return setTries(tries + 1);
    const done = store.finish(id, result, isDone(task));
    if (done) open({ kind: 'done', ...done });
  };
  return (
    <>
      <Words kind="h1">{task.title}</Words>
      <Field label={words.yourResult(name)} value={text} number focus onChange={setText} />
      <Outcome text={words.below(name, plainNumber(standard))} gives={normal} on={result !== null && result < standard} />
      <Outcome text={words.orHigher(name, plainNumber(standard))} gives={task.reached ?? normal} on={result !== null && result >= standard} />
      <Mistake problem={tries > 0 && result === null ? 'badResult' : undefined} tries={tries} />
      <View style={styles.buttons}>
        <Button text={words.saveResult} onPress={save} />
        {!isDone(task) && <Button text={words.notFinishedYet} kind="text" onPress={close} />}
      </View>
    </>
  );
}

/** One of the two outcomes. The one that fits the typed result lights up. */
function Outcome({ text, gives, on }: { text: string; gives: Percent; on: boolean }) {
  const c = useColours();
  const lit = useSharedValue(0);
  useEffect(() => lit.set(withTiming(on ? 1 : 0, smooth(220))), [lit, on]);
  const light = useAnimatedStyle(() => ({ opacity: lit.value }));
  const front = on ? c.onPrimary : c.ink;
  return (
    <View style={[styles.outcome, { backgroundColor: c.soft }]}>
      <Animated.View style={[styles.over, { backgroundColor: c.primary }, light]} />
      <Words colour={front} style={styles.grow}>
        {text}
      </Words>
      <Words kind="number" colour={front}>
        {words.plusPercent(percentText(gives))}
      </Words>
    </View>
  );
}

function DoneSheet({ rowId, before, newLevel }: { rowId: number; before: Percent; newLevel: number | null }) {
  const { plan } = useData();
  const { store, navigator, open, close, say } = useDesk();
  const { ink } = useColours();
  const row = plan.task(rowId);
  const project = row && plan.project(row.projectId);
  if (!project) return null;
  const task = (row.habitId !== null && plan.task(row.habitId)) || row;
  const { result, standard } = row;
  const earned = row.earned ?? 0;
  const now = plan.progress(project.id);
  const isOpen = isOpenProject(project);
  const { place } = navigator;
  return (
    <>
      {/* The new blocks fall on the building. A habit without a % adds none. */}
      {earned > 0 && <BuildingPicture key={rowId} project={project} added={now - before} shows="drop" label={words.buildingLabel(project.name)} />}
      <View style={styles.row}>
        <Words kind="h1">{earned > 0 ? words.plusPercent(percentText(earned)) : words.plusXp(xpOf(row))}</Words>
        <Dim style={[styles.grow, styles.end]}>{task.title}</Dim>
      </View>
      {result !== null && standard !== null && (
        <View style={styles.result}>
          <Words kind="strong">{`${row.resultName ?? words.result} ${plainNumber(result)}`}</Words>
          <Words>
            {reachedStandard(row) ? words.resultReached(plainNumber(standard)) : words.resultBelow(plainNumber(standard), percentText(earned))}
          </Words>
        </View>
      )}
      {/* A habit without a % of its own gives only XP, so there is no progress to show. */}
      {earned > 0 && (
        <>
          <Dim>{words.plusXp(xpOf(row))}</Dim>
          <View style={[styles.row, styles.change]}>
            <Words kind="strong" style={styles.grow}>
              {project.name}
            </Words>
            <Dim>{words.from(percentText(before))}</Dim>
            <CountingText from={before / 1000} to={now / 1000} wait={450} style={[type.number, { color: ink }]} />
          </View>
          <ProgressBar value={now} before={before} wait={450} />
        </>
      )}
      {newLevel !== null && <NewLevel level={newLevel} />}
      <View style={styles.buttons}>
        {isOpen && plan.isFull(project.id) ? (
          <Button
            text={words.seeFinishedProject}
            onPress={() => {
              close();
              if (!(place.screen === 'project' && place.id === project.id)) navigator.go({ screen: 'project', id: project.id });
            }}
          />
        ) : (
          <Button text={words.keepGoing} onPress={close} />
        )}
        {/* A confirmed project is finished, so its tasks stay as they are. */}
        {isOpen && standard !== null && (
          <Button text={words.changeResult} kind="second" onPress={() => open({ kind: 'result', taskId: row.id })} />
        )}
        <Button text={words.writeNote} kind="text" onPress={() => open({ kind: 'note', id: 0, projectId: project.id })} />
        {isOpen && (
          <Button
            text={words.undoFinish}
            kind="text"
            onPress={() => {
              close();
              store.undo(row);
              // A gym day has its sets inside, so it can come back.
              say(words.undone, row.details ? () => store.restoreRow(row) : undefined);
            }}
          />
        )}
      </View>
    </>
  );
}

/** The number turns into its place. */
function NewLevel({ level }: { level: number }) {
  const still = useReducedMotion();
  const size = useSharedValue(still ? 1 : 0);
  useEffect(() => size.set(withDelay(700, withSpring(1, { damping: 9, stiffness: 200, mass: 0.8 }))), [size]);
  const turning = useAnimatedStyle(() => ({ transform: [{ scale: size.value }, { rotate: `${(size.value - 1) * 90}deg` }] }));
  return (
    <Card warm style={styles.gap}>
      <View style={styles.row}>
        <Animated.View style={[styles.badge, turning]}>
          <Words kind="h2" colour={ON_GOLD}>
            {level}
          </Words>
        </Animated.View>
        <View style={styles.grow}>
          <Words kind="button">{words.newLevel}</Words>
          <Words kind="small">{words.newLevelText(level)}</Words>
        </View>
      </View>
    </Card>
  );
}

function CompleteSheet({ id }: { id: number }) {
  const project = useData().plan.project(id);
  const { navigator, close } = useDesk();
  if (!project) return null;
  return (
    <>
      <BuildingPicture project={project} shows="lights" label={words.buildingLabel(project.name)} />
      <Words kind="h1">{words.projectComplete(project.name)}</Words>
      <Words style={styles.under}>{words.projectCompleteText(project.finishedWhen, XP_PROJECT)}</Words>
      <Button
        text={words.backToToday}
        onPress={() => {
          close();
          navigator.tab('today');
        }}
      />
    </>
  );
}

function DeleteSheet({ id }: { id: number }) {
  const project = useData().plan.project(id);
  const { store, navigator, close, say } = useDesk();
  if (!project) return null;
  return (
    <>
      <Words kind="h1">{words.deleteProjectTitle(project.name)}</Words>
      <Dim style={styles.under}>{words.deleteProjectText}</Dim>
      <Button
        text={words.yesDelete}
        onPress={() => {
          close();
          navigator.tab('milestones');
          store.deleteProject(project);
          say(words.projectDeleted, () => store.bringBackProject(project));
        }}
      />
      <Button text={words.keepIt} kind="text" onPress={close} />
    </>
  );
}

function RestoreSheet({ backup }: { backup: Backup }) {
  const desk = useDesk();
  const { projects, tasks, notes, day } = backup;
  return (
    <>
      <Words kind="h1">{words.restoreTitle}</Words>
      <Dim style={styles.under}>{words.restoreText}</Dim>
      <ValueRow first name={words.madeOn} value={fullDate(day)} />
      <ValueRow name={words.projects} value={String(projects.filter((it) => it.deleted_on === null).length)} />
      <ValueRow name={words.tasks} value={String(tasks.filter((it) => it.deleted_on === null && it.habit_id === null).length)} />
      {notes.length > 0 && <ValueRow name={words.notes} value={String(notes.length)} />}
      <View style={styles.buttons}>
        <Button text={words.exportFirst} kind="second" onPress={() => exportAll(desk)} />
        <Button
          text={words.restoreNow}
          onPress={() => {
            desk.close();
            desk.navigator.tab('today');
            desk.store.restore(backup);
            desk.say(words.restored);
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  over: { position: 'absolute', inset: 0 },
  place: { flex: 1, justifyContent: 'flex-end' },
  panel: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  pull: { alignItems: 'center', paddingTop: 12, paddingBottom: 18 },
  grip: { width: 36, height: 4, borderRadius: 2 },
  content: { paddingHorizontal: EDGE },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  centre: { textAlign: 'center' },
  end: { textAlign: 'right' },
  title: { marginBottom: 8 },
  when: { marginBottom: 14 },
  under: { marginTop: 6, marginBottom: 14 },
  gap: { marginTop: 18 },
  buttons: { marginTop: 18, gap: 9 },
  outcome: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, borderRadius: 14, padding: 14, overflow: 'hidden' },
  result: { marginTop: 8, marginBottom: 4 },
  change: { marginTop: 18, marginBottom: 8, gap: 5 },
  link: { textDecorationLine: 'underline' },
  stepsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, minHeight: 52, paddingVertical: 6 },
  badge: { width: 52, height: 52, borderRadius: 15, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
});
