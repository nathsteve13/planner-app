import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppState, BackHandler, KeyboardAvoidingView, Linking, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { isDone } from '../core/plan';
import type { Store } from '../data/store';
import { BackupScreen } from './backup-screen';
import { DataContext, type Desk, DeskContext } from './desk';
import { MilestoneForm, ProjectForm, TaskForm } from './forms';
import { Message, type Note } from './message';
import { type Place, Stage, tabOf, useNavigator } from './navigation';
import { PickScreen } from './pick-screen';
import { MilestoneScreen, MilestonesScreen } from './milestone-screens';
import { ProjectScreen } from './project-screens';
import { type Sheet, SheetHost } from './sheets';
import { TabBar } from './tab-bar';
import { ThemeContext, themes, useColours } from './theme';
import { EmptyTab, TodayScreen } from './today-screen';

export function App({ store }: { store: Store }) {
  const colours = useColorScheme() === 'dark' ? themes.dark : themes.light;
  return (
    <SafeAreaProvider>
      <ThemeContext value={colours}>
        <StatusBar style="auto" />
        <Planner store={store} />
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

  const say = useCallback((text: string, undo?: () => void) => setNote({ text, undo }), []);
  const close = useCallback(() => setSheet(null), []);

  const desk = useMemo<Desk>(
    () => ({
      store,
      navigator,
      open: setSheet,
      close,
      say,
      finish: (id) => {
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
    [store, navigator, close, say, still],
  );

  // The widget opens a task that needs a result with a link such as planner://result/12.
  useEffect(() => {
    const openLink = (link?: string | null) => {
      const id = Number(link?.match(/^planner:\/\/result\/(\d+)$/)?.[1]);
      const task = store.data.plan.task(id);
      if (task && task.standard !== null && !isDone(task)) setSheet({ kind: 'result', taskId: id });
    };
    void Linking.getInitialURL().then(openLink);
    const watch = Linking.addEventListener('url', ({ url }) => openLink(url));
    return () => watch.remove();
  }, [store]);

  const tab = tabOf(navigator.place);
  return (
    <DeskContext value={desk}>
      <DataContext value={data}>
        <KeyboardAvoidingView behavior="padding" style={[styles.app, { backgroundColor: colours.back }]}>
          <View style={styles.stage}>
            <Stage way={navigator.way} width={width} render={screenOf} />
          </View>
          <TabBar selected={tab} adding={sheet?.kind === 'add'} />
          {/* A message sits where the Save button of a form is, so it leaves when a form opens. */}
          <Message note={tab === null && navigator.place.screen !== 'backup' ? null : note} onGone={() => setNote(null)} overTabs={tab !== null} />
          <SheetHost sheet={sheet} />
        </KeyboardAvoidingView>
      </DataContext>
    </DeskContext>
  );
}

function screenOf(place: Place) {
  switch (place.screen) {
    case 'today':
      return <TodayScreen />;
    case 'milestones':
      return <MilestonesScreen />;
    case 'evaluate':
    case 'gym':
      return <EmptyTab tab={place.screen} />;
    case 'pick':
      return <PickScreen first={place.day} />;
    case 'milestone':
      return <MilestoneScreen id={place.id} />;
    case 'milestoneForm':
      return <MilestoneForm id={place.id} />;
    case 'project':
      return <ProjectScreen id={place.id} />;
    case 'projectForm':
      return <ProjectForm id={place.id} milestoneId={place.milestoneId} />;
    case 'taskForm':
      return <TaskForm id={place.id} projectId={place.projectId} />;
    case 'backup':
      return <BackupScreen />;
  }
}

const styles = StyleSheet.create({ app: { flex: 1 }, stage: { flex: 1, overflow: 'hidden' } });
