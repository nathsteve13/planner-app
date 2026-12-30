import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { landOf } from '../core/city';
import { findNotes } from '../core/notes';
import { FULL, percentText, plainNumber } from '../core/percent';
import { hasDays, isDone, isHabit, isLate, isOpen, type Plan, type Project, type Task } from '../core/plan';
import { useData, useDesk } from './desk';
import { Icon } from './icons';
import { NoteRow } from './notes/note-screens';
import { CountingText, Item, Press } from './motion';
import { Button, Card, ColourDot, Dim, IconButton, ListRow, ProgressBar, Words } from './parts';
import { doneSheet } from './sheets';
import { EDGE, projectColour, type, useColours } from './theme';
import { gainText, Sky } from './today-screen';
import { dueText, inLine, repeatText, shortDate, weekText, words } from './words';

/** A project in a list, with its progress. */
export function ProjectRow({ project }: { project: Project }) {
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
      <View style={styles.row}>
        <Dim kind="small" style={styles.grow}>
          {stateOf(project, day)}
        </Dim>
        {plan.milestone(project.milestoneId) && <Dim kind="small">{words.countsFor(percentText(plan.share(project)))}</Dim>}
      </View>
    </Press>
  );
}

function stateOf(project: Project, day: number): string {
  if (project.confirmedOn !== null) return words.confirmed;
  if (project.closedOn !== null) return words.closed;
  if (project.start > day) return words.starts(shortDate(project.start, day));
  if (project.end < day) return words.late;
  return words.until(shortDate(project.end, day));
}

/** [isNew] brings a crane with the first stone. */
export function ProjectScreen({ id, isNew = false }: { id: number; isNew?: boolean }) {
  const { plan, mood, notes: allNotes } = useData();
  const { navigator } = useDesk();
  const { onSkies, ink } = useColours();
  const onSky = onSkies[mood];
  const project = plan.project(id);
  const plots = useMemo(() => (project ? [landOf(plan, project)] : []), [plan, project]);
  if (!project) return null;
  const progress = plan.progress(id);
  const open = plan.openTasks(id);
  const finished = plan.finishedTasks(id);
  const milestone = plan.milestone(project.milestoneId);
  const notes = findNotes(allNotes.filter((it) => it.projectId === id), '', null);
  const missing = FULL - plan.plannedTotal(id);
  const newTask = () => navigator.go({ screen: 'taskForm', id: 0, projectId: id });
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Sky city={{ plots, label: words.buildingLabel(project.name), height: 340, outline: true, shows: isNew ? 'born' : 'grow', wait: isNew ? 250 : 0 }}>
        <View style={styles.row} pointerEvents="box-none">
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
        {milestone && (
          <Press smallest={0.985} onPress={() => navigator.go({ screen: 'milestone', id: milestone.id })} style={styles.part}>
            <Dim kind="small">
              {words.partOf(percentText(plan.share(project)), milestone.name, percentText(plan.milestoneProgress(milestone.id)))}
            </Dim>
          </Press>
        )}
        <Item style={styles.goal}>
          <Goal project={project} onNewTask={newTask} />
        </Item>
        {isOpen(project) && (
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
        {notes.length > 0 && (
          <Item>
            <Words kind="h3" style={styles.title}>
              {words.evaluationNotes}
            </Words>
          </Item>
        )}
        {notes.map((it) => (
          <Item key={`note ${it.id}`}>
            <NoteRow note={it} />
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
  const { plan, day } = useData();
  const { store, open, say } = useDesk();
  const confirm = () => {
    store.confirm(project);
    open({ kind: 'complete', projectId: project.id });
  };
  if (project.closedOn !== null) {
    return (
      <Card>
        <Words kind="strong">{words.closed}</Words>
        <Dim>{words.closedText}</Dim>
        <Button text={words.openAgain} kind="text" onPress={() => store.openProjectAgain(project)} />
      </Card>
    );
  }
  if (isLate(project, day) && !plan.isFull(project.id)) {
    return (
      <Card warm>
        <Words kind="button">{words.passed(shortDate(project.end, day))}</Words>
        <Words style={styles.question}>{words.passedText}</Words>
        <Button
          text={words.twoMoreWeeks}
          onPress={() => {
            store.saveProject({ ...project, end: day + 14 });
            say(words.newEnd(shortDate(day + 14, day)), () => store.saveProject(project));
          }}
        />
        <Button
          text={words.closeProject}
          kind="second"
          style={styles.under}
          onPress={() => {
            store.closeProject(project);
            say(words.closedNow, () => store.openProjectAgain(project));
          }}
        />
        <Button text={words.alreadyTrue} kind="text" onPress={confirm} style={styles.under} />
      </Card>
    );
  }
  if (plan.isFull(project.id) && project.confirmedOn === null) {
    return (
      <Card warm>
        <Words kind="button">{words.fullQuestion}</Words>
        <Words style={styles.question}>{project.finishedWhen}</Words>
        <Button
          text={words.yesTrue}
          onPress={confirm}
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
  side: { paddingHorizontal: EDGE },
  grow: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  end: { textAlign: 'right' },
  title: { marginTop: 26, marginBottom: 11 },
  add: { marginTop: 14 },
  missing: { marginBottom: 12 },
  project: { borderTopWidth: 1, paddingVertical: 14, gap: 8 },
  bar: { marginTop: 9 },
  part: { paddingVertical: 9, marginBottom: -9 },
  goal: { marginTop: 24 },
  question: { marginTop: 2, marginBottom: 12 },
  under: { marginTop: 8 },
  help: { marginTop: 4 },
  edit: { marginTop: 26 },
});
