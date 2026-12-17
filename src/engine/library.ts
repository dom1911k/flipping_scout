import type { Exercise } from './types';

/**
 * §5.2 the exercise library: everything here needs only a barbell (in the cage), dumbbells,
 * bands, a bench, a pull-up bar or bodyweight. Within a movement the more standard choice comes
 * first, because that's the one a slot picks when you have no preference.
 *
 * `start` is a cautious first try in kg per hand for someone coming back; the first session
 * adjusts it from how many more you could have done.
 */

type E = Omit<Exercise, 'swapGroup'> & { swapGroup?: string };

const L: E[] = [
  // ---- Horizontal push ----
  {
    id: 'bench', name: 'Bench press', pattern: 'hpush', needs: ['barbell', 'rack', 'bench'], load: 'barbell', main: true,
    muscles: ['chest'], secondary: ['triceps', 'front shoulders'], reps: [6, 10], joints: ['shoulder', 'elbow', 'wrist'],
    cues: ['Shoulder blades back and down', 'Bar to the lower chest, elbows a little tucked', 'Feet planted, push the floor away'],
  },
  {
    id: 'db-bench', name: 'Dumbbell bench press', pattern: 'hpush', needs: ['dumbbells', 'bench'], load: 'dumbbell', start: 8,
    muscles: ['chest'], secondary: ['triceps', 'front shoulders'], reps: [8, 12], joints: ['shoulder', 'elbow'],
    cues: ['Dumbbells over the lower chest', 'Lower slowly to a stretch', 'Press up and slightly in'],
  },
  {
    id: 'close-grip-bench', name: 'Close-grip bench press', pattern: 'hpush', needs: ['barbell', 'rack', 'bench'], load: 'barbell',
    muscles: ['triceps', 'chest'], secondary: ['front shoulders'], reps: [6, 10], joints: ['elbow', 'wrist', 'shoulder'],
    cues: ['Hands shoulder-width apart', 'Elbows close to the body', 'Touch a little lower on the chest'],
  },
  {
    id: 'paused-bench', name: 'Paused bench press', pattern: 'hpush', needs: ['barbell', 'rack', 'bench'], load: 'barbell',
    muscles: ['chest'], secondary: ['triceps', 'front shoulders'], reps: [5, 8], joints: ['shoulder', 'elbow', 'wrist'],
    cues: ['One second still on the chest', 'Stay tight during the pause', 'Drive up without bouncing'],
  },
  {
    id: 'incline-db-press', name: 'Incline dumbbell press', pattern: 'hpush', needs: ['dumbbells', 'incline'], load: 'dumbbell', start: 6,
    muscles: ['upper chest'], secondary: ['front shoulders', 'triceps'], reps: [8, 12], joints: ['shoulder', 'elbow'],
    cues: ['Bench at a low incline', 'Lower to the upper chest', 'Wrists stacked over elbows'],
  },
  {
    id: 'db-floor-press', name: 'Dumbbell floor press', pattern: 'hpush', needs: ['dumbbells'], load: 'dumbbell', start: 8,
    muscles: ['chest', 'triceps'], secondary: ['front shoulders'], reps: [8, 12], joints: ['elbow'],
    cues: ['Lie on the floor, knees bent', 'Upper arms touch the floor softly', 'Easy on the shoulders'],
  },
  {
    id: 'push-up', name: 'Push-up', pattern: 'hpush', needs: [], load: 'bodyweight',
    muscles: ['chest'], secondary: ['triceps', 'core'], reps: [8, 15], joints: ['shoulder', 'wrist', 'elbow'],
    cues: ['Body in one straight line', 'Chest to just above the floor', 'Hands under the shoulders'],
  },
  {
    id: 'band-chest-press', name: 'Band chest press', pattern: 'hpush', needs: ['bands'], load: 'band',
    muscles: ['chest'], secondary: ['triceps'], reps: [10, 15], joints: ['shoulder', 'elbow'],
    cues: ['Band anchored behind you at chest height', 'Step forward until it pulls', 'Press straight out'],
  },

  // ---- Horizontal pull ----
  {
    id: 'db-row', name: 'One-arm dumbbell row', pattern: 'hpull', needs: ['dumbbells', 'bench'], load: 'dumbbell', perSide: true, start: 10,
    muscles: ['upper back', 'lats'], secondary: ['biceps', 'rear shoulders'], reps: [8, 12], joints: ['elbow', 'shoulder'],
    cues: ['Hand and knee on the bench, back flat', 'Pull the elbow to the hip', 'Lower until the arm is long'],
  },
  {
    id: 'barbell-row', name: 'Barbell row', pattern: 'hpull', needs: ['barbell'], load: 'barbell',
    muscles: ['upper back', 'lats'], secondary: ['biceps', 'lower back'], reps: [8, 10], joints: ['lower-back', 'elbow'],
    cues: ['Hinge until the chest leans well forward', 'Pull to the belly button', 'Back stays flat'],
  },
  {
    id: 'chest-supported-row', name: 'Chest-supported dumbbell row', pattern: 'hpull', needs: ['dumbbells', 'incline'], load: 'dumbbell', start: 8,
    muscles: ['upper back'], secondary: ['rear shoulders', 'biceps'], reps: [8, 12], joints: ['elbow', 'shoulder'],
    cues: ['Chest on the inclined bench', 'Squeeze the shoulder blades together', 'No swinging'],
  },
  {
    id: 'inverted-row', name: 'Inverted row', pattern: 'hpull', needs: ['barbell', 'rack'], load: 'bodyweight',
    muscles: ['upper back'], secondary: ['biceps', 'core'], reps: [6, 12], joints: ['elbow', 'shoulder'],
    cues: ['Bar in the cage at hip height', 'Body straight, heels on the floor', 'Pull the chest to the bar'],
  },
  {
    id: 'band-row', name: 'Band row', pattern: 'hpull', needs: ['bands'], load: 'band',
    muscles: ['upper back'], secondary: ['biceps', 'rear shoulders'], reps: [12, 20], joints: ['elbow'],
    cues: ['Band anchored at chest height', 'Sit or stand tall', 'Elbows back, shoulders down'],
  },

  // ---- Vertical push ----
  {
    id: 'ohp', name: 'Overhead press', pattern: 'vpush', needs: ['barbell', 'rack'], load: 'barbell', main: true,
    muscles: ['shoulders'], secondary: ['triceps', 'upper chest', 'core'], reps: [5, 8], joints: ['shoulder', 'lower-back', 'elbow'],
    cues: ['Squeeze glutes, ribs down', 'Head back, then through once the bar passes', 'Lock out over the middle of the foot'],
  },
  {
    id: 'seated-db-press', name: 'Seated dumbbell shoulder press', pattern: 'vpush', needs: ['dumbbells', 'incline'], load: 'dumbbell', start: 6,
    muscles: ['shoulders'], secondary: ['triceps'], reps: [8, 12], joints: ['shoulder', 'elbow'],
    cues: ['Bench upright, back against it', 'Start at ear height', 'Press up, not forward'],
  },
  {
    id: 'standing-db-press', name: 'Standing dumbbell press', pattern: 'vpush', needs: ['dumbbells'], load: 'dumbbell', start: 6,
    muscles: ['shoulders'], secondary: ['triceps', 'core'], reps: [8, 12], joints: ['shoulder', 'lower-back'],
    cues: ['Brace like for a punch in the belly', 'Palms facing each other is easier on the shoulders', 'Don’t lean back'],
  },
  {
    id: 'band-overhead-press', name: 'Band overhead press', pattern: 'vpush', needs: ['bands'], load: 'band',
    muscles: ['shoulders'], secondary: ['triceps'], reps: [10, 15], joints: ['shoulder'],
    cues: ['Stand on the band', 'Press from the shoulders to overhead', 'Ribs down'],
  },
  {
    id: 'pike-push-up', name: 'Pike push-up', pattern: 'vpush', needs: [], load: 'bodyweight',
    muscles: ['shoulders'], secondary: ['triceps'], reps: [6, 12], joints: ['shoulder', 'wrist'],
    cues: ['Hips high, an upside-down V', 'Head goes forward of the hands', 'Elbows at about 45°'],
  },

  // ---- Vertical pull ----
  {
    id: 'assisted-pull-up', name: 'Band-assisted pull-up', pattern: 'vpull', needs: ['pullup', 'bands'], load: 'assisted',
    muscles: ['lats'], secondary: ['biceps', 'upper back'], reps: [5, 10], joints: ['shoulder', 'elbow'],
    cues: ['Band looped over the bar, knee or foot in it', 'Start from long arms', 'Chest towards the bar'],
  },
  {
    id: 'pull-up', name: 'Pull-up', pattern: 'vpull', needs: ['pullup'], load: 'bodyweight',
    muscles: ['lats'], secondary: ['biceps', 'upper back'], reps: [3, 8], joints: ['shoulder', 'elbow'],
    cues: ['Palms facing away, a bit wider than the shoulders', 'Pull the elbows down to the ribs', 'All the way down each time'],
  },
  {
    id: 'chin-up', name: 'Chin-up', pattern: 'vpull', needs: ['pullup'], load: 'bodyweight',
    muscles: ['lats', 'biceps'], secondary: ['upper back'], reps: [3, 8], joints: ['elbow', 'shoulder'],
    cues: ['Palms facing you, shoulder-width', 'Chin over the bar', 'Lower under control'],
  },
  {
    id: 'band-pulldown', name: 'Band lat pulldown', pattern: 'vpull', needs: ['bands'], load: 'band',
    muscles: ['lats'], secondary: ['biceps'], reps: [12, 20], joints: ['shoulder'],
    cues: ['Band anchored high (bar or door)', 'Kneel and pull to the upper chest', 'Elbows to the ribs'],
  },
  {
    id: 'db-pullover', name: 'Dumbbell pullover', pattern: 'vpull', needs: ['dumbbells', 'bench'], load: 'dumbbell', start: 8,
    muscles: ['lats'], secondary: ['chest', 'triceps'], reps: [10, 15], joints: ['shoulder'],
    cues: ['One dumbbell in both hands over the chest', 'Lower behind the head with soft elbows', 'Stop where the shoulders are still comfortable'],
  },

  // ---- Squat ----
  {
    id: 'squat', name: 'Back squat', pattern: 'squat', needs: ['barbell', 'rack'], load: 'barbell', main: true, lower: true,
    muscles: ['thighs', 'glutes'], secondary: ['lower back', 'core'], reps: [5, 8], joints: ['knee', 'hip', 'lower-back'],
    cues: ['Big breath, brace, then sit down between the heels', 'Knees follow the toes', 'Stand up with the chest first'],
  },
  {
    id: 'front-squat', name: 'Front squat', pattern: 'squat', needs: ['barbell', 'rack'], load: 'barbell', lower: true,
    muscles: ['thighs'], secondary: ['glutes', 'upper back', 'core'], reps: [5, 8], joints: ['knee', 'wrist'],
    cues: ['Bar on the front of the shoulders, elbows high', 'Stay upright', 'Down as deep as stays comfortable'],
  },
  {
    id: 'paused-squat', name: 'Paused squat', pattern: 'squat', needs: ['barbell', 'rack'], load: 'barbell', lower: true,
    muscles: ['thighs', 'glutes'], secondary: ['core'], reps: [5, 8], joints: ['knee', 'hip', 'lower-back'],
    cues: ['Two seconds still at the bottom', 'Stay braced while you wait', 'Drive up smoothly'],
  },
  {
    id: 'goblet-squat', name: 'Goblet squat', pattern: 'squat', needs: ['dumbbells'], load: 'dumbbell', start: 12,
    muscles: ['thighs', 'glutes'], secondary: ['core'], reps: [8, 15], joints: ['knee', 'hip'],
    cues: ['One dumbbell held at the chest', 'Elbows inside the knees at the bottom', 'Upright the whole way'],
  },
  {
    id: 'band-squat', name: 'Band squat', pattern: 'squat', needs: ['bands'], load: 'band',
    muscles: ['thighs', 'glutes'], secondary: [], reps: [12, 20], joints: ['knee', 'hip'],
    cues: ['Stand on the band, ends at the shoulders', 'Sit back and down', 'Push through the whole foot'],
  },

  // ---- Hip hinge ----
  {
    id: 'deadlift', name: 'Deadlift', pattern: 'hinge', needs: ['barbell'], load: 'barbell', main: true, lower: true,
    muscles: ['glutes', 'hamstrings', 'back'], secondary: ['grip', 'thighs'], reps: [4, 6], joints: ['lower-back', 'hip'],
    cues: ['Bar over the middle of the foot', 'Pull the slack out, then push the floor away', 'Back flat, bar close to the legs'],
  },
  {
    id: 'rdl', name: 'Romanian deadlift', pattern: 'hinge', needs: ['barbell'], load: 'barbell', lower: true,
    muscles: ['hamstrings', 'glutes'], secondary: ['lower back', 'grip'], reps: [6, 10], joints: ['lower-back', 'hip'],
    cues: ['Soft knees, push the hips back', 'Bar slides down the thighs', 'Stop when the hips stop moving back'],
  },
  {
    id: 'db-rdl', name: 'Dumbbell Romanian deadlift', pattern: 'hinge', needs: ['dumbbells'], load: 'dumbbell', start: 12,
    muscles: ['hamstrings', 'glutes'], secondary: ['grip'], reps: [8, 12], joints: ['lower-back', 'hip'],
    cues: ['Dumbbells in front of the thighs', 'Hips back, back flat', 'Feel the stretch, then stand up'],
  },
  {
    id: 'single-leg-rdl', name: 'Single-leg dumbbell RDL', pattern: 'hinge', needs: ['dumbbells'], load: 'dumbbell', perSide: true, start: 8,
    muscles: ['hamstrings', 'glutes'], secondary: ['balance'], reps: [8, 12], joints: ['hip', 'ankle'],
    cues: ['Hips stay square to the floor', 'Back leg in line with the body', 'Touch something for balance if needed'],
  },
  {
    id: 'good-morning', name: 'Good morning', pattern: 'hinge', needs: ['barbell', 'rack'], load: 'barbell', lower: true,
    muscles: ['hamstrings', 'lower back'], secondary: ['glutes'], reps: [8, 12], joints: ['lower-back', 'hip'],
    cues: ['Light bar on the upper back', 'Hips back until the back is nearly level', 'Go lighter than you think'],
  },
  {
    id: 'band-pull-through', name: 'Band pull-through', pattern: 'hinge', needs: ['bands'], load: 'band',
    muscles: ['glutes', 'hamstrings'], secondary: [], reps: [12, 20], joints: ['hip'],
    cues: ['Band anchored low behind you', 'Hinge, hands between the legs', 'Stand up by squeezing the glutes'],
  },

  // ---- Single leg ----
  {
    id: 'split-squat', name: 'Dumbbell split squat', pattern: 'single-leg', needs: ['dumbbells'], load: 'dumbbell', perSide: true, start: 6,
    muscles: ['thighs', 'glutes'], secondary: ['balance'], reps: [8, 12], joints: ['knee', 'hip'],
    cues: ['Long stance, back heel up', 'Straight down, not forward', 'Front foot flat'],
  },
  {
    id: 'bulgarian-split-squat', name: 'Rear-foot-elevated split squat', pattern: 'single-leg', needs: ['dumbbells', 'bench'], load: 'dumbbell', perSide: true, start: 6,
    muscles: ['thighs', 'glutes'], secondary: ['balance'], reps: [8, 12], joints: ['knee', 'hip'],
    cues: ['Back foot on the bench', 'Most weight on the front leg', 'Torso can lean a little forward'],
  },
  {
    id: 'reverse-lunge', name: 'Dumbbell reverse lunge', pattern: 'single-leg', needs: ['dumbbells'], load: 'dumbbell', perSide: true, start: 6,
    muscles: ['thighs', 'glutes'], secondary: ['balance'], reps: [8, 12], joints: ['knee', 'hip'],
    cues: ['Step back, not forward', 'Back knee to just above the floor', 'Push up through the front heel'],
  },
  {
    id: 'step-up', name: 'Dumbbell step-up', pattern: 'single-leg', needs: ['dumbbells', 'bench'], load: 'dumbbell', perSide: true, start: 6,
    muscles: ['thighs', 'glutes'], secondary: ['balance'], reps: [8, 12], joints: ['knee'],
    cues: ['Whole foot on the bench', 'Stand up with the top leg only', 'Step down slowly'],
  },
  {
    id: 'bw-reverse-lunge', name: 'Reverse lunge (bodyweight)', pattern: 'single-leg', needs: [], load: 'bodyweight', perSide: true,
    muscles: ['thighs', 'glutes'], secondary: ['balance'], reps: [10, 20], joints: ['knee', 'hip'],
    cues: ['Step back, not forward', 'Back knee to just above the floor', 'Push up through the front heel'],
  },

  // ---- Hip thrust ----
  {
    id: 'hip-thrust', name: 'Barbell hip thrust', pattern: 'hip-thrust', needs: ['barbell', 'bench'], load: 'barbell', lower: true,
    muscles: ['glutes'], secondary: ['hamstrings'], reps: [8, 12], joints: ['hip'],
    cues: ['Upper back on the bench edge, bar on the hips (with a pad)', 'Chin tucked, ribs down', 'Squeeze at the top for a second'],
  },
  {
    id: 'db-hip-thrust', name: 'Dumbbell hip thrust', pattern: 'hip-thrust', needs: ['dumbbells', 'bench'], load: 'dumbbell', start: 16,
    muscles: ['glutes'], secondary: ['hamstrings'], reps: [10, 15], joints: ['hip'],
    cues: ['One dumbbell on the hips', 'Shins upright at the top', 'Squeeze at the top for a second'],
  },
  {
    id: 'glute-bridge', name: 'Glute bridge', pattern: 'hip-thrust', needs: [], load: 'bodyweight',
    muscles: ['glutes'], secondary: ['hamstrings'], reps: [12, 20], joints: ['hip'],
    cues: ['On your back, feet close to the hips', 'Push through the heels', 'Squeeze at the top'],
  },

  // ---- Core ----
  {
    id: 'dead-bug', name: 'Dead bug', pattern: 'core', needs: [], load: 'bodyweight', perSide: true,
    muscles: ['core'], secondary: [], reps: [6, 12], joints: [],
    cues: ['Lower back pressed into the floor', 'Opposite arm and leg go long, slowly', 'Breathe out as they go'],
  },
  {
    id: 'pallof-press', name: 'Pallof press', pattern: 'core', needs: ['bands'], load: 'band', perSide: true,
    muscles: ['core'], secondary: [], reps: [10, 15], joints: [],
    cues: ['Band anchored at chest height, to your side', 'Press straight out and hold for a breath', 'Don’t let it turn you'],
  },
  {
    id: 'plank', name: 'Plank', pattern: 'core', needs: [], load: 'bodyweight', seconds: true,
    muscles: ['core'], secondary: ['shoulders'], reps: [20, 60], joints: ['shoulder'],
    cues: ['Elbows under the shoulders', 'Squeeze glutes, ribs down', 'Stop when the hips sag'],
  },
  {
    id: 'side-plank', name: 'Side plank', pattern: 'core', needs: [], load: 'bodyweight', perSide: true, seconds: true,
    muscles: ['obliques'], secondary: ['shoulders'], reps: [15, 45], joints: ['shoulder'],
    cues: ['Elbow under the shoulder', 'Hips up in a straight line', 'Knees down makes it easier'],
  },
  {
    id: 'hanging-knee-raise', name: 'Hanging knee raise', pattern: 'core', needs: ['pullup'], load: 'bodyweight',
    muscles: ['core'], secondary: ['grip'], reps: [8, 15], joints: ['shoulder'],
    cues: ['Hang still first', 'Knees up, curl the hips', 'Lower slowly, no swinging'],
  },

  // ---- Carry ----
  {
    id: 'farmer-carry', name: "Farmer's carry", pattern: 'carry', needs: ['dumbbells'], load: 'dumbbell', seconds: true, start: 16,
    muscles: ['grip', 'core'], secondary: ['upper back'], reps: [30, 60], joints: [],
    cues: ['Heavy dumbbell in each hand', 'Tall, shoulders down', 'Short, quick steps'],
  },
  {
    id: 'suitcase-carry', name: 'Suitcase carry', pattern: 'carry', needs: ['dumbbells'], load: 'dumbbell', perSide: true, seconds: true, start: 12,
    muscles: ['obliques', 'grip'], secondary: [], reps: [20, 45], joints: [],
    cues: ['One dumbbell, one side', 'Don’t lean towards it', 'Walk slowly and tall'],
  },

  // ---- Biceps ----
  {
    id: 'db-curl', name: 'Dumbbell curl', pattern: 'biceps', needs: ['dumbbells'], load: 'dumbbell', start: 6,
    muscles: ['biceps'], secondary: ['forearms'], reps: [8, 15], joints: ['elbow'],
    cues: ['Elbows stay by the sides', 'Turn the palms up as you lift', 'Lower slowly'],
  },
  {
    id: 'hammer-curl', name: 'Hammer curl', pattern: 'biceps', needs: ['dumbbells'], load: 'dumbbell', start: 6,
    muscles: ['biceps', 'forearms'], secondary: [], reps: [8, 15], joints: ['elbow'],
    cues: ['Palms facing each other', 'Elbows still', 'No swinging'],
  },
  {
    id: 'barbell-curl', name: 'Barbell curl', pattern: 'biceps', needs: ['barbell'], load: 'barbell',
    muscles: ['biceps'], secondary: ['forearms'], reps: [8, 12], joints: ['elbow', 'wrist'],
    cues: ['Shoulder-width grip', 'Elbows stay by the sides', 'Stand still, no hip swing'],
  },
  {
    id: 'band-curl', name: 'Band curl', pattern: 'biceps', needs: ['bands'], load: 'band',
    muscles: ['biceps'], secondary: [], reps: [12, 20], joints: ['elbow'],
    cues: ['Stand on the band', 'Elbows by the sides', 'Squeeze at the top'],
  },

  // ---- Triceps ----
  {
    id: 'overhead-extension', name: 'Overhead dumbbell extension', pattern: 'triceps', needs: ['dumbbells'], load: 'dumbbell', start: 8,
    muscles: ['triceps'], secondary: [], reps: [10, 15], joints: ['elbow', 'shoulder'],
    cues: ['One dumbbell in both hands overhead', 'Elbows point forward', 'Lower behind the head, then straighten'],
  },
  {
    id: 'skull-crusher', name: 'Dumbbell skull crusher', pattern: 'triceps', needs: ['dumbbells', 'bench'], load: 'dumbbell', start: 6,
    muscles: ['triceps'], secondary: [], reps: [10, 15], joints: ['elbow'],
    cues: ['Lying, arms straight over the shoulders', 'Bend only at the elbows', 'Lower beside the head'],
  },
  {
    id: 'band-pushdown', name: 'Band triceps pushdown', pattern: 'triceps', needs: ['bands'], load: 'band',
    muscles: ['triceps'], secondary: [], reps: [12, 20], joints: ['elbow'],
    cues: ['Band anchored high', 'Elbows pinned to the sides', 'Straighten fully'],
  },

  // ---- Rear shoulder ----
  {
    id: 'band-pull-apart', name: 'Band pull-apart', pattern: 'rear-delt', needs: ['bands'], load: 'band',
    muscles: ['rear shoulders', 'upper back'], secondary: [], reps: [15, 25], joints: ['shoulder'],
    cues: ['Arms straight in front at shoulder height', 'Pull the band to the chest', 'Shoulders stay down'],
  },
  {
    id: 'reverse-fly', name: 'Bent-over dumbbell reverse fly', pattern: 'rear-delt', needs: ['dumbbells'], load: 'dumbbell', start: 2,
    muscles: ['rear shoulders'], secondary: ['upper back'], reps: [12, 20], joints: ['shoulder'],
    cues: ['Hinge forward, back flat', 'Soft elbows, lift out to the sides', 'Light weight, slow'],
  },
  {
    id: 'face-pull', name: 'Band face pull', pattern: 'rear-delt', needs: ['bands'], load: 'band',
    muscles: ['rear shoulders'], secondary: ['upper back'], reps: [12, 20], joints: ['shoulder'],
    cues: ['Band anchored at face height', 'Pull towards the eyes, hands apart', 'Thumbs end up pointing back'],
  },

  // ---- Side shoulder (for a free session or a swap; no slot asks for it) ----
  {
    id: 'lateral-raise', name: 'Dumbbell lateral raise', pattern: 'side-delt', needs: ['dumbbells'], load: 'dumbbell', start: 4,
    muscles: ['side shoulders'], secondary: [], reps: [10, 20], joints: ['shoulder'],
    cues: ['Lift out to the sides to shoulder height', 'Lead with the elbows', 'Lower slowly'],
  },
];

export const LIBRARY: Exercise[] = L.map((e) => ({ swapGroup: e.pattern, ...e }));

const byId = new Map(LIBRARY.map((e) => [e.id, e]));
export const libraryExercise = (id: string) => byId.get(id);

/** Words for the patterns, for lists and the swap sheet. */
export const PATTERN_NAMES: Record<Exercise['pattern'], string> = {
  hpush: 'Horizontal push',
  hpull: 'Horizontal pull',
  vpush: 'Vertical push',
  vpull: 'Vertical pull',
  squat: 'Squat',
  hinge: 'Hip hinge',
  'single-leg': 'Single leg',
  'hip-thrust': 'Hip thrust',
  core: 'Core',
  carry: 'Carry',
  biceps: 'Biceps',
  triceps: 'Triceps',
  'rear-delt': 'Rear shoulder',
  'side-delt': 'Side shoulder',
  calves: 'Calves',
};

/** "Search for a video" (§5.2): a plain web search, no video stored in the app. */
export const videoSearchUrl = (e: Exercise) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${e.name} technique`)}`;
