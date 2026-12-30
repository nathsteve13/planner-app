import { Linking, StyleSheet, View } from 'react-native';
import { EARLIEST, LATEST, readTime, type ReminderName, REMINDERS, timeText } from '../core/reminders';
import { mayRemind, showExample } from '../reminders/notices';
import { useData, useDesk } from './desk';
import { Page } from './forms';
import { Stepper } from './gym/parts';
import { Press } from './motion';
import { Button, CheckBox, Dim, Part, Words } from './parts';
import { useColours } from './theme';
import { words } from './words';

export function RemindersScreen() {
  const c = useColours();
  const { reminders } = useData();
  const { store, say } = useDesk();
  const allowed = async () => {
    const yes = await mayRemind();
    // Android asks only twice. After that, only its settings can change the answer.
    if (!yes) say(words.reminderBlocked, () => void Linking.openSettings(), words.openSettings);
    return yes;
  };
  const turn = async (name: ReminderName, on: boolean) => {
    if (!on || (await allowed())) store.setReminder(name, { ...store.data.reminders[name], on });
  };
  return (
    <Page title={words.reminders}>
      <Dim>{words.remindersIntro}</Dim>
      {REMINDERS.map((name) => {
        const { on, at } = reminders[name];
        const [title, text] = words.reminderNames[name];
        return (
          <View key={name} style={[styles.reminder, { borderColor: c.line }]}>
            <Press smallest={0.985} role="switch" aria-checked={on} aria-label={title} onPress={() => turn(name, !on)} style={styles.row}>
              <View style={styles.grow}>
                <Words kind="strong">{title}</Words>
                <Dim kind="small">{text}</Dim>
              </View>
              <CheckBox done={on} colour={c.primary} />
            </Press>
            <Part show={on}>
              <View style={styles.time}>
                <Stepper
                  label={words.timeOf(title)}
                  value={at}
                  step={15}
                  min={EARLIEST}
                  max={LATEST}
                  text={timeText(at)}
                  read={readTime}
                  onChange={(next) => store.setReminder(name, { on, at: next })}
                />
              </View>
            </Part>
          </View>
        );
      })}
      <Button
        text={words.showExample}
        kind="second"
        style={styles.example}
        onPress={async () => {
          if (await allowed()) showExample();
        }}
      />
      <Dim kind="small" style={styles.help}>
        {words.remindersHelp}
      </Dim>
    </Page>
  );
}

const styles = StyleSheet.create({
  reminder: { borderBottomWidth: 1, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  time: { marginTop: 10, maxWidth: 220 },
  example: { marginTop: 18 },
  help: { marginTop: 14 },
});
