-- ============================================================================
-- FITMOTION PHASE 7.2: SEED 5 AI-TRACKED YOGA POSES INTO public.exercises
-- Idempotent: ON CONFLICT (slug) DO NOTHING preserves any existing rows.
-- Does NOT alter tables, RLS policies, grants, or authentication.
-- ============================================================================

BEGIN;

INSERT INTO public.exercises (
  slug,
  name,
  category,
  primary_muscle_group,
  secondary_muscles,
  difficulty_level,
  instructions,
  target_joint_angles
)
VALUES
  (
    'tree_pose',
    'Tree Pose (Vrksasana)',
    'yoga',
    'Quadriceps & Ankle Stabilizers',
    ARRAY['Gluteus Medius', 'Core & Abdominals', 'Calves', 'Hip Abductors'],
    'beginner',
    'Starting Position: Stand tall at the center of your mat in Mountain Pose (Tadasana) with feet hip-width apart, weight evenly distributed across all four corners of both feet, and shoulders relaxed down. Execution Steps: Shift your weight smoothly into your left foot, lift your right knee, and place the sole of your right foot against your left inner ankle, calf, or upper inner thigh (never directly on the knee joint). Press your foot and standing leg gently into each other, bring your palms together at heart center or reach overhead, and hold with steady gaze (drishti) before switching sides. Breathing: Inhale to lengthen your spine upward; exhale slowly to root your standing foot into the floor for 5–8 calm breaths per side. Common Mistakes: Resting the lifted foot directly on the side of the knee joint, letting the standing hip pop out to the side, or holding the breath while balancing. Safety: Use a wall or chair lightly for fingertip support if balance feels unsteady, and keep the lifted foot low on the ankle or calf if you have knee or hip sensitivity.',
    '{
      "training_category": "Yoga",
      "sanskrit_name": "Vrksasana",
      "description": "Foundational standing balance posture that builds single-leg stability, ankle proprioception, and calm mental focus.",
      "benefits": [
        "Strengthens ankles, calves, quads, and hip stabilizers",
        "Improves balance, posture, and neuromuscular coordination",
        "Gently opens the hips while promoting mental clarity"
      ],
      "recommended_hold_duration": "20–45 seconds per side (5–8 slow breaths)",
      "modifications": "Place the lifted heel on the inner ankle with toes resting on the mat as a kickstand, or stand near a wall for light fingertip support.",
      "equipment": ["yoga_mat"]
    }'::JSONB
  ),
  (
    'warrior_ii',
    'Warrior II (Virabhadrasana II)',
    'yoga',
    'Quadriceps & Glutes',
    ARRAY['Adductors', 'Deltoids', 'Core & Abdominals', 'Ankles'],
    'beginner',
    'Starting Position: Step your feet wide apart (about 3.5 to 4 feet) lengthwise on your mat. Turn your front foot straight toward the top of the mat and angle your back foot slightly inward at 15–30 degrees, aligning front heel with the back arch. Execution Steps: Bend your front knee directly over your front ankle until the front thigh approaches parallel to the floor, while keeping the back leg strong and straight. Square your torso toward the side edge of the mat, extend both arms out to shoulder height with palms facing down, and turn your gaze smoothly over your front fingertips. Breathing: Inhale as you lengthen through the crown of your head and fingertips; exhale to settle your hips deeper while keeping your shoulders relaxed away from your ears. Common Mistakes: Letting the front knee collapse inward past the big toe, leaning the torso forward over the front leg, or shrugging the shoulders toward the ears. Safety: Shorten your stance and reduce front-knee depth if you experience knee or groin strain, and keep the front knee stacked behind or directly above the ankle.',
    '{
      "training_category": "Yoga",
      "sanskrit_name": "Virabhadrasana II",
      "description": "Empowering standing lunge posture that builds lower-body endurance, hip mobility, and shoulder stamina.",
      "benefits": [
        "Builds strength and endurance in quads, glutes, and hamstrings",
        "Opens hips, groin, and chest while improving shoulder stability",
        "Reinforces upright spinal alignment and full-body stamina"
      ],
      "recommended_hold_duration": "30–60 seconds per side (5–8 steady breaths)",
      "modifications": "Shorten the stance width, keep hands on hips to rest the shoulders, or practice seated on the edge of a sturdy chair for support.",
      "equipment": ["yoga_mat"]
    }'::JSONB
  ),
  (
    'downward_facing_dog',
    'Downward Facing Dog (Adho Mukha Svanasana)',
    'yoga',
    'Hamstrings, Calves & Shoulders',
    ARRAY['Latissimus Dorsi', 'Triceps', 'Core & Abdominals', 'Upper Back'],
    'beginner',
    'Starting Position: Begin on all fours in Tabletop position with wrists stacked under shoulders, fingers spread wide, and knees under hips. Execution Steps: Tuck your toes, press firmly through the base of your palms and knuckles, and lift your hips up and back into an inverted V shape. Lengthen your spine by pressing your chest gently toward your thighs, keep a soft bend in your knees if your hamstrings are tight, and let your heels reach toward (not forced onto) the mat. Breathing: Inhale to broaden your upper back and lengthen from wrists to tailbone; exhale to soften your heels and relax your neck between your upper arms. Common Mistakes: Rounding the upper or lower back to force straight legs, locking the elbows, or dumping weight into the wrists instead of gripping through the whole hand. Safety: Bend the knees generously to prioritize a long neutral spine; avoid or modify with forearms on blocks/mat if you have wrist pain or high blood pressure.',
    '{
      "training_category": "Yoga",
      "sanskrit_name": "Adho Mukha Svanasana",
      "description": "Classic full-body inversion and posterior-chain stretch that lengthens the spine, hamstrings, and calves while strengthening the shoulders.",
      "benefits": [
        "Decompresses and lengthens the spine and upper back",
        "Stretches hamstrings, calves, and Achilles tendons",
        "Builds upper-body and scapular endurance"
      ],
      "recommended_hold_duration": "30–60 seconds (5–10 slow breaths)",
      "modifications": "Bend knees generously, elevate hands onto yoga blocks or a wall (Half Downward Dog), or pedal heels alternately (\"walk the dog\").",
      "equipment": ["yoga_mat"]
    }'::JSONB
  ),
  (
    'cobra_pose',
    'Cobra Pose (Bhujangasana)',
    'yoga',
    'Erector Spinae & Upper Back',
    ARRAY['Pectoralis Major', 'Anterior Deltoids', 'Triceps', 'Glutes'],
    'beginner',
    'Starting Position: Lie prone (face down) on your mat with legs extended hip-width apart, tops of the feet pressing flat into the floor, and palms placed lightly beneath your shoulders with elbows hugged close to your ribs. Execution Steps: Engage your legs and gently press your pubic bone into the mat. Using your upper-back muscles rather than pushing aggressively with your arms, peel your chest and head off the mat to a comfortable low-to-moderate arc, keeping shoulders drawn down and back away from your ears. Breathing: Inhale smoothly as you lift your chest and expand your ribcage; exhale to soften and maintain steady length along the lower back. Common Mistakes: Pressing straight up into locked arms and jamming the lower back, flaring elbows wide, or crunching the neck backward to look straight up. Safety: Keep the lift low (Baby Cobra) if you have lower-back sensitivity, avoid squeezing glutes too aggressively, and keep your gaze slightly forward on the mat.',
    '{
      "training_category": "Yoga",
      "sanskrit_name": "Bhujangasana",
      "description": "Gentle prone backbend that strengthens the spinal extensors and opens the chest and anterior shoulders.",
      "benefits": [
        "Strengthens spinal erectors and upper-back posture muscles",
        "Counteracts prolonged sitting by opening chest and shoulders",
        "Improves thoracic extension and breathing capacity"
      ],
      "recommended_hold_duration": "15–30 seconds (3–5 deep breaths, 2–3 rounds)",
      "modifications": "Keep elbows bent low in Baby Cobra with minimal hand weight, or lower onto forearms into Sphinx Pose for gentler lumbar extension.",
      "equipment": ["yoga_mat"]
    }'::JSONB
  ),
  (
    'childs_pose',
    'Child''s Pose (Balasana)',
    'yoga',
    'Lower Back, Hips & Shoulders',
    ARRAY['Quadriceps', 'Ankles', 'Latissimus Dorsi'],
    'beginner',
    'Starting Position: Start on all fours on your mat with big toes touching and knees either together or widened comfortably toward the outer edges of the mat. Execution Steps: Exhale and sit your hips smoothly back toward your heels while folding your torso forward between or over your thighs. Rest your forehead gently on the mat (or on a folded blanket/block) and either extend your arms long overhead for a shoulder stretch or rest them alongside your body with palms facing up. Breathing: Take slow, deep diaphragmatic breaths into your back ribs, feeling the lower back expand on each inhale and soften on each exhale. Common Mistakes: Forcing the hips down onto the heels when knees feel tight, holding tension in the neck and shoulders, or lifting the forehead awkwardly off the floor. Safety: Place a folded towel behind the knees or a pillow/bolster under the torso and forehead if you have knee, ankle, or hip discomfort.',
    '{
      "training_category": "Yoga",
      "sanskrit_name": "Balasana",
      "description": "Restorative resting posture that gently releases lower-back tension, opens the hips, and calms the nervous system.",
      "benefits": [
        "Gently stretches the lower back, hips, thighs, and ankles",
        "Reduces stress and encourages deep diaphragmatic breathing",
        "Provides a safe resting transition between intense poses or workouts"
      ],
      "recommended_hold_duration": "45–90 seconds (8–12 slow breaths)",
      "modifications": "Widen knees for torso space, place a folded blanket between calves and thighs to ease knee flexion, or rest forehead on a yoga block.",
      "equipment": ["yoga_mat"]
    }'::JSONB
  )
ON CONFLICT (slug) DO NOTHING;

COMMIT;
