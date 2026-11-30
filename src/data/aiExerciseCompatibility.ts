/**
 * AI Pose Detection & Biomechanics Compatibility Registry
 *
 * Strictly reflects ONLY exercises that have implemented and verified:
 * 1. Required MediaPipe 33-landmark mappings
 * 2. Real-time joint-angle calculations (biomechanicsService.ts)
 * 3. Automatic repetition counting state machine (repCountingService.ts)
 * 4. Exercise-specific form analysis rules (formAnalysisService.ts)
 */

import { normalizeExerciseSlug } from '../lib/biomechanicsService';

export type AITrackingStatus = 'supported' | 'coming_soon';

export interface AITrackingCompatibilityInfo {
  status: AITrackingStatus;
  badgeLabel: string;
  description: string;
  supportedFeatures: string[];
}

const VERIFIED_AI_TRACKED_SLUGS = new Set<string>([
  'squats',
  'pushups',
  'bicep_curls',
  'walking_lunges',
  'overhead_barbell_press',
  'seated_dumbbell_shoulder_press',
  'dumbbell_lateral_raise',
  'jumping_jacks',
  'forearm_plank',
  'tree_pose',
  'warrior_ii',
  'downward_facing_dog',
  'cobra_pose',
  'childs_pose',
]);

const TIMED_HOLD_SLUGS = new Set<string>([
  'forearm_plank',
  'plank',
  'tree_pose',
  'warrior_ii',
  'downward_facing_dog',
  'cobra_pose',
  'childs_pose',
]);

function isSupportedSlugOrAlias(slug: string): boolean {
  const normalized = slug.trim().toLowerCase();
  if (VERIFIED_AI_TRACKED_SLUGS.has(normalized)) return true;
  return normalizeExerciseSlug(normalized) !== 'other';
}

export function getExerciseAICompatibility(slug: string): AITrackingCompatibilityInfo {
  const normalized = slug.trim().toLowerCase();
  const canonical = normalizeExerciseSlug(normalized);

  if (isSupportedSlugOrAlias(normalized)) {
    const isTimedHold = TIMED_HOLD_SLUGS.has(normalized) || TIMED_HOLD_SLUGS.has(canonical);
    return {
      status: 'supported',
      badgeLabel: 'AI Camera Tracked',
      description: isTimedHold
        ? 'Full real-time MediaPipe pose detection, alignment telemetry, automatic valid-hold timer, and live posture coaching enabled.'
        : 'Full real-time MediaPipe pose detection, joint-angle telemetry, automatic rep counting, and live form coaching enabled.',
      supportedFeatures: [
        '33-Landmark Pose Detection',
        'Live Joint-Angle Telemetry',
        isTimedHold ? 'Automatic Hold Timer' : 'Automatic Rep Counter',
        'Real-Time Form Analysis',
      ],
    };
  }

  return {
    status: 'coming_soon',
    badgeLabel: 'AI Tracking Coming Soon',
    description:
      'Available for workout logging and personalized plans. Automated camera rep counting and form analysis are not yet implemented for this movement.',
    supportedFeatures: [],
  };
}

export function isExerciseAITracked(slug: string): boolean {
  return isSupportedSlugOrAlias(slug);
}

/**
 * Helper to extract structured sections from exercise instructions text
 * (Starting Position, Execution Steps, Breathing, Common Mistakes, Safety).
 */
export interface ParsedExerciseInstructions {
  startingPosition: string | null;
  executionSteps: string | null;
  breathing: string | null;
  commonMistakes: string | null;
  safety: string | null;
  rawText: string;
}

export function parseExerciseInstructions(instructions: string | null): ParsedExerciseInstructions {
  const rawText = instructions?.trim() || '';
  if (!rawText) {
    return {
      startingPosition: null,
      executionSteps: null,
      breathing: null,
      commonMistakes: null,
      safety: null,
      rawText: '',
    };
  }

  const extractSection = (label: string, nextLabels: string[]): string | null => {
    const startRegex = new RegExp(`${label}:\\s*`, 'i');
    const match = startRegex.exec(rawText);
    if (!match) return null;
    const startIdx = match.index + match[0].length;

    let endIdx = rawText.length;
    for (const next of nextLabels) {
      const nextRegex = new RegExp(`\\s*${next}:`, 'i');
      const nextMatch = nextRegex.exec(rawText.slice(startIdx));
      if (nextMatch && startIdx + nextMatch.index < endIdx) {
        endIdx = startIdx + nextMatch.index;
      }
    }

    const extracted = rawText.slice(startIdx, endIdx).trim();
    return extracted.length > 0 ? extracted : null;
  };

  const allLabels = ['Starting Position', 'Execution Steps', 'Breathing', 'Common Mistakes', 'Safety'];

  return {
    startingPosition: extractSection('Starting Position', allLabels.slice(1)),
    executionSteps: extractSection('Execution Steps', allLabels.slice(2)),
    breathing: extractSection('Breathing', allLabels.slice(3)),
    commonMistakes: extractSection('Common Mistakes', allLabels.slice(4)),
    safety: extractSection('Safety', []),
    rawText,
  };
}

/**
 * Normalizes training category / focus from target_joint_angles metadata or primary muscle group.
 */
export function getExerciseTrainingGroup(exercise: {
  slug: string;
  primary_muscle_group: string;
  category: string;
  target_joint_angles?: Record<string, unknown>;
}): string {
  const metaGroup = exercise.target_joint_angles?.training_category;
  if (typeof metaGroup === 'string' && metaGroup.trim().length > 0) {
    return metaGroup.trim();
  }
  if (exercise.category === 'yoga') return 'Yoga';

  const slug = exercise.slug.toLowerCase();
  if (slug === 'squats') return 'Legs';
  if (slug === 'pushups') return 'Chest';
  if (slug === 'bicep_curls') return 'Biceps';

  const muscle = exercise.primary_muscle_group.toLowerCase();
  if (muscle.includes('pectoral') || muscle.includes('chest')) return 'Chest';
  if (muscle.includes('lat') || muscle.includes('rhomboid') || muscle.includes('back')) return 'Back';
  if (muscle.includes('deltoid') || muscle.includes('shoulder')) return 'Shoulders';
  if (muscle.includes('quad') || muscle.includes('hamstring') || muscle.includes('calf')) return 'Legs';
  if (muscle.includes('glute')) return 'Glutes';
  if (muscle.includes('bicep')) return 'Biceps';
  if (muscle.includes('tricep')) return 'Triceps';
  if (muscle.includes('core') || muscle.includes('abdomin') || muscle.includes('oblique')) return 'Core';
  if (exercise.category === 'hiit') return 'Cardio';
  return 'Full Body';
}

export function getExerciseEquipmentList(exercise: {
  category: string;
  target_joint_angles?: Record<string, unknown>;
}): string[] {
  const eq = exercise.target_joint_angles?.equipment;
  if (Array.isArray(eq)) {
    return eq.filter((item): item is string => typeof item === 'string');
  }
  return exercise.category === 'calisthenics' ? ['bodyweight'] : [];
}
