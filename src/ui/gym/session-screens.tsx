import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { bestOf, canFinish, changeExercise, isBetter, KG, MAX_REPS, MAX_WEIGHT, NEW_BEST, type OpenSession, type OpenSet, startedExercises, type WorkSet } from '../../core/gym';
import { DateField } from '../date-field';
import { useData, useDesk } from '../desk';
import { Page } from '../forms';
import { Icon } from '../icons';
import { Item, Press } from '../motion';
import { Button, Card, CheckBox, Dim, ValueRow, Words } from '../parts';
import { useColours } from '../theme';
import { inLine, muscleNames, shortDate, words } from '../words';
import { GrowingBody } from './body';
import { ExerciseRow, kilos, Poses, setText, Stepper } from './parts';

/** The workout that the user is doing now, or an old one that is being changed. */
export function SessionScreen() {
  const { gym, session, day } = useData();
  const { store, navigator, say } = useDesk();
  const { good, dim } = useColours();
  if (!gym || !session) return null;
  const started = startedExercises(session);
  const ready = canFinish(session);
  const finish = () => {
    const done = store.finishSession();
    if (!done) return say(words.sameDay(inLine(session.day, day)));
    if (session.rowId > 0) {
      navigator.back();
      say(words.sessionSaved);
    } else navigator.land('gym', { screen: 'gymDone', ...done });
  };
  return (
    <Page title={session.name || words.freeWorkout}>
      <DateField label={words.sessionDay} value={session.day} latest={day} onChange={(it) => store.saveSession({ ...session, day: it })} />
      <View style={styles.list}>
        {session.exercises.length === 0 && <Dim>{words.chooseFirst}</Dim>}
        {session.exercises.map(({ id, sets }) => {
          const done = sets.filter((it) => it.done).length;
          const exercise = gym.exercise(id);
          const last = gym.historyOf(id).find((it) => it.rowId !== session.rowId)?.sets[id];
          const best = last && bestOf(last);
          return (
            <Item key={id}>
              <ExerciseRow
                id={id}
                name={exercise.name}
                subtitle={done > 0 ? words.setsDone(done, sets.length) : `${words.setCount(sets.length)}, ${best ? words.lastTime(setText(best, exercise)) : words.firstTime}`}
                end={<Icon name={done === sets.length && done > 0 ? 'check' : 'go'} colour={done === sets.length && done > 0 ? good : dim} size={20} />}
                onPress={() => navigator.go({ screen: 'gymSets', exercise: id })}
              />
            </Item>
          );
        })}
      </View>
      <Button text={words.addExercises} kind="second" onPress={() => navigator.go({ screen: 'gymPick', target: 'session' })} />
      <Button text={session.rowId > 0 ? words.saveSession : words.finishSession} onPress={() => (ready ? finish() : say(words.twoExercises))} style={[styles.under, !ready && styles.off]} />
      <Dim kind="small" style={styles.help}>
        {ready ? words.startedCount(started, session.exercises.length) : words.twoExercises}
      </Dim>
      <Button
        text={session.rowId > 0 ? words.keepOld : words.forgetSession}
        kind="text"
        onPress={() => {
          navigator.back();
          store.saveSession(null);
          say(words.sessionForgotten, () => store.saveSession(session));
        }}
      />
    </Page>
  );
}

const STEP = 2.5;

/** The sets of one exercise. A changed number also fills the sets that are not done yet. */
export function SetsScreen({ id }: { id: string }) {
  const { gym, session, day } = useData();
  const { store, navigator, say } = useDesk();
  const { line, primary } = useColours();
  const open = session?.exercises.find((it) => it.id === id);
  if (!gym || !session || !open) return null;
  const { sets } = open;
  const exercise = gym.exercise(id);
  const save = (change: (sets: readonly OpenSet[]) => readonly OpenSet[]) => store.saveSession(changeExercise(session, id, change));
  const set = (index: number, change: Partial<OpenSet>) =>
    save((all) => all.map((it, i) => (i === index || (i > index && !it.done && change.done === undefined) ? { ...it, ...change } : it)));
  const last = gym.historyOf(id).find((it) => it.rowId !== session.rowId);
  const lastBest = last && bestOf(last.sets[id]);
  const best = bestOf(sets.filter((it) => it.done).map((it): WorkSet => [it.weight, it.reps]));
  const old = gym.bestSet(id);
  const isRecord = session.rowId === 0 && best && old && isBetter(best, old);
  const next = session.exercises[session.exercises.indexOf(open) + 1];
  const unitName = exercise.unit === 'sec' ? words.secondsName : words.repsName;
  return (
    <Page title={exercise.name}>
      <Poses id={id} />
      <Dim style={styles.last}>{last && lastBest ? words.lastTimeOn(inLine(last.day, day), setText(lastBest, exercise)) : words.firstTimeLight}</Dim>
      <View style={styles.set}>
        <Dim kind="label" style={styles.number}>
          {' '}
        </Dim>
        <Dim kind="label" style={[styles.weight, styles.centre]}>
          {words.weightName}
        </Dim>
        <Dim kind="label" style={[styles.reps, styles.centre]}>
          {unitName}
        </Dim>
        <View style={styles.space} />
      </View>
      {sets.map((it, index) => (
        <Item key={index} style={[styles.set, styles.line, { borderColor: line }]}>
          <Dim kind="strong" style={styles.number}>
            {index + 1}
          </Dim>
          <View style={styles.weight}>
            <Stepper
              label={words.weightOf(index + 1)}
              value={it.weight / KG}
              text={it.weight === 0 ? words.body : kilos(it.weight)}
              step={STEP}
              round={1 / KG}
              min={0}
              max={MAX_WEIGHT / KG}
              onChange={(kg) => set(index, { weight: Math.round(kg * KG) })}
            />
          </View>
          <View style={styles.reps}>
            <Stepper label={words.repsOf(unitName, index + 1)} value={it.reps} step={exercise.unit === 'sec' ? 5 : 1} min={1} max={MAX_REPS} onChange={(reps) => set(index, { reps })} />
          </View>
          <Press role="checkbox" aria-checked={it.done} aria-label={words.setDone(index + 1)} onPress={() => set(index, { done: !it.done })} style={styles.tick}>
            <CheckBox done={it.done} colour={primary} />
          </Press>
        </Item>
      ))}
      <View style={styles.pair}>
        <Button text={words.addSet} kind="text" style={styles.grow} onPress={() => save((all) => [...all, { ...(all[all.length - 1] ?? gym.suggest(id, 1)[0]), done: false }])} />
        {sets.length > 1 && <Button text={words.removeSet} kind="text" style={styles.grow} onPress={() => save((all) => all.slice(0, -1))} />}
      </View>
      {isRecord && (
        <Animated.View entering={ZoomIn.duration(380)}>
          <Card warm>
            <Words kind="button">{words.newBest(setText(best, exercise))}</Words>
            <Words>{words.newBestText(NEW_BEST, exercise.main.map((it) => muscleNames[it]).join(', '))}</Words>
          </Card>
        </Animated.View>
      )}
      <Button
        text={next ? words.nextExercise(gym.exercise(next.id).name) : words.backToList}
        style={styles.next}
        onPress={() => (next ? navigator.swap({ screen: 'gymSets', exercise: next.id }) : navigator.back())}
      />
      <ExerciseFacts id={id} />
      <Button text={words.exerciseHistory} kind="second" style={styles.next} onPress={() => navigator.go({ screen: 'exercise', exercise: id })} />
      <Button
        text={words.removeExercise}
        kind="text"
        onPress={() => {
          navigator.back();
          store.saveSession(without(session, id));
          say(words.exerciseRemoved, () => store.saveSession(session));
        }}
      />
    </Page>
  );
}

const without = (session: OpenSession, id: string): OpenSession => ({ ...session, exercises: session.exercises.filter((it) => it.id !== id) });

/** The muscles and the short instructions. */
export function ExerciseFacts({ id }: { id: string }) {
  const { gym } = useData();
  if (!gym) return null;
  const { main, helping, steps } = gym.exercise(id);
  return (
    <>
      <Words kind="h3" style={styles.title}>
        {words.muscles}
      </Words>
      <ValueRow first name={main.map((it) => muscleNames[it]).join(', ')} value={words.mainMuscle} />
      {helping.length > 0 && <ValueRow name={helping.map((it) => muscleNames[it]).join(', ')} value={words.helpingMuscle} />}
      {steps.length > 0 && (
        <>
          <Words kind="h3" style={styles.title}>
            {words.howTo}
          </Words>
          {steps.map((it, index) => (
            <Words key={it} style={styles.step}>{`${index + 1}. ${it}`}</Words>
          ))}
        </>
      )}
    </>
  );
}

/** What a session gave: XP, new bests, and each muscle that grew. */
export function SessionDoneScreen({ id, newLevel }: { id: number; newLevel: number | null }) {
  const { gym, day } = useData();
  const { navigator } = useDesk();
  const result = gym?.result(id);
  if (!gym || !result) return null;
  return (
    <Page title={words.sessionDone}>
      <Dim>{`${result.session.name || words.freeWorkout}, ${shortDate(result.session.day, day)}`}</Dim>
      {Object.keys(result.growth).length > 0 && <GrowingBody growth={result.growth} />}
      <GrowthList id={id} />
      {newLevel !== null && (
        <Card warm style={styles.next}>
          <Words kind="button">{words.newLevel}</Words>
          <Words>{words.newLevelText(newLevel)}</Words>
        </Card>
      )}
      <Button text={words.backToToday} style={styles.next} onPress={() => navigator.tab('today')} />
      <Button text={words.seeGym} kind="text" onPress={() => navigator.back()} />
    </Page>
  );
}

export function GrowthList({ id }: { id: number }) {
  const { gym } = useData();
  const { good, ink } = useColours();
  const result = gym?.result(id);
  if (!gym || !result) return null;
  const grown = Object.entries(result.growth).sort(([, a], [, b]) => b.after - b.before - (a.after - a.before) || b.points - a.points);
  return (
    <>
      {result.records.map((it) => {
        const best = bestOf(result.session.sets[it]);
        return (
          best && (
            <Card key={it} warm style={styles.record}>
              <Words kind="strong">{gym.exercise(it).name}</Words>
              <Words>{words.newBest(setText(best, gym.exercise(it)))}</Words>
            </Card>
          )
        );
      })}
      <Words kind="h3" style={styles.title}>
        {words.whatGrew}
      </Words>
      {grown.length === 0 && <Dim>{words.nothingGrew}</Dim>}
      {grown.map(([muscle, { points, before, after }], index) => (
        <Item key={muscle} wait={index * 60}>
          <ValueRow
            first={index === 0}
            name={muscleNames[muscle as keyof typeof muscleNames]}
            value={after > before ? words.levelUp(before, after) : words.points(points)}
            colour={after > before ? good : ink}
          />
        </Item>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  list: { marginTop: 16, marginBottom: 14 },
  under: { marginTop: 10 },
  off: { opacity: 0.5 },
  help: { textAlign: 'center', marginTop: 8 },
  last: { marginTop: 14, marginBottom: 6 },
  set: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  line: { borderTopWidth: 1 },
  number: { width: 18 },
  weight: { flex: 1.2 },
  reps: { flex: 1 },
  tick: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  space: { width: 44 },
  centre: { textAlign: 'center', minHeight: 0 },
  pair: { flexDirection: 'row', gap: 10 },
  next: { marginTop: 16 },
  title: { marginTop: 26, marginBottom: 6 },
  step: { paddingVertical: 3 },
  record: { marginTop: 10 },
});
