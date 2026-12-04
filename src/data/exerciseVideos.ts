export type VideoAvailabilityStatus = 'verified' | 'unavailable';

export interface ExerciseVideoConfig {
  key: string;
  slug: string;
  aliases: string[];
  name: string;
  status: VideoAvailabilityStatus;
  isShort: boolean;
  youtubeId: string | null;
  shortsUrl: string | null;
  embedUrl: string | null;
  videoTitle: string;
  creator: string;
  description: string;
  instructions: string[];
  formCues: string[];
  primaryMuscles: string;
  secondaryMuscles: string[];
  targetAngles: {
    joint: string;
    optimalRange: string;
  }[];
}

export function buildShortsEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
}

export function buildShortsWatchUrl(videoId: string): string {
  return `https://www.youtube.com/shorts/${videoId}`;
}

function createVerifiedShort(
  params: Omit<ExerciseVideoConfig, 'status' | 'isShort' | 'shortsUrl' | 'embedUrl'> & {
    youtubeId: string;
  }
): ExerciseVideoConfig {
  return {
    ...params,
    status: 'verified',
    isShort: true,
    shortsUrl: buildShortsWatchUrl(params.youtubeId),
    embedUrl: buildShortsEmbedUrl(params.youtubeId),
  };
}

function createUnavailableVideo(
  slug: string,
  name: string,
  primaryMuscles: string
): ExerciseVideoConfig {
  return {
    key: slug,
    slug,
    aliases: [slug, slug.replace(/_/g, '-')],
    name,
    status: 'unavailable',
    isShort: false,
    youtubeId: null,
    shortsUrl: null,
    embedUrl: null,
    videoTitle: `${name} — Shorts Demonstration Unavailable`,
    creator: 'Unavailable',
    description: `No verified YouTube Shorts demonstration is currently registered for ${name}. Review the structured instructions below.`,
    instructions: [],
    formCues: [],
    primaryMuscles,
    secondaryMuscles: [],
    targetAngles: [],
  };
}

const VERIFIED_SHORTS_ENTRIES: Record<string, ExerciseVideoConfig> = {
  // ── Yoga Category (5 Verified YouTube Shorts) ─────────────────────────
  tree_pose: createVerifiedShort({
    key: 'tree_pose',
    slug: 'tree_pose',
    aliases: ['tree_pose', 'tree-pose', 'vrksasana', 'tree pose'],
    name: 'Tree Pose (Vrksasana)',
    youtubeId: 'PZ1zAvcKzrg',
    videoTitle: 'How to do Vrksasana or Tree Pose | Yoga for Beginners #shorts',
    creator: 'Bharti Yoga',
    description:
      'Beginner-friendly YouTube Shorts demonstration of Tree Pose (Vrksasana) covering foot placement, hip alignment, and steady balance.',
    instructions: [
      'Stand tall in Mountain Pose with weight evenly rooted into your standing foot.',
      'Place the sole of the lifted foot on the inner ankle, calf, or upper inner thigh (never on the knee).',
      'Bring palms together at heart center or reach overhead and hold a steady gaze.',
    ],
    formCues: [
      'Avoid pressing the lifted foot directly against the knee joint',
      'Keep standing hip stacked over the ankle without popping sideways',
      'Fix gaze (drishti) on a still point ahead',
    ],
    primaryMuscles: 'Quadriceps & Ankle Stabilizers',
    secondaryMuscles: ['Gluteus Medius', 'Core & Abdominals', 'Calves'],
    targetAngles: [
      { joint: 'Standing Knee', optimalRange: '175° – 180° (Soft Neutral)' },
      { joint: 'Lifted Hip Abduction', optimalRange: '45° – 70°' },
    ],
  }),

  warrior_ii: createVerifiedShort({
    key: 'warrior_ii',
    slug: 'warrior_ii',
    aliases: ['warrior_ii', 'warrior-ii', 'warrior_2', 'virabhadrasana ii', 'warrior ii'],
    name: 'Warrior II (Virabhadrasana II)',
    youtubeId: 'NIsHzQVtAl8',
    videoTitle: 'How to Do Warrior II Pose | Yoga for Strength & Balance #Shorts',
    creator: 'The Wellness Elevation',
    description:
      'Step-by-step YouTube Shorts guide to Warrior II (Virabhadrasana II) focusing on wide stance alignment, front knee tracking, and open chest posture.',
    instructions: [
      'Step feet 3.5–4 feet apart with front toes pointing forward and back foot angled slightly inward.',
      'Bend front knee directly over the front ankle while pressing firmly through the outer edge of the back foot.',
      'Extend arms horizontally at shoulder height and gaze over your front fingertips.',
    ],
    formCues: [
      'Front knee tracks over the middle toes without collapsing inward',
      'Torso stays upright and centered between both hips',
      'Shoulders relaxed down away from ears',
    ],
    primaryMuscles: 'Quadriceps & Glutes',
    secondaryMuscles: ['Adductors', 'Deltoids', 'Core & Abdominals'],
    targetAngles: [
      { joint: 'Front Knee Flexion', optimalRange: '90° – 105°' },
      { joint: 'Back Knee Extension', optimalRange: '170° – 180°' },
    ],
  }),

  downward_facing_dog: createVerifiedShort({
    key: 'downward_facing_dog',
    slug: 'downward_facing_dog',
    aliases: ['downward_facing_dog', 'downward-facing-dog', 'downward_dog', 'adho mukha svanasana'],
    name: 'Downward Facing Dog (Adho Mukha Svanasana)',
    youtubeId: 'ILYV8GwnNYo',
    videoTitle: 'How to correctly do Downward Dog | Adhomukha Svanasana #dailyyoga',
    creator: 'Bharti Yoga',
    description:
      'Alignment-focused YouTube Shorts tutorial on Downward Facing Dog (Adho Mukha Svanasana) for spinal lengthening and safe shoulder/hamstring mechanics.',
    instructions: [
      'Start on hands and knees with fingers spread wide and wrists under shoulders.',
      'Tuck toes and lift hips up and back into an inverted V shape.',
      'Lengthen spine from wrists to tailbone, keeping a soft bend in the knees if hamstrings are tight.',
    ],
    formCues: [
      'Prioritize a long neutral spine over forcing heels flat',
      'Press evenly through knuckles and fingertips to protect wrists',
      'Keep neck relaxed between upper arms',
    ],
    primaryMuscles: 'Hamstrings, Calves & Shoulders',
    secondaryMuscles: ['Latissimus Dorsi', 'Triceps', 'Core & Abdominals'],
    targetAngles: [
      { joint: 'Shoulder Elevation', optimalRange: '160° – 180°' },
      { joint: 'Hip Angle', optimalRange: '70° – 95°' },
    ],
  }),

  cobra_pose: createVerifiedShort({
    key: 'cobra_pose',
    slug: 'cobra_pose',
    aliases: ['cobra_pose', 'cobra-pose', 'bhujangasana', 'cobra pose'],
    name: 'Cobra Pose (Bhujangasana)',
    youtubeId: 'HpOcfI086q0',
    videoTitle: 'How to Do Bhujangasana | Cobra Pose #yoga #bhujangasana #shorts',
    creator: 'Yogawale',
    description:
      'Concise YouTube Shorts demonstration of Cobra Pose (Bhujangasana) showing safe spinal extension, elbow tuck, and chest opening.',
    instructions: [
      'Lie face down with tops of feet pressing into the mat and palms placed beneath your shoulders.',
      'Hug elbows close to your ribs and engage your upper-back muscles to gently lift your chest.',
      'Keep shoulders drawn down away from ears and gaze slightly forward.',
    ],
    formCues: [
      'Lift with upper-back strength rather than locking out the arms',
      'Keep elbows tucked close to the ribcage',
      'Maintain length in the lower back without neck crunching',
    ],
    primaryMuscles: 'Erector Spinae & Upper Back',
    secondaryMuscles: ['Pectoralis Major', 'Anterior Deltoids', 'Triceps'],
    targetAngles: [
      { joint: 'Elbow Flexion', optimalRange: '120° – 150°' },
    ],
  }),

  childs_pose: createVerifiedShort({
    key: 'childs_pose',
    slug: 'childs_pose',
    aliases: ['childs_pose', 'childs-pose', 'balasana', "child's pose", 'childs pose'],
    name: "Child's Pose (Balasana)",
    youtubeId: '2geR7gOGsEs',
    videoTitle: "Yoga for Back Pain Relief | Balasana (Child's Pose) #Shorts",
    creator: 'Yoga & You',
    description:
      "Restorative YouTube Shorts guide to Child's Pose (Balasana) for gentle lower-back decompression and calm diaphragmatic breathing.",
    instructions: [
      'Kneel on your mat with big toes touching and knees together or widened comfortably.',
      'Sit hips back toward your heels and fold your torso forward.',
      'Rest your forehead on the mat and breathe deeply into your back ribs.',
    ],
    formCues: [
      'Relax shoulders and neck completely',
      'Use a folded blanket under hips or behind knees if flexion feels tight',
      'Breathe slowly into the lower back',
    ],
    primaryMuscles: 'Lower Back, Hips & Shoulders',
    secondaryMuscles: ['Quadriceps', 'Ankles', 'Latissimus Dorsi'],
    targetAngles: [],
  }),

  // ── 8 AI-Tracked Exercises (Verified YouTube Shorts) ──────────────────
  squats: createVerifiedShort({
    key: 'squats',
    slug: 'squats',
    aliases: ['squats', 'squat', 'barbell-deep-squats', 'barbell_deep_squats'],
    name: 'Barbell Deep Squats',
    youtubeId: 'tNUq6b5t11Q',
    videoTitle: 'The PERFECT Barbell Squat (Step-by-Step Guide)',
    creator: 'Andrew Kwong (DeltaBolic)',
    description:
      'Step-by-step YouTube Shorts barbell squat guide covering bar placement, core bracing, knee tracking, and full-depth mechanics.',
    instructions: [
      'Position feet shoulder-width or slightly wider with toes flared 15–30°.',
      'Brace your core and lats, then break simultaneously at the hips and knees.',
      'Descend until thighs reach at least parallel, keeping knees tracking over toes.',
      'Drive through midfoot to stand back to full extension.',
    ],
    formCues: [
      'Tripod foot stability across heel, big toe, and pinky toe',
      'Knees track outward in line with toes',
      'Chest proud with neutral lumbar spine',
    ],
    primaryMuscles: 'Quadriceps, Gluteus Maximus',
    secondaryMuscles: ['Hamstrings', 'Adductors', 'Erector Spinae', 'Core'],
    targetAngles: [
      { joint: 'Knee Flexion (At Depth)', optimalRange: '70° – 100°' },
      { joint: 'Torso Incline Angle', optimalRange: '45° – 60°' },
    ],
  }),

  pushups: createVerifiedShort({
    key: 'pushups',
    slug: 'pushups',
    aliases: ['pushups', 'push-ups', 'push_ups', 'pushup', 'standard-push-ups', 'standard_push_ups'],
    name: 'Standard Push-ups',
    youtubeId: 'RyogUuWb2qE',
    videoTitle: 'How To Do Push Ups | Correct Form',
    creator: 'Calixpert',
    description:
      'Concise YouTube Shorts breakdown of push-up alignment, ~45° elbow tuck, and full range of motion.',
    instructions: [
      'Place hands slightly wider than shoulder-width in a rigid high-plank line.',
      'Lower chest toward the floor with elbows tucked at ~45°.',
      'Press through the floor back to full elbow extension.',
    ],
    formCues: [
      'Straight shoulder-hip-ankle line without hip sag',
      'Elbows tucked ~45° from torso',
    ],
    primaryMuscles: 'Pectoralis Major, Anterior Deltoids',
    secondaryMuscles: ['Triceps Brachii', 'Serratus Anterior', 'Core'],
    targetAngles: [
      { joint: 'Elbow Flexion (Bottom)', optimalRange: '80° – 95°' },
      { joint: 'Body Alignment', optimalRange: '165° – 180°' },
    ],
  }),

  bicep_curls: createVerifiedShort({
    key: 'bicep_curls',
    slug: 'bicep_curls',
    aliases: ['bicep_curls', 'bicep-curls', 'bicepcurls', 'curls', 'standing-bicep-curls', 'standing_bicep_curls'],
    name: 'Standing Bicep Curls',
    youtubeId: 'b0pZWf3vfRk',
    videoTitle: 'How To Do a Bicep Curl Properly (Build Bigger Arms)',
    creator: 'Oliver Sjostrom',
    description:
      'YouTube Shorts guide to strict bicep curl form, stationary elbows, and eliminating torso swing.',
    instructions: [
      'Stand upright with elbows pinned close to your ribcage.',
      'Curl weights upward with palms up without swinging your torso.',
      'Lower under control to full arm extension.',
    ],
    formCues: [
      'Pin elbows to sides throughout the set',
      'Keep torso upright with zero momentum swing',
    ],
    primaryMuscles: 'Biceps Brachii',
    secondaryMuscles: ['Brachialis', 'Brachioradialis', 'Forearms'],
    targetAngles: [
      { joint: 'Elbow Flexion (Top)', optimalRange: '35° – 60°' },
      { joint: 'Elbow Extension (Bottom)', optimalRange: '145° – 180°' },
    ],
  }),

  walking_lunges: createVerifiedShort({
    key: 'walking_lunges',
    slug: 'walking_lunges',
    aliases: ['walking_lunges', 'walking-lunges', 'lunges'],
    name: 'Dumbbell Walking Lunges',
    youtubeId: '14uHkAJmxVk',
    videoTitle: 'How to Do Walking Dumbbell Lunges (Target Glutes & Quad Step-by-Step)',
    creator: 'Weight Loss + Glow Up Fitness',
    description:
      'Step-by-step YouTube Shorts demonstration of walking lunges covering stride length, knee depth, and upright torso control.',
    instructions: [
      'Step forward with one leg and lower hips straight down until both knees approach 90°.',
      'Keep torso upright and front knee aligned over the midfoot.',
      'Drive through the front heel to step smoothly into the next lunge.',
    ],
    formCues: [
      'Keep chest upright without collapsing forward',
      'Lower back knee toward floor with controlled tempo',
    ],
    primaryMuscles: 'Quadriceps',
    secondaryMuscles: ['Gluteus Maximus', 'Hamstrings', 'Core'],
    targetAngles: [{ joint: 'Lead Knee Flexion', optimalRange: '85° – 105°' }],
  }),

  overhead_barbell_press: createVerifiedShort({
    key: 'overhead_barbell_press',
    slug: 'overhead_barbell_press',
    aliases: ['overhead_barbell_press', 'overhead-barbell-press', 'overhead_press'],
    name: 'Standing Overhead Barbell Press',
    youtubeId: 'tK7rzJwvOJA',
    videoTitle: 'How to PROPERLY Overhead Press (OHP Explained)',
    creator: 'Colossus Fitness',
    description:
      'YouTube Shorts overhead press breakdown covering rack position, braced core, and vertical bar path.',
    instructions: [
      'Grip barbell just outside shoulder-width at collarbone height with core and glutes braced.',
      'Press vertically overhead to full lockout while keeping ribs stacked over hips.',
      'Lower under control back to the rack position.',
    ],
    formCues: [
      'Brace abs and glutes to avoid lower-back arch',
      'Press both arms evenly to overhead lockout',
    ],
    primaryMuscles: 'Anterior Deltoids',
    secondaryMuscles: ['Triceps Brachii', 'Upper Pectorals', 'Core'],
    targetAngles: [{ joint: 'Overhead Elbow Extension', optimalRange: '150° – 180°' }],
  }),

  seated_dumbbell_shoulder_press: createVerifiedShort({
    key: 'seated_dumbbell_shoulder_press',
    slug: 'seated_dumbbell_shoulder_press',
    aliases: ['seated_dumbbell_shoulder_press', 'seated-dumbbell-shoulder-press'],
    name: 'Seated Dumbbell Shoulder Press',
    youtubeId: 'hw-DxwWb1BQ',
    videoTitle: 'Master Overhead Press for Shoulder Strength & Daily Life',
    creator: 'SilverSneakers',
    description:
      'YouTube Shorts demonstration of dumbbell shoulder press mechanics with controlled elbow path and upright posture.',
    instructions: [
      'Start with dumbbells at shoulder level and elbows stacked under wrists.',
      'Press both dumbbells overhead evenly without arching the lower back.',
      'Lower slowly back to shoulder height.',
    ],
    formCues: [
      'Keep wrists stacked over elbows',
      'Press symmetrically on both sides',
    ],
    primaryMuscles: 'Anterior & Lateral Deltoids',
    secondaryMuscles: ['Triceps Brachii', 'Upper Trapezius'],
    targetAngles: [{ joint: 'Overhead Elbow Extension', optimalRange: '150° – 180°' }],
  }),

  dumbbell_lateral_raise: createVerifiedShort({
    key: 'dumbbell_lateral_raise',
    slug: 'dumbbell_lateral_raise',
    aliases: ['dumbbell_lateral_raise', 'dumbbell-lateral-raise', 'lateral_raises'],
    name: 'Dumbbell Lateral Raises',
    youtubeId: 'Kl3LEzQ5Zqs',
    videoTitle: 'The Perfect Lateral Raise (DO THIS!)',
    creator: 'Andrew Kwong (DeltaBolic)',
    description:
      'YouTube Shorts lateral raise tutorial emphasizing scapular plane alignment, slight elbow bend, and trap-free side delt tension.',
    instructions: [
      'Stand with dumbbells at your sides and a soft, fixed bend in the elbows.',
      'Raise arms out to the sides until shoulder height without shrugging.',
      'Lower slowly under control.',
    ],
    formCues: [
      'Keep shoulders depressed away from ears',
      'Avoid torso swinging or bending elbows excessively',
    ],
    primaryMuscles: 'Lateral Deltoids',
    secondaryMuscles: ['Anterior Deltoids', 'Supraspinatus'],
    targetAngles: [{ joint: 'Shoulder Abduction Peak', optimalRange: '75° – 95°' }],
  }),

  jumping_jacks: createVerifiedShort({
    key: 'jumping_jacks',
    slug: 'jumping_jacks',
    aliases: ['jumping_jacks', 'jumping-jacks'],
    name: 'Jumping Jacks',
    youtubeId: '8lKJezPCa4M',
    videoTitle: 'How to Do Jumping Jacks | Full Body Cardio Exercise #Shorts',
    creator: 'Gymdoer',
    description:
      'YouTube Shorts cardio demonstration of jumping jacks showing full overhead arm reach and synchronized wide-foot landing.',
    instructions: [
      'Start standing tall with feet together and arms at your sides.',
      'Jump feet wide while sweeping arms overhead simultaneously.',
      'Land softly on the balls of your feet and return to the closed stance.',
    ],
    formCues: [
      'Bring arms all the way overhead on each rep',
      'Jump feet wider than shoulder-width',
    ],
    primaryMuscles: 'Cardiovascular Full Body',
    secondaryMuscles: ['Calves', 'Deltoids', 'Hip Abductors'],
    targetAngles: [{ joint: 'Overhead Arm Elevation', optimalRange: '120° – 170°' }],
  }),

  forearm_plank: createVerifiedShort({
    key: 'forearm_plank',
    slug: 'forearm_plank',
    aliases: ['forearm_plank', 'forearm-plank', 'plank'],
    name: 'Forearm Plank Hold',
    youtubeId: '6xWUlLvltvQ',
    videoTitle: 'Forearm Plank Form Reminders',
    creator: 'FitnessBlender',
    description:
      'YouTube Shorts form guide for the forearm plank covering elbow alignment, posterior pelvic tilt, and straight-line core bracing.',
    instructions: [
      'Place forearms on the mat with elbows stacked directly beneath shoulders.',
      'Extend legs behind you and brace abs and glutes into a straight line.',
      'Hold steadily while breathing smoothly without letting hips sag or pike.',
    ],
    formCues: [
      'Keep shoulders, hips, and ankles aligned (~165°–180°)',
      'Breathe steadily throughout the timed hold',
    ],
    primaryMuscles: 'Rectus Abdominis & Transverse Abdominis',
    secondaryMuscles: ['Glutes', 'Deltoids', 'Erector Spinae'],
    targetAngles: [{ joint: 'Shoulder-Hip-Ankle Alignment', optimalRange: '165° – 180°' }],
  }),

  // ── Additional Catalog Exercises (Verified YouTube Shorts) ────────────
  barbell_bench_press: createVerifiedShort({
    key: 'barbell_bench_press',
    slug: 'barbell_bench_press',
    aliases: ['barbell_bench_press', 'barbell-bench-press'],
    name: 'Barbell Bench Press',
    youtubeId: 'PTzUJkPrrDw',
    videoTitle: 'Bench Press Form Guide',
    creator: 'Andrew Kwong (DeltaBolic)',
    description: 'YouTube Shorts bench press checklist covering shoulder retraction, neutral wrists, leg drive, and bar path.',
    instructions: [
      'Set eyes under the bar, retract shoulder blades, and plant feet firmly.',
      'Lower bar under control to mid-chest with tucked elbows, then press to lockout.',
    ],
    formCues: ['Keep wrists stacked over forearms', 'Maintain upper-back tightness'],
    primaryMuscles: 'Pectoralis Major',
    secondaryMuscles: ['Anterior Deltoids', 'Triceps Brachii'],
    targetAngles: [],
  }),

  barbell_deadlift: createVerifiedShort({
    key: 'barbell_deadlift',
    slug: 'barbell_deadlift',
    aliases: ['barbell_deadlift', 'barbell-deadlift'],
    name: 'Conventional Barbell Deadlift',
    youtubeId: 'ZaTM37cfiDs',
    videoTitle: 'How To Deadlift With Perfect Technique (Step By Step)',
    creator: 'Jeff Nippard',
    description: 'Step-by-step YouTube Shorts deadlift tutorial covering midfoot setup, pulling slack, and neutral-spine lockout.',
    instructions: [
      'Stand with midfoot under the bar, hinge hips back, and grip outside shins.',
      'Pull slack out of the bar, brace core, and drive the floor away to lockout.',
    ],
    formCues: ['Keep bar close to shins and thighs', 'Do not hyperextend at lockout'],
    primaryMuscles: 'Posterior Chain & Erector Spinae',
    secondaryMuscles: ['Glutes', 'Hamstrings', 'Trapezius'],
    targetAngles: [],
  }),

  pullups: createVerifiedShort({
    key: 'pullups',
    slug: 'pullups',
    aliases: ['pullups', 'pull-ups'],
    name: 'Standard Pull-ups',
    youtubeId: 'l6-aIZTbAR0',
    videoTitle: 'Pull-Up Technique Tutorial',
    creator: 'Summerfunfitness',
    description: 'YouTube Shorts pull-up tutorial covering scapular depression, hollow-body tension, and controlled descent.',
    instructions: [
      'Hang from bar with overhand grip just outside shoulder-width.',
      'Depress shoulder blades and pull chest toward the bar without kipping.',
    ],
    formCues: ['Initiate with scapular depression', 'Control the full eccentric descent'],
    primaryMuscles: 'Latissimus Dorsi',
    secondaryMuscles: ['Biceps Brachii', 'Rhomboids', 'Core'],
    targetAngles: [],
  }),

  lat_pulldown: createVerifiedShort({
    key: 'lat_pulldown',
    slug: 'lat_pulldown',
    aliases: ['lat_pulldown', 'lat-pulldown'],
    name: 'Wide-Grip Lat Pulldown',
    youtubeId: 'hnSqbBk15tw',
    videoTitle: 'Stop Messing Up Your Lat Pulldowns',
    creator: 'Jeff Nippard',
    description: 'YouTube Shorts lat pulldown breakdown showing chest-up posture and driving elbows down toward pockets.',
    instructions: [
      'Lock thighs under pad and grip slightly wider than shoulder-width.',
      'Pull bar to upper chest by driving elbows down and back without swinging.',
    ],
    formCues: ['Avoid leaning back excessively', 'Full stretch at the top of each rep'],
    primaryMuscles: 'Latissimus Dorsi',
    secondaryMuscles: ['Biceps Brachii', 'Rear Deltoids'],
    targetAngles: [],
  }),

  romanian_deadlift: createVerifiedShort({
    key: 'romanian_deadlift',
    slug: 'romanian_deadlift',
    aliases: ['romanian_deadlift', 'romanian-deadlift'],
    name: 'Barbell Romanian Deadlift',
    youtubeId: 'XOmFYME7ru4',
    videoTitle: 'Perfect Romanian Deadlift (RDL) Tips',
    creator: 'ArielYu_Fit',
    description: 'YouTube Shorts RDL technique guide focusing on pure hip hinge mechanics and hamstring tension.',
    instructions: [
      'Unlock knees slightly and push hips straight back while keeping the bar against your thighs.',
      'Stop once hips reach max hinge without lumbar rounding, then drive hips forward.',
    ],
    formCues: ['Hinge hips back rather than squatting down', 'Keep spine neutral'],
    primaryMuscles: 'Hamstrings',
    secondaryMuscles: ['Gluteus Maximus', 'Erector Spinae'],
    targetAngles: [],
  }),

  barbell_hip_thrust: createVerifiedShort({
    key: 'barbell_hip_thrust',
    slug: 'barbell_hip_thrust',
    aliases: ['barbell_hip_thrust', 'barbell-hip-thrust'],
    name: 'Barbell Hip Thrust',
    youtubeId: 'W86oVlnLqY4',
    videoTitle: 'How to Properly Perform Barbell Hip Thrusts With Good Form',
    creator: 'Gerardi Performance',
    description: 'YouTube Shorts hip thrust setup and execution guide for maximum glute lockout without lower-back hyperextension.',
    instructions: [
      'Rest upper back below shoulder blades on bench with shins vertical at top lockout.',
      'Drive through heels, tuck chin slightly, and squeeze glutes at full hip extension.',
    ],
    formCues: ['Keep chin tucked and ribs down', 'Vertical shins at top'],
    primaryMuscles: 'Gluteus Maximus',
    secondaryMuscles: ['Hamstrings', 'Core'],
    targetAngles: [],
  }),

  tricep_rope_pushdowns: createVerifiedShort({
    key: 'tricep_rope_pushdowns',
    slug: 'tricep_rope_pushdowns',
    aliases: ['tricep_rope_pushdowns', 'tricep-rope-pushdowns'],
    name: 'Cable Tricep Rope Pushdowns',
    youtubeId: 'lOSPEg_HRGs',
    videoTitle: 'Rope Tricep Pushdown Form: How to Build Bigger Triceps',
    creator: 'Maxwell Zugay',
    description: 'YouTube Shorts tricep pushdown guide covering pinned elbows and full lockout extension.',
    instructions: [
      'Lean torso slightly forward with elbows pinned tight to your sides.',
      'Extend forearms down to full lockout, separating the rope ends slightly at the bottom.',
    ],
    formCues: ['Keep upper arms stationary', 'Control the return up to 90°'],
    primaryMuscles: 'Triceps Brachii',
    secondaryMuscles: ['Anconeus', 'Core'],
    targetAngles: [],
  }),

  goblet_squats: createVerifiedShort({
    key: 'goblet_squats',
    slug: 'goblet_squats',
    aliases: ['goblet_squats', 'goblet-squats'],
    name: 'Dumbbell Goblet Squats',
    youtubeId: 'qRDrhRgkjsg',
    videoTitle: 'How To Do a Goblet Squat With Correct Form',
    creator: 'Fit Father Project',
    description: 'YouTube Shorts goblet squat tutorial showing chest-level dumbbell hold and deep upright squat posture.',
    instructions: [
      'Cup a dumbbell vertically against your sternum with elbows tucked.',
      'Squat smoothly between your knees while keeping heels flat and chest upright.',
    ],
    formCues: ['Keep weight glued to chest', 'Track knees over toes'],
    primaryMuscles: 'Quadriceps',
    secondaryMuscles: ['Gluteus Maximus', 'Core'],
    targetAngles: [],
  }),

  mountain_climbers: createVerifiedShort({
    key: 'mountain_climbers',
    slug: 'mountain_climbers',
    aliases: ['mountain_climbers', 'mountain-climbers'],
    name: 'Mountain Climbers',
    youtubeId: 'K6B_iSvnz28',
    videoTitle: 'How To Do Mountain Climbers With Perfect Form',
    creator: 'Live Lean TV',
    description: 'YouTube Shorts demonstration of mountain climbers emphasizing flat plank back and controlled knee drives.',
    instructions: [
      'Start in a strong high plank with hands stacked directly under shoulders.',
      'Alternate driving knees toward chest while keeping hips level.',
    ],
    formCues: ['Avoid bouncing hips upward', 'Maintain steady plank core tension'],
    primaryMuscles: 'Core & Hip Flexors',
    secondaryMuscles: ['Shoulders', 'Quadriceps'],
    targetAngles: [],
  }),

  // ── Remaining AI-Tracked Gym Exercises (Verified YouTube Shorts) ──────
  incline_pushups: createVerifiedShort({
    key: 'incline_pushups',
    slug: 'incline_pushups',
    aliases: ['incline_pushups', 'incline-pushups'],
    name: 'Incline Push-ups',
    youtubeId: 'ge8JMoktsQE',
    videoTitle: 'Incline Push-ups — Perfect Form Demo #shorts',
    creator: 'Smart Muscle Lab',
    description: 'YouTube Shorts demonstration of incline push-ups showing elevated hand placement, straight-line core bracing, and controlled chest-to-bench descent.',
    instructions: [
      'Place hands slightly wider than shoulder-width on a sturdy bench or elevated surface.',
      'Lower chest toward the edge with elbows angled ~45°, then press back to full lockout.',
    ],
    formCues: ['Keep body straight from head to heels', 'Avoid shrugging shoulders toward ears'],
    primaryMuscles: 'Lower Pectoralis Major',
    secondaryMuscles: ['Anterior Deltoids', 'Triceps Brachii', 'Core'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '80° – 170°' }],
  }),

  decline_pushups: createVerifiedShort({
    key: 'decline_pushups',
    slug: 'decline_pushups',
    aliases: ['decline_pushups', 'decline-pushups'],
    name: 'Decline Push-ups',
    youtubeId: 'TJq0BIEX1Ig',
    videoTitle: 'How to Do Decline Push-Ups Correctly | Upper Chest Workout',
    creator: '@W.O',
    description: 'YouTube Shorts tutorial for decline push-ups with feet elevated, emphasizing upper-chest loading and tight plank alignment.',
    instructions: [
      'Elevate feet on a bench with hands planted directly beneath shoulders.',
      'Lower upper chest toward the floor under control and press back up without sagging hips.',
    ],
    formCues: ['Brace core to prevent lower-back sag', 'Keep elbows tucked ~45°'],
    primaryMuscles: 'Upper Pectoralis Major',
    secondaryMuscles: ['Anterior Deltoids', 'Triceps Brachii', 'Core'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '80° – 170°' }],
  }),

  diamond_pushups: createVerifiedShort({
    key: 'diamond_pushups',
    slug: 'diamond_pushups',
    aliases: ['diamond_pushups', 'diamond-pushups'],
    name: 'Diamond Push-ups',
    youtubeId: '-fTwCfbBMHc',
    videoTitle: 'How To Do Diamond Push-Ups | Correct Form',
    creator: 'Calixpert',
    description: 'YouTube Shorts form breakdown for diamond push-ups targeting triceps and inner chest with controlled elbow tracking.',
    instructions: [
      'Set hands close beneath chest forming a diamond with thumbs and index fingers.',
      'Lower chest toward hands with elbows tracking close to sides, then press to lockout.',
    ],
    formCues: ['Avoid flaring elbows wide', 'Maintain rigid plank alignment'],
    primaryMuscles: 'Triceps Brachii & Inner Chest',
    secondaryMuscles: ['Anterior Deltoids', 'Core'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '75° – 170°' }],
  }),

  pike_pushups: createVerifiedShort({
    key: 'pike_pushups',
    slug: 'pike_pushups',
    aliases: ['pike_pushups', 'pike-pushups'],
    name: 'Pike Push-ups',
    youtubeId: 'shEnAXgc9y4',
    videoTitle: 'How To Do Pike Push-Ups | Correct Form',
    creator: 'Calixpert',
    description: 'YouTube Shorts pike push-up guide covering inverted-V hip hinge and forward head-triangle path for shoulder strength.',
    instructions: [
      'Start in a high pike with hips piked high and hands shoulder-width apart.',
      'Bend elbows to lower head forward in front of hands, then press back up overhead.',
    ],
    formCues: ['Shift head forward into a tripod path', 'Keep hips high throughout'],
    primaryMuscles: 'Anterior Deltoids',
    secondaryMuscles: ['Triceps Brachii', 'Upper Pectorals'],
    targetAngles: [{ joint: 'Shoulder & Elbow Path', optimalRange: '80° – 170°' }],
  }),

  bulgarian_split_squats: createVerifiedShort({
    key: 'bulgarian_split_squats',
    slug: 'bulgarian_split_squats',
    aliases: ['bulgarian_split_squats', 'bulgarian-split-squats'],
    name: 'Bulgarian Split Squats',
    youtubeId: 'uBSoEWZu07k',
    videoTitle: 'Bulgarian Split Squat – Key Tips for Glute-Focused',
    creator: 'ArielYu_Fit',
    description: 'YouTube Shorts Bulgarian split squat tutorial covering stance distance, torso angle, and controlled single-leg depth.',
    instructions: [
      'Rest rear foot laces-down on a bench behind you and step front foot forward.',
      'Lower hips straight down until front thigh is parallel, then drive through front heel.',
    ],
    formCues: ['Keep front knee tracking over toes', 'Control balance on the descent'],
    primaryMuscles: 'Quadriceps & Gluteus Maximus',
    secondaryMuscles: ['Hamstrings', 'Core'],
    targetAngles: [{ joint: 'Lead Knee Flexion', optimalRange: '80° – 100°' }],
  }),

  pistol_squat_progression: createVerifiedShort({
    key: 'pistol_squat_progression',
    slug: 'pistol_squat_progression',
    aliases: ['pistol_squat_progression', 'pistol-squat-progression'],
    name: 'Single-Leg Pistol Squat',
    youtubeId: 'RcrEwiTbWhM',
    videoTitle: 'How To Master the Pistol Squat (Step-by-Step Form Tutorial for Beginners)',
    creator: 'Live Lean TV',
    description: 'YouTube Shorts step-by-step pistol squat tutorial covering counterbalance, ankle mobility, and controlled single-leg depth.',
    instructions: [
      'Balance on one leg with the non-working leg extended forward off the floor.',
      'Sit hips back and down under control while keeping heel planted, then drive up.',
    ],
    formCues: ['Keep standing heel flat', 'Use arms forward for counterbalance'],
    primaryMuscles: 'Quadriceps',
    secondaryMuscles: ['Gluteus Maximus', 'Core', 'Ankle Stabilizers'],
    targetAngles: [{ joint: 'Standing Knee Flexion', optimalRange: '65° – 95°' }],
  }),

  sumo_dumbbell_squat: createVerifiedShort({
    key: 'sumo_dumbbell_squat',
    slug: 'sumo_dumbbell_squat',
    aliases: ['sumo_dumbbell_squat', 'sumo-dumbbell-squat'],
    name: 'Sumo Dumbbell Squat',
    youtubeId: 'bRCjBCtBGIo',
    videoTitle: 'The PERFECT Dumbbell Sumo Squat',
    creator: 'Andrew Kwong (DeltaBolic)',
    description: 'YouTube Shorts dumbbell sumo squat breakdown showing wide stance, toes-out alignment, and upright torso.',
    instructions: [
      'Take a wide stance with toes angled out ~45° and hold a dumbbell vertically between legs.',
      'Push knees out along toe line as you squat down, then drive through heels to stand.',
    ],
    formCues: ['Keep chest proud and torso upright', 'Push knees out over toes'],
    primaryMuscles: 'Glutes & Adductors',
    secondaryMuscles: ['Quadriceps', 'Core'],
    targetAngles: [{ joint: 'Knee Flexion', optimalRange: '85° – 105°' }],
  }),

  dumbbell_hammer_curls: createVerifiedShort({
    key: 'dumbbell_hammer_curls',
    slug: 'dumbbell_hammer_curls',
    aliases: ['dumbbell_hammer_curls', 'dumbbell-hammer-curls'],
    name: 'Dumbbell Hammer Curls',
    youtubeId: 'TLVBybblWHM',
    videoTitle: 'How to Do Hammer Curls | Dumbbell Biceps Exercise',
    creator: 'Fierce Mama Fitness Club',
    description: 'YouTube Shorts hammer curl guide demonstrating neutral-grip curl mechanics with pinned upper arms.',
    instructions: [
      'Hold dumbbells at sides with palms facing inward (neutral grip) and elbows pinned.',
      'Curl weights up toward shoulders without swinging torso, then lower slowly.',
    ],
    formCues: ['Keep elbows pinned to ribs', 'Avoid swinging torso'],
    primaryMuscles: 'Brachialis & Biceps Brachii',
    secondaryMuscles: ['Brachioradialis', 'Forearms'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '35° – 160°' }],
  }),

  incline_dumbbell_curls: createVerifiedShort({
    key: 'incline_dumbbell_curls',
    slug: 'incline_dumbbell_curls',
    aliases: ['incline_dumbbell_curls', 'incline-dumbbell-curls'],
    name: 'Incline Dumbbell Bicep Curls',
    youtubeId: 'uCUaRFlA9vE',
    videoTitle: 'How to Perform the PERFECT Incline Bicep Curl',
    creator: 'Andrew Kwong (DeltaBolic)',
    description: 'YouTube Shorts incline dumbbell curl tutorial highlighting upper-arm position behind torso for long-head biceps stretch.',
    instructions: [
      'Sit back on a 45° incline bench letting arms hang straight down behind your torso.',
      'Curl dumbbells up while keeping upper arms stationary, then lower to full stretch.',
    ],
    formCues: ['Do not let elbows drift forward', 'Control the full eccentric stretch'],
    primaryMuscles: 'Biceps Brachii Long Head',
    secondaryMuscles: ['Brachialis', 'Forearms'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '35° – 165°' }],
  }),

  concentration_curls: createVerifiedShort({
    key: 'concentration_curls',
    slug: 'concentration_curls',
    aliases: ['concentration_curls', 'concentration-curls'],
    name: 'Seated Concentration Curls',
    youtubeId: 'I_bKCYL2nL8',
    videoTitle: 'DO THIS on the Concentration Curl',
    creator: 'Andrew Kwong (DeltaBolic)',
    description: 'YouTube Shorts concentration curl technique guide focusing on bracing the upper arm and strict bicep isolation.',
    instructions: [
      'Sit on a bench, brace the back of your upper arm against your inner thigh.',
      'Curl the dumbbell toward your shoulder with supinated wrist and lower slowly.',
    ],
    formCues: ['Keep upper arm locked against thigh', 'Squeeze at peak contraction'],
    primaryMuscles: 'Biceps Brachii',
    secondaryMuscles: ['Brachialis', 'Forearms'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '35° – 160°' }],
  }),

  preacher_ez_bar_curls: createVerifiedShort({
    key: 'preacher_ez_bar_curls',
    slug: 'preacher_ez_bar_curls',
    aliases: ['preacher_ez_bar_curls', 'preacher-ez-bar-curls'],
    name: 'EZ-Bar Preacher Curls',
    youtubeId: 'iKgfqFkdeWY',
    videoTitle: 'How to Correctly Do Preacher Curls',
    creator: 'Gymreapers',
    description: 'YouTube Shorts preacher curl guide demonstrating pad setup, armpit contact, and controlled lower-range tension.',
    instructions: [
      'Seat upper arms flat on the preacher pad with armpits snug over the top edge.',
      'Curl the EZ-bar smoothly without lifting elbows off the pad, then lower under control.',
    ],
    formCues: ['Keep triceps flush against pad', 'Avoid snapping elbows at bottom'],
    primaryMuscles: 'Biceps Brachii Short Head',
    secondaryMuscles: ['Brachialis', 'Forearms'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '40° – 155°' }],
  }),

  cable_bicep_curls: createVerifiedShort({
    key: 'cable_bicep_curls',
    slug: 'cable_bicep_curls',
    aliases: ['cable_bicep_curls', 'cable-bicep-curls'],
    name: 'Straight-Bar Cable Curls',
    youtubeId: 'Hv9vkwHvFFU',
    videoTitle: 'Cable Bicep Curl LIKE THIS!',
    creator: 'Andrew Kwong (DeltaBolic)',
    description: 'YouTube Shorts cable bicep curl tips covering constant cable tension, pinned elbows, and smooth eccentric control.',
    instructions: [
      'Stand upright holding a low-pulley straight bar with underhand shoulder-width grip.',
      'Curl bar toward shoulders while keeping elbows locked at your sides, then lower slowly.',
    ],
    formCues: ['Maintain constant tension at bottom', 'Avoid leaning back to swing weight'],
    primaryMuscles: 'Biceps Brachii',
    secondaryMuscles: ['Brachialis', 'Forearms'],
    targetAngles: [{ joint: 'Elbow Flexion', optimalRange: '35° – 160°' }],
  }),
};

const UNAVAILABLE_CATALOG_EXERCISES: Array<[string, string, string]> = [
  ['incline_dumbbell_press', 'Incline Dumbbell Press', 'Upper Pectoralis Major'],
  ['dumbbell_chest_fly', 'Dumbbell Chest Fly', 'Pectoralis Major'],
  ['chest_dips', 'Parallel Bar Chest Dips', 'Lower Pectoralis Major'],
  ['cable_chest_crossover', 'Cable Chest Crossover', 'Pectoralis Major'],
  ['chin_ups', 'Supinated Chin-ups', 'Latissimus Dorsi & Biceps'],
  ['bent_over_barbell_row', 'Bent-Over Barbell Row', 'Mid-Back & Rhomboids'],
  ['one_arm_dumbbell_row', 'Single-Arm Dumbbell Row', 'Latissimus Dorsi'],
  ['seated_cable_row', 'Seated Cable Row', 'Rhomboids & Mid-Traps'],
  ['dumbbell_front_raise', 'Dumbbell Front Raises', 'Anterior Deltoids'],
  ['face_pulls', 'Rope Face Pulls', 'Rear Deltoids & External Rotators'],
  ['arnold_press', 'Arnold Dumbbell Press', 'All Three Deltoid Heads'],
  ['leg_press', '45-Degree Leg Press', 'Quadriceps'],
  ['standing_calf_raises', 'Standing Calf Raises', 'Gastrocnemius'],
  ['glute_bridges', 'Bodyweight Glute Bridges', 'Gluteus Maximus'],
  ['donkey_kicks', 'Quadruped Donkey Kicks', 'Gluteus Maximus'],
  ['cable_glute_kickbacks', 'Cable Glute Kickbacks', 'Gluteus Maximus'],
  ['single_leg_hip_thrust', 'Single-Leg Hip Thrust', 'Gluteus Maximus'],
  ['overhead_dumbbell_extension', 'Overhead Dumbbell Tricep Extension', 'Triceps Long Head'],
  ['skull_crushers', 'EZ-Bar Skull Crushers', 'Triceps Brachii'],
  ['bench_tricep_dips', 'Bench Tricep Dips', 'Triceps Brachii'],
  ['close_grip_bench_press', 'Close-Grip Barbell Bench Press', 'Triceps & Inner Chest'],
  ['dead_bug', 'Dead Bug Core Stability', 'Deep Core Stabilizers'],
  ['bicycle_crunches', 'Bicycle Crunches', 'Obliques & Rectus Abdominis'],
  ['russian_twists', 'Seated Russian Twists', 'Obliques'],
  ['hanging_leg_raises', 'Hanging Leg Raises', 'Lower Abdominals'],
  ['ab_wheel_rollout', 'Ab Wheel Rollouts', 'Rectus Abdominis'],
  ['side_plank', 'Side Plank Hold', 'Obliques & Quadratus Lumborum'],
  ['high_knees', 'High Knees Sprint', 'Cardiovascular & Hip Flexors'],
  ['jump_rope_skips', 'Jump Rope Conditioning', 'Calves & Cardiovascular'],
  ['box_jumps', 'Plyometric Box Jumps', 'Explosive Quads & Glutes'],
  ['skater_hops', 'Lateral Skater Hops', 'Glute Medius & Lateral Power'],
  ['sprint_intervals', 'Shuttle Sprint Intervals', 'Cardiovascular & Hamstrings'],
  ['shadow_boxing', 'Cardio Shadow Boxing', 'Cardiovascular & Shoulders'],
  ['burpees', 'Standard Burpees', 'Full Body Conditioning'],
  ['kettlebell_swings', 'Two-Handed Kettlebell Swings', 'Posterior Chain & Hips'],
  ['dumbbell_thrusters', 'Dumbbell Squat-to-Press Thrusters', 'Quads & Shoulders'],
  ['bear_crawl', 'Controlled Bear Crawl', 'Core & Shoulder Stability'],
  ['turkish_getup', 'Kettlebell Turkish Get-Up', 'Full Body Stability'],
  ['inchworm_walkouts', 'Inchworm Walkouts', 'Hamstrings & Core'],
  ['clean_and_press', 'Barbell Clean and Press', 'Full Body Power'],
];

const UNAVAILABLE_ENTRIES: Record<string, ExerciseVideoConfig> = {};
for (const [slug, name, muscles] of UNAVAILABLE_CATALOG_EXERCISES) {
  UNAVAILABLE_ENTRIES[slug] = createUnavailableVideo(slug, name, muscles);
}

/**
 * Centralized exercise demonstration video registry covering all 75 catalog exercises
 * (70 gym/conditioning + 5 yoga poses).
 */
export const EXERCISE_VIDEO_REGISTRY: Record<string, ExerciseVideoConfig> = {
  ...VERIFIED_SHORTS_ENTRIES,
  ...UNAVAILABLE_ENTRIES,
};

/**
 * Resolves an exercise video configuration using slug, alias, UUID, or name.
 */
export const getExerciseVideoConfig = (
  identifier: string,
  availableExercises?: { id: string; slug: string; name: string }[]
): ExerciseVideoConfig | null => {
  if (!identifier) return null;
  const clean = identifier.toLowerCase().trim();

  if (availableExercises && availableExercises.length > 0) {
    const matchedExercise = availableExercises.find(
      (e) => e.id === identifier || e.slug.toLowerCase() === clean
    );
    if (matchedExercise) {
      const fromSlug = findBySlugOrAlias(matchedExercise.slug);
      if (fromSlug) return fromSlug;
      const fromName = findByName(matchedExercise.name);
      if (fromName) return fromName;
    }
  }

  const directMatch = findBySlugOrAlias(clean);
  if (directMatch) return directMatch;

  return findByName(clean);
};

const findBySlugOrAlias = (query: string): ExerciseVideoConfig | null => {
  const normalized = query.toLowerCase().trim();
  for (const config of Object.values(EXERCISE_VIDEO_REGISTRY)) {
    if (config.key === normalized || config.slug === normalized || config.aliases.includes(normalized)) {
      return config;
    }
  }
  return null;
};

const findByName = (query: string): ExerciseVideoConfig | null => {
  const normalized = query.toLowerCase().trim();
  for (const config of Object.values(EXERCISE_VIDEO_REGISTRY)) {
    if (config.name.toLowerCase() === normalized || config.name.toLowerCase().includes(normalized)) {
      return config;
    }
  }
  return null;
};
