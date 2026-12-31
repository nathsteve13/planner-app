import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cityOf, districtOf } from '../core/city';
import type { Day } from '../core/day';
import { FULL, percentText } from '../core/percent';
import { DAYS_TO_BRING_BACK, isDone, isLate, isOpen, type Milestone, type Plan, type Project } from '../core/plan';
import { useData, useDesk } from './desk';
import { Gantt, type GanttRow } from './gantt';
import { CountingText, Item, Press } from './motion';
import type { Navigator } from './navigation';
import { Button, Card, Dim, IconButton, ProgressBar, Words } from './parts';
import { ProjectRow } from './project-screens';
import { EDGE, type, useColours } from './theme';
import { Empty, Sky } from './today-screen';
import { shortDate, words } from './words';

const projectBar = (plan: Plan, day: Day, { go }: Navigator, it: Project, marks = false): GanttRow => ({
  key: `project ${it.id}`,
  title: it.name,
  start: it.start,
  end: it.end,
  progress: plan.progress(it.id),
  isMilestone: false,
  late: isLate(it, day),
  isEndless: it.type === 'gym',
  due: marks && isOpen(it) ? plan.tasks(it.id).flatMap((task) => (isDone(task) || task.due === null ? [] : [task.due])) : [],
  onPress: () => go({ screen: 'project', id: it.id }),
});

/** The Milestones tab: the whole plan on one time line, and then each milestone. */
export function MilestonesScreen() {
  const { plan, day, mood } = useData();
  const { store, navigator } = useDesk();
  const { onSkies } = useColours();
  const { top } = useSafeAreaInsets();
  const plots = useMemo(() => cityOf(plan), [plan]);
  const { milestones } = plan;
  const loose = plan.looseProjects();
  const rows: GanttRow[] = [
    ...milestones.flatMap((it): GanttRow[] => [
      {
        key: `milestone ${it.id}`,
        title: it.name,
        start: it.start,
        end: it.end,
        progress: plan.milestoneProgress(it.id),
        isMilestone: true,
        onPress: () => navigator.go({ screen: 'milestone', id: it.id }),
      },
      ...plan.projectsIn(it.id).map((project) => projectBar(plan, day, navigator, project)),
    ]),
    ...loose.map((project) => projectBar(plan, day, navigator, project)),
  ];
  const addMilestone = () => navigator.go({ screen: 'milestoneForm', id: 0 });
  const addProject = () => navigator.go({ screen: 'projectForm', id: 0 });
  return (
    <ScrollView contentContainerStyle={[styles.list, plots.length === 0 && { paddingTop: top + EDGE }]}>
      {plots.length > 0 ? (
        <Sky city={{ plots, label: words.cityOfAll, height: 300, tap: true }}>
          <Words kind="h1" colour={onSkies[mood]}>
            {words.tabs.milestones}
          </Words>
          <Words kind="strong" colour={onSkies[mood]}>
            {words.eachBlock}
          </Words>
        </Sky>
      ) : (
        <Words kind="h1" style={styles.side}>
          {words.tabs.milestones}
        </Words>
      )}
      {rows.length === 0 ? (
        <Empty tab="milestones">
          <Button text={words.addMilestone} onPress={addMilestone} />
          <Button text={words.firstProject} kind="text" onPress={addProject} />
        </Empty>
      ) : (
        <Item style={styles.chart}>
          <Gantt rows={rows} today={day} />
        </Item>
      )}
      <View style={styles.side}>
        {milestones.map((it) => (
          <Item key={it.id}>
            <MilestoneRow milestone={it} />
          </Item>
        ))}
        {loose.length > 0 && milestones.length > 0 && (
          <Item>
            <Words kind="h3" style={styles.title}>
              {words.loose}
            </Words>
          </Item>
        )}
        {loose.map((it) => (
          <Item key={it.id}>
            <ProjectRow project={it} />
          </Item>
        ))}
        {rows.length > 0 && (
          <Item style={styles.add}>
            <Button text={words.addMilestone} kind="second" onPress={addMilestone} />
            <Button text={words.addProject} kind="text" onPress={addProject} />
          </Item>
        )}
        {plan.deletedProjects.length > 0 && (
          <Item>
            <Words kind="h3" style={styles.title}>
              {words.deletedProjects}
            </Words>
          </Item>
        )}
        {plan.deletedProjects.map((it) => (
          <Item key={it.id} style={styles.deleted}>
            <Card>
              <Words kind="strong">{it.name}</Words>
              <Dim kind="small">{words.deletedLeft(shortDate((it.deletedOn ?? day) + DAYS_TO_BRING_BACK, day))}</Dim>
              <Button text={words.bringBack} kind="text" onPress={() => store.bringBackProject(it)} />
            </Card>
          </Item>
        ))}
      </View>
    </ScrollView>
  );
}

function MilestoneRow({ milestone }: { milestone: Milestone }) {
  const { plan, day } = useData();
  const { navigator } = useDesk();
  const { line } = useColours();
  const progress = plan.milestoneProgress(milestone.id);
  return (
    <Press smallest={0.985} onPress={() => navigator.go({ screen: 'milestone', id: milestone.id })} style={[styles.milestone, { borderColor: line }]}>
      <View style={styles.row}>
        <Words kind="strong" style={styles.grow}>
          {milestone.name}
        </Words>
        <Words kind="number">{words.percent(percentText(progress))}</Words>
      </View>
      <ProgressBar value={progress} />
      <View style={styles.row}>
        <Dim kind="small" style={styles.grow}>
          {words.dates(shortDate(milestone.start, day), shortDate(milestone.end, day))}
        </Dim>
        <Dim kind="small">{words.projectCount(plan.projectsIn(milestone.id).length)}</Dim>
      </View>
    </Press>
  );
}

function timeLeft({ start, end }: Milestone, day: Day): string {
  if (end < day) return words.milestoneOver;
  return start > day ? words.startsIn(words.days(start - day)) : words.daysLeft(words.days(end - day));
}

export function MilestoneScreen({ id }: { id: number }) {
  const { plan, day, mood } = useData();
  const { navigator } = useDesk();
  const { onSkies, ink } = useColours();
  const onSky = onSkies[mood];
  const plots = useMemo(() => [districtOf(plan, plan.projectsIn(id))], [plan, id]);
  const milestone = plan.milestone(id);
  if (!milestone) return null;
  const progress = plan.milestoneProgress(id);
  const projects = plan.projectsIn(id);
  const shares = plan.shareTotal(id);
  const rows = projects.map((it) => projectBar(plan, day, navigator, it, true));
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Sky city={projects.length > 0 ? { plots, label: words.districtLabel(milestone.name), height: 330, tap: true } : undefined}>
        <View style={styles.row} pointerEvents="box-none">
          <IconButton icon="back" label={words.back} onSky onPress={navigator.back} />
          <View style={styles.grow}>
            <Words kind="h2" colour={onSky}>
              {milestone.name}
            </Words>
            <Words kind="strong" colour={onSky}>
              {words.dates(shortDate(milestone.start, day), shortDate(milestone.end, day))}
            </Words>
          </View>
        </View>
      </Sky>
      <View style={styles.side}>
        <View style={styles.row}>
          <CountingText to={progress / 1000} style={[type.huge, { color: ink }]} />
          <Dim style={[styles.grow, styles.end]}>{timeLeft(milestone, day)}</Dim>
        </View>
        <View style={styles.bar}>
          <ProgressBar value={progress} />
        </View>
      </View>
      {rows.length > 0 && (
        <Item style={styles.title}>
          <Gantt rows={rows} today={day} />
          {rows.some((it) => it.due?.length) && (
            <Dim kind="small" style={[styles.side, styles.under]}>
              {words.marks}
            </Dim>
          )}
        </Item>
      )}
      <View style={styles.side}>
        <Item>
          <Words kind="h3" style={styles.title}>
            {words.projects}
          </Words>
          {projects.length === 0 && <Dim>{words.noProjectsHere}</Dim>}
        </Item>
        {projects.map((it) => (
          <Item key={it.id}>
            <ProjectRow project={it} />
          </Item>
        ))}
        <Item style={styles.add}>
          {projects.length > 0 && Math.abs(shares - FULL) > 500 && <Dim kind="small">{words.sharesAddUp(percentText(shares))}</Dim>}
          <Button text={words.addProject} kind="second" onPress={() => navigator.go({ screen: 'projectForm', id: 0, milestoneId: id })} />
        </Item>
        {milestone.ifMissed !== '' && (
          <Item style={styles.title}>
            <Card>
              <Words kind="strong">{words.ifMissed}</Words>
              <Words>{milestone.ifMissed}</Words>
            </Card>
          </Item>
        )}
        <Item style={styles.add}>
          <Button text={words.editMilestone} kind="text" onPress={() => navigator.go({ screen: 'milestoneForm', id })} />
        </Item>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 28 },
  page: { paddingBottom: 28 },
  side: { paddingHorizontal: EDGE },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  end: { textAlign: 'right' },
  chart: { marginTop: 16, marginBottom: 12 },
  title: { marginTop: 26, marginBottom: 11 },
  under: { marginTop: 4 },
  add: { marginTop: 14, gap: 8 },
  deleted: { marginBottom: 10 },
  milestone: { borderTopWidth: 1, paddingVertical: 14, gap: 8 },
  bar: { marginTop: 9 },
});
