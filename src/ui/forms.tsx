import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WEEK } from '../core/day';
import {
  type Checked, checkMilestone, checkProject, checkTask, draftContribution, dueOf, type Kind, newTaskDraft, plannedTimesOf, type Problem, projectDraft, type TaskDraft, taskDraft,
} from '../core/drafts';
import { parseNumber, parsePercent, percentText, plainNumber } from '../core/percent';
import { isOpen, TIERS } from '../core/plan';
import { DateField } from './date-field';
import { useData, useDesk } from './desk';
import { Press } from './motion';
import { Button, Card, Chips, Choice, Dim, Field, IconButton, Label, Mistake, Part, ValueRow, Words } from './parts';
import { WhenChoice } from './pick-screen';
import { EDGE, PROJECT_COLOURS, useColours } from './theme';
import { shortDate, weekdayName, words } from './words';

/** A screen with a Back button, a title and a page that scrolls. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const { navigator } = useDesk();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.grow, { paddingTop: top }]}>
      <View style={styles.head}>
        <IconButton icon="back" label={words.back} onPress={navigator.back} />
        <Words kind="h2" style={styles.grow}>
          {title}
        </Words>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingBottom: bottom + 28 }]}>
        {children}
      </ScrollView>
    </View>
  );
}

/** The mistake of the last try, and how often the user tried. */
function useTries() {
  const [{ problem, tries }, set] = useState<{ problem?: Problem; tries: number }>({ tries: 0 });
  const check = <T,>(checked: Checked<T>, good: (value: T) => void) => {
    if (checked.problem) set({ problem: checked.problem, tries: tries + 1 });
    else good(checked.value);
  };
  return { check, mistake: <Mistake problem={problem} tries={tries} /> };
}

export function ProjectForm({ id, milestoneId = null }: { id: number; milestoneId?: number | null }) {
  const { plan, day } = useData();
  const { store, navigator, open, say } = useDesk();
  const old = plan.project(id);
  const [draft, setDraft] = useState(() =>
    old
      ? projectDraft(old)
      : {
          id: 0,
          name: '',
          colour: plan.projects.length % PROJECT_COLOURS.length,
          start: day,
          end: day + 60,
          finishedWhen: '',
          milestoneId: milestoneId ?? plan.milestones.find((it) => it.start <= day && it.end >= day)?.id ?? null,
          share: '',
        },
  );
  const milestone = plan.milestone(draft.milestoneId);
  const set = (change: Partial<typeof draft>) => setDraft((now) => ({ ...now, ...change }));
  const { check, mistake } = useTries();
  const save = () =>
    check(checkProject(draft, old), (project) => {
      const saved = store.saveProject(project);
      if (old) navigator.back();
      else navigator.land('milestones', ...(milestone ? [{ screen: 'milestone' as const, id: milestone.id }] : []), { screen: 'project', id: saved, isNew: true });
      say(old ? words.projectSaved : words.projectCreated);
    });
  return (
    <Page title={old ? words.editProject : words.newProject}>
      <Field label={words.name} value={draft.name} hint={words.nameHint} onChange={(name) => set({ name })} />
      <View style={styles.pair}>
        <View style={styles.grow}>
          <DateField label={words.start} value={draft.start} onChange={(start) => set({ start })} />
        </View>
        <View style={styles.grow}>
          <DateField label={words.end} value={draft.end} onChange={(end) => set({ end })} />
        </View>
      </View>
      <Field label={words.finishedWhen} value={draft.finishedWhen} hint={words.finishedWhenHint} onChange={(finishedWhen) => set({ finishedWhen })} />
      <Dim kind="small" style={styles.tip}>
        {words.finishedWhenTip}
      </Dim>
      {plan.milestones.length > 0 && (
        <>
          <Label>{words.milestone}</Label>
          <Chips
            names={[words.noMilestone, ...plan.milestones.map((it) => it.name)]}
            isOn={(index) => (index === 0 ? !milestone : plan.milestones[index - 1].id === draft.milestoneId)}
            onPress={(index) => set({ milestoneId: index === 0 ? null : plan.milestones[index - 1].id })}
          />
        </>
      )}
      <Part show={!!milestone}>
        <Field
          label={words.shareLabel}
          value={draft.share}
          hint={words.contributionHint(percentText(plan.equalProjectShare(draft.milestoneId ?? 0, id)))}
          number
          onChange={(share) => set({ share })}
        />
      </Part>
      <Label>{words.buildingColour}</Label>
      <ColourChoice selected={draft.colour} onSelect={(colour) => set({ colour })} />
      {mistake}
      <Button text={old ? words.saveProject : words.createProject} onPress={save} style={styles.save} />
      {old && <Button text={words.deleteProject} kind="text" onPress={() => open({ kind: 'delete', projectId: id })} style={styles.under} />}
    </Page>
  );
}

export function MilestoneForm({ id }: { id: number }) {
  const { plan, day } = useData();
  const { store, navigator, say } = useDesk();
  const old = plan.milestone(id);
  const [draft, setDraft] = useState(() => {
    if (old) return old;
    // The next milestone usually starts when the last one ends.
    const start = Math.max(day, ...plan.milestones.map((it) => it.end + 1));
    return { id: 0, name: '', start, end: start + 90, ifMissed: '' };
  });
  const set = (change: Partial<typeof draft>) => setDraft((now) => ({ ...now, ...change }));
  const { check, mistake } = useTries();
  const save = () =>
    check(checkMilestone(draft), (milestone) => {
      const saved = store.saveMilestone(milestone);
      if (old) navigator.back();
      else navigator.land('milestones', { screen: 'milestone', id: saved });
      say(old ? words.milestoneSaved : words.milestoneCreated);
    });
  return (
    <Page title={old ? words.editMilestone : words.newMilestone}>
      <Field label={words.name} value={draft.name} hint={words.milestoneHint} onChange={(name) => set({ name })} />
      <View style={styles.pair}>
        <View style={styles.grow}>
          <DateField label={words.start} value={draft.start} onChange={(start) => set({ start })} />
        </View>
        <View style={styles.grow}>
          <DateField label={words.end} value={draft.end} onChange={(end) => set({ end })} />
        </View>
      </View>
      <Field label={words.ifMissedLabel} value={draft.ifMissed} hint={words.ifMissedHint} onChange={(ifMissed) => set({ ifMissed })} />
      {mistake}
      <Button text={old ? words.saveMilestone : words.createMilestone} onPress={save} style={styles.save} />
      {old && (
        <Button
          text={words.deleteMilestone}
          kind="text"
          onPress={() => {
            navigator.tab('milestones');
            store.deleteMilestone(old);
            say(words.milestoneDeleted, () => store.bringBackMilestone(old));
          }}
          style={styles.under}
        />
      )}
    </Page>
  );
}

function ColourChoice({ selected, onSelect }: { selected: number; onSelect: (colour: number) => void }) {
  const { ink } = useColours();
  return (
    <View style={styles.colours} role="radiogroup">
      {PROJECT_COLOURS.map((colour, index) => (
        <Press
          key={colour}
          role="radio"
          aria-checked={index === selected}
          aria-label={words.colour(index + 1)}
          onPress={() => onSelect(index)}
          style={[styles.colour, { borderColor: index === selected ? ink : 'transparent' }]}
        >
          <View style={[styles.swatch, { backgroundColor: colour }]} />
        </Press>
      ))}
    </View>
  );
}

const KINDS: Kind[] = ['once', 'days', 'week'];
const KIND_NAMES: Record<Kind, string> = { once: words.once, days: words.fixedDays, week: words.timesAWeek };
const TIMES = [1, 2, 3, 4, 5, 6, 7];

export function TaskForm({ id, projectId }: { id: number; projectId: number }) {
  const { plan, day } = useData();
  const { store, navigator, say } = useDesk();
  const old = plan.task(id);
  const choices = plan.projects.filter(isOpen);
  const [draft, setDraft] = useState(() => {
    if (old) return taskDraft(old, day);
    const first = choices.find((it) => it.start <= day) ?? choices[0];
    return newTaskDraft({ projectId: projectId || (first?.id ?? 0) });
  });
  const set = (change: Partial<TaskDraft>) => setDraft((now) => ({ ...now, ...change }));
  const { check, mistake } = useTries();
  const once = draft.kind === 'once';
  // A habit can change between its two kinds, but it never becomes a task that is done once.
  const kinds = KINDS.filter((it) => !old || it !== 'once');
  const share = plan.equalShare(draft.projectId, id);
  const project = plan.project(draft.projectId);
  const due = project ? dueOf(draft, project, day) : day;
  const save = () =>
    check(checkTask(draft, plan, day), (task) => {
      store.saveTask(task);
      navigator.back();
      say(words.taskSaved);
    });
  return (
    <Page title={old ? words.editTask : words.newTask}>
      <Field label={words.task} value={draft.title} hint={words.taskHint} onChange={(title) => set({ title })} />
      {!old && (
        <>
          <Label>{words.project}</Label>
          <Chips
            names={choices.map((it) => it.name)}
            isOn={(index) => choices[index].id === draft.projectId}
            onPress={(index) => set({ projectId: choices[index].id })}
          />
        </>
      )}
      {(!old || !once) && (
        <>
          <Label>{words.howOften}</Label>
          <Choice options={kinds.map((it) => KIND_NAMES[it])} selected={kinds.indexOf(draft.kind)} onSelect={(index) => set({ kind: kinds[index] })} />
        </>
      )}
      <Part show={once}>
        <DateField label={words.dueDate} value={due} onChange={(it) => set({ due: it })} />
      </Part>
      <Part show={draft.kind === 'week'}>
        <Label>{words.timesAWeek}</Label>
        <Choice options={TIMES.map(String)} selected={TIMES.indexOf(draft.timesAWeek)} onSelect={(index) => set({ timesAWeek: TIMES[index] })} />
        <Dim kind="small" style={styles.tip}>
          {words.timesHelp}
        </Dim>
      </Part>
      <Part show={draft.kind !== 'days'}>
        <Label>{words.importance}</Label>
        <Choice options={words.tiers} selected={draft.tier} onSelect={(index) => set({ tier: TIERS[index] })} />
        <Label>{words.doIt}</Label>
        <WhenChoice pickedFor={draft.pickedFor} onChange={(pickedFor) => set({ pickedFor })} />
      </Part>
      <Part show={draft.kind === 'days'}>
        <Label>{words.daysLabel}</Label>
        <Chips
          many
          names={WEEK.map(weekdayName)}
          isOn={(index) => draft.days.includes(WEEK[index])}
          onPress={(index) => set({ days: WEEK.filter((it) => (it === WEEK[index]) !== draft.days.includes(it)) })}
        />
      </Part>
      <Part>
        <Field label={words.about} value={draft.about} hint={words.aboutHint} long onChange={(about) => set({ about })} />
      </Part>
      <Part show={once}>
        <Field label={words.stepsLabel} value={draft.steps} hint={words.stepsHint} long onChange={(steps) => set({ steps })} />
      </Part>
      <Part>
        <Words kind="h3" style={styles.title}>
          {words.progress}
        </Words>
        <Field
          label={once ? words.contribution : words.contributionHabit}
          value={draft.contribution}
          hint={once ? words.contributionHint(percentText(share)) : words.contributionHabitHint}
          number
          onChange={(contribution) => set({ contribution })}
        />
      </Part>
      <Part show={once}>
        <Label>{words.hasResult}</Label>
        <Choice options={[words.no, words.yesNumber]} selected={draft.hasResult ? 1 : 0} onSelect={(index) => set({ hasResult: index === 1 })} />
      </Part>
      <Part show={once && draft.hasResult}>
        <Field label={words.whatMeasure} value={draft.resultName} hint={words.whatMeasureHint} onChange={(resultName) => set({ resultName })} />
        <View style={styles.pair}>
          <View style={styles.grow}>
            <Field label={words.myStandard} value={draft.standard} hint="7" number onChange={(standard) => set({ standard })} />
          </View>
          <View style={styles.grow}>
            <Field label={words.ifReached} value={draft.reached} hint="50" number onChange={(reached) => set({ reached })} />
          </View>
        </View>
      </Part>
      <Part>
        <Preview draft={draft} />
      </Part>
      {mistake}
      <Part>
        <Button text={words.saveTask} onPress={save} style={styles.save} />
        {old && (
          <Button
            text={words.deleteTask}
            kind="text"
            onPress={() => {
              store.deleteTask(old);
              navigator.back();
              say(words.taskDeleted, () => store.bringBackTask(old));
            }}
            style={styles.under}
          />
        )}
      </Part>
    </Page>
  );
}

/** Says in words what the numbers of the form mean. */
function Preview({ draft }: { draft: TaskDraft }) {
  const { plan, day } = useData();
  const project = plan.project(draft.projectId);
  if (!project) return null;
  const part = draftContribution(draft, plan.equalShare(draft.projectId, draft.id));
  const standard = parseNumber(draft.standard);
  const reached = parsePercent(draft.reached);
  const text = () => {
    if (part === null) return words.previewNotNumber;
    if (draft.kind !== 'once') {
      const times = plannedTimesOf(draft, plan, project, day);
      if (part === 0 || times === 0) return words.previewHabitXp;
      return words.previewHabit(times, shortDate(project.end, day), percentText(part / times), project.name);
    }
    if (!draft.hasResult) return words.previewOnce(percentText(part), project.name);
    if (standard === null || reached === null) return words.previewMissing;
    const name = draft.resultName.trim() || words.result;
    return (
      <>
        <ValueRow first name={words.below(name, plainNumber(standard))} value={words.plusPercent(percentText(part))} />
        <ValueRow name={words.orHigher(name, plainNumber(standard))} value={words.plusPercent(percentText(reached))} />
      </>
    );
  };
  const shown = text();
  return <Card style={styles.preview}>{typeof shown === 'string' ? <Words>{shown}</Words> : shown}</Card>;
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: EDGE, paddingTop: 10, paddingBottom: 4 },
  page: { paddingHorizontal: EDGE },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  tip: { marginTop: 6 },
  title: { marginTop: 26 },
  preview: { marginTop: 14 },
  save: { marginTop: 20 },
  under: { marginTop: 8 },
  colours: { flexDirection: 'row' },
  colour: { flex: 1, height: 44, borderWidth: 3, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 26, height: 26, borderRadius: 8 },
});
