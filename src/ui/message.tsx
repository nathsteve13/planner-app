import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press, smooth } from './motion';
import { Words } from './parts';
import { useColours } from './theme';
import { words } from './words';

export interface Note {
  readonly text: string;
  readonly undo?: () => void;
  /** Another text for the button. */
  readonly button?: string;
}

const SHORT = 4000;
/** With Undo, the user needs time to decide. */
const LONG = 9000;

/** A new message replaces the old one, so the user never waits for a list of messages. */
export function Message({ note, overTabs, onGone }: { note: Note | null; overTabs: boolean; onGone: () => void }) {
  const c = useColours();
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(onGone, note.undo ? LONG : SHORT);
    return () => clearTimeout(timer);
    // Only a new message starts the clock again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note]);
  if (!note) return null;
  return (
    <Animated.View
      key={note.text}
      entering={SlideInDown.duration(smooth().duration)}
      exiting={FadeOut.duration(160)}
      role="alert"
      aria-live="polite"
      style={[styles.note, { backgroundColor: c.ink, bottom: bottom + (overTabs ? 78 : 14) }]}
    >
      <Words colour={c.back} style={styles.text}>
        {note.text}
      </Words>
      {note.undo && (
        <Press
          onPress={() => {
            note.undo?.();
            onGone();
          }}
          style={styles.undo}
        >
          <Words kind="button" colour={c.back} style={styles.underline}>
            {note.button ?? words.undo}
          </Words>
        </Press>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  note: { position: 'absolute', left: 14, right: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, minHeight: 52 },
  text: { flex: 1, paddingVertical: 12 },
  undo: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
