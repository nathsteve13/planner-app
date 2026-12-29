import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FULL, percentText, plainNumber } from '../core/percent';
import { DAYS_TO_BRING_BACK, hasDays, isDone, isHabit, type Plan, type Project, type Task } from '../core/plan';
import { useData, useDesk } from './desk';
import { Icon } from './icons';
import { CountingText, Item, Press } from './motion';
import { Button, Card, ColourDot, Dim, IconButton, ListRow, ProgressBar, Words } from './parts';
import { doneSheet } from './sheets';
import { EDGE, projectColour, type, useColours } from './theme';
import { Empty, gainText, Sky } from './today-screen';
import { dueText, inLine, repeatText, shortDate, weekText, words } from './words';

/** The Milestones tab. Until milestones arrive in step 2, it lists the projects. */
export function ProjectsScreen() {
  const { plan, day } = useData();
  const { store, navigator } = useDesk();
  const { top } = useSafeAreaInsets();
  const add = () => navigator.go({ screen: 'projectForm', id: 0 });
  return (
    <ScrollView contentContainerStyle={[styles.list, { paddingTop: top + EDGE }]}>
      <Words kind="h1">{words.tabs.milestones}</Words>
      {plan.projects.length === 0 ? (
        <Empty tab="milestones">
          <Button text={words.firstProject} onPress={add} />
        </Empty>
      ) : (
        <>
          <Words kind="h3" style={styles.firstTitle}>
            {words.projects}
          </Words>
          {plan.projects.map((it) => (
            <Item key={it.id}>
              <ProjectRow project={it} />
            </Item>
          ))}
          <Item>
            <Button text={words.addProject} kind="second" onPress={add} style={styles.add} />
          </Item>
        </>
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
    </ScrollView>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const { plan, day } = useData();
  const { navigator } = useDesk();
  const { line } = useColours();
  const colour = projectColour(project.colour);
  const progress = plan.progress(project.id);
  return (
    <Press smallest={0.985} onPress={() => navigator.go({ screen: 'project', id: project.id })} style={[styles.project, { borderColor: line }]}>
      <View style={styles.row}>
        <ColourDot colour={colour} />
        <Words kind="strong" style={styles.grow}>
          {project.name}
        </Words>
        <Words kind="number">{words.percent(percentText(progress))}</Words>
      </View>
      <ProgressBar value={progress} colour={colour} />
      <Dim kind="small">{stateOf(project, day)}</Dim>
    </Press>
  );
}

function stateOf(project: Project, day: number): string {
  if (project.confirmedOn !== null) return words.confirmed;
  if (project.start > day) return words.starts(shortDate(project.start, day));
  if (project.end < day) return words.late;
  return words.until(shortDate(project.end, day));
}

export function ProjectScreen({ id }: { id: number }) {
  const { plan } = useData();
  const { navigator } = useDesk();
  const { onSky, ink } = useColours();
  const project = plan.project(id);
  if (!project) return null;
  const progress = plan.progress(id);
  const open = plan.openTasks(id);
  const finished = plan.finishedTasks(id);
  const missing = FULL - plan.plannedTotal(id);
  const newTask = () => navigator.go({ screen: 'taskForm', id: 0, projectId: id });
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Sky>
        <View style={styles.row}>
          <IconButton icon="back" label={words.back} onSky onPress={navigator.back} />
          <Words kind="h2" colour={onSky} style={styles.grow}>
            {project.name}
          </Words>
        </View>
      </Sky>
      <View style={styles.side}>
        <View style={styles.row}>
          <CountingText to={progress / 1000} style={[type.huge, { color: ink }]} />
          <Dim style={[styles.grow, styles.end]}>
            {words.tasksDone(finished.length, finished.length + open.filter((it) => !isHabit(it)).length)}
          </Dim>
        </View>
        <View style={styles.bar}>
          <ProgressBar value={progress} colour={projectColour(project.colour)} />
        </View>
        <Item style={styles.goal}>
          <Goal project={project} onNewTask={newTask} />
        </Item>
        {project.confirmedOn === null && (
          <>
            <Item>
              <Words kind="h3" style={styles.title}>
                {words.tasks}
              </Words>
              {open.length === 0 && <Dim>{words.noOpenTasks}</Dim>}
            </Item>
            {open.map((it) => (
              <Item key={it.id}>
                <OpenTask task={it} />
              </Item>
            ))}
            <Item style={styles.add}>
              {missing > 500 && open.length + finished.length > 0 && (
                <Dim kind="small" style={styles.missing}>
                  {words.addUp(percentText(FULL - missing), percentText(missing))}
                </Dim>
              )}
              <Button text={words.addTask} kind="second" onPress={newTask} />
            </Item>
          </>
        )}
        {finished.length > 0 && (
          <Item>
            <Words kind="h3" style={styles.title}>
              {words.finished}
            </Words>
          </Item>
        )}
        {finished.map((it) => (
          <Item key={it.id}>
            <FinishedTask task={it} />
          </Item>
        ))}
        <Item style={styles.edit}>
          <Button text={words.editProject} kind="text" onPress={() => navigator.go({ screen: 'projectForm', id })} />
        </Item>
      </View>
    </ScrollView>
  );
}

/** What finishes the project. At 100% it becomes the question if that is true. */
function Goal({ project, onNewTask }: { project: Project; onNewTask: () => void }) {
  const { plan } = useData();
  const { store, open } = useDesk();
  if (plan.isFull(project.id) && project.confirmedOn === null) {
    return (
      <Card warm>
        <Words kind="button">{words.fullQuestion}</Words>
        <Words style={styles.question}>{project.finishedWhen}</Words>
        <Button
          text={words.yesTrue}
          onPress={() => {
            store.confirm(project);
            open({ kind: 'complete', projectId: project.id });
          }}
        />
        <Button text={words.notYet} kind="text" onPress={onNewTask} style={styles.under} />
      </Card>
    );
  }
  return (
    <Card>
      <Words kind="strong">{project.confirmedOn === null ? words.finishedWhen : words.confirmed}</Words>
      <Words>{project.finishedWhen}</Words>
      {project.confirmedOn === null && (
        <Dim kind="small" style={styles.help}>
          {words.finishedWhenHelp}
        </Dim>
      )}
    </Card>
  );
}

function OpenTask({ task }: { task: Task }) {
  const { plan, day } = useData();
  const { open } = useDesk();
  const when = hasDays(task) ? repeatText(task.repeat) : stateOfTask(plan, task, day);
  return <ListRow title={task.title} subtitle={when} end={gainText(plan, task)} onPress={() => open({ kind: 'task', taskId: task.id })} />;
}

/** Such as "Must, due 14 May, picked for tomorrow". */
function stateOfTask(plan: Plan, task: Task, day: number): string {
  const { tier, due, pickedFor, timesAWeek } = task;
  const picked = pickedFor !== null && pickedFor >= day ? [words.alreadyFor(inLine(pickedFor, day))] : [];
  return [words.tiers[tier], ...(timesAWeek === null ? [dueText(due, day)] : [weekText(plan, task, day)]), ...picked].join(', ');
}

function FinishedTask({ task }: { task: Task }) {
  const { plan, day } = useData();
  const { open } = useDesk();
  const { good } = useColours();
  if (!isDone(task) || task.doneOn === null) return null;
  const date = shortDate(task.doneOn, day);
  const { result, standard, resultName } = task;
  return (
    <ListRow
      title={task.title}
      subtitle={
        result === null || standard === null
          ? date
          : words.finishedResult(date, resultName ?? words.result, plainNumber(result), plainNumber(standard))
      }
      end={words.plusPercent(percentText(task.earned ?? 0))}
      icon={<Icon name="check" colour={good} size={19} />}
      onPress={() => open(doneSheet(plan, task))}
    />
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 28 },
  list: { paddingHorizontal: EDGE, paddingBottom: 28 },
  side: { paddingHorizontal: EDGE },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  end: { textAlign: 'right' },
  firstTitle: { marginTop: 14, marginBottom: 8 },
  title: { marginTop: 26, marginBottom: 11 },
  add: { marginTop: 14 },
  missing: { marginBottom: 12 },
  deleted: { marginBottom: 10 },
  project: { borderTopWidth: 1, paddingVertical: 14, gap: 8 },
  bar: { marginTop: 9 },
  goal: { marginTop: 24 },
  question: { marginTop: 2, marginBottom: 12 },
  under: { marginTop: 8 },
  help: { marginTop: 4 },
  edit: { marginTop: 26 },
});
