import { StyleSheet, View } from 'react-native';
import { FULL, plainNumber } from '../core/percent';
import { isPlanFile } from '../core/plan-file';
import { readBackup } from '../data/backup';
import { openText, saveBackup } from '../data/files';
import { saveReport } from './crash';
import { type Desk, useData, useDesk } from './desk';
import { Page } from './forms';
import { Button, Dim, ProgressBar, ValueRow, Words } from './parts';
import { nearDate, words } from './words';

const LIMIT_MB = 5;

export function BackupScreen() {
  const { day, lastBackup, report } = useData();
  const desk = useDesk();
  const used = desk.store.bytes() / 1_000_000;
  const restore = async () => {
    const text = await openText();
    if (text === undefined) return;
    if (text === null) return desk.say(words.cannotRead);
    if (isPlanFile(text)) return desk.navigator.go({ screen: 'import', text });
    const read = readBackup(text);
    if (read.problem) desk.say(read.problem === 'newer' ? words.newerBackup : words.badBackup);
    else desk.open({ kind: 'restore', backup: read.backup });
  };
  return (
    <Page title={words.backup}>
      <Words kind="huge" style={styles.size}>
        {words.megabytes(plainNumber(Math.max(0.1, used)))}
      </Words>
      <Dim>{words.dataUsed}</Dim>
      <View style={styles.bar}>
        <ProgressBar value={Math.min(FULL, Math.max(FULL / 100, Math.round((used / LIMIT_MB) * FULL)))} />
      </View>
      <ValueRow first name={words.lastExport} value={lastBackup === null ? words.never : nearDate(lastBackup, day)} />
      <ValueRow name={words.internet} value={words.neverUsed} />
      <Button text={words.exportNow} onPress={() => exportAll(desk)} style={styles.export} />
      <Button text={words.restoreFile} kind="second" onPress={restore} style={styles.restore} />
      <Dim kind="small" style={styles.help}>
        {words.backupHelp}
      </Dim>
      {report !== null && (
        <>
          <Dim kind="small" style={styles.help}>
            {words.reportHelp}
          </Dim>
          <Button
            text={words.saveReport}
            kind="second"
            style={styles.restore}
            onPress={async () => {
              const worked = await saveReport(report);
              if (worked) desk.store.keepReport(null);
              if (worked !== null) desk.say(worked ? words.exported : words.exportFailed);
            }}
          />
        </>
      )}
    </Page>
  );
}

export async function exportAll({ store, say }: Desk) {
  const worked = await saveBackup(store.export(), store.data.day);
  if (worked === null) return;
  if (worked) store.exported();
  say(worked ? words.exported : words.exportFailed);
}

const styles = StyleSheet.create({
  size: { marginTop: 10 },
  bar: { marginVertical: 12 },
  export: { marginTop: 14 },
  restore: { marginTop: 10 },
  help: { marginTop: 14 },
});
