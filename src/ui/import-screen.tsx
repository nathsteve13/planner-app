import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EXERCISES } from '../core/exercises';
import { examplePlan, isWhole, type PlanFile, type ReadPlanFile, readPlanFile } from '../core/plan-file';
import { readBackup } from '../data/backup';
import { openText } from '../data/files';
import { useData, useDesk } from './desk';
import { Page } from './forms';
import { Item } from './motion';
import { Button, Card, Choice, Dim, Field, ValueRow, Words } from './parts';
import { fileProblemText, words } from './words';

/** More than any plan that a person can paste. */
const MAX_LETTERS = 2_000_000;
const MAX_SHOWN = 12;

/**
 * Reads a plan from a file or from pasted text, and saves it only after a tap on Import. What it found takes the place
 * of the text, because a long text would hide the result and the button. [start] is a text that is already chosen.
 */
export function ImportScreen({ start }: { start?: string }) {
  const { plan, gym, day } = useData();
  const { say, open } = useDesk();
  const [text, setText] = useState(start ?? '');
  const [read, setRead] = useState<ReadPlanFile | null>(() => (start === undefined ? null : readPlanFile(start, plan, gym)));
  const check = (it: string) => setRead(readPlanFile(it, plan, gym));
  const choose = async () => {
    const it = await openText();
    if (it === undefined) return;
    if (it === null) return say(words.cannotRead);
    const saved = readBackup(it);
    if (!saved.problem) return open({ kind: 'restore', backup: saved.backup });
    setText(it);
    check(it);
  };
  if (read) {
    return (
      <Page title={words.importPlan}>
        {read.file && <Found key={text} file={read.file} />}
        {!read.file && (
          <Item>
            <Words kind="h3" style={styles.title}>
              {words.fixFirst}
            </Words>
            {read.mistakes.slice(0, MAX_SHOWN).map((it, index) => (
              <Card key={index} warm style={styles.card}>
                {it.where && <Words kind="strong">{words.inFile(it.where)}</Words>}
                <Words>{fileProblemText(it)}</Words>
              </Card>
            ))}
            {read.mistakes.length > MAX_SHOWN && <Dim>{words.moreMistakes(read.mistakes.length - MAX_SHOWN)}</Dim>}
          </Item>
        )}
        <View style={styles.pair}>
          <Button text={words.seeText} kind="text" style={styles.grow} onPress={() => setRead(null)} />
          <Button text={words.chooseOther} kind="second" style={styles.grow} onPress={choose} />
        </View>
      </Page>
    );
  }
  return (
    <Page title={words.importPlan}>
      <Dim>{words.importHelp}</Dim>
      <Button text={words.chooseFile} onPress={choose} style={styles.gap} />
      <Field label={words.planText} value={text} long maxLength={MAX_LETTERS} onChange={setText} />
      <View style={styles.pair}>
        <Button text={words.useExample} kind="text" style={styles.grow} onPress={() => setText(examplePlan(day))} />
        <Button text={words.checkPlan} kind="second" style={styles.grow} onPress={() => check(text)} />
      </View>
    </Page>
  );
}

function Found({ file }: { file: PlanFile }) {
  const { gym } = useData();
  const { store, navigator, say } = useDesk();
  const [asNew, setAsNew] = useState<ReadonlySet<string>>(new Set());
  /** The known exercise for each unknown name, or null for a new one. */
  const [exercises, setExercises] = useState<ReadonlyMap<string, string | null>>(new Map());
  const same = file.projects.filter((it) => it.sameId !== undefined);
  const ready = file.unknown.every((it) => exercises.has(it.name));
  const save = () => {
    if (!ready) return;
    store.importPlan(file, asNew, new Map([...exercises].flatMap(([name, id]) => (id === null ? [] : [[name, id]]))));
    if (file.projects.length + file.milestones.length > 0) navigator.tab('milestones');
    else navigator.tab('gym');
    say(words.imported);
  };
  const count = (name: string, it: number) => it > 0 && <ValueRow name={name} value={String(it)} />;
  return (
    <Item>
      <Words kind="h3" style={styles.title}>
        {words.found}
      </Words>
      {count(words.tabs.milestones, file.milestones.length)}
      {count(words.projects, file.projects.length)}
      {count(words.tasks, file.projects.reduce((sum, it) => sum + it.tasks.length, 0))}
      {count(words.gymDays, file.gym?.days.length ?? 0)}
      {count(words.updates, same.length)}
      {file.unknown.map(({ name, near }) => (
        <Card key={name} warm style={styles.card}>
          <Words kind="strong">{words.unknownExercise(name)}</Words>
          <Choice
            options={[words.useThis((EXERCISES as Record<string, { name: string }>)[near].name), words.addAsNew]}
            selected={exercises.has(name) ? (exercises.get(name) === null ? 1 : 0) : -1}
            onSelect={(it) => setExercises(new Map([...exercises, [name, it === 0 ? near : null]]))}
          />
        </Card>
      ))}
      {file.gym && gym && gym.routine.days.length > 0 && (
        <Card style={styles.card}>
          <Words>{words.replaceRoutine}</Words>
        </Card>
      )}
      <Button text={ready ? words.importNow : words.chooseAbove} onPress={save} style={[styles.gap, !ready && styles.off]} />
      {same.map((it) => (
        <Card key={it.name} style={styles.card}>
          <Words kind="strong">{words.youHave(it.name)}</Words>
          <Dim kind="small">{words.finishedStay}</Dim>
          {isWhole(it) && (
            <Choice
              options={[words.updateIt, words.addNewOne]}
              selected={asNew.has(it.name) ? 1 : 0}
              onSelect={(one) => setAsNew(new Set(one === 1 ? [...asNew, it.name] : [...asNew].filter((name) => name !== it.name)))}
            />
          )}
        </Card>
      ))}
    </Item>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  gap: { marginTop: 18 },
  pair: { flexDirection: 'row', gap: 10, marginTop: 12 },
  title: { marginTop: 26, marginBottom: 9 },
  card: { marginTop: 10, gap: 8 },
  off: { opacity: 0.5 },
});
