import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import type { ExerciseId } from '../../core/exercises';
import { type Colours, useColours } from '../theme';

// Our own drawings in a 110 by 82 square: two for each exercise, the start and the finish.
// They are lines and not photos, so all of them together are smaller than one photo.

type Part =
  /** The body, or with [moves] the part that works. */
  | { line: string; moves?: boolean; width: number }
  | { head: [number, number] }
  | { weight: [number, number, number] }
  | { machine: string; width: number };

const body = (line: string, width = 7): Part => ({ line, width });
const torso = (line: string): Part => body(line, 9);
const moving = (line: string, width = 6): Part => ({ line, width, moves: true });
const head = (x: number, y: number): Part => ({ head: [x, y] });
const weight = (x: number, y: number, r = 9): Part => ({ weight: [x, y, r] });
const machine = (path: string, width = 4): Part => ({ machine: path, width });
/** A dumbbell that is seen from its long side. */
const dumbbell = (x: number, y: number): Part => machine(`M${x} ${y - 6}V${y + 6}`, 7);

const bench = machine('M14 58H76M22 58V75M68 58V75');
const lying = [bench, head(20, 48), torso('30,51 66,52'), body('66,52 86,46 90,74')];
const standing = [head(55, 14), torso('55,25 55,47')];
const leftLeg = body('55,47 50,61 49,74');
const rightLeg = body('55,47 61,61 62,74');
const onFeet = [...standing, leftLeg, rightLeg];
const bent = [head(30, 26), torso('38,31 66,40'), body('66,40 58,56 64,74')];
const seated = [machine('M36 62H62M50 62V76'), head(48, 28), torso('49,39 50,57'), body('50,58 69,58 69,74')];
const incline = [machine('M24 46L46 67H62M46 67V76'), head(24, 28), torso('31,36 48,58'), body('48,58 69,56 73,74')];
const face = [machine('M96 8V76', 3), ...onFeet];
const rowSeat = [machine('M20 64H50M35 64V76M86 50V72M100 20V76'), head(36, 24), torso('36,35 36,57'), body('36,58 60,50 82,61')];
const pressSeat = machine('M12 50L30 74H50');
const pulldownSeat = machine('M34 60H62M46 60V75');
const extensionSeat = machine('M30 54H54M42 54V76M27 24V54');
const curlBench = [machine('M20 53H70M28 53V76M62 53V76'), head(16, 42), torso('26,45 62,46')];
const dipBars = machine('M34 42H78M40 42V76M72 42V76');
const highBar = machine('M30 6H80');

export const FIGURES: Record<ExerciseId, readonly [Part[], Part[]]> = {
  bench: [
    [...lying, moving('34,50 50,42 38,34'), weight(38, 32)],
    [...lying, moving('34,50 36,32 38,18'), weight(38, 14)],
  ],
  incline: [
    [...incline, moving('34,40 48,42 44,30'), weight(44, 27)],
    [...incline, moving('34,40 43,26 46,14'), weight(46, 11)],
  ],
  dbbench: [
    [...lying, moving('34,50 46,50 40,39'), dumbbell(40, 37)],
    [...lying, moving('34,50 36,32 38,19'), dumbbell(38, 16)],
  ],
  pushup: [
    [head(20, 38), torso('30,43 62,55'), body('62,55 94,73'), moving('34,45 34,74')],
    [head(20, 57), torso('30,61 62,66'), body('62,66 94,74'), moving('34,62 46,54 36,74')],
  ],
  fly: [
    [machine('M6 6V76M104 6V76', 3), machine('M20 24L6 8M90 24L104 8', 1.5), ...onFeet, moving('55,28 38,28 21,24'), moving('55,28 72,28 89,24')],
    [machine('M6 6V76M104 6V76', 3), machine('M50 42L6 8M60 42L104 8', 1.5), ...onFeet, moving('55,28 41,34 52,43'), moving('55,28 69,34 58,43')],
  ],
  dip: [
    [dipBars, head(55, 10), torso('55,21 55,43'), body('55,44 54,58 42,64'), moving('55,23 57,41')],
    [dipBars, head(50, 23), torso('52,34 56,55'), body('56,56 54,68 42,72'), moving('52,35 68,30 59,41')],
  ],
  row: [
    [...bent, moving('41,33 42,48 42,58'), weight(42, 62)],
    [...bent, moving('41,33 58,30 50,44'), weight(50, 46)],
  ],
  pulldown: [
    [machine('M60 2V10', 2), pulldownSeat, head(48, 30), torso('48,40 48,57'), body('48,57 68,58 68,74'), moving('48,42 56,27 60,12'), machine('M48 11H74')],
    [machine('M62 2V34', 2), pulldownSeat, head(46, 28), torso('47,39 48,57'), body('48,57 68,58 68,74'), moving('48,42 58,50 62,36'), machine('M50 35H76')],
  ],
  pullup: [
    [highBar, head(52, 28), torso('54,39 54,57'), body('54,57 52,67 43,74'), moving('54,40 64,24 61,8')],
    [machine('M30 18H80'), head(53, 11), torso('54,22 54,41'), body('54,41 52,53 43,60'), moving('54,24 70,34 63,20')],
  ],
  dbrow: [
    [machine('M18 54H52M24 54V76M46 54V76'), head(26, 27), torso('35,32 66,40'), body('38,35 36,51', 6), body('66,41 62,58 67,74'), moving('43,36 47,48 47,58'), dumbbell(47, 62)],
    [machine('M18 54H52M24 54V76M46 54V76'), head(26, 27), torso('35,32 66,40'), body('38,35 36,51', 6), body('66,41 62,58 67,74'), moving('43,36 60,28 53,42'), dumbbell(53, 45)],
  ],
  cablerow: [
    [...rowSeat, machine('M66 42H100', 2), moving('36,38 50,42 65,42'), machine('M67 37V47')],
    [...rowSeat, machine('M48 46L100 42', 2), moving('36,38 28,52 46,46'), machine('M48 41V51')],
  ],
  deadlift: [
    [head(32, 30), torso('40,36 62,52'), body('62,53 47,60 54,74'), body('43,39 45,60', 6), weight(45, 66)],
    [...standing, moving('55,47 53,61 53,74', 7), body('55,28 57,45', 6), weight(57, 50)],
  ],
  backext: [
    [machine('M54 52H70M62 52V76M84 74H98M92 62V76'), body('62,46 90,67'), moving('60,46 42,60', 9), head(35, 66)],
    [machine('M54 52H70M62 52V76M84 74H98M92 62V76'), body('62,46 90,67'), moving('60,45 38,28', 9), head(30, 21)],
  ],
  facepull: [
    [...face, machine('M84 20H96', 2), moving('55,28 70,24 83,20')],
    [...face, machine('M68 17L96 20', 2), moving('55,28 40,20 66,17')],
  ],
  press: [
    [...onFeet, moving('55,28 66,37 66,25'), weight(66, 22, 8)],
    [head(55, 20), torso('55,30 55,48'), leftLeg, rightLeg, moving('55,32 64,21 62,12'), weight(62, 9, 8)],
  ],
  dbpress: [
    [...seated, moving('49,42 63,47 62,34'), dumbbell(62, 31)],
    [...seated, moving('49,42 60,28 60,14'), dumbbell(60, 11)],
  ],
  lateral: [
    [...onFeet, moving('55,28 45,37 43,49'), dumbbell(43, 52), moving('55,28 65,37 67,49'), dumbbell(67, 52)],
    [...onFeet, moving('55,28 39,29 25,26'), dumbbell(23, 26), moving('55,28 71,29 85,26'), dumbbell(87, 26)],
  ],
  reversefly: [
    [...bent, moving('41,33 43,47 43,57'), dumbbell(43, 61)],
    [...bent, moving('41,33 52,22 62,12'), dumbbell(64, 10)],
  ],
  shrug: [
    [head(55, 15), torso('55,28 55,47'), leftLeg, rightLeg, moving('55,30 57,48'), weight(57, 53, 7)],
    [head(55, 15), torso('55,24 55,47'), leftLeg, rightLeg, moving('55,24 57,42'), weight(57, 47, 7)],
  ],
  curl: [
    [...onFeet, moving('55,28 56,41 60,53'), weight(61, 56, 6)],
    [...onFeet, moving('55,28 57,42 69,33'), weight(71, 29, 6)],
  ],
  hammer: [
    [...onFeet, moving('55,28 56,41 59,52'), dumbbell(60, 55)],
    [...onFeet, moving('55,28 57,42 70,33'), dumbbell(72, 31)],
  ],
  push: [
    [machine('M72 4V30', 2), ...onFeet, moving('55,28 58,42 72,32'), machine('M66 31H80')],
    [machine('M72 4V54', 2), ...onFeet, moving('55,28 58,42 70,54'), machine('M64 55H79')],
  ],
  skull: [
    [...lying, moving('34,50 37,33 40,17'), weight(40, 13, 7)],
    [...lying, moving('34,50 37,32 21,27'), weight(17, 27, 7)],
  ],
  ohext: [
    [...seated, moving('49,42 60,22 40,16'), dumbbell(37, 16)],
    [...seated, moving('49,42 60,24 60,9'), dumbbell(60, 7)],
  ],
  wrist: [
    [...seated, body('49,42 54,53 70,52', 6), moving('70,52 78,59'), dumbbell(81, 61)],
    [...seated, body('49,42 54,53 70,52', 6), moving('70,52 78,44'), dumbbell(81, 41)],
  ],
  farmer: [
    [...standing, body('55,47 47,60 40,73'), body('55,47 63,60 69,74'), body('55,28 57,46', 6), weight(57, 51, 7)],
    [...standing, moving('55,47 53,61 49,74', 7), moving('55,47 63,58 58,71', 7), body('55,28 57,46', 6), weight(57, 51, 7)],
  ],
  squat: [
    [...onFeet, weight(53, 26, 8)],
    [head(60, 28), torso('56,38 42,56'), moving('42,56 65,55 58,74', 7), weight(54, 38, 8)],
  ],
  goblet: [
    [...onFeet, body('55,28 62,38 66,30', 6), dumbbell(68, 28)],
    [head(56, 28), torso('54,38 43,56'), moving('43,56 66,55 58,74', 7), body('54,42 64,48 68,40', 6), dumbbell(70, 38)],
  ],
  legpress: [
    [pressSeat, machine('M58 62L78 40', 6), head(17, 36), torso('23,45 38,66'), moving('38,66 50,42 66,50', 7)],
    [pressSeat, machine('M74 46L94 24', 6), head(17, 36), torso('23,45 38,66'), moving('38,66 60,48 82,34', 7)],
  ],
  legext: [
    [extensionSeat, head(38, 14), torso('38,25 38,47'), body('38,48 62,48'), moving('62,48 62,70', 7), weight(69, 68, 5)],
    [extensionSeat, head(38, 14), torso('38,25 38,47'), body('38,48 62,48'), moving('62,48 86,44', 7), weight(85, 35, 5)],
  ],
  lunge: [
    [...onFeet, body('55,28 56,48', 5), weight(56, 51, 5)],
    [head(52, 24), torso('52,35 52,54'), moving('52,54 74,55 73,74', 7), moving('52,54 42,71 24,74', 7), body('52,38 53,56', 5), weight(53, 60, 5)],
  ],
  bulgarian: [
    [machine('M12 60H34M16 60V76M30 60V76'), head(58, 14), torso('58,25 58,45'), body('58,46 62,60 62,74'), body('58,46 47,60 29,56'), body('58,28 60,45', 5), dumbbell(60, 49)],
    [machine('M12 60H34M16 60V76M30 60V76'), head(56, 25), torso('56,36 55,54'), moving('55,55 77,55 72,74', 7), moving('55,55 47,72 29,57', 7), body('56,39 58,55', 5), dumbbell(58, 59)],
  ],
  hipthrust: [
    [machine('M10 54H32M14 54V76M28 54V76'), head(22, 40), torso('31,47 52,65'), body('52,66 71,53 73,74'), weight(54, 58, 8)],
    [machine('M10 54H32M14 54V76M28 54V76'), head(22, 42), moving('31,48 56,48', 9), body('56,48 75,50 75,74'), weight(57, 38, 8)],
  ],
  rdl: [
    [...standing, leftLeg, moving('55,28 57,46'), weight(57, 50, 8)],
    [head(28, 28), torso('36,32 64,42'), body('64,42 59,58 61,74'), moving('40,34 45,52'), weight(45, 58, 8)],
  ],
  legcurl: [
    [...curlBench, moving('62,46 82,48 100,48', 7), weight(97, 39, 5)],
    [...curlBench, moving('62,46 84,48 84,26', 7), weight(75, 28, 5)],
  ],
  calf: [
    [...standing, body('55,47 55,72'), moving('55,74 65,75', 5), body('55,28 56,46', 5), weight(56, 50, 6)],
    [head(55, 7), torso('55,18 55,40'), body('55,40 55,65'), moving('55,65 65,75', 5), body('55,21 56,39', 5), weight(56, 43, 6)],
  ],
  seatedcalf: [
    [machine('M28 58H54M40 58V76'), head(40, 18), torso('40,29 40,52'), body('40,53 65,53 65,73'), moving('65,74 76,75', 5), weight(62, 43, 6)],
    [machine('M28 58H54M40 58V76'), head(40, 18), torso('40,29 40,52'), body('40,52 65,46 65,65'), moving('65,66 76,75', 5), weight(62, 36, 6)],
  ],
  plank: [
    [head(22, 46), torso('32,51 60,60'), moving('60,60 74,74 92,74', 7), body('34,53 34,73 48,74', 6)],
    [head(22, 46), torso('32,51 62,59'), moving('62,59 94,73', 7), body('34,53 34,73 48,74', 6)],
  ],
  crunch: [
    [head(17, 68), torso('28,70 55,71'), body('55,71 70,50 80,73')],
    [head(29, 48), moving('36,56 55,71', 9), body('55,71 70,50 80,73'), body('38,58 58,55', 5)],
  ],
  legraise: [
    [highBar, head(51, 24), torso('55,33 55,51'), body('55,34 64,21 61,8', 6), moving('55,51 55,63 54,74', 7)],
    [highBar, head(51, 24), torso('55,33 55,51'), body('55,34 64,21 61,8', 6), moving('55,51 75,49 94,46', 7)],
  ],
};

/** An exercise of the user has no drawing of its own, so it shows a person with a weight. */
const OWN: Part[] = [...onFeet, moving('55,28 66,37 66,25'), dumbbell(66, 22)];

export function Figure({ id, finish = false, width }: { id: string; finish?: boolean; width: number }) {
  const c = useColours();
  const parts = (FIGURES as Record<string, readonly [Part[], Part[]]>)[id]?.[finish ? 1 : 0] ?? OWN;
  return (
    <Svg width={width} height={(width * 82) / 110} viewBox="0 0 110 82">
      <Path d="M6 77H104" stroke={c.machine} strokeWidth={2} />
      {parts.map((it, index) => draw(it, index, c))}
    </Svg>
  );
}

function draw(part: Part, key: number, c: Colours) {
  if ('head' in part) return <Circle key={key} cx={part.head[0]} cy={part.head[1]} r={6.5} fill={c.figure} />;
  if ('weight' in part) {
    const [x, y, r] = part.weight;
    return [
      <Circle key={key} cx={x} cy={y} r={r} fill={c.back} stroke={c.figure} strokeWidth={3} />,
      <Circle key={`${key} middle`} cx={x} cy={y} r={2} fill={c.figure} />,
    ];
  }
  if ('machine' in part) return <Path key={key} d={part.machine} stroke={c.machine} strokeWidth={part.width} strokeLinecap="round" fill="none" />;
  const { line, moves, width } = part;
  return <Polyline key={key} points={line} fill="none" stroke={moves ? c.moving : c.figure} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}
