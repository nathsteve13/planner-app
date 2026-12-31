import { Linking, Platform, StyleSheet, View } from 'react-native';
import { EARLIEST, LATEST, readTime, type ReminderName, REMINDERS, timeText } from '../core/reminders';
import { mayRemind, showExample } from '../reminders/notices';
import { useData, useDesk } from './desk';
import { Page } from './forms';
import { Stepper } from './gym/parts';
import { Item, Press } from './motion';
import { Button, Card, CheckBox, Dim, Part, Words } from './parts';
import { EDGE, useColours } from './theme';
import { words } from './words';

/** Asks Android for notifications, and says what to do after a no. */
function useAllowed() {
  const { say } = useDesk();
  return async () => {
    const yes = await mayRemind();
    // Android asks only twice. After that, only its settings can change the answer.
    if (!yes) say(words.reminderBlocked, () => void Linking.openSettings(), words.openSettings);
    return yes;
  };
}

/** On Today, until the user says yes or no. After that it never comes back. */
export function OfferReminder() {
  const { plan, reminders, remindersChosen } = useData();
  const { store, navigator } = useDesk();
  const allowed = useAllowed();
  if (remindersChosen || plan.projects.length === 0 || Platform.OS === 'ios') return null;
  const answer = (on: boolean) => store.setReminder('morning', { ...reminders.morning, on });
  return (
    <Item style={styles.offer}>
      <Card warm>
        <Words kind="strong">{words.offerReminder}</Words>
        <Words>{words.offerReminderText}</Words>
        <Button
          text={words.chooseHour}
          style={styles.choose}
          onPress={async () => {
            const yes = await allowed();
            answer(yes);
            if (yes) navigator.go({ screen: 'reminders' });
          }}
        />
        <Button text={words.noThanks} kind="text" onPress={() => answer(false)} />
      </Card>
    </Item>
  );
}

export function RemindersScreen() {
  const c = useColours();
  const { reminders } = useData();
  const { store } = useDesk();
  const allowed = useAllowed();
  const turn = async (name: ReminderName, on: boolean) => {
    if (!on || (await allowed())) store.setReminder(name, { ...store.data.reminders[name], on });
  };
  return (
    <Page title={words.settings}>
      <Words kind="h3">{words.reminders}</Words>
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
              <CheckBox done={on} />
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
  offer: { paddingHorizontal: EDGE, marginTop: 14 },
  choose: { marginTop: 12 },
  reminder: { borderBottomWidth: 1, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  time: { marginTop: 10, maxWidth: 220 },
  example: { marginTop: 18 },
  help: { marginTop: 14 },
});
