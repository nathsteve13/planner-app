import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Muscle, MUSCLES } from '../../core/exercises';
import { type Gym, gymChoices, type RoutineDay } from '../../core/gym';
import { shortWorkout } from '../../core/mood';
import { hasDays } from '../../core/plan';
import { useData, useDesk } from '../desk';
import { CountingText, Item, Press } from '../motion';
import { Button, Card, Chips, Dim, ListRow, Words } from '../parts';
import { EDGE, type, useColours } from '../theme';
import { Empty } from '../today-screen';
import { muscleNames, repeatText, weekText, words } from '../words';
import { MuscleBody } from './body';
import { DayRow } from './history-screens';

export function GymScreen() {
  const { gym } = useData();
  const { top } = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: top + EDGE }]}>
      <Words kind="h1">{words.tabs.gym}</Words>
      {gym ? <MyGym gym={gym} /> : <NoGym />}
    </ScrollView>
  );
}

/** The gym can be a habit that is already in the plan, so its finished days and its goal stay. */
function NoGym() {
  const { plan } = useData();
  const { store, navigator } = useDesk();
  const choices = gymChoices(plan);
  return (
    <>
      <Empty tab="gym">
        {choices.length === 0 && <NewGym />}
      </Empty>
      {choices.length > 0 && (
        <>
          <Words kind="h3" style={styles.title}>
            {words.whichGym}
          </Words>
          {choices.map((it) => (
            <ListRow
              key={it.id}
              title={it.title}
              subtitle={`${plan.project(it.projectId)?.name}, ${hasDays(it) ? repeatText(it.repeat) : words.aWeek(it.timesAWeek ?? 0)}`}
              onPress={() => {
                store.setUpGym(it.id);
                navigator.go({ screen: 'gymRoutine' });
              }}
            />
          ))}
          <NewGym />
        </>
      )}
    </>
  );
}

function NewGym() {
  const { store, navigator } = useDesk();
  return (
    <Button
      text={words.newGym}
      kind="second"
      style={styles.gap}
      onPress={() => {
        store.createGym({ project: words.tabs.gym, task: words.tabs.gym, finishedWhen: words.gymFinishedWhen }, 3);
        navigator.go({ screen: 'gymRoutine' });
      }}
    />
  );
}

function MyGym({ gym }: { gym: Gym }) {
  const { navigator, open } = useDesk();
  const { days } = gym.routine;
  const weakest = gym.weakest();
  const recent = [...gym.results.map((it) => it.session), ...gym.emptyDays.map((it) => ({ rowId: it.id, day: it.doneOn ?? 0 }))]
    .sort((a, b) => b.day - a.day)
    .slice(0, 3);
  return (
    <>
      <NextWorkout gym={gym} />
      <Words kind="h3" style={styles.title}>
        {words.muscleLevels}
      </Words>
      <MuscleBody gym={gym} onTap={(muscle) => open({ kind: 'muscle', muscle })} />
      <Levels gym={gym} />
      {gym.results.length > 0 && (
        <Card style={styles.gap}>
          <Words kind="strong">{words.needsWork(muscleNames[weakest])}</Words>
          <Words>{words.needsWorkText}</Words>
        </Card>
      )}
      <Words kind="h3" style={styles.title}>
        {words.history}
      </Words>
      {recent.length === 0 && <Dim>{words.noSessions}</Dim>}
      {recent.map((it) => (
        <Item key={it.rowId}>
          <DayRow rowId={it.rowId} />
        </Item>
      ))}
      <Button text={words.allHistory} kind="second" onPress={() => navigator.go({ screen: 'gymHistory' })} style={styles.gap} />
      <Words kind="h3" style={styles.title}>
        {words.routine}
      </Words>
      {days.length === 0 && <Dim>{words.noRoutine}</Dim>}
      {days.map((it, index) => (
        <ListRow
          key={index}
          title={it.name}
          subtitle={it.exercises.map((one) => gym.exercise(one.id).name).join(', ')}
          onPress={() => navigator.go({ screen: 'gymRoutine', day: index })}
        />
      ))}
      <Button text={days.length === 0 ? words.makeRoutine : words.editRoutine} kind="second" onPress={() => navigator.go({ screen: 'gymRoutine' })} style={styles.gap} />
      <Button text={words.allExercises} kind="text" onPress={() => navigator.go({ screen: 'exercises' })} style={styles.under} />
    </>
  );
}

/** Start the next workout of the routine, another day of it, or choose every exercise. */
function NextWorkout({ gym }: { gym: Gym }) {
  const { plan, day, session, mood } = useData();
  const { store, navigator } = useDesk();
  const { days } = gym.routine;
  const [chosen, setChosen] = useState<number | null>(null);
  const next = gym.nextDay();
  const free = chosen === days.length || !next;
  const planned = free ? undefined : (days[chosen ?? -1] ?? next);
  const workout: RoutineDay | undefined = planned && mood === 0 ? shortWorkout(planned) : planned;
  const doneToday = plan.doneRow(gym.habit, day);
  const sets = workout?.exercises.reduce((sum, it) => sum + it.sets, 0) ?? 0;
  const goal = weekText(plan, gym.habit, day);
  if (session) {
    return (
      <Card warm style={styles.gap}>
        <Words kind="button">{words.sessionOpen}</Words>
        <Words style={styles.open}>{session.name || words.freeWorkout}</Words>
        <Button text={words.continueSession} onPress={() => navigator.go({ screen: 'gymSession' })} />
      </Card>
    );
  }
  return (
    <View style={styles.gap}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Words kind="h2">{doneToday ? words.sessionDoneToday : workout ? words.nextWorkout(workout.name) : words.freeWorkout}</Words>
          <Dim>{doneToday ? goal : workout ? `${words.exerciseCount(workout.exercises.length)}, ${words.setCount(sets)}` : words.freeWorkoutText}</Dim>
        </View>
        {!doneToday && !!goal && <Dim kind="small">{goal}</Dim>}
      </View>
      {doneToday ? (
        <Button text={words.seeSession} kind="second" onPress={() => navigator.go({ screen: 'gymLog', id: doneToday.id })} />
      ) : (
        <>
          {days.length > 0 && (
            <Chips
              names={[...days.map((it) => it.name), words.freeChoice]}
              isOn={(index) => (free ? index === days.length : days[index] === planned)}
              onPress={setChosen}
            />
          )}
          <Button
            text={workout && mood === 0 ? words.shortSession : words.startSession}
            onPress={() => {
              store.saveSession(gym.start(day, workout));
              navigator.go({ screen: 'gymSession' });
              // Without a plan, the first thing to do is to choose exercises.
              if (!workout) navigator.go({ screen: 'gymPick', target: 'session' });
            }}
          />
        </>
      )}
    </View>
  );
}

function Levels({ gym }: { gym: Gym }) {
  const { open } = useDesk();
  const { line, ink } = useColours();
  const sorted: Muscle[] = [...MUSCLES].sort((a, b) => gym.points[b] - gym.points[a]);
  return (
    <View style={styles.levels}>
      {sorted.map((it) => (
        <Press key={it} smallest={0.97} onPress={() => open({ kind: 'muscle', muscle: it })} aria-label={words.muscleLevel(muscleNames[it], gym.level(it))} style={[styles.level, { borderColor: line }]}>
          <Words style={styles.grow}>{muscleNames[it]}</Words>
          <CountingText to={gym.level(it)} unit="" style={[type.number, { color: ink }]} />
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: EDGE, paddingBottom: 28 },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { marginTop: 28, marginBottom: 9 },
  gap: { marginTop: 16, gap: 12 },
  under: { marginTop: 6 },
  open: { marginTop: -8 },
  levels: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
  level: { flexGrow: 1, flexBasis: '44%', flexDirection: 'row', alignItems: 'center', minHeight: 46, borderTopWidth: 1 },
});
