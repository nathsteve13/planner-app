import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findNotes, markFound, newNote, type Note, reviewOf } from '../../core/notes';
import { percentText } from '../../core/percent';
import { isOpen, newTask } from '../../core/plan';
import { useData, useDesk } from '../desk';
import { Page } from '../forms';
import { Icon } from '../icons';
import { Item, Press, smooth, Sparks } from '../motion';
import { Button, Card, Chips, Choice, Dim, Field, Label, Mistake, ValueRow, Words } from '../parts';
import { EDGE, useColours } from '../theme';
import { shortDate, words } from '../words';

export function NoteRow({ note, search = '' }: { note: Note; search?: string }) {
  const { day } = useData();
  const { navigator } = useDesk();
  const c = useColours();
  return (
    <Press smallest={0.985} onPress={() => navigator.go({ screen: 'note', id: note.id })} aria-label={note.text} style={[styles.row, { borderColor: c.line }]}>
      <View style={styles.grow}>
        <Words>
          {markFound(note.text, search).map((it, index) => (
            <Text key={index} style={it.found && { backgroundColor: c.track }}>
              {it.text}
            </Text>
          ))}
        </Words>
        <Dim kind="small">{[note.day === day ? words.today : shortDate(note.day, day), note.category, ...(note.improved ? [words.improvedSmall] : [])].join(', ')}</Dim>
      </View>
      <Icon name="go" colour={c.dim} size={20} />
    </Press>
  );
}

/** All notes, with a search and one filter for each category. */
export function EvaluateScreen() {
  const { notes, categories } = useData();
  const { open, navigator } = useDesk();
  const { top } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  // A category without its own button, such as from an older file, stays reachable.
  const names = [...new Set([...categories, ...notes.map((it) => it.category)])];
  const found = findNotes(notes, text, category);
  const problems = found.filter((it) => !it.improved).length;
  return (
    <FlatList
      data={found}
      keyExtractor={(it) => String(it.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.page, { paddingTop: top + EDGE }]}
      ListHeaderComponent={
        <>
          <Words kind="h1">{words.tabs.evaluate}</Words>
          <Field label={words.searchNotes} value={text} hint={category === null ? words.searchAll : words.searchIn(category)} onChange={setText} />
          <View style={styles.chips}>
            <Chips names={[words.all, ...names]} isOn={(it) => (it === 0 ? null : names[it - 1]) === category} onPress={(it) => setCategory(it === 0 ? null : names[it - 1])} />
          </View>
          {found.length > 0 && <Dim kind="small" style={styles.count}>{words.noteCount(found.length, problems)}</Dim>}
        </>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Words kind="h3">{text ? words.nothingFound : words.empty.evaluate[0]}</Words>
          <Dim style={styles.under}>{text ? words.shorterWord : words.empty.evaluate[1]}</Dim>
        </View>
      }
      renderItem={({ item }) => (
        <Animated.View layout={LinearTransition.duration(smooth().duration)}>
          <NoteRow note={item} search={text} />
        </Animated.View>
      )}
      ListFooterComponent={
        <View style={styles.buttons}>
          <Button text={words.writeNote} onPress={() => open({ kind: 'note', id: 0, category: category ?? undefined })} />
          <Button text={words.weeklyReview} kind="second" onPress={() => navigator.go({ screen: 'review' })} />
          <Button text={words.addCategory} kind="text" onPress={() => open({ kind: 'category' })} />
        </View>
      }
    />
  );
}

export function NoteScreen({ id }: { id: number }) {
  const { plan, notes, day } = useData();
  const { store, navigator, open, say } = useDesk();
  const { good } = useColours();
  const note = notes.find((it) => it.id === id);
  const sparks = useSharedValue(0);
  if (!note) return null;
  const project = note.projectId === null ? undefined : plan.project(note.projectId);
  return (
    <Page title={`${shortDate(note.day, day)}, ${note.category}`}>
      <Words kind="h3" style={styles.text}>
        {note.text}
      </Words>
      {project && <Dim style={styles.under}>{words.ofProject(project.name)}</Dim>}
      <Button text={words.editNote} kind="text" onPress={() => open({ kind: 'note', id })} />
      <Words kind="h3" style={styles.title}>
        {words.isItBetter}
      </Words>
      <View>
        <Choice
          options={[words.stillProblem, words.improved]}
          selected={note.improved ? 1 : 0}
          onSelect={(it) => {
            store.saveNote({ ...note, improved: it === 1 });
            sparks.set(0);
            if (it === 1 && !note.improved) sparks.set(withTiming(1, smooth(650)));
          }}
        />
        <View style={styles.sparks} pointerEvents="none">
          <Sparks time={sparks} colour={good} />
        </View>
      </View>
      <Words kind="h3" style={styles.title}>
        {words.whatToDo}
      </Words>
      <MakeTask note={note} />
      <Button
        text={words.deleteNote}
        kind="text"
        style={styles.gap}
        onPress={() => {
          navigator.back();
          store.deleteNote(note);
          say(words.noteDeleted, () => store.saveNote(note));
        }}
      />
    </Page>
  );
}

/** One small action for tomorrow. It gives XP, and changes the % of no project. */
function MakeTask({ note }: { note: Note }) {
  const { plan, day } = useData();
  const { store, open, say } = useDesk();
  const [text, setText] = useState('');
  const projects = plan.projects.filter(isOpen);
  const [projectId, setProjectId] = useState(projects.find((it) => it.id === note.projectId)?.id ?? projects[0]?.id);
  const [tries, setTries] = useState(0);
  const task = note.taskId === null ? undefined : plan.task(note.taskId);
  if (task) {
    return (
      <Press onPress={() => open({ kind: 'task', taskId: task.id })}>
        <Card>
          <Words kind="strong">{task.title}</Words>
          <Dim>{task.doneOn !== null ? words.done : words.isATask(plan.project(task.projectId)?.name ?? '')}</Dim>
        </Card>
      </Press>
    );
  }
  if (projects.length === 0) return <Dim>{words.projectFirst}</Dim>;
  const save = () => {
    if (!text.trim()) return setTries(tries + 1);
    store.taskFromNote(note, newTask({ projectId, title: text.trim(), pickedFor: day + 1, contribution: 0 }));
    say(words.addedTomorrow);
  };
  return (
    <>
      <Field label={words.smallAction} value={text} hint={words.actionHint} onChange={setText} />
      {projects.length > 1 && (
        <>
          <Label>{words.project}</Label>
          <Chips names={projects.map((it) => it.name)} isOn={(it) => projects[it].id === projectId} onPress={(it) => setProjectId(projects[it].id)} />
        </>
      )}
      <Mistake problem={tries === 0 || text.trim() ? undefined : 'noAction'} tries={tries} />
      <Button text={words.makeTask} onPress={save} style={styles.gap} />
    </>
  );
}

/** The week in numbers, what is still a problem, and two questions. */
export function ReviewScreen() {
  const { plan, gym, notes, day, categories } = useData();
  const { store, navigator, say } = useDesk();
  const [worked, setWorked] = useState('');
  const [inTheWay, setInTheWay] = useState('');
  const { finished, sessions, notes: written, projects, problems } = reviewOf(plan, gym, notes, day);
  const numbers = [[finished, words.finishedTasks], ...(gym ? [[sessions, words.gymSessions]] : []), [written, words.notesWritten]] as const;
  const save = () => {
    const category = categories.includes('Myself') ? 'Myself' : categories[0];
    if (worked.trim()) store.saveNote(newNote({ day, category, text: worked.trim(), improved: true }));
    if (inTheWay.trim()) store.saveNote(newNote({ day, category, text: inTheWay.trim() }));
    navigator.back();
    say(words.reviewSaved);
  };
  return (
    <Page title={words.weeklyReview}>
      <View style={styles.numbers}>
        {numbers.map(([number, name]) => (
          <View key={name} style={styles.grow}>
            <Words kind="h1">{number}</Words>
            <Dim kind="small">{name}</Dim>
          </View>
        ))}
      </View>
      <Words kind="h3" style={styles.title}>
        {words.projectsThisWeek}
      </Words>
      {projects.length === 0 && <Dim>{words.noProjectMoved}</Dim>}
      {projects.map(({ project, earned }, index) => (
        <ValueRow key={project.id} first={index === 0} name={project.name} value={words.plusPercent(percentText(earned))} />
      ))}
      <Words kind="h3" style={styles.title}>
        {words.stillProblem}
      </Words>
      {problems.length === 0 && <Dim>{words.nothingOpen}</Dim>}
      {problems.map((it) => (
        <Item key={it.id}>
          <NoteRow note={it} />
        </Item>
      ))}
      <Field label={words.whatWorked} value={worked} long onChange={setWorked} />
      <Field label={words.whatInTheWay} value={inTheWay} long onChange={setInTheWay} />
      <Button text={words.saveReview} onPress={save} style={styles.gap} />
    </Page>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  page: { paddingHorizontal: EDGE, paddingBottom: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, borderTopWidth: 1 },
  chips: { marginTop: 14, marginBottom: 14 },
  count: { marginBottom: 6 },
  empty: { paddingVertical: 28, alignItems: 'center' },
  under: { marginTop: 6 },
  buttons: { marginTop: 22, gap: 9 },
  text: { lineHeight: 30 },
  title: { marginTop: 26, marginBottom: 9 },
  gap: { marginTop: 18 },
  sparks: { position: 'absolute', right: '25%', top: '50%' },
  numbers: { flexDirection: 'row', gap: 12 },
});
