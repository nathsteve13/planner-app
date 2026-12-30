import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { type Muscle, MUSCLES } from '../../core/exercises';
import type { Gym, Result } from '../../core/gym';
import { Choice, Dim, Words } from '../parts';
import { type Colours, useColours } from '../theme';
import { Body, groupAt } from '../three/body';
import { mix, rgb, soft } from '../three/program';
import { Turning, type TurningHandle } from '../three/turning';
import { muscleNames, words } from '../words';

const groupOf = (it: Muscle) => MUSCLES.indexOf(it) + 1;
const SIDES = [0, Math.PI / 2, Math.PI];
const GOLD = [1, 0.78, 0.22];
/** Level 10 and higher has the strongest colour. */
const colourOf = (c: Colours, level: number) => mix(rgb(c.muscle[0]), rgb(c.muscle[1]), Math.min(1, (level - 1) / 9));

function useBody() {
  const c = useColours();
  const [body] = useState(() => new Body());
  useEffect(() => body.light(c.bodyShade, c.bodyRim), [body, c]);
  return { body, c };
}

/** 0 for the front, 1 for a side, 2 for the back. */
function sideOf(yaw: number) {
  const angle = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)));
  return angle < 0.8 ? 0 : angle < 2.35 ? 1 : 2;
}

/** The body with the level of each muscle as its colour. It turns with a finger, and a tap opens a muscle. */
export function MuscleBody({ gym, onTap }: { gym: Gym; onTap: (it: Muscle) => void }) {
  const { body, c } = useBody();
  const stage = useRef<TurningHandle>(null);
  const [side, setSide] = useState(0);
  const [fails, setFails] = useState(false);
  const [ready, setReady] = useState(false);
  const { points } = gym;
  useEffect(() => {
    if (!ready) return;
    const rest = rgb(c.bodyRest);
    body.paint(0, rest);
    // The colours fill in while the body turns to the front.
    void stage.current?.play(950, (part) => {
      for (const it of MUSCLES) body.paint(groupOf(it), mix(rest, colourOf(c, gym.level(it)), soft(part * 1.5 - 0.35)));
    });
    // Only new points change the colours.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, points, c]);
  if (fails) return <Dim>{words.no3D}</Dim>;
  return (
    <>
      <View style={styles.body}>
        <Turning
          ref={stage}
          model={body}
          label={words.bodyLabel}
          onReady={() => setReady(true)}
          onTurn={(yaw) => setSide(sideOf(yaw))}
          onTouch={() => MUSCLES.forEach((it) => body.paint(groupOf(it), colourOf(c, gym.level(it))))}
          onTap={(x, y, view) => {
            const group = groupAt(x, y, view);
            if (group > 0) onTap(MUSCLES[group - 1]);
          }}
          onFail={() => setFails(true)}
        />
      </View>
      <Choice
        options={words.sides}
        selected={side}
        onSelect={(it) => {
          const now = stage.current?.yaw() ?? 0;
          // The shortest way to that side.
          const way = SIDES[it] - now;
          void stage.current?.turnTo(now + Math.atan2(Math.sin(way), Math.cos(way)));
        }}
      />
      <Dim kind="small" style={styles.help}>
        {words.bodyHelp}
      </Dim>
    </>
  );
}

const FRONT: readonly Muscle[] = ['chest', 'shoulders', 'biceps', 'forearms', 'abs', 'quads'];

/** After a session, the body turns to each trained muscle. It swells and takes its new colour, and a new level glows gold. */
export function GrowingBody({ growth }: { growth: Result['growth'] }) {
  const { body, c } = useBody();
  const still = useReducedMotion();
  const stage = useRef<TurningHandle>(null);
  const stopped = useRef(false);
  const [fails, setFails] = useState(false);
  const [levelUp, setLevelUp] = useState<string | null>(null);
  const grown = MUSCLES.filter((it) => growth[it]);
  const paint = (it: Muscle, part: number, gold = 0) => {
    const { before, after } = growth[it]!;
    body.paint(groupOf(it), mix(mix(colourOf(c, before), colourOf(c, after), part), GOLD, gold));
  };
  const finish = () => {
    stopped.current = true;
    setLevelUp(null);
    body.swell.fill(0);
    for (const it of grown) paint(it, 1);
    stage.current?.draw();
  };
  const pulse = async (muscles: Muscle[], ms: number, size: number, gold: number) =>
    await stage.current?.play(ms, (part) => {
      const swell = Math.sin(Math.PI * part) * (1 - 0.35 * Math.sin(Math.PI * 2 * part) ** 2);
      for (const it of muscles) {
        body.swell[groupOf(it)] = size * swell;
        paint(it, soft(part * 1.3), Math.sin(Math.PI * part) * gold);
      }
    });
  const show = async () => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    await wait(420);
    for (const back of [false, true]) {
      const here = grown.filter((it) => FRONT.includes(it) !== back);
      if (here.length === 0) continue;
      if (stopped.current || !(await stage.current?.turnTo(back ? Math.PI : 0, back ? 620 : 10))) return;
      const higher = here.filter((it) => growth[it]!.after > growth[it]!.before);
      if (!(await pulse(here.filter((it) => !higher.includes(it)), higher.length < here.length ? 620 : 10, 0.009, 0.5))) return;
      for (const it of higher) {
        setLevelUp(words.muscleLevel(muscleNames[it], growth[it]!.after));
        if (!(await pulse([it], 1050, 0.022, 0.95))) return;
      }
      setLevelUp(null);
    }
    finish();
  };
  const start = () => {
    for (let i = 0; i <= MUSCLES.length; i++) body.paint(i, rgb(c.bodyRest));
    for (const it of grown) paint(it, 0);
    if (still) finish();
    else void show();
  };
  if (fails) return null;
  return (
    <View style={styles.small}>
      <Turning ref={stage} model={body} label={words.whatGrew} onReady={start} onTouch={finish} onFail={() => setFails(true)} />
      {levelUp && (
        <Animated.View key={levelUp} entering={ZoomIn.duration(300)} exiting={FadeOut.duration(200)} style={[styles.level, { backgroundColor: c.pill }]}>
          <Words kind="strong" colour={c.onPill}>
            {levelUp}
          </Words>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { height: 380, marginHorizontal: -10, marginTop: 6 },
  small: { height: 300, marginTop: 6 },
  help: { textAlign: 'center', marginTop: 8 },
  level: { position: 'absolute', bottom: 6, alignSelf: 'center', borderRadius: 99, paddingHorizontal: 16, paddingVertical: 8 },
});
