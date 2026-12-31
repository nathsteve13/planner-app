import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Day } from '../core/day';
import { isWeekly, type Task, type Tier, TIERS } from '../core/plan';
import { useData, useDesk } from './desk';
import { Press } from './motion';
import { Button, CheckBox, Chips, Choice, Dim, IconButton, Words } from './parts';
import { EDGE, useColours } from './theme';
import { dueText, inLine, weekText, words } from './words';

/** Every open task of every project. The user taps what to do today or tomorrow, and each tap is saved at once. */
export function PickScreen({ first }: { first: Day }) {
  const { plan, day: today } = useData();
  const { navigator } = useDesk();
  const { line } = useColours();
  const { top, bottom } = useSafeAreaInsets();
  const [chosen, setChosen] = useState(first);
  const [projectId, setProjectId] = useState(0);
  const [withLater, setWithLater] = useState(false);
  // When the app stays open overnight, "tomorrow" has become today.
  const target = Math.max(chosen, today);
  const all = plan.toPick(target);
  // A big plan has many projects, so those that start later wait behind the button below, like their tasks.
  const projects = plan.projects.filter((project) => all.some((it) => it.projectId === project.id && (withLater || !plan.isForLater(it, target))));
  const filter = projects.some((it) => it.id === projectId) ? projectId : 0;
  const later = filter === 0 ? all.filter((it) => plan.isForLater(it, target)).length : 0;
  const shown = all.filter((it) => (filter === 0 ? withLater || !plan.isForLater(it, target) : it.projectId === filter));
  const lines: (Task | Tier)[] = TIERS.flatMap((tier) => {
    const tasks = shown.filter((it) => it.tier === tier);
    return tasks.length > 0 ? [tier, ...tasks] : [];
  });
  const count = all.filter((it) => it.pickedFor === target).length;
  return (
    <View style={styles.page}>
      <View style={[styles.head, { paddingTop: top + 10 }]}>
        <IconButton icon="back" label={words.back} onPress={navigator.back} />
        <Words kind="h2" style={styles.grow}>
          {words.pickTitle}
        </Words>
      </View>
      <FlatList
        data={lines}
        keyExtractor={(it) => (typeof it === 'number' ? `tier ${it}` : String(it.id))}
        initialNumToRender={16}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.choices}>
            <Choice options={[words.today, words.tomorrow]} selected={target === today ? 0 : 1} onSelect={(index) => setChosen(today + index)} />
            <Dim kind="small">{words.pickHelp}</Dim>
            {projects.length > 1 && (
              <Chips
                names={[words.allProjects, ...projects.map((it) => it.name)]}
                isOn={(index) => (index === 0 ? 0 : projects[index - 1].id) === filter}
                onPress={(index) => setProjectId(index === 0 ? 0 : projects[index - 1].id)}
              />
            )}
          </View>
        }
        ListFooterComponent={
          later > 0 ? <Button text={withLater ? words.hideLater : words.showLater(later)} kind="text" onPress={() => setWithLater(!withLater)} /> : undefined
        }
        ListEmptyComponent={<Dim style={styles.empty}>{words.nothingToPick}</Dim>}
        renderItem={({ item }) =>
          typeof item === 'number' ? (
            <Words kind="h3" style={styles.title}>
              {words.tiers[item]}
            </Words>
          ) : (
            <PickRow task={item} target={target} />
          )
        }
      />
      <View style={[styles.foot, { borderColor: line, paddingBottom: bottom + 12 }]}>
        <Animated.View key={`${count} ${target}`} entering={FadeIn.duration(200)} style={styles.grow}>
          <Words kind="strong">{words.pickedCount(count, inLine(target, today))}</Words>
        </Animated.View>
        <Button text={words.ready} onPress={navigator.back} style={styles.ready} />
      </View>
    </View>
  );
}

function PickRow({ task, target }: { task: Task; target: Day }) {
  const { plan, day } = useData();
  const { store } = useDesk();
  const c = useColours();
  const project = plan.project(task.projectId);
  if (!project) return null;
  const { due, pickedFor } = task;
  const on = pickedFor === target;
  const weekly = isWeekly(task);
  const isLate = due !== null && due < target;
  const other = pickedFor === null || on || (weekly && (pickedFor < day || plan.doneRow(task, day))) ? '' : pickedFor < day ? words.notFinishedOn(inLine(pickedFor, day)) : words.alreadyFor(inLine(pickedFor, day));
  return (
    <Press
      smallest={0.985}
      role="checkbox"
      aria-checked={on}
      aria-label={task.title}
      onPress={() => store.pick(task.id, on ? null : target)}
      style={[styles.row, on ? { borderColor: c.primary, backgroundColor: c.tint } : { borderColor: c.soft, backgroundColor: c.soft }]}
    >
      <CheckBox done={on} />
      <View style={styles.grow}>
        <Words kind="strong">{task.title}</Words>
        <Dim kind="small">{project.name}</Dim>
        <Words kind="small" colour={isLate ? c.error : c.dim}>
          {[weekly ? weekText(plan, task, target) : dueText(due, day), ...(other ? [other] : [])].join(', ')}
        </Words>
      </View>
    </Press>
  );
}

/** Not picked, today or tomorrow. For the form and for the sheet of one task. */
export function WhenChoice({ pickedFor, onChange }: { pickedFor: Day | null; onChange: (day: Day | null) => void }) {
  const { day } = useData();
  const selected = pickedFor === day ? 1 : pickedFor === day + 1 ? 2 : 0;
  return (
    <Choice options={[words.inList, words.today, words.tomorrow]} selected={selected} onSelect={(index) => onChange(index === 0 ? null : day + index - 1)} />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  grow: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: EDGE, paddingBottom: 6 },
  list: { paddingHorizontal: EDGE, paddingBottom: 24 },
  choices: { gap: 12, paddingTop: 6 },
  title: { marginTop: 24, marginBottom: 11 },
  empty: { marginTop: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 10, minHeight: 66, borderRadius: 18, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 9 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingHorizontal: EDGE, paddingTop: 12 },
  ready: { minWidth: 120 },
});
