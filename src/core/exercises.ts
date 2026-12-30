/** The 13 muscle groups, in the order of the 3D model. Group 0 of the model is the rest of the body. */
export const MUSCLES = [
  'chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'traps', 'upperBack', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export interface Exercise {
  readonly name: string;
  readonly main: readonly Muscle[];
  readonly helping: readonly Muscle[];
  /** What the first set suggests, in kg. 0 is body weight. */
  readonly weight: number;
  readonly unit: 'reps' | 'sec';
  readonly steps: readonly string[];
}

const all = (name: string, main: Muscle, helping: Muscle[], weight: number, steps: string[], unit: Exercise['unit'] = 'reps'): Exercise => ({
  name,
  main: [main],
  helping,
  weight,
  unit,
  steps,
});

/** The ID of an exercise is saved with every set, so never change one. Each has two drawings in src/ui/gym/figures.tsx. */
export const EXERCISES = {
  bench: all('Bench press', 'chest', ['shoulders', 'triceps'], 40, ['Lie flat with your feet on the floor.', 'Lower the bar to your chest.', 'Push up until your arms are straight.']),
  incline: all('Incline bench press', 'chest', ['shoulders', 'triceps'], 30, ['Set the bench to a low angle.', 'Lower the bar to your upper chest.', 'Push up until your arms are straight.']),
  dbbench: all('Dumbbell bench press', 'chest', ['shoulders', 'triceps'], 15, ['Lie flat with one weight in each hand.', 'Lower them to the sides of your chest.', 'Push them up together.']),
  pushup: all('Push-up', 'chest', ['triceps', 'abs'], 0, ['Put your hands under your shoulders.', 'Lower your chest close to the floor.', 'Push up and keep your body straight.']),
  fly: all('Cable fly', 'chest', ['shoulders'], 10, ['Stand between the cables with open arms.', 'Bring your hands together in front of you.', 'Open your arms slowly.']),
  dip: all('Dip', 'chest', ['triceps', 'shoulders'], 0, ['Hold yourself up with straight arms.', 'Lean forward a little and bend your elbows.', 'Push up again.']),
  row: all('Bent-over row', 'upperBack', ['biceps', 'traps'], 30, ['Bend forward and keep your back straight.', 'Pull the bar to your belly.', 'Lower it slowly.']),
  pulldown: all('Lat pulldown', 'upperBack', ['biceps'], 35, ['Hold the bar wide.', 'Pull it down to your upper chest.', 'Let it go up slowly.']),
  pullup: all('Pull-up', 'upperBack', ['biceps', 'forearms'], 0, ['Hang from the bar with straight arms.', 'Pull until your chin is over the bar.', 'Go down slowly.']),
  dbrow: all('One-arm row', 'upperBack', ['biceps'], 15, ['Put one hand and one knee on a bench.', 'Pull the weight to your hip.', 'Lower it slowly.']),
  cablerow: all('Seated cable row', 'upperBack', ['biceps', 'traps'], 35, ['Sit up with your knees a little bent.', 'Pull the handle to your belly.', 'Let your arms go straight slowly.']),
  deadlift: all('Deadlift', 'lowerBack', ['glutes', 'hamstrings', 'forearms'], 50, ['Stand with the bar over your feet.', 'Keep your back straight and hold the bar.', 'Stand up and push the floor away.']),
  backext: all('Back extension', 'lowerBack', ['glutes', 'hamstrings'], 0, ['Put your hips on the pad.', 'Bend down with a straight back.', 'Come up until your body is one line.']),
  facepull: all('Face pull', 'shoulders', ['upperBack', 'traps'], 15, ['Hold the rope at the height of your face.', 'Pull it to your face with high elbows.', 'Let it go back slowly.']),
  press: all('Shoulder press', 'shoulders', ['triceps', 'traps'], 20, ['Hold the bar at your shoulders.', 'Push it above your head.', 'Lower it slowly.']),
  dbpress: all('Dumbbell shoulder press', 'shoulders', ['triceps'], 10, ['Sit up with the weights at your shoulders.', 'Push them above your head.', 'Lower them slowly.']),
  lateral: all('Lateral raise', 'shoulders', ['traps'], 5, ['Hold the weights at your sides.', 'Lift your arms to the height of your shoulders.', 'Lower them slowly.']),
  reversefly: all('Reverse fly', 'upperBack', ['shoulders', 'traps'], 5, ['Bend forward with a straight back.', 'Open your arms to the sides.', 'Lower them slowly.']),
  shrug: all('Shrug', 'traps', ['forearms'], 20, ['Hold the weights at your sides.', 'Lift your shoulders to your ears.', 'Lower them slowly.']),
  curl: all('Biceps curl', 'biceps', ['forearms'], 10, ['Hold the weight at your side.', 'Bend your elbow and lift.', 'Lower it slowly.']),
  hammer: all('Hammer curl', 'biceps', ['forearms'], 10, ['Hold the weights with your thumbs up.', 'Bend your elbows and lift.', 'Lower them slowly.']),
  push: all('Triceps pushdown', 'triceps', ['forearms'], 15, ['Keep your elbows close to your body.', 'Push the bar down until your arms are straight.', 'Let it come up slowly.']),
  skull: all('Skull crusher', 'triceps', [], 15, ['Lie flat and hold the bar above you.', 'Bend only your elbows, until the bar is near your head.', 'Straighten your arms.']),
  ohext: all('Overhead triceps extension', 'triceps', ['shoulders'], 10, ['Hold one weight behind your head.', 'Keep your elbows up and straighten your arms.', 'Lower it slowly.']),
  wrist: all('Wrist curl', 'forearms', [], 7.5, ['Rest your forearms on your legs.', 'Bend only your wrists and lift.', 'Lower the weight slowly.']),
  farmer: all('Farmer’s walk', 'forearms', ['traps', 'abs'], 15, ['Hold a heavy weight in each hand.', 'Walk with small steps and a straight back.', 'Count the seconds.'], 'sec'),
  squat: all('Squat', 'quads', ['glutes', 'lowerBack'], 40, ['Put the bar on your upper back.', 'Sit down until your thighs are level.', 'Stand up through your heels.']),
  goblet: all('Goblet squat', 'quads', ['glutes', 'abs'], 12.5, ['Hold one weight at your chest.', 'Sit down between your knees.', 'Stand up through your heels.']),
  legpress: all('Leg press', 'quads', ['glutes', 'hamstrings'], 60, ['Put your feet in the middle of the plate.', 'Bend your knees until they are at 90 degrees.', 'Push, but do not lock your knees.']),
  legext: all('Leg extension', 'quads', [], 25, ['Sit with the pad on your ankles.', 'Straighten your legs.', 'Lower them slowly.']),
  lunge: all('Lunge', 'glutes', ['quads', 'hamstrings'], 10, ['Hold one weight in each hand.', 'Step forward and lower your back knee.', 'Push back to the start.']),
  bulgarian: all('Bulgarian split squat', 'glutes', ['quads', 'hamstrings'], 7.5, ['Put your back foot on a bench.', 'Lower your back knee.', 'Push up with your front leg.']),
  hipthrust: all('Hip thrust', 'glutes', ['hamstrings'], 40, ['Rest your upper back on a bench.', 'Lift your hips until your body is level.', 'Lower them slowly.']),
  rdl: all('Romanian deadlift', 'hamstrings', ['glutes', 'lowerBack'], 40, ['Stand with the bar at your thighs.', 'Push your hips back and lower the bar.', 'Stand up when your legs feel the stretch.']),
  legcurl: all('Leg curl', 'hamstrings', ['calves'], 25, ['Lie down with the pad on your ankles.', 'Bend your knees and pull the pad up.', 'Lower it slowly.']),
  calf: all('Calf raise', 'calves', [], 30, ['Stand with your feet flat.', 'Rise onto your toes.', 'Lower your heels slowly.']),
  seatedcalf: all('Seated calf raise', 'calves', [], 20, ['Sit with the weight on your knees.', 'Rise onto your toes.', 'Lower your heels slowly.']),
  plank: all('Plank', 'abs', ['lowerBack'], 0, ['Put your elbows under your shoulders.', 'Lift your knees and keep your body straight.', 'Hold and breathe.'], 'sec'),
  crunch: all('Crunch', 'abs', [], 0, ['Lie on your back with bent knees.', 'Lift your shoulders from the floor.', 'Go back slowly.']),
  legraise: all('Hanging leg raise', 'abs', ['forearms'], 0, ['Hang from a bar.', 'Lift your legs until they are level.', 'Lower them slowly.']),
} satisfies Record<string, Exercise>;

export type ExerciseId = keyof typeof EXERCISES;
