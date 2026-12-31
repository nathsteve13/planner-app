import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppState, BackHandler, KeyboardAvoidingView, Linking, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { shortWorkout } from '../core/mood';
import { isDone } from '../core/plan';
import type { Store } from '../data/store';
import { BackupScreen } from './backup-screen';
import { CrashGuard } from './crash';
import { DataContext, type Desk, DeskContext } from './desk';
import { MilestoneForm, ProjectForm, TaskForm } from './forms';
import { ExercisesScreen, OwnExerciseForm, RoutineScreen } from './gym/choose-screens';
import { GymScreen } from './gym/gym-screen';
import { ExerciseScreen, HistoryScreen, LogScreen } from './gym/history-screens';
import { SessionDoneScreen, SessionScreen, SetsScreen } from './gym/session-screens';
import { ImportScreen } from './import-screen';
import { EvaluateScreen, NoteScreen, ReviewScreen } from './notes/note-screens';
import { Message, type Note } from './message';
import { type Place, Stage, tabOf, useNavigator } from './navigation';
import { Night } from './night';
import { PickScreen } from './pick-screen';
import { MilestoneScreen, MilestonesScreen } from './milestone-screens';
import { ProjectScreen } from './project-screens';
import { RemindersScreen } from './reminders-screen';
import { type Sheet, SheetHost } from './sheets';
import { TabBar } from './tab-bar';
import { ThemeContext, themes, useColours } from './theme';
import { TodayScreen } from './today-screen';

export function App({ store }: { store: Store }) {
  const colours = useColorScheme() === 'dark' ? themes.dark : themes.light;
  return (
    <SafeAreaProvider>
      <ThemeContext value={colours}>
        <CrashGuard store={store}>
          <Planner store={store} />
        </CrashGuard>
      </ThemeContext>
    </SafeAreaProvider>
  );
}

/** Time to see the check mark before the sheet tells what it changed. */
const CHECK_PAUSE = 620;

function Planner({ store }: { store: Store }) {
  const colours = useColours();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const data = useSyncExternalStore(store.subscribe, () => store.data);
  const navigator = useNavigator();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  // A sheet that opens after a pause must not open over something new.
  const now = useRef({ sheet, place: navigator.place });
  useEffect(() => {
    now.current = { sheet, place: navigator.place };
  });

  useEffect(() => {
    const watch = AppState.addEventListener('change', (state) => {
      if (state === 'active') store.lookAtClock();
    });
    return () => watch.remove();
  }, [store]);

  useEffect(() => {
    if (!sheet && !navigator.canGoBack) return;
    const watch = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sheet) setSheet(null);
      else navigator.back();
      return true;
    });
    return () => watch.remove();
  }, [sheet, navigator]);

  const say = useCallback((text: string, undo?: () => void, button?: string) => setNote({ text, undo, button }), []);
  const close = useCallback(() => setSheet(null), []);

  const startGym = useCallback(() => {
    const { gym, session, day, mood } = store.data;
    if (!gym) return navigator.tab('gym');
    if (!session) {
      const next = gym.nextDay();
      store.saveSession(gym.start(day, next && mood === 0 ? shortWorkout(next) : next));
    }
    setSheet(null);
    navigator.go({ screen: 'gymSession' });
  }, [store, navigator]);

  const desk = useMemo<Desk>(
    () => ({
      startGym,
      store,
      navigator,
      open: setSheet,
      close,
      say,
      finish: (id) => {
        // A gym day is finished by its exercises.
        if (store.data.gym?.habit.id === id) return startGym();
        if (store.data.plan.task(id)?.standard != null) return setSheet({ kind: 'result', taskId: id });
        const done = store.finish(id);
        if (!done) return;
        const from = now.current;
        const show = () => {
          if (now.current.place === from.place && now.current.sheet === from.sheet) setSheet({ kind: 'done', ...done });
        };
        if (from.sheet || still) show();
        else setTimeout(show, CHECK_PAUSE);
      },
    }),
    [store, navigator, close, say, still, startGym],
  );

  // The widget and the reminders open a place with a link, such as planner://gym, or planner://result/12 for a task that needs a result.
  const deskNow = useRef(desk);
  useEffect(() => {
    deskNow.current = desk;
  });
  useEffect(() => {
    const openLink = (link?: string | null) => {
      const { startGym, navigator } = deskNow.current;
      const { day } = store.data;
      const show = (...to: Parameters<typeof navigator.land>) => {
        setSheet(null);
        navigator.land(...to);
      };
      switch (link?.replace('planner://', '')) {
        case 'gym':
          return startGym();
        case 'today':
        case 'milestones':
          return show(link.endsWith('today') ? 'today' : 'milestones');
        case 'pick/today':
          return show('today', { screen: 'pick', day });
        case 'pick/tomorrow':
          return show('today', { screen: 'pick', day: day + 1 });
        case 'review':
          return show('evaluate', { screen: 'review' });
        case 'backup':
          return show('today', { screen: 'backup' });
      }
      const id = Number(link?.match(/^planner:\/\/result\/(\d+)$/)?.[1]);
      const task = store.data.plan.task(id);
      if (task && task.standard !== null && !isDone(task)) setSheet({ kind: 'result', taskId: id });
    };
    void Linking.getInitialURL().then(openLink);
    const watch = Linking.addEventListener('url', ({ url }) => openLink(url));
    return () => watch.remove();
  }, [store]);

  const tab = tabOf(navigator.place);
  // Only the sky of a bad day is dark in the light theme.
  const hasDarkSky = data.mood === 0 && (['today', 'project', 'milestone'].includes(navigator.place.screen) || (navigator.place.screen === 'milestones' && data.plan.projects.length > 0));
  return (
    <DeskContext value={desk}>
      <DataContext value={data}>
        <StatusBar style={hasDarkSky ? 'light' : 'auto'} />
        <KeyboardAvoidingView behavior="padding" style={[styles.app, { backgroundColor: colours.back }]}>
          <View style={styles.stage}>
            <Stage way={navigator.way} width={width} render={screenOf} />
          </View>
          <TabBar selected={tab} adding={sheet?.kind === 'add'} />
          {/* A message sits where the Save button of a form is, so it leaves when a form opens. */}
          <Message note={tab === null && FORMS.includes(navigator.place.screen) ? null : note} onGone={() => setNote(null)} overTabs={tab !== null} />
          <SheetHost sheet={sheet} />
          <Night day={data.day} width={width} />
        </KeyboardAvoidingView>
      </DataContext>
    </DeskContext>
  );
}

const FORMS: Place['screen'][] = ['projectForm', 'taskForm', 'milestoneForm', 'pick', 'gymPick', 'ownExercise', 'import'];

function screenOf(place: Place) {
  switch (place.screen) {
    case 'today':
      return <TodayScreen />;
    case 'milestones':
      return <MilestonesScreen />;
    case 'evaluate':
      return <EvaluateScreen />;
    case 'note':
      return <NoteScreen id={place.id} />;
    case 'import':
      return <ImportScreen start={place.text} />;
    case 'review':
      return <ReviewScreen />;
    case 'gym':
      return <GymScreen />;
    case 'gymSession':
      return <SessionScreen />;
    case 'gymSets':
      return <SetsScreen id={place.exercise} />;
    case 'gymPick':
      return <ExercisesScreen target={place.target} />;
    case 'gymRoutine':
      return <RoutineScreen first={place.day ?? 0} />;
    case 'gymHistory':
      return <HistoryScreen />;
    case 'gymLog':
      return <LogScreen id={place.id} />;
    case 'gymDone':
      return <SessionDoneScreen id={place.rowId} newLevel={place.newLevel} />;
    case 'exercises':
      return <ExercisesScreen />;
    case 'exercise':
      return <ExerciseScreen id={place.exercise} />;
    case 'ownExercise':
      return <OwnExerciseForm id={place.exercise} />;
    case 'pick':
      return <PickScreen first={place.day} />;
    case 'milestone':
      return <MilestoneScreen id={place.id} />;
    case 'milestoneForm':
      return <MilestoneForm id={place.id} />;
    case 'project':
      return <ProjectScreen id={place.id} isNew={place.isNew} />;
    case 'projectForm':
      return <ProjectForm id={place.id} milestoneId={place.milestoneId} />;
    case 'taskForm':
      return <TaskForm id={place.id} projectId={place.projectId} />;
    case 'backup':
      return <BackupScreen />;
    case 'reminders':
      return <RemindersScreen />;
  }
}

const styles = StyleSheet.create({ app: { flex: 1 }, stage: { flex: 1, overflow: 'hidden' } });
