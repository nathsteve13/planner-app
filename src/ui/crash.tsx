import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { version } from '../../package.json';
import { saveFile } from '../data/files';
import type { Store } from '../data/store';
import { Button, Dim, Words } from './parts';
import { EDGE, useColours } from './theme';
import { words } from './words';

/** What went wrong and where in the code. It has no text of the user, except when the error itself names it. */
export const reportOf = (error: unknown): string => {
  const { message, stack } = error instanceof Error ? error : new Error(String(error));
  return `Planner ${version}, ${new Date().toISOString()}\n${message}\n${stack ?? ''}`.slice(0, 8000);
};

export const saveReport = (report: string) => saveFile('planner-report.txt', 'text/plain', report);

/** Shows a calm page when a screen breaks, instead of closing the app. */
export class CrashGuard extends Component<{ store: Store; children: ReactNode }, { report: string | null }> {
  state = { report: null };

  static getDerivedStateFromError = (error: unknown) => ({ report: reportOf(error) });

  componentDidCatch(error: unknown) {
    this.props.store.keepReport(reportOf(error));
  }

  render() {
    const { report } = this.state;
    return report === null ? this.props.children : <BrokenPage report={report} again={() => this.setState({ report: null })} />;
  }
}

function BrokenPage({ report, again }: { report: string; again: () => void }) {
  return (
    <View style={[styles.page, { backgroundColor: useColours().back }]}>
      <Words kind="h1">{words.crashTitle}</Words>
      <Dim style={styles.text}>{words.crashText}</Dim>
      <Button text={words.crashAgain} onPress={again} />
      <Button text={words.saveReport} kind="second" onPress={() => void saveReport(report)} style={styles.second} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: EDGE },
  text: { marginTop: 8, marginBottom: 22 },
  second: { marginTop: 10 },
});
