import { StyleSheet, View } from 'react-native';
import { EXERCISES, type Muscle } from '../../core/exercises';
import { pointsForLevel } from '../../core/gym';
import { FULL } from '../../core/percent';
import { useData } from '../desk';
import { Dim, ProgressBar, ValueRow, Words } from '../parts';
import { muscleNames, words } from '../words';
import { Columns, setText } from './parts';

/** One muscle: its level, its last weeks, and the best set of each exercise for it. */
export function MuscleSheet({ muscle }: { muscle: Muscle }) {
  const { gym, day } = useData();
  if (!gym) return null;
  const level = gym.level(muscle);
  const start = pointsForLevel(level);
  const size = pointsForLevel(level + 1) - start;
  const inside = gym.points[muscle] - start;
  const exercises = [...Object.keys(EXERCISES), ...Object.keys(gym.routine.own)]
    .filter((it) => gym.exercise(it).main.includes(muscle))
    .sort((a, b) => +!!gym.bestSet(b) - +!!gym.bestSet(a));
  return (
    <>
      <View style={styles.row}>
        <Words kind="h1" style={styles.grow}>
          {muscleNames[muscle]}
        </Words>
        <Words kind="h2">{words.level(level)}</Words>
      </View>
      <Dim style={styles.under}>{words.toMuscleLevel(inside, size, level + 1)}</Dim>
      <ProgressBar value={Math.round((inside / size) * FULL)} wait={200} />
      <Words kind="h3" style={styles.title}>
        {words.last8Weeks}
      </Words>
      <Columns label={words.last8Weeks} values={gym.weeksOf(muscle, day, 8)} />
      <Words kind="h3" style={styles.title}>
        {words.bestSets}
      </Words>
      {exercises.map((it, index) => {
        const best = gym.bestSet(it);
        return <ValueRow key={it} first={index === 0} name={gym.exercise(it).name} value={best ? setText(best, gym.exercise(it)) : words.notYetDone} />;
      })}
      <Dim kind="small" style={styles.title}>
        {words.muscleHelp}
      </Dim>
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  under: { marginTop: 8, marginBottom: 8 },
  title: { marginTop: 24, marginBottom: 9 },
});
