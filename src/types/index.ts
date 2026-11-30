export type ExerciseType = 'squats' | 'pushups' | 'curls';

export interface ExerciseData {
  id: ExerciseType;
  name: string;
  category: string;
  targetMuscles: string[];
  repsTarget: number;
  currentReps: number;
  formScore: number;
  keyMetric: {
    label: string;
    value: string;
    status: 'optimal' | 'warning' | 'good';
  };
  formFeedback: {
    status: 'optimal' | 'correcting' | 'warning';
    headline: string;
    detail: string;
  };
  skeletonHighlights: string[];
  tips: string[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  badge?: string;
  metrics?: {
    label: string;
    value: string;
  }[];
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category?: string;
}
