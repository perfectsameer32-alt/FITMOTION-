-- ============================================================================
-- FITMOTION: EXPAND EXERCISE CATALOG (67 New Exercises -> 70 Total)
-- Categories covered via primary_muscle_group & target_joint_angles.training_category:
--   Chest, Back, Shoulders, Legs, Glutes, Biceps, Triceps, Core, Cardio, Full Body
-- Schema compatibility:
--   - Uses ONLY existing columns in public.exercises
--   - Respects category CHECK ('strength', 'calisthenics', 'mobility', 'hiit', 'yoga')
--   - Respects difficulty_level CHECK ('beginner', 'intermediate', 'advanced')
--   - Idempotent: ON CONFLICT (slug) DO NOTHING preserves existing 3 exercises & logs
--   - Does NOT modify RLS, permissions, or workout history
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
  -- --------------------------------------------------------------------------
  -- 1. CHEST (7 new + existing pushups = 8)
  -- --------------------------------------------------------------------------
  (
    'barbell_bench_press',
    'Barbell Bench Press',
    'strength',
    'Pectoralis Major',
    ARRAY['Anterior Deltoids', 'Triceps Brachii'],
    'intermediate',
    'Starting Position: Lie flat on a bench with eyes under the bar, feet planted firmly, and shoulder blades retracted and depressed. Execution Steps: Unrack the bar with straight arms, lower it under control to mid-chest, pause briefly, and press back up to lockout. Breathing: Inhale on the descent, exhale forcefully as you press up. Common Mistakes: Flaring elbows to 90 degrees, bouncing the bar off the chest, or lifting hips off the bench. Safety: Use safety pins or a spotter when lifting heavy loads.',
    '{"training_category": "Chest", "equipment": ["barbell", "bench"]}'::JSONB
  ),
  (
    'incline_dumbbell_press',
    'Incline Dumbbell Press',
    'strength',
    'Upper Pectoralis Major',
    ARRAY['Anterior Deltoids', 'Triceps Brachii'],
    'intermediate',
    'Starting Position: Set an adjustable bench to 30-45 degrees, sit back with dumbbells resting at shoulder height and palms facing forward. Execution Steps: Press both dumbbells upward until arms are extended without locking out harshly, then lower slowly until weights reach upper chest level. Breathing: Inhale while lowering, exhale while pressing upward. Common Mistakes: Setting the bench angle too steep (shifting load to shoulders) or arching the lower back excessively. Safety: Kick dumbbells up using your knees and control the descent at the end of the set.',
    '{"training_category": "Chest", "equipment": ["dumbbells", "incline_bench"]}'::JSONB
  ),
  (
    'dumbbell_chest_fly',
    'Dumbbell Chest Fly',
    'strength',
    'Pectoralis Major',
    ARRAY['Anterior Deltoids', 'Biceps Brachii'],
    'beginner',
    'Starting Position: Lie flat on a bench holding light-to-moderate dumbbells directly above your chest with palms facing each other and a slight bend in the elbows. Execution Steps: Open your arms in a wide arc until you feel a controlled stretch across your chest, then squeeze your pectorals to bring the weights back together. Breathing: Inhale as arms open wide, exhale as you bring dumbbells together. Common Mistakes: Bending the elbows into a press or dropping the weights below shoulder depth. Safety: Keep a soft 15-degree elbow bend throughout to protect the shoulder capsule.',
    '{"training_category": "Chest", "equipment": ["dumbbells", "bench"]}'::JSONB
  ),
  (
    'incline_pushups',
    'Incline Push-ups',
    'calisthenics',
    'Pectoralis Major',
    ARRAY['Triceps Brachii', 'Anterior Deltoids', 'Core'],
    'beginner',
    'Starting Position: Place hands shoulder-width apart on a sturdy elevated surface (bench or box) with your body in a straight plank line. Execution Steps: Lower your chest toward the edge of the bench while keeping elbows tucked at 45 degrees, then press back to full arm extension. Breathing: Inhale on the descent, exhale on the press. Common Mistakes: Letting the hips sag or flaring elbows outward. Safety: Ensure the elevated surface cannot slide before placing weight on it.',
    '{"training_category": "Chest", "equipment": ["bodyweight", "bench"]}'::JSONB
  ),
  (
    'decline_pushups',
    'Decline Push-ups',
    'calisthenics',
    'Upper Pectoralis Major',
    ARRAY['Anterior Deltoids', 'Triceps Brachii', 'Core'],
    'intermediate',
    'Starting Position: Place your feet elevated on a bench or step and hands on the floor slightly wider than shoulder-width. Execution Steps: Brace your core, lower your chest smoothly toward the floor with elbows at 45 degrees, and press back up. Breathing: Inhale while lowering, exhale while pushing away from the floor. Common Mistakes: Dropping the head forward or losing lumbar neutrality. Safety: Keep wrists stacked directly beneath shoulders to minimize wrist strain.',
    '{"training_category": "Chest", "equipment": ["bodyweight", "bench"]}'::JSONB
  ),
  (
    'chest_dips',
    'Parallel Bar Chest Dips',
    'calisthenics',
    'Lower Pectoralis Major',
    ARRAY['Triceps Brachii', 'Anterior Deltoids'],
    'advanced',
    'Starting Position: Support yourself on parallel dip bars with straight arms and lean your torso forward roughly 20-30 degrees. Execution Steps: Lower your body slowly until your upper arms are parallel to the floor, then press back up to the starting position. Breathing: Inhale on the descent, exhale during the upward press. Common Mistakes: Shrugging shoulders toward ears or dropping too deep into shoulder hyperextension. Safety: Avoid this movement if you experience sharp anterior shoulder pain.',
    '{"training_category": "Chest", "equipment": ["dip_bars"]}'::JSONB
  ),
  (
    'cable_chest_crossover',
    'Cable Chest Crossover',
    'strength',
    'Pectoralis Major',
    ARRAY['Anterior Deltoids', 'Serratus Anterior'],
    'intermediate',
    'Starting Position: Stand centered between two high cable pulleys, grab the handles, step one foot forward for stability, and keep a slight bend in the elbows. Execution Steps: Pull the handles downward and inward in a sweeping arc until hands meet in front of your lower chest, then return slowly. Breathing: Exhale as you bring hands together, inhale on the return. Common Mistakes: Using body momentum or bending elbows too far. Safety: Choose a manageable weight that allows full scapular control.',
    '{"training_category": "Chest", "equipment": ["cable_machine"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 2. BACK (7 new)
  -- --------------------------------------------------------------------------
  (
    'pullups',
    'Standard Pull-ups',
    'calisthenics',
    'Latissimus Dorsi',
    ARRAY['Biceps Brachii', 'Rhomboids', 'Posterior Deltoids'],
    'intermediate',
    'Starting Position: Hang from a pull-up bar with an overhand grip slightly wider than shoulder-width and shoulders engaged away from your ears. Execution Steps: Pull your chest toward the bar by driving your elbows down and back until your chin clears the bar, then lower with control to full extension. Breathing: Exhale on the pull, inhale on the descent. Common Mistakes: Kipping with the legs or stopping short of full arm extension at the bottom. Safety: Avoid dropping abruptly into the bottom hang to protect the shoulder joint.',
    '{"training_category": "Back", "equipment": ["pullup_bar"]}'::JSONB
  ),
  (
    'chin_ups',
    'Supinated Chin-ups',
    'calisthenics',
    'Latissimus Dorsi',
    ARRAY['Biceps Brachii', 'Brachialis', 'Core'],
    'intermediate',
    'Starting Position: Grip a pull-up bar with palms facing toward you (supinated) at shoulder-width and legs crossed or straight beneath you. Execution Steps: Pull upward until your chin rises above the bar, squeezing your lats and biceps, then lower smoothly. Breathing: Exhale as you pull up, inhale as you lower. Common Mistakes: Rounding shoulders forward at the top or swinging the torso. Safety: Keep core braced to prevent excessive lower-back hyperextension.',
    '{"training_category": "Back", "equipment": ["pullup_bar"]}'::JSONB
  ),
  (
    'bent_over_barbell_row',
    'Bent-Over Barbell Row',
    'strength',
    'Latissimus Dorsi',
    ARRAY['Rhomboids', 'Trapezius', 'Biceps Brachii', 'Erector Spinae'],
    'intermediate',
    'Starting Position: Stand with feet hip-width apart holding a barbell, hinge at the hips until your torso is 35-45 degrees above horizontal with a flat back. Execution Steps: Row the barbell toward your lower ribcage by pulling elbows back, squeeze shoulder blades together, and lower under control. Breathing: Exhale during the pull, inhale as the bar lowers. Common Mistakes: Rounding the lumbar spine or jerking the torso upright. Safety: Stop immediately if lower-back rounding occurs under fatigue.',
    '{"training_category": "Back", "equipment": ["barbell"]}'::JSONB
  ),
  (
    'one_arm_dumbbell_row',
    'Single-Arm Dumbbell Row',
    'strength',
    'Latissimus Dorsi',
    ARRAY['Rhomboids', 'Posterior Deltoids', 'Biceps Brachii'],
    'beginner',
    'Starting Position: Place one knee and hand on a flat bench for support with a neutral spine, holding a dumbbell in the opposite hand hanging straight down. Execution Steps: Pull the dumbbell toward your hip pocket, keeping your elbow close to your torso, then lower smoothly. Breathing: Exhale as you row up, inhale on the descent. Common Mistakes: Rotating the torso excessively to heave the weight or shrugging the shoulder. Safety: Keep your neck neutral and gaze directed slightly ahead of the bench.',
    '{"training_category": "Back", "equipment": ["dumbbell", "bench"]}'::JSONB
  ),
  (
    'lat_pulldown',
    'Wide-Grip Lat Pulldown',
    'strength',
    'Latissimus Dorsi',
    ARRAY['Biceps Brachii', 'Rhomboids', 'Teres Major'],
    'beginner',
    'Starting Position: Sit at a lat pulldown station with thighs secured under the pads and grasp the bar wider than shoulder-width with an overhand grip. Execution Steps: Pull the bar down to your upper chest while driving elbows downward and keeping your chest lifted, then extend arms back up smoothly. Breathing: Exhale while pulling down, inhale while returning the bar. Common Mistakes: Leaning far backward or pulling the bar behind the neck. Safety: Keep the bar in front of your face to protect the cervical spine and shoulders.',
    '{"training_category": "Back", "equipment": ["cable_machine"]}'::JSONB
  ),
  (
    'seated_cable_row',
    'Seated Cable Row',
    'strength',
    'Rhomboids',
    ARRAY['Latissimus Dorsi', 'Trapezius', 'Biceps Brachii'],
    'beginner',
    'Starting Position: Sit on the cable row bench with feet braced on the platform, knees slightly bent, and torso upright holding the V-handle. Execution Steps: Pull the handle toward your abdomen while squeezing your shoulder blades together, pause, then extend forward with control. Breathing: Exhale on the row, inhale on the return. Common Mistakes: Swinging the torso back and forth or rounding the upper back. Safety: Maintain an upright lumbar curve throughout every rep.',
    '{"training_category": "Back", "equipment": ["cable_machine"]}'::JSONB
  ),
  (
    'barbell_deadlift',
    'Conventional Barbell Deadlift',
    'strength',
    'Erector Spinae',
    ARRAY['Glutes', 'Hamstrings', 'Latissimus Dorsi', 'Trapezius'],
    'advanced',
    'Starting Position: Stand with mid-foot under the barbell, grip just outside your shins, drop hips slightly, lift chest, and brace your core tightly. Execution Steps: Push the floor away with your legs while keeping the bar close to your body until standing tall with hips locked, then hinge hips back to lower the bar. Breathing: Take a deep diaphragmatic breath before lifting and exhale near lockout or after lowering. Common Mistakes: Rounding the lower back or letting the bar drift away from the shins. Safety: Use progressive loading and maintain a neutral spine at all times.',
    '{"training_category": "Back", "equipment": ["barbell"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 3. SHOULDERS (7 new)
  -- --------------------------------------------------------------------------
  (
    'overhead_barbell_press',
    'Standing Overhead Barbell Press',
    'strength',
    'Anterior Deltoids',
    ARRAY['Lateral Deltoids', 'Triceps Brachii', 'Core'],
    'intermediate',
    'Starting Position: Stand with feet shoulder-width apart, bar resting across upper chest/front delts, grip just outside shoulders, and glutes/core braced. Execution Steps: Press the bar straight overhead by moving your head slightly back as it passes, lock out above mid-foot, and lower under control. Breathing: Inhale and brace before pressing, exhale near the top. Common Mistakes: Hyperextending the lower back or pressing the bar forward instead of vertically. Safety: Keep ribs tucked down to protect the lumbar spine.',
    '{"training_category": "Shoulders", "equipment": ["barbell"]}'::JSONB
  ),
  (
    'seated_dumbbell_shoulder_press',
    'Seated Dumbbell Shoulder Press',
    'strength',
    'Anterior Deltoids',
    ARRAY['Lateral Deltoids', 'Triceps Brachii'],
    'beginner',
    'Starting Position: Sit upright on a supported bench with dumbbells held at ear level and elbows angled slightly forward (scapular plane). Execution Steps: Press the dumbbells upward until arms are nearly straight overhead without clanking weights, then lower slowly to ear level. Breathing: Exhale while pressing up, inhale while lowering. Common Mistakes: Flaring elbows straight out to the sides or arching the lower back off the pad. Safety: Use a weight you can control cleanly without shoulder pinching.',
    '{"training_category": "Shoulders", "equipment": ["dumbbells", "bench"]}'::JSONB
  ),
  (
    'dumbbell_lateral_raise',
    'Dumbbell Lateral Raises',
    'strength',
    'Lateral Deltoids',
    ARRAY['Upper Trapezius', 'Supraspinatus'],
    'beginner',
    'Starting Position: Stand tall holding light dumbbells at your sides with a slight elbow bend and neutral wrists. Execution Steps: Raise both arms out to the sides slightly in front of your torso plane until upper arms reach shoulder height, then lower slowly. Breathing: Exhale on the raise, inhale on the descent. Common Mistakes: Swinging the hips or shrugging the traps upward. Safety: Avoid lifting above shoulder height with internal rotation to prevent impingement.',
    '{"training_category": "Shoulders", "equipment": ["dumbbells"]}'::JSONB
  ),
  (
    'dumbbell_front_raise',
    'Dumbbell Front Raises',
    'strength',
    'Anterior Deltoids',
    ARRAY['Upper Pectoralis Major', 'Core'],
    'beginner',
    'Starting Position: Stand upright with feet hip-width apart holding dumbbells in front of your thighs with palms facing your legs. Execution Steps: Lift one or both dumbbells straight forward to shoulder height with controlled elbows, pause briefly, and lower smoothly. Breathing: Exhale while raising, inhale while lowering. Common Mistakes: Using lower-back momentum to swing the weights up. Safety: Use light-to-moderate loads to keep tension on the front deltoid.',
    '{"training_category": "Shoulders", "equipment": ["dumbbells"]}'::JSONB
  ),
  (
    'face_pulls',
    'Rope Face Pulls',
    'strength',
    'Posterior Deltoids',
    ARRAY['Rhomboids', 'Middle Trapezius', 'Rotator Cuff'],
    'beginner',
    'Starting Position: Set a cable pulley to upper-chest height with a rope attachment, grasp both ends with thumbs pointing back, and step back into a staggered stance. Execution Steps: Pull the rope toward your forehead while driving elbows high and externally rotating hands, squeeze upper back, then return smoothly. Breathing: Exhale as you pull toward your face, inhale on the return. Common Mistakes: Letting shoulders roll forward or leaning back excessively. Safety: Keep loads moderate to emphasize scapular and rotator cuff health.',
    '{"training_category": "Shoulders", "equipment": ["cable_machine"]}'::JSONB
  ),
  (
    'arnold_press',
    'Arnold Dumbbell Press',
    'strength',
    'Lateral Deltoids',
    ARRAY['Anterior Deltoids', 'Triceps Brachii'],
    'intermediate',
    'Starting Position: Sit upright holding dumbbells in front of your shoulders with palms facing toward you and elbows tucked in. Execution Steps: As you press overhead, smoothly rotate your palms outward so they face forward at lockout, then reverse the rotation on the descent. Breathing: Exhale while pressing and rotating up, inhale on the descent. Common Mistakes: Rushing the rotation or flaring elbows unevenly. Safety: Perform with smooth shoulder mobility and controlled tempo.',
    '{"training_category": "Shoulders", "equipment": ["dumbbells", "bench"]}'::JSONB
  ),
  (
    'pike_pushups',
    'Pike Push-ups',
    'calisthenics',
    'Anterior Deltoids',
    ARRAY['Triceps Brachii', 'Upper Pectoralis Major', 'Core'],
    'advanced',
    'Starting Position: Start in a downward-dog inverted V position with hips high, hands shoulder-width apart, and heels pressing toward the floor. Execution Steps: Bend elbows to lower the top of your head slightly forward of your hands, then press back up to full lockout. Breathing: Inhale on the descent, exhale on the press. Common Mistakes: Letting elbows flare wide or lowering straight between hands instead of forward. Safety: Build base pressing strength with standard push-ups before attempting.',
    '{"training_category": "Shoulders", "equipment": ["bodyweight"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 4. LEGS (7 new + existing squats = 8)
  -- --------------------------------------------------------------------------
  (
    'goblet_squats',
    'Dumbbell Goblet Squats',
    'strength',
    'Quadriceps',
    ARRAY['Glutes', 'Core', 'Adductors'],
    'beginner',
    'Starting Position: Stand with feet slightly wider than shoulder-width, holding one dumbbell vertically against your chest with both hands. Execution Steps: Sit hips back and down between your knees while keeping torso upright and elbows tucked inside knees at the bottom, then drive through mid-foot to stand. Breathing: Inhale at the top and descend, exhale as you stand up. Common Mistakes: Letting heels lift off the floor or rounding the lower back at depth. Safety: Keep the weight snug against your sternum to avoid straining your wrists.',
    '{"training_category": "Legs", "equipment": ["dumbbell"]}'::JSONB
  ),
  (
    'walking_lunges',
    'Dumbbell Walking Lunges',
    'strength',
    'Quadriceps',
    ARRAY['Glutes', 'Hamstrings', 'Calves'],
    'beginner',
    'Starting Position: Stand tall holding dumbbells at your sides with feet hip-width apart and core braced. Execution Steps: Step forward with one leg and lower until both knees form roughly 90-degree angles, push through the front heel to step the trailing foot forward into the next lunge. Breathing: Inhale as you lower into the lunge, exhale as you drive forward. Common Mistakes: Letting the front knee collapse inward or taking steps that are too narrow. Safety: Keep a clear walking path and maintain upright posture.',
    '{"training_category": "Legs", "equipment": ["dumbbells"]}'::JSONB
  ),
  (
    'bulgarian_split_squats',
    'Bulgarian Split Squats',
    'strength',
    'Quadriceps',
    ARRAY['Glutes', 'Hamstrings', 'Core'],
    'intermediate',
    'Starting Position: Stand two feet in front of a bench, place the top of your rear foot onto the bench behind you, and hold dumbbells or use bodyweight. Execution Steps: Lower your back knee straight down toward the floor while keeping your front shin near vertical, then drive through the front foot to rise. Breathing: Inhale on the descent, exhale on the drive up. Common Mistakes: Leaning excessively onto the back leg or letting the front knee cave inward. Safety: Start with bodyweight to dial in balance and stance length.',
    '{"training_category": "Legs", "equipment": ["bodyweight", "dumbbells", "bench"]}'::JSONB
  ),
  (
    'romanian_deadlift',
    'Barbell Romanian Deadlift',
    'strength',
    'Hamstrings',
    ARRAY['Glutes', 'Erector Spinae', 'Forearms'],
    'intermediate',
    'Starting Position: Stand holding a barbell at hip level with a slight 10-15 degree knee bend and shoulders pulled back. Execution Steps: Push your hips straight backward while sliding the bar down the front of your thighs until you feel a strong hamstring stretch below the knees, then drive hips forward to stand. Breathing: Inhale as you hinge back, exhale as you lock out hips. Common Mistakes: Squatting the knees forward or rounding the lower back to reach lower. Safety: Stop the descent as soon as hip motion stops to protect the lumbar spine.',
    '{"training_category": "Legs", "equipment": ["barbell"]}'::JSONB
  ),
  (
    'leg_press',
    '45-Degree Leg Press',
    'strength',
    'Quadriceps',
    ARRAY['Glutes', 'Hamstrings'],
    'beginner',
    'Starting Position: Sit firmly in the leg press seat with lower back and glutes pressed flat against the pad and feet shoulder-width apart on the sled. Execution Steps: Release the safety catches, lower the sled slowly until knees reach 90 degrees, and press back up without locking knees abruptly. Breathing: Inhale while lowering the sled, exhale while pressing away. Common Mistakes: Allowing the lower back and tailbone to curl off the pad at the bottom. Safety: Always re-engage the mechanical safety stops after completing your set.',
    '{"training_category": "Legs", "equipment": ["leg_press_machine"]}'::JSONB
  ),
  (
    'standing_calf_raises',
    'Standing Calf Raises',
    'strength',
    'Gastrocnemius',
    ARRAY['Soleus'],
    'beginner',
    'Starting Position: Stand with the balls of your feet on a raised step or block, heels hanging free, holding a wall or dumbbells for balance. Execution Steps: Lower heels slowly into a full stretch, pause for one second, then press up onto your tiptoes as high as possible. Breathing: Inhale on the stretch, exhale on the upward raise. Common Mistakes: Bouncing quickly through the bottom range without pausing. Safety: Keep knees nearly straight without locking them rigidly.',
    '{"training_category": "Legs", "equipment": ["bodyweight", "dumbbells"]}'::JSONB
  ),
  (
    'pistol_squat_progression',
    'Single-Leg Pistol Squat',
    'calisthenics',
    'Quadriceps',
    ARRAY['Glutes', 'Core', 'Hip Flexors'],
    'advanced',
    'Starting Position: Stand tall on one leg with the opposite leg extended straight out in front of you and arms reached forward for counterbalance. Execution Steps: Sit hips back and descend slowly on your standing leg as deep as ankle and hip mobility allow, then drive through the whole foot to stand. Breathing: Inhale on the descent, exhale on the ascent. Common Mistakes: Collapsing the knee inward or letting the heel pop off the floor. Safety: Use a box or TRX support until full single-leg control is developed.',
    '{"training_category": "Legs", "equipment": ["bodyweight"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 5. GLUTES (6 new)
  -- --------------------------------------------------------------------------
  (
    'glute_bridges',
    'Bodyweight Glute Bridges',
    'calisthenics',
    'Gluteus Maximus',
    ARRAY['Hamstrings', 'Core'],
    'beginner',
    'Starting Position: Lie on your back with knees bent, feet flat on the floor hip-width apart, and arms resting at your sides. Execution Steps: Drive through your heels and squeeze your glutes to lift your hips until knees, hips, and shoulders form a straight line, hold for one second, and lower slowly. Breathing: Exhale while lifting hips, inhale while lowering. Common Mistakes: Hyperextending the lower back at the top instead of tucking the pelvis. Safety: Keep ribs down and avoid pushing through your toes.',
    '{"training_category": "Glutes", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'barbell_hip_thrust',
    'Barbell Hip Thrust',
    'strength',
    'Gluteus Maximus',
    ARRAY['Hamstrings', 'Quadriceps', 'Core'],
    'intermediate',
    'Starting Position: Sit with upper back braced against a sturdy bench, a padded barbell resting across your hip crease, and feet planted flat so shins are vertical at the top. Execution Steps: Drive through heels to thrust hips upward until torso is parallel to the floor, squeeze glutes hard, and lower with control. Breathing: Exhale on the thrust up, inhale as hips lower. Common Mistakes: Looking up at the ceiling (arching the neck/back) or placing feet too far forward. Safety: Use a barbell pad to protect the hip bones.',
    '{"training_category": "Glutes", "equipment": ["barbell", "bench"]}'::JSONB
  ),
  (
    'donkey_kicks',
    'Quadruped Donkey Kicks',
    'calisthenics',
    'Gluteus Maximus',
    ARRAY['Hamstrings', 'Core'],
    'beginner',
    'Starting Position: Begin on all fours with wrists under shoulders, knees under hips, and spine neutral. Execution Steps: Keeping your right knee bent at 90 degrees, press your heel upward toward the ceiling by contracting your glute, then return slowly without touching the floor. Breathing: Exhale on the upward kick, inhale on the return. Common Mistakes: Arching the lower back to kick higher. Safety: Keep core engaged so all motion originates from the hip joint.',
    '{"training_category": "Glutes", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'cable_glute_kickbacks',
    'Cable Glute Kickbacks',
    'strength',
    'Gluteus Maximus',
    ARRAY['Hamstrings', 'Gluteus Medius'],
    'beginner',
    'Starting Position: Attach an ankle strap to a low cable pulley, face the machine holding the frame for balance, and lean slightly forward. Execution Steps: Sweep your strapped leg straight back by squeezing your glute until your hip is extended, pause briefly, and return with control. Breathing: Exhale during the kickback, inhale on the return. Common Mistakes: Swinging the torso or twisting the hips outward. Safety: Maintain a neutral lower back without over-arching.',
    '{"training_category": "Glutes", "equipment": ["cable_machine"]}'::JSONB
  ),
  (
    'sumo_dumbbell_squat',
    'Sumo Dumbbell Squat',
    'strength',
    'Glutes',
    ARRAY['Adductors', 'Quadriceps', 'Core'],
    'intermediate',
    'Starting Position: Stand with a wide stance, toes turned out 30-45 degrees, holding a heavy dumbbell vertically between your legs with straight arms. Execution Steps: Push knees outward in line with toes as you squat straight down until thighs are parallel to the floor, then drive up through heels. Breathing: Inhale on the descent, exhale as you stand. Common Mistakes: Letting knees collapse inward or rounding shoulders forward. Safety: Keep chest proud and avoid bouncing at the bottom.',
    '{"training_category": "Glutes", "equipment": ["dumbbell"]}'::JSONB
  ),
  (
    'single_leg_hip_thrust',
    'Single-Leg Hip Thrust',
    'calisthenics',
    'Gluteus Maximus',
    ARRAY['Hamstrings', 'Core', 'Gluteus Medius'],
    'advanced',
    'Starting Position: Rest your upper back on a bench with one foot planted firmly on the floor and the opposite knee raised toward your chest. Execution Steps: Drive through your planted heel to lift your hips level with the bench, hold briefly, and lower smoothly without letting hips twist. Breathing: Exhale on the drive up, inhale on the descent. Common Mistakes: Allowing the pelvis to drop to one side. Safety: Master bilateral glute bridges and hip thrusts before progressing.',
    '{"training_category": "Glutes", "equipment": ["bodyweight", "bench"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 6. BICEPS (5 new + existing bicep_curls = 6)
  -- --------------------------------------------------------------------------
  (
    'dumbbell_hammer_curls',
    'Dumbbell Hammer Curls',
    'strength',
    'Brachialis',
    ARRAY['Biceps Brachii', 'Brachioradialis'],
    'beginner',
    'Starting Position: Stand upright holding dumbbells at your sides with a neutral grip (palms facing your thighs) and elbows pinned near your ribs. Execution Steps: Curl the weights upward while maintaining neutral palms until forearms are near vertical, then lower slowly for 2 seconds. Breathing: Exhale as you curl up, inhale as you lower. Common Mistakes: Swinging elbows forward or rocking the torso. Safety: Keep wrists neutral and avoid shrugging shoulders.',
    '{"training_category": "Biceps", "equipment": ["dumbbells"]}'::JSONB
  ),
  (
    'incline_dumbbell_curls',
    'Incline Dumbbell Bicep Curls',
    'strength',
    'Biceps Brachii',
    ARRAY['Brachialis', 'Forearms'],
    'intermediate',
    'Starting Position: Sit back on an incline bench set to 45-60 degrees with dumbbells hanging straight down behind your torso and palms forward. Execution Steps: Keep upper arms perpendicular to the floor as you curl both dumbbells up toward your shoulders, then lower to full stretch. Breathing: Exhale on the curl, inhale on the descent. Common Mistakes: Pulling elbows forward as the biceps fatigue. Safety: Avoid hyperextending the elbows violently at the bottom.',
    '{"training_category": "Biceps", "equipment": ["dumbbells", "incline_bench"]}'::JSONB
  ),
  (
    'concentration_curls',
    'Seated Concentration Curls',
    'strength',
    'Biceps Brachii',
    ARRAY['Brachialis'],
    'beginner',
    'Starting Position: Sit on the edge of a bench with legs wide, lean slightly forward, brace the back of your working upper arm against your inner thigh holding a dumbbell. Execution Steps: Curl the dumbbell smoothly toward your shoulder without moving your upper arm, squeeze at the top, and lower slowly. Breathing: Exhale on the curl, inhale on the descent. Common Mistakes: Lifting the elbow off the thigh or jerking the shoulder. Safety: Control the eccentric phase to prevent elbow tendon strain.',
    '{"training_category": "Biceps", "equipment": ["dumbbell", "bench"]}'::JSONB
  ),
  (
    'preacher_ez_bar_curls',
    'EZ-Bar Preacher Curls',
    'strength',
    'Biceps Brachii',
    ARRAY['Brachialis', 'Forearm Flexors'],
    'intermediate',
    'Starting Position: Sit at a preacher bench with armpits resting comfortably over the top pad and upper arms flat against the angled cushion holding an EZ-bar. Execution Steps: Curl the bar upward until forearms are vertical without lifting elbows off the pad, then lower smoothly under control. Breathing: Exhale on the upward curl, inhale on the descent. Common Mistakes: Dropping rapidly into full lockout at the bottom. Safety: Stop just shy of hyperextension at the bottom to protect the distal bicep tendon.',
    '{"training_category": "Biceps", "equipment": ["ez_bar", "preacher_bench"]}'::JSONB
  ),
  (
    'cable_bicep_curls',
    'Straight-Bar Cable Curls',
    'strength',
    'Biceps Brachii',
    ARRAY['Brachialis', 'Forearms'],
    'beginner',
    'Starting Position: Stand facing a low cable pulley holding a straight bar with an underhand shoulder-width grip and elbows tucked at your sides. Execution Steps: Curl the bar smoothly toward your shoulders keeping constant tension on the biceps, then lower under control. Breathing: Exhale on the curl, inhale on the descent. Common Mistakes: Leaning back to pull the cable or letting elbows drift forward. Safety: Step close enough to maintain upright posture.',
    '{"training_category": "Biceps", "equipment": ["cable_machine"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 7. TRICEPS (6 new)
  -- --------------------------------------------------------------------------
  (
    'tricep_rope_pushdowns',
    'Cable Tricep Rope Pushdowns',
    'strength',
    'Triceps Brachii',
    ARRAY['Anconeus'],
    'beginner',
    'Starting Position: Stand facing a high pulley with a rope attachment, hinge slightly forward, and pin your elbows tightly to your ribs. Execution Steps: Extend your elbows downward and gently pull the rope ends apart at the bottom for full contraction, then return slowly to 90 degrees. Breathing: Exhale on the pushdown, inhale on the return. Common Mistakes: Letting elbows flare forward or using body weight to push the stack down. Safety: Keep wrists neutral and shoulders relaxed down.',
    '{"training_category": "Triceps", "equipment": ["cable_machine"]}'::JSONB
  ),
  (
    'overhead_dumbbell_extension',
    'Overhead Dumbbell Tricep Extension',
    'strength',
    'Triceps Brachii',
    ARRAY['Core', 'Anterior Deltoids'],
    'beginner',
    'Starting Position: Sit or stand tall holding one dumbbell overhead with both hands cupped under the top plate and elbows pointing forward/upward. Execution Steps: Lower the dumbbell slowly behind your head by flexing only at the elbows, then extend straight back overhead. Breathing: Inhale on the descent, exhale on the extension. Common Mistakes: Flaring elbows wide or arching the lower back. Safety: Use a weight you can control smoothly behind your head.',
    '{"training_category": "Triceps", "equipment": ["dumbbell"]}'::JSONB
  ),
  (
    'skull_crushers',
    'EZ-Bar Skull Crushers',
    'strength',
    'Triceps Brachii',
    ARRAY['Anterior Deltoids', 'Forearms'],
    'intermediate',
    'Starting Position: Lie flat on a bench holding an EZ-bar directly over your chest/forehead with arms straight and upper arms angled slightly back. Execution Steps: Bend elbows to lower the bar smoothly toward just behind your forehead, then extend triceps back to the start. Breathing: Inhale while lowering, exhale while pressing up. Common Mistakes: Flaring elbows out to the sides or moving upper arms back and forth. Safety: Keep loads controlled and use a spotter when pushing close to failure.',
    '{"training_category": "Triceps", "equipment": ["ez_bar", "bench"]}'::JSONB
  ),
  (
    'bench_tricep_dips',
    'Bench Tricep Dips',
    'calisthenics',
    'Triceps Brachii',
    ARRAY['Anterior Deltoids', 'Pectoralis Major'],
    'beginner',
    'Starting Position: Place your hands shoulder-width apart on the edge of a bench behind you with legs extended forward and hips hovering just off the bench. Execution Steps: Lower your hips straight down until elbows reach 90 degrees, then press through your palms to extend back up. Breathing: Inhale on the descent, exhale on the press. Common Mistakes: Drifting hips far forward from the bench or shrugging shoulders up. Safety: Stop at 90 degrees of elbow flexion to avoid anterior shoulder strain.',
    '{"training_category": "Triceps", "equipment": ["bodyweight", "bench"]}'::JSONB
  ),
  (
    'close_grip_bench_press',
    'Close-Grip Barbell Bench Press',
    'strength',
    'Triceps Brachii',
    ARRAY['Pectoralis Major', 'Anterior Deltoids'],
    'intermediate',
    'Starting Position: Lie on a flat bench and grip the barbell at shoulder-width (hands closer than a standard bench press) with shoulder blades retracted. Execution Steps: Lower the bar smoothly to your lower chest while keeping elbows tucked close to your torso, then press strongly to lockout. Breathing: Inhale on the descent, exhale on the press. Common Mistakes: Gripping hands too narrow (causing wrist pain) or flaring elbows wide. Safety: Use a shoulder-width grip and safety catches.',
    '{"training_category": "Triceps", "equipment": ["barbell", "bench"]}'::JSONB
  ),
  (
    'diamond_pushups',
    'Diamond Push-ups',
    'calisthenics',
    'Triceps Brachii',
    ARRAY['Pectoralis Major', 'Anterior Deltoids', 'Core'],
    'advanced',
    'Starting Position: Assume a high plank position with your thumbs and index fingers touching beneath your sternum to form a diamond shape. Execution Steps: Keep your body rigid as you lower your chest toward your hands with elbows tracking backward, then press back up to full lockout. Breathing: Inhale on the descent, exhale on the press. Common Mistakes: Sagging hips or letting elbows flare completely outward. Safety: Widen hands slightly if wrist discomfort occurs.',
    '{"training_category": "Triceps", "equipment": ["bodyweight"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 8. CORE (8 new)
  -- --------------------------------------------------------------------------
  (
    'forearm_plank',
    'Forearm Plank Hold',
    'calisthenics',
    'Rectus Abdominis',
    ARRAY['Transverse Abdominis', 'Glutes', 'Shoulders'],
    'beginner',
    'Starting Position: Rest on your forearms with elbows directly beneath shoulders and toes planted hip-width apart. Execution Steps: Squeeze glutes, brace your abdomen, and hold a completely straight line from head to heels for the target duration. Breathing: Breathe steadily and rhythmically through your nose and mouth without holding your breath. Common Mistakes: Letting hips sag toward the floor or hiking hips too high. Safety: End the set as soon as lower-back arching begins.',
    '{"training_category": "Core", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'dead_bug',
    'Dead Bug Core Stability',
    'mobility',
    'Transverse Abdominis',
    ARRAY['Rectus Abdominis', 'Hip Flexors'],
    'beginner',
    'Starting Position: Lie flat on your back with arms reaching straight toward the ceiling and knees bent at 90 degrees over your hips, lower back pressed flat into the mat. Execution Steps: Slowly extend your right arm overhead and left leg straight out just above the floor, return, and alternate sides. Breathing: Exhale fully as you extend arm and leg, inhale as you return. Common Mistakes: Allowing the lower back to arch off the floor. Safety: Only lower the leg as far as you can keep your lumbar spine pinned flat.',
    '{"training_category": "Core", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'bicycle_crunches',
    'Bicycle Crunches',
    'calisthenics',
    'Obliques',
    ARRAY['Rectus Abdominis', 'Hip Flexors'],
    'beginner',
    'Starting Position: Lie on your back with fingertips lightly behind your ears, knees lifted in tabletop, and shoulders slightly off the mat. Execution Steps: Rotate your torso to bring your right elbow toward your left knee while extending the right leg straight, then alternate smoothly. Breathing: Exhale on each rotation, inhale briefly between sides. Common Mistakes: Pulling on the neck with your hands or rushing reps with momentum. Safety: Lead the twist from your ribcage rather than your elbows.',
    '{"training_category": "Core", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'russian_twists',
    'Seated Russian Twists',
    'calisthenics',
    'Obliques',
    ARRAY['Rectus Abdominis', 'Hip Flexors'],
    'intermediate',
    'Starting Position: Sit on the floor with knees bent, lean your torso back 45 degrees with a tall spine, and clasp hands or hold a light weight in front of your chest. Execution Steps: Rotate your ribcage from side to side under control, tapping near your hip on each side. Breathing: Exhale on each twist, inhale as you pass center. Common Mistakes: Rounding the lower back or only moving your arms instead of rotating your torso. Safety: Keep heels on the floor if lower-back tension builds.',
    '{"training_category": "Core", "equipment": ["bodyweight", "dumbbell"]}'::JSONB
  ),
  (
    'hanging_leg_raises',
    'Hanging Leg Raises',
    'calisthenics',
    'Lower Rectus Abdominis',
    ARRAY['Hip Flexors', 'Obliques', 'Forearms'],
    'advanced',
    'Starting Position: Hang cleanly from a pull-up bar with straight arms and engaged shoulders. Execution Steps: Curl your pelvis upward and raise straight legs until toes approach bar height (or at least 90 degrees), then lower slowly without swinging. Breathing: Exhale while curling legs up, inhale while lowering. Common Mistakes: Swinging body momentum or lifting legs without tilting the pelvis. Safety: Bend knees slightly if hamstring tightness limits range.',
    '{"training_category": "Core", "equipment": ["pullup_bar"]}'::JSONB
  ),
  (
    'ab_wheel_rollout',
    'Ab Wheel Rollouts',
    'calisthenics',
    'Rectus Abdominis',
    ARRAY['Transverse Abdominis', 'Latissimus Dorsi', 'Shoulders'],
    'advanced',
    'Starting Position: Kneel on a padded mat gripping the ab wheel handles directly beneath your shoulders with glutes squeezed and ribs tucked. Execution Steps: Roll the wheel slowly forward while maintaining a posterior pelvic tilt until your torso nears parallel to the floor, then pull back using your abs. Breathing: Inhale as you roll out, exhale as you pull back. Common Mistakes: Letting the lower back sag into hyperextension at peak reach. Safety: Limit rollout distance until core strength supports full extension.',
    '{"training_category": "Core", "equipment": ["ab_wheel"]}'::JSONB
  ),
  (
    'side_plank',
    'Side Plank Hold',
    'calisthenics',
    'Obliques',
    ARRAY['Gluteus Medius', 'Transverse Abdominis', 'Shoulders'],
    'beginner',
    'Starting Position: Lie on your side with your bottom forearm planted perpendicular to your body and elbow stacked directly beneath your shoulder. Execution Steps: Lift your hips off the floor so your body forms a straight diagonal line from head to ankles and hold. Breathing: Maintain slow, controlled breathing throughout the hold. Common Mistakes: Letting hips drop toward the floor or rolling chest forward. Safety: Bend the bottom knee for support if shoulder fatigue develops.',
    '{"training_category": "Core", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'mountain_climbers',
    'Mountain Climbers',
    'hiit',
    'Core',
    ARRAY['Hip Flexors', 'Shoulders', 'Quadriceps'],
    'intermediate',
    'Starting Position: Start in a strong high plank position with wrists under shoulders and body straight. Execution Steps: Rapidly alternate driving one knee toward your chest while keeping hips level and shoulders stacked over hands. Breathing: Keep breathing quick and steady throughout the interval. Common Mistakes: Bouncing hips upward or letting shoulders drift behind the wrists. Safety: Slow the cadence if lower-back control slips.',
    '{"training_category": "Core", "equipment": ["bodyweight"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 9. CARDIO (7 new)
  -- --------------------------------------------------------------------------
  (
    'jumping_jacks',
    'Jumping Jacks',
    'hiit',
    'Cardiovascular System',
    ARRAY['Calves', 'Shoulders', 'Hip Abductors'],
    'beginner',
    'Starting Position: Stand tall with feet together and arms resting at your sides. Execution Steps: Jump feet out wide while sweeping arms overhead, then jump feet back together as arms return to your sides in a smooth rhythm. Breathing: Inhale and exhale rhythmically every 1-2 repetitions. Common Mistakes: Landing heavily on flat feet or locking knees rigidly. Safety: Land softly on the balls of your feet to cushion joint impact.',
    '{"training_category": "Cardio", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'high_knees',
    'High Knees Sprint',
    'hiit',
    'Cardiovascular System',
    ARRAY['Hip Flexors', 'Calves', 'Core'],
    'beginner',
    'Starting Position: Stand upright with feet hip-width apart and elbows bent at 90 degrees. Execution Steps: Run in place while driving knees rapidly up to hip height and pumping your arms in sync. Breathing: Maintain steady rhythmic breathing during the work interval. Common Mistakes: Leaning backward excessively or landing heavily on heels. Safety: Stay light on the forefoot and use supportive footwear.',
    '{"training_category": "Cardio", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'jump_rope_skips',
    'Jump Rope Conditioning',
    'hiit',
    'Cardiovascular System',
    ARRAY['Calves', 'Forearms', 'Shoulders'],
    'intermediate',
    'Starting Position: Stand tall holding jump rope handles lightly with elbows tucked near your ribs and wrists at hip height. Execution Steps: Turn the rope using compact wrist rotations and clear the rope with low 1-2 inch hops on the balls of your feet. Breathing: Breathe steadily through your nose and mouth. Common Mistakes: Jumping too high or swinging entire arms from the shoulders. Safety: Jump on a shock-absorbing mat or wood floor to reduce shin stress.',
    '{"training_category": "Cardio", "equipment": ["jump_rope"]}'::JSONB
  ),
  (
    'box_jumps',
    'Plyometric Box Jumps',
    'hiit',
    'Quadriceps',
    ARRAY['Glutes', 'Calves', 'Cardiovascular System'],
    'intermediate',
    'Starting Position: Stand an arm-length away from a sturdy plyometric box with feet shoulder-width apart. Execution Steps: Swing arms back into a quarter-squat, explode upward onto the box landing softly with both feet flat and knees tracking toes, stand tall, then step down one foot at a time. Breathing: Exhale sharply on the jump, inhale after stepping down. Common Mistakes: Jumping down backward off the box or landing with knees caving inward. Safety: Always step down rather than rebounding off high boxes.',
    '{"training_category": "Cardio", "equipment": ["plyo_box"]}'::JSONB
  ),
  (
    'skater_hops',
    'Lateral Skater Hops',
    'hiit',
    'Gluteus Medius',
    ARRAY['Quadriceps', 'Calves', 'Cardiovascular System'],
    'intermediate',
    'Starting Position: Stand on your right leg with a slight knee bend and torso hinged slightly forward. Execution Steps: Bound laterally onto your left leg while sweeping your right leg behind you, stabilize briefly, and bound back to the right. Breathing: Exhale with each lateral push-off. Common Mistakes: Landing with a locked knee or letting the torso collapse forward. Safety: Master controlled single-leg landings before increasing speed.',
    '{"training_category": "Cardio", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'sprint_intervals',
    'Shuttle Sprint Intervals',
    'hiit',
    'Cardiovascular System',
    ARRAY['Hamstrings', 'Quadriceps', 'Glutes', 'Calves'],
    'advanced',
    'Starting Position: Set two markers 10-20 meters apart and assume an athletic two-point sprint stance at the start line. Execution Steps: Accelerate forcefully to the far marker, decelerate smoothly by lowering hips, touch and sprint back for the interval. Breathing: Drive powerful breaths matched to stride rhythm. Common Mistakes: Cutting sharply with upright stiff knees. Safety: Complete a thorough dynamic warm-up before high-speed sprinting.',
    '{"training_category": "Cardio", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'shadow_boxing',
    'Cardio Shadow Boxing',
    'hiit',
    'Cardiovascular System',
    ARRAY['Shoulders', 'Core', 'Back'],
    'beginner',
    'Starting Position: Stand in an athletic staggered boxing stance with hands guarding your chin and elbows tucked. Execution Steps: Throw crisp jab-cross-hook combinations while pivoting your hips and feet, keeping light footwork throughout the round. Breathing: Exhale sharply with each punch. Common Mistakes: Snapping elbows into hyperextension or dropping your guard. Safety: Keep punches controlled without over-extending the elbow joint.',
    '{"training_category": "Cardio", "equipment": ["bodyweight"]}'::JSONB
  ),

  -- --------------------------------------------------------------------------
  -- 10. FULL BODY (7 new)
  -- --------------------------------------------------------------------------
  (
    'burpees',
    'Standard Burpees',
    'hiit',
    'Full Body',
    ARRAY['Chest', 'Quadriceps', 'Core', 'Shoulders'],
    'intermediate',
    'Starting Position: Stand with feet shoulder-width apart and arms at your sides. Execution Steps: Squat down to place hands on the floor, jump feet back into a high plank, perform a controlled push-up or chest touch, jump feet back to hands, and explode upward into a vertical jump. Breathing: Exhale on the jump and push-up, inhale during transitions. Common Mistakes: Letting the lower back sag in the plank phase. Safety: Step feet back one at a time to scale impact when needed.',
    '{"training_category": "Full Body", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'kettlebell_swings',
    'Two-Handed Kettlebell Swings',
    'strength',
    'Posterior Chain',
    ARRAY['Glutes', 'Hamstrings', 'Core', 'Shoulders'],
    'intermediate',
    'Starting Position: Stand behind a kettlebell with feet wider than shoulder-width, hinge at the hips to grip the handle with both hands, and pack your lats. Execution Steps: Hike the kettlebell between your upper thighs, then snap hips forward explosively to float the bell to chest height while arms stay relaxed, letting it swing back into the hinge. Breathing: Inhale on the backswing, exhale forcefully at hip snap. Common Mistakes: Squatting the movement or lifting the bell with your shoulders. Safety: Keep your spine neutral and never round the lower back.',
    '{"training_category": "Full Body", "equipment": ["kettlebell"]}'::JSONB
  ),
  (
    'dumbbell_thrusters',
    'Dumbbell Squat-to-Press Thrusters',
    'strength',
    'Full Body',
    ARRAY['Quadriceps', 'Glutes', 'Shoulders', 'Triceps', 'Core'],
    'intermediate',
    'Starting Position: Stand with feet shoulder-width apart holding dumbbells racked on your shoulders with elbows slightly forward. Execution Steps: Descend into a full squat, then drive upward explosively using leg momentum to press both dumbbells straight overhead, returning weights to shoulders as you descend into the next rep. Breathing: Inhale on the squat descent, exhale forcefully on the overhead press. Common Mistakes: Pressing before hips and legs finish extending. Safety: Brace your core tightly so the lumbar spine does not arch overhead.',
    '{"training_category": "Full Body", "equipment": ["dumbbells"]}'::JSONB
  ),
  (
    'bear_crawl',
    'Controlled Bear Crawl',
    'mobility',
    'Full Body',
    ARRAY['Core', 'Shoulders', 'Quadriceps'],
    'beginner',
    'Starting Position: Begin on all fours with hands under shoulders, knees under hips, and shins hovering 1-2 inches off the floor. Execution Steps: Step your right hand and left foot forward simultaneously a few inches while keeping your back completely flat, then alternate sides. Breathing: Maintain smooth steady breathing throughout. Common Mistakes: Letting hips sway side to side or lifting knees too high. Safety: Move slowly with short steps to protect the wrists and lower back.',
    '{"training_category": "Full Body", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'turkish_getup',
    'Kettlebell Turkish Get-Up',
    'strength',
    'Full Body',
    ARRAY['Core', 'Shoulders', 'Glutes', 'Quadriceps'],
    'advanced',
    'Starting Position: Lie on your back holding a kettlebell locked straight overhead in one hand, same-side knee bent and foot flat, opposite arm and leg angled out 45 degrees. Execution Steps: Roll onto your forearm and palm, bridge hips up, sweep your straight leg back into a half-kneeling lunge, stand tall while keeping eyes on the bell, then reverse step-by-step to the floor. Breathing: Breathe steadily behind a braced core at each transition. Common Mistakes: Rushing transitions or taking your eyes off the kettlebell prematurely. Safety: Practice the full sequence with bodyweight or a shoe before adding weight.',
    '{"training_category": "Full Body", "equipment": ["kettlebell"]}'::JSONB
  ),
  (
    'inchworm_walkouts',
    'Inchworm Walkouts',
    'mobility',
    'Full Body',
    ARRAY['Hamstrings', 'Core', 'Shoulders'],
    'beginner',
    'Starting Position: Stand tall with feet hip-width apart. Execution Steps: Hinge at the hips to place hands on the floor in front of your feet (bending knees slightly if needed), walk hands forward into a crisp high plank, pause briefly, then walk hands back to feet and stand. Breathing: Inhale while hinging, exhale as you walk out and brace. Common Mistakes: Letting hips sag in the plank position. Safety: Move with deliberate control to warm up hamstrings and shoulders.',
    '{"training_category": "Full Body", "equipment": ["bodyweight"]}'::JSONB
  ),
  (
    'clean_and_press',
    'Barbell Clean and Press',
    'strength',
    'Full Body',
    ARRAY['Glutes', 'Hamstrings', 'Shoulders', 'Trapezius', 'Core'],
    'advanced',
    'Starting Position: Stand with mid-foot under a barbell, grip outside shins, chest up, and back flat. Execution Steps: Pull the bar smoothly past knees, extend hips explosively to catch the bar across your front shoulders in a quarter squat, stand tall, then press the bar overhead to lockout and lower safely. Breathing: Brace on the floor pull, exhale at the top of the press. Common Mistakes: Pulling early with the arms or catching with a rounded back. Safety: Master deadlifts and overhead presses separately before combining them.',
    '{"training_category": "Full Body", "equipment": ["barbell"]}'::JSONB
  )
ON CONFLICT (slug) DO NOTHING;

COMMIT;
