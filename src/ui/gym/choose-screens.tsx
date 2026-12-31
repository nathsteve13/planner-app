import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EXERCISES, type Muscle, MUSCLES } from '../../core/exercises';
import { EXAMPLE_DAYS, type Gym, MAX_REPS, nextOwnId, ownExercise, type PlannedExercise, type RoutineDay } from '../../core/gym';
import { useData, useDesk } from '../desk';
import { Page } from '../forms';
import { Item } from '../motion';
import { Button, CheckBox, Chips, Choice, Dim, Field, IconButton, Label, Mistake, Words } from '../parts';
import { EDGE, useColours } from '../theme';
import { muscleNames, words } from '../words';
import { ExerciseRow, setText, Stepper } from './parts';

/** 'session' adds to the workout of now, and a number adds to that day of the routine. */
export type PickTarget = 'session' | number;

const allIds = (gym: Gym) => [...Object.keys(EXERCISES), ...Object.keys(gym.routine.own)];

/** Every exercise, by muscle or by name. With a [target], the user checks the ones to add. */
export function ExercisesScreen({ target }: { target?: PickTarget }) {
  const { gym, session } = useData();
  const { store, navigator } = useDesk();
  const { primary, line } = useColours();
  const { top, bottom } = useSafeAreaInsets();
  const [text, setText_] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [chosen, setChosen] = useState<readonly string[]>([]);
  if (!gym) return null;
  const there = target === undefined ? [] : target === 'session' ? (session?.exercises ?? []) : (gym.routine.days[target]?.exercises ?? []);
  const taken = there.map((it) => it.id);
  const shown = allIds(gym).filter((id) => {
    const { name, main } = gym.exercise(id);
    return (muscle === null || main.includes(muscle)) && name.toLowerCase().includes(text.trim().toLowerCase()) && !taken.includes(id);
  });
  const add = () => {
    if (target === 'session' && session) {
      store.saveSession({ ...session, exercises: [...session.exercises, ...chosen.map((id) => ({ id, sets: gym.suggest(id) }))] });
    } else if (typeof target === 'number') {
      const more = chosen.map((id): PlannedExercise => ({ id, sets: 3, reps: gym.exercise(id).unit === 'sec' ? 30 : 10 }));
      store.saveRoutine({ days: gym.routine.days.map((it, i) => (i === target ? { ...it, exercises: [...it.exercises, ...more] } : it)) });
    }
    navigator.back();
  };
  return (
    <View style={[styles.grow, { paddingTop: top }]}>
      <View style={styles.head}>
        <IconButton icon="back" label={words.back} onPress={navigator.back} />
        <Words kind="h2" style={styles.grow}>
          {target === undefined ? words.allExercises : words.chooseExercises}
        </Words>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(it) => it}
        initialNumToRender={9}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
        ListHeaderComponent={
          <View style={styles.filters}>
            <Field label={words.findExercise} value={text} hint={words.findExerciseHint} onChange={setText_} />
            <Chips
              names={[words.allMuscles, ...MUSCLES.map((it) => muscleNames[it])]}
              isOn={(index) => (index === 0 ? null : MUSCLES[index - 1]) === muscle}
              onPress={(index) => setMuscle(index === 0 ? null : MUSCLES[index - 1])}
            />
          </View>
        }
        ListEmptyComponent={<Dim>{words.noExercise}</Dim>}
        ListFooterComponent={<Button text={words.addOwn} kind="text" onPress={() => navigator.go({ screen: 'ownExercise' })} style={styles.gap} />}
        renderItem={({ item: id }) => {
          const { name, main } = gym.exercise(id);
          const best = gym.bestSet(id);
          const subtitle = [main.map((it) => muscleNames[it]).join(', '), ...(best ? [words.bestIs(setText(best, gym.exercise(id)))] : [])].join(', ');
          const on = chosen.includes(id);
          return target === undefined ? (
            <ExerciseRow id={id} name={name} subtitle={subtitle} onPress={() => navigator.go({ screen: 'exercise', exercise: id })} />
          ) : (
            <ExerciseRow
              id={id}
              name={name}
              subtitle={subtitle}
              role="checkbox"
              aria-checked={on}
              end={<CheckBox done={on} colour={primary} />}
              onPress={() => setChosen(on ? chosen.filter((it) => it !== id) : [...chosen, id])}
            />
          );
        }}
      />
      {target !== undefined && (
        <View style={[styles.foot, { borderColor: line, paddingBottom: bottom + 12 }]}>
          <Button text={chosen.length === 0 ? words.ready : words.addCount(chosen.length)} onPress={add} />
        </View>
      )}
    </View>
  );
}

/** The training days with their exercises. Every change is saved at once. */
export function RoutineScreen({ first }: { first: number }) {
  const { gym } = useData();
  const { store, navigator, say } = useDesk();
  const { line } = useColours();
  const [at, setAt] = useState(first);
  if (!gym) return null;
  const { days } = gym.routine;
  const index = Math.min(at, days.length - 1);
  const day = days[index];
  const save = (next: readonly RoutineDay[]) => store.saveRoutine({ days: next });
  const change = (part: Partial<RoutineDay>) => save(days.map((it, i) => (i === index ? { ...it, ...part } : it)));
  const changeExercise = (id: string, part: Partial<PlannedExercise>) => change({ exercises: day.exercises.map((it) => (it.id === id ? { ...it, ...part } : it)) });
  const addDay = () => {
    save([...days, { name: words.dayName(String.fromCharCode(65 + (days.length % 26))), exercises: [] }]);
    setAt(days.length);
  };
  const remove = (next: () => void, text: string) => {
    next();
    say(text, () => save(days));
  };
  return (
    <Page title={words.routine}>
      <Dim>{words.routineHelp}</Dim>
      <View style={styles.gap}>
        <Chips names={[...days.map((it) => it.name || '?'), words.addDay]} isOn={(it) => it === index && days.length > 0} onPress={(it) => (it === days.length ? addDay() : setAt(it))} />
      </View>
      {days.length === 0 && <Button text={words.exampleRoutine} kind="second" onPress={() => save(EXAMPLE_DAYS)} style={styles.gap} />}
      {day && (
        <>
          <Field label={words.dayNameLabel} value={day.name} onChange={(name) => change({ name })} />
          <Words kind="h3" style={styles.title}>
            {words.exercises}
          </Words>
          {day.exercises.length === 0 && <Dim>{words.noExercisesYet}</Dim>}
          {day.exercises.map(({ id, sets, reps }) => {
            const { name, unit } = gym.exercise(id);
            return (
              <Item key={`${index} ${id}`} style={[styles.planned, { borderColor: line }]}>
                <ExerciseRow id={id} name={name} subtitle={gym.exercise(id).main.map((it) => muscleNames[it]).join(', ')} onPress={() => navigator.go({ screen: 'exercise', exercise: id })} />
                <View style={styles.pair}>
                  <View style={styles.grow}>
                    <Dim kind="label" style={styles.centre}>
                      {words.sets}
                    </Dim>
                    <Stepper label={words.setsOf(name)} value={sets} step={1} min={1} max={20} onChange={(it) => changeExercise(id, { sets: it })} />
                  </View>
                  <View style={styles.grow}>
                    <Dim kind="label" style={styles.centre}>
                      {unit === 'sec' ? words.secondsName : words.repsName}
                    </Dim>
                    <Stepper label={words.plannedOf(name)} value={reps} step={unit === 'sec' ? 5 : 1} min={1} max={MAX_REPS} onChange={(it) => changeExercise(id, { reps: it })} />
                  </View>
                  <Button text={words.remove} kind="text" onPress={() => remove(() => change({ exercises: day.exercises.filter((it) => it.id !== id) }), words.exerciseRemoved)} style={styles.remove} />
                </View>
              </Item>
            );
          })}
          <Button text={words.addExercises} kind="second" onPress={() => navigator.go({ screen: 'gymPick', target: index })} style={styles.gap} />
          <Button text={words.ready} onPress={navigator.back} style={styles.under} />
          <Button text={words.deleteDay(day.name)} kind="text" onPress={() => remove(() => save(days.filter((_, i) => i !== index)), words.dayDeleted)} style={styles.under} />
        </>
      )}
    </Page>
  );
}

/** Adds an exercise, or changes one of the user. */
export function OwnExerciseForm({ id }: { id?: string }) {
  const { gym } = useData();
  const { store, navigator, say } = useDesk();
  const old = id === undefined ? undefined : gym?.routine.own[id];
  const [name, setName] = useState(old?.name ?? '');
  const [seconds, setSeconds] = useState(old?.unit === 'sec');
  const [main, setMain] = useState<readonly Muscle[]>(old?.main ?? []);
  const [helping, setHelping] = useState<readonly Muscle[]>(old?.helping ?? []);
  const [tries, setTries] = useState(0);
  if (!gym) return null;
  const known = allIds(gym).some((it) => it !== id && gym.exercise(it).name.toLowerCase() === name.trim().toLowerCase());
  const problem = !name.trim() ? 'noExerciseName' : known ? 'knownExercise' : main.length === 0 ? 'noMuscle' : undefined;
  const toggle = (list: readonly Muscle[], it: Muscle) => (list.includes(it) ? list.filter((one) => one !== it) : [...list, it]);
  const save = () => {
    if (problem) return setTries(tries + 1);
    const { own } = gym.routine;
    store.saveRoutine({ own: { ...own, [id ?? nextOwnId(own)]: ownExercise(name.trim(), main, helping, seconds ? 'sec' : 'reps') } });
    navigator.back();
    say(words.exerciseSaved);
  };
  const others = MUSCLES.filter((it) => !main.includes(it));
  return (
    <Page title={old ? words.editExercise : words.addOwn}>
      <Field label={words.name} value={name} hint={words.ownHint} onChange={setName} />
      <Label>{words.whatCount}</Label>
      <Choice options={[words.repsName, words.secondsName]} selected={seconds ? 1 : 0} onSelect={(it) => setSeconds(it === 1)} />
      <Label>{words.mainMuscles}</Label>
      <Chips
        many
        names={MUSCLES.map((it) => muscleNames[it])}
        isOn={(it) => main.includes(MUSCLES[it])}
        onPress={(it) => {
          setMain(toggle(main, MUSCLES[it]));
          setHelping(helping.filter((one) => one !== MUSCLES[it]));
        }}
      />
      <Label>{words.helpingMuscles}</Label>
      <Chips many names={others.map((it) => muscleNames[it])} isOn={(it) => helping.includes(others[it])} onPress={(it) => setHelping(toggle(helping, others[it]))} />
      <Mistake problem={tries > 0 ? problem : undefined} tries={tries} />
      <Button text={words.saveExercise} onPress={save} style={styles.gap} />
    </Page>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: EDGE, paddingTop: 10, paddingBottom: 4 },
  list: { paddingHorizontal: EDGE },
  filters: { gap: 12, marginBottom: 14, marginTop: -14 },
  foot: { borderTopWidth: 1, paddingHorizontal: EDGE, paddingTop: 12 },
  gap: { marginTop: 16 },
  under: { marginTop: 8 },
  title: { marginTop: 26, marginBottom: 9 },
  planned: { paddingBottom: 12 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  centre: { textAlign: 'center', marginBottom: 3 },
  remove: { paddingHorizontal: 4 },
});
