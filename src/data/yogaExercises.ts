import type { Exercise } from '../types/database';

export interface YogaPoseMetadata {
  sanskritName: string;
  description: string;
  benefits: string[];
  recommendedHoldDuration: string;
  modifications: string;
  training_category: 'Yoga';
  equipment: string[];
}

export const YOGA_EXERCISES: Exercise[] = [
  {
    id: 'yoga-tree-pose',
    slug: 'tree_pose',
    name: 'Tree Pose (Vrksasana)',
    category: 'yoga',
    primary_muscle_group: 'Quadriceps & Ankle Stabilizers',
    secondary_muscles: ['Gluteus Medius', 'Core & Abdominals', 'Calves', 'Hip Abductors'],
    difficulty_level: 'beginner',
    instructions:
      'Starting Position: Stand tall at the center of your mat in Mountain Pose (Tadasana) with feet hip-width apart, weight evenly distributed across all four corners of both feet, and shoulders relaxed down. Execution Steps: Shift your weight smoothly into your left foot, lift your right knee, and place the sole of your right foot against your left inner ankle, calf, or upper inner thigh (never directly on the knee joint). Press your foot and standing leg gently into each other, bring your palms together at heart center or reach overhead, and hold with steady gaze (drishti) before switching sides. Breathing: Inhale to lengthen your spine upward; exhale slowly to root your standing foot into the floor for 5–8 calm breaths per side. Common Mistakes: Resting the lifted foot directly on the side of the knee joint, letting the standing hip pop out to the side, or holding the breath while balancing. Safety: Use a wall or chair lightly for fingertip support if balance feels unsteady, and keep the lifted foot low on the ankle or calf if you have knee or hip sensitivity.',
    target_joint_angles: {
      training_category: 'Yoga',
      sanskrit_name: 'Vrksasana',
      description:
        'Foundational standing balance posture that builds single-leg stability, ankle proprioception, and calm mental focus.',
      benefits: [
        'Strengthens ankles, calves, quads, and hip stabilizers',
        'Improves balance, posture, and neuromuscular coordination',
        'Gently opens the hips while promoting mental clarity',
      ],
      recommended_hold_duration: '20–45 seconds per side (5–8 slow breaths)',
      modifications:
        'Place the lifted heel on the inner ankle with toes resting on the mat as a kickstand, or stand near a wall for light fingertip support.',
      equipment: ['yoga_mat'],
    },
    created_at: '2026-11-30T00:00:00.000Z',
  },
  {
    id: 'yoga-warrior-ii',
    slug: 'warrior_ii',
    name: 'Warrior II (Virabhadrasana II)',
    category: 'yoga',
    primary_muscle_group: 'Quadriceps & Glutes',
    secondary_muscles: ['Adductors', 'Deltoids', 'Core & Abdominals', 'Ankles'],
    difficulty_level: 'beginner',
    instructions:
      'Starting Position: Step your feet wide apart (about 3.5 to 4 feet) lengthwise on your mat. Turn your front foot straight toward the top of the mat and angle your back foot slightly inward at 15–30 degrees, aligning front heel with the back arch. Execution Steps: Bend your front knee directly over your front ankle until the front thigh approaches parallel to the floor, while keeping the back leg strong and straight. Square your torso toward the side edge of the mat, extend both arms out to shoulder height with palms facing down, and turn your gaze smoothly over your front fingertips. Breathing: Inhale as you lengthen through the crown of your head and fingertips; exhale to settle your hips deeper while keeping your shoulders relaxed away from your ears. Common Mistakes: Letting the front knee collapse inward past the big toe, leaning the torso forward over the front leg, or shrugging the shoulders toward the ears. Safety: Shorten your stance and reduce front-knee depth if you experience knee or groin strain, and keep the front knee stacked behind or directly above the ankle.',
    target_joint_angles: {
      training_category: 'Yoga',
      sanskrit_name: 'Virabhadrasana II',
      description:
        'Empowering standing lunge posture that builds lower-body endurance, hip mobility, and shoulder stamina.',
      benefits: [
        'Builds strength and endurance in quads, glutes, and hamstrings',
        'Opens hips, groin, and chest while improving shoulder stability',
        'Reinforces upright spinal alignment and full-body stamina',
      ],
      recommended_hold_duration: '30–60 seconds per side (5–8 steady breaths)',
      modifications:
        'Shorten the stance width, keep hands on hips to rest the shoulders, or practice seated on the edge of a sturdy chair for support.',
      equipment: ['yoga_mat'],
    },
    created_at: '2026-11-30T00:00:00.000Z',
  },
  {
    id: 'yoga-downward-facing-dog',
    slug: 'downward_facing_dog',
    name: 'Downward Facing Dog (Adho Mukha Svanasana)',
    category: 'yoga',
    primary_muscle_group: 'Hamstrings, Calves & Shoulders',
    secondary_muscles: ['Latissimus Dorsi', 'Triceps', 'Core & Abdominals', 'Upper Back'],
    difficulty_level: 'beginner',
    instructions:
      'Starting Position: Begin on all fours in Tabletop position with wrists stacked under shoulders, fingers spread wide, and knees under hips. Execution Steps: Tuck your toes, press firmly through the base of your palms and knuckles, and lift your hips up and back into an inverted V shape. Lengthen your spine by pressing your chest gently toward your thighs, keep a soft bend in your knees if your hamstrings are tight, and let your heels reach toward (not forced onto) the mat. Breathing: Inhale to broaden your upper back and lengthen from wrists to tailbone; exhale to soften your heels and relax your neck between your upper arms. Common Mistakes: Rounding the upper or lower back to force straight legs, locking the elbows, or dumping weight into the wrists instead of gripping through the whole hand. Safety: Bend the knees generously to prioritize a long neutral spine; avoid or modify with forearms on blocks/mat if you have wrist pain or high blood pressure.',
    target_joint_angles: {
      training_category: 'Yoga',
      sanskrit_name: 'Adho Mukha Svanasana',
      description:
        'Classic full-body inversion and posterior-chain stretch that lengthens the spine, hamstrings, and calves while strengthening the shoulders.',
      benefits: [
        'Decompresses and lengthens the spine and upper back',
        'Stretches hamstrings, calves, and Achilles tendons',
        'Builds upper-body and scapular endurance',
      ],
      recommended_hold_duration: '30–60 seconds (5–10 slow breaths)',
      modifications:
        'Bend knees generously, elevate hands onto yoga blocks or a wall (Half Downward Dog), or pedal heels alternately ("walk the dog").',
      equipment: ['yoga_mat'],
    },
    created_at: '2026-11-30T00:00:00.000Z',
  },
  {
    id: 'yoga-cobra-pose',
    slug: 'cobra_pose',
    name: 'Cobra Pose (Bhujangasana)',
    category: 'yoga',
    primary_muscle_group: 'Erector Spinae & Upper Back',
    secondary_muscles: ['Pectoralis Major', 'Anterior Deltoids', 'Triceps', 'Glutes'],
    difficulty_level: 'beginner',
    instructions:
      'Starting Position: Lie prone (face down) on your mat with legs extended hip-width apart, tops of the feet pressing flat into the floor, and palms placed lightly beneath your shoulders with elbows hugged close to your ribs. Execution Steps: Engage your legs and gently press your pubic bone into the mat. Using your upper-back muscles rather than pushing aggressively with your arms, peel your chest and head off the mat to a comfortable low-to-moderate arc, keeping shoulders drawn down and back away from your ears. Breathing: Inhale smoothly as you lift your chest and expand your ribcage; exhale to soften and maintain steady length along the lower back. Common Mistakes: Pressing straight up into locked arms and jamming the lower back, flaring elbows wide, or crunching the neck backward to look straight up. Safety: Keep the lift low (Baby Cobra) if you have lower-back sensitivity, avoid squeezing glutes too aggressively, and keep your gaze slightly forward on the mat.',
    target_joint_angles: {
      training_category: 'Yoga',
      sanskrit_name: 'Bhujangasana',
      description:
        'Gentle prone backbend that strengthens the spinal extensors and opens the chest and anterior shoulders.',
      benefits: [
        'Strengthens spinal erectors and upper-back posture muscles',
        'Counteracts prolonged sitting by opening chest and shoulders',
        'Improves thoracic extension and breathing capacity',
      ],
      recommended_hold_duration: '15–30 seconds (3–5 deep breaths, 2–3 rounds)',
      modifications:
        'Keep elbows bent low in Baby Cobra with minimal hand weight, or lower onto forearms into Sphinx Pose for gentler lumbar extension.',
      equipment: ['yoga_mat'],
    },
    created_at: '2026-11-30T00:00:00.000Z',
  },
  {
    id: 'yoga-childs-pose',
    slug: 'childs_pose',
    name: "Child's Pose (Balasana)",
    category: 'yoga',
    primary_muscle_group: 'Lower Back, Hips & Shoulders',
    secondary_muscles: ['Quadriceps', 'Ankles', 'Latissimus Dorsi'],
    difficulty_level: 'beginner',
    instructions:
      'Starting Position: Start on all fours on your mat with big toes touching and knees either together or widened comfortably toward the outer edges of the mat. Execution Steps: Exhale and sit your hips smoothly back toward your heels while folding your torso forward between or over your thighs. Rest your forehead gently on the mat (or on a folded blanket/block) and either extend your arms long overhead for a shoulder stretch or rest them alongside your body with palms facing up. Breathing: Take slow, deep diaphragmatic breaths into your back ribs, feeling the lower back expand on each inhale and soften on each exhale. Common Mistakes: Forcing the hips down onto the heels when knees feel tight, holding tension in the neck and shoulders, or lifting the forehead awkwardly off the floor. Safety: Place a folded towel behind the knees or a pillow/bolster under the torso and forehead if you have knee, ankle, or hip discomfort.',
    target_joint_angles: {
      training_category: 'Yoga',
      sanskrit_name: 'Balasana',
      description:
        'Restorative resting posture that gently releases lower-back tension, opens the hips, and calms the nervous system.',
      benefits: [
        'Gently stretches the lower back, hips, thighs, and ankles',
        'Reduces stress and encourages deep diaphragmatic breathing',
        'Provides a safe resting transition between intense poses or workouts',
      ],
      recommended_hold_duration: '45–90 seconds (8–12 slow breaths)',
      modifications:
        'Widen knees for torso space, place a folded blanket between calves and thighs to ease knee flexion, or rest forehead on a yoga block.',
      equipment: ['yoga_mat'],
    },
    created_at: '2026-11-30T00:00:00.000Z',
  },
];

export function mergeYogaExercises(existing: Exercise[]): Exercise[] {
  const seenSlugs = new Set(existing.map((e) => e.slug.toLowerCase()));
  const additions = YOGA_EXERCISES.filter((y) => !seenSlugs.has(y.slug.toLowerCase()));
  return [...existing, ...additions];
}

export function getYogaPoseMetadata(ex: Exercise): YogaPoseMetadata | null {
  if (ex.category !== 'yoga') return null;
  const raw = ex.target_joint_angles as Record<string, unknown> | null | undefined;
  if (!raw) return null;
  return {
    sanskritName: typeof raw.sanskrit_name === 'string' ? raw.sanskrit_name : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    benefits: Array.isArray(raw.benefits) ? raw.benefits.filter((b): b is string => typeof b === 'string') : [],
    recommendedHoldDuration:
      typeof raw.recommended_hold_duration === 'string' ? raw.recommended_hold_duration : '30–60 seconds',
    modifications: typeof raw.modifications === 'string' ? raw.modifications : '',
    training_category: 'Yoga',
    equipment: Array.isArray(raw.equipment) ? raw.equipment.filter((e): e is string => typeof e === 'string') : ['yoga_mat'],
  };
}
