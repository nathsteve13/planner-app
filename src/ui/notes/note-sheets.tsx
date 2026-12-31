import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { newNote } from '../../core/notes';
import { isOpen } from '../../core/plan';
import { useData, useDesk } from '../desk';
import { Button, Chips, Dim, Field, Label, Mistake, Words } from '../parts';
import { words } from '../words';

interface NoteSheetProps {
  /** 0 for a new note. */
  id: number;
  category?: string;
  projectId?: number;
}

/** Writes a new note, or changes one. Both take one line and one tap. */
export function NoteSheet({ id, category, projectId }: NoteSheetProps) {
  const { plan, notes, categories, day } = useData();
  const { store, close, say } = useDesk();
  const old = notes.find((it) => it.id === id);
  const [text, setText] = useState(old?.text ?? '');
  const [chosen, setChosen] = useState(old?.category ?? category ?? categories[0]);
  const [project, setProject] = useState<number | null>(old ? old.projectId : (projectId ?? null));
  const [tries, setTries] = useState(0);
  const projects = plan.projects.filter((it) => isOpen(it) || it.id === project);
  const all = categories.includes(chosen) ? categories : [...categories, chosen];
  const save = () => {
    if (!text.trim()) return setTries(tries + 1);
    store.saveNote({ ...(old ?? newNote({ day, category: chosen, text })), text: text.trim(), category: chosen, projectId: project });
    close();
    say(words.savedIn(chosen));
  };
  return (
    <>
      <Words kind="h1">{old ? words.editNote : words.evaluateToday}</Words>
      <Field label={words.whatImprove} value={text} hint={words.noteHint} focus={!old} long onChange={setText} />
      <Label>{words.category}</Label>
      <Chips names={all} isOn={(it) => all[it] === chosen} onPress={(it) => setChosen(all[it])} />
      {projects.length > 0 && (
        <>
          <Label>{words.projectIfAny}</Label>
          <Chips
            names={[words.noProject, ...projects.map((it) => it.name)]}
            isOn={(it) => (it === 0 ? null : projects[it - 1].id) === project}
            onPress={(it) => setProject(it === 0 ? null : projects[it - 1].id)}
          />
        </>
      )}
      <Mistake problem={tries === 0 || text.trim() ? undefined : 'noNote'} tries={tries} />
      <Button text={words.saveNote} onPress={save} style={styles.gap} />
    </>
  );
}

export function CategorySheet() {
  const { categories } = useData();
  const { store, close } = useDesk();
  const [name, setName] = useState('');
  const [tries, setTries] = useState(0);
  const clean = name.trim();
  const known = [words.all, ...categories].some((it) => it.toLowerCase() === clean.toLowerCase());
  const problem = !clean || known ? 'badCategory' : undefined;
  const save = () => {
    if (problem) return setTries(tries + 1);
    store.addCategory(clean);
    close();
  };
  return (
    <>
      <Words kind="h1">{words.newCategory}</Words>
      <Field label={words.name} value={name} hint={words.categoryHint} focus onChange={setName} />
      <Mistake problem={tries > 0 ? problem : undefined} tries={tries} />
      <Button text={words.saveCategory} onPress={save} style={styles.gap} />
      <Dim kind="small" style={styles.help}>
        {words.categoryHelp}
      </Dim>
    </>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: 18 },
  help: { marginTop: 12, textAlign: 'center' },
});
