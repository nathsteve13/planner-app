import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bestOf, KG } from '../../core/gym';
import { useData, useDesk } from '../desk';
import { Page } from '../forms';
import { Item } from '../motion';
import { Button, Dim, IconButton, Label, ListRow, ValueRow, Words } from '../parts';
import { EDGE } from '../theme';
import { shortDate, shortDay, words } from '../words';
import { Columns, Poses, setText } from './parts';
import { ExerciseFacts, GrowthList } from './session-screens';

/** One finished gym day in a list. */
export function DayRow({ rowId }: { rowId: number }) {
  const { gym, plan } = useData();
  const { navigator } = useDesk();
  const row = plan.task(rowId);
  if (!gym || row?.doneOn == null) return null;
  const session = gym.result(rowId)?.session;
  const names = session ? Object.keys(session.sets).map((it) => gym.exercise(it).name) : [];
  const sets = session ? Object.values(session.sets).reduce((sum, it) => sum + it.length, 0) : 0;
  return (
    <ListRow
      title={`${shortDay(row.doneOn)}${session?.name ? `, ${session.name}` : ''}`}
      subtitle={session ? names.join(', ') : words.noSets}
      end={sets > 0 ? words.setCount(sets) : undefined}
      onPress={() => navigator.go({ screen: 'gymLog', id: rowId })}
    />
  );
}

/** Every gym day, the newest first. */
export function HistoryScreen() {
  const { gym, day } = useData();
  const { store, navigator } = useDesk();
  const { top, bottom } = useSafeAreaInsets();
  if (!gym) return null;
  const rows = [...gym.results.map(({ session }) => ({ id: session.rowId, day: session.day })), ...gym.emptyDays.map((it) => ({ id: it.id, day: it.doneOn ?? 0 }))].sort(
    (a, b) => b.day - a.day,
  );
  const add = () => {
    if (!store.data.session) store.saveSession(gym.start(day));
    navigator.go({ screen: 'gymSession' });
  };
  return (
    <View style={[styles.grow, { paddingTop: top }]}>
      <View style={styles.head}>
        <IconButton icon="back" label={words.back} onPress={navigator.back} />
        <Words kind="h2" style={styles.grow}>
          {words.history}
        </Words>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(it) => String(it.id)}
        contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
        renderItem={({ item }) => <DayRow rowId={item.id} />}
        ListEmptyComponent={<Dim>{words.noSessions}</Dim>}
        ListHeaderComponent={<Dim style={styles.under}>{words.sessionCount(rows.length)}</Dim>}
        ListFooterComponent={<Button text={words.addOldSession} kind="second" onPress={add} style={styles.gap} />}
      />
    </View>
  );
}

/** One gym day: every set, and what grew. */
export function LogScreen({ id }: { id: number }) {
  const { gym, plan, session } = useData();
  const { store, navigator, say } = useDesk();
  const row = plan.task(id);
  if (!gym || row?.doneOn == null) return null;
  const log = gym.result(id)?.session;
  const change = () => {
    if (session && session.rowId !== id) return say(words.finishOther);
    const open = gym.change(id);
    if (!session && open) store.saveSession(open);
    navigator.go({ screen: 'gymSession' });
  };
  return (
    <Page title={shortDay(row.doneOn)}>
      <Dim>{log ? log.name || words.freeWorkout : words.noSets}</Dim>
      {log &&
        Object.entries(log.sets).map(([exercise, sets]) => (
          <Item key={exercise} style={styles.exercise}>
            <Words kind="strong">{gym.exercise(exercise).name}</Words>
            {sets.map((it, index) => (
              <ValueRow key={index} first name={words.setNumber(index + 1)} value={setText(it, gym.exercise(exercise))} />
            ))}
          </Item>
        ))}
      {log && <GrowthList id={id} />}
      <Button text={log ? words.changeSession : words.addWhatIDid} kind={log ? 'second' : 'main'} style={styles.gap} onPress={change} />
      <Button
        text={words.deleteSession}
        kind="text"
        onPress={() => {
          navigator.back();
          store.undo(row);
          say(words.sessionDeleted, () => store.restoreRow(row));
        }}
      />
    </Page>
  );
}

/** Drawings, the best set, and every time that the user did this exercise. */
export function ExerciseScreen({ id }: { id: string }) {
  const { navigator } = useDesk();
  const { gym, day } = useData();
  if (!gym) return null;
  const exercise = gym.exercise(id);
  const history = gym.historyOf(id);
  const best = gym.bestSet(id);
  const bests = history
    .slice(0, 12)
    .reverse()
    .flatMap((it) => {
      const one = bestOf(it.sets[id]);
      return one ? [one] : [];
    });
  /** Without any weight, the repetitions show the progress. */
  const byReps = bests.every(([weight]) => weight === 0);
  return (
    <Page title={exercise.name}>
      <Poses id={id} />
      {exercise.main.length === 0 && <Dim style={styles.gap}>{words.noMuscles}</Dim>}
      {gym.routine.own[id] && <Button text={words.editExercise} kind="text" onPress={() => navigator.go({ screen: 'ownExercise', exercise: id })} />}
      <View style={styles.under} />
      <ValueRow first name={words.bestSet} value={best ? setText(best, exercise) : words.notYetDone} />
      {bests.length > 1 && (
        <>
          <Label>{byReps ? words.bestReps : words.bestWeight}</Label>
          <Columns label={byReps ? words.bestReps : words.bestWeight} values={bests.map(([weight, reps]) => (byReps ? reps : weight / KG))} />
        </>
      )}
      {history.length > 0 && (
        <Words kind="h3" style={styles.title}>
          {words.history}
        </Words>
      )}
      {history.slice(0, 20).map((it, index) => (
        <ValueRow key={it.rowId} first={index === 0} name={shortDate(it.day, day)} value={it.sets[id].map((set) => setText(set, exercise)).join('\n')} />
      ))}
      <ExerciseFacts id={id} />
    </Page>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: EDGE, paddingTop: 10, paddingBottom: 4 },
  list: { paddingHorizontal: EDGE },
  under: { marginBottom: 10 },
  gap: { marginTop: 18 },
  exercise: { marginTop: 18 },
  title: { marginTop: 26, marginBottom: 6 },
});
