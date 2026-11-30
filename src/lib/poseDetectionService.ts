/**
 * FITMOTION Pose Detection Service
 *
 * Wraps @mediapipe/tasks-vision PoseLandmarker for real-time body tracking.
 * All inference happens 100 % client-side — no data leaves the browser.
 */

import {
  PoseLandmarker,
  FilesetResolver,
  type PoseLandmarkerResult,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';

// ── Public types ──────────────────────────────────────────────────────

export type PoseEngineStatus =
  | 'idle'
  | 'loading-model'
  | 'camera-ready'
  | 'detecting'
  | 'pose-detected'
  | 'no-person'
  | 'error';

export interface PoseDetectionState {
  status: PoseEngineStatus;
  landmarks: NormalizedLandmark[] | null;
  worldLandmarks: NormalizedLandmark[] | null;
  landmarkCount: number;
  confidence: number;
  fps: number;
  errorMessage: string | null;
}

export const INITIAL_POSE_STATE: PoseDetectionState = {
  status: 'idle',
  landmarks: null,
  worldLandmarks: null,
  landmarkCount: 0,
  confidence: 0,
  fps: 0,
  errorMessage: null,
};

// ── MediaPipe Pose Connections (33-landmark topology) ─────────────────
// Official: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker

export const POSE_CONNECTIONS: [number, number][] = [
  // Face / Head
  [0, 1], [1, 2], [2, 3], [3, 7],
  [0, 4], [4, 5], [5, 6], [6, 8],
  [9, 10],
  // Torso
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  // Left arm
  [11, 13], [13, 15],
  [15, 17], [15, 19], [15, 21], [17, 19],
  // Right arm
  [12, 14], [14, 16],
  [16, 18], [16, 20], [16, 22], [18, 20],
  // Left leg
  [23, 25], [25, 27],
  [27, 29], [27, 31], [29, 31],
  // Right leg
  [24, 26], [26, 28],
  [28, 30], [28, 32], [30, 32],
];

// Key joint indices we want to draw slightly larger
export const KEY_JOINTS = new Set([
  11, 12,         // shoulders
  13, 14,         // elbows
  15, 16,         // wrists
  23, 24,         // hips
  25, 26,         // knees
  27, 28,         // ankles
]);

// ── Service singleton ─────────────────────────────────────────────────

const MODEL_PATH = '/models/pose_landmarker_lite.task';
// Official CDN for the WASM fileset (loaded once)
const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';

let landmarkerInstance: PoseLandmarker | null = null;
let initPromise: Promise<PoseLandmarker> | null = null;

/**
 * Initialise the PoseLandmarker exactly once.
 * Returns the singleton; subsequent calls return the same instance.
 * On failure the promise rejects and resets so a retry is possible.
 */
export async function initialisePoseLandmarker(
  onStatusChange?: (status: PoseEngineStatus, errorMessage?: string) => void,
): Promise<PoseLandmarker> {
  // Already initialised
  if (landmarkerInstance) return landmarkerInstance;

  // Already in progress (deduplicate)
  if (initPromise) return initPromise;

  initPromise = (async () => {
    onStatusChange?.('loading-model');

    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);

      // Try GPU first, fall back to CPU
      let landmarker: PoseLandmarker;
      try {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_PATH,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch {
        // GPU failed — fall back to CPU silently
        console.warn('[PoseService] GPU delegate unavailable, falling back to CPU.');
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_PATH,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }

      landmarkerInstance = landmarker;
      onStatusChange?.('camera-ready');
      return landmarker;
    } catch (err) {
      initPromise = null; // allow retry
      const msg = err instanceof Error ? err.message : String(err);
      onStatusChange?.('error', `Model load failed: ${msg}`);
      throw err;
    }
  })();

  return initPromise;
}

/**
 * Run inference on a single video frame.
 * Returns the full PoseLandmarkerResult or null when nothing is detected.
 * Uses monotonically increasing timestamps via performance.now().
 */
export function detectPose(
  video: HTMLVideoElement,
  timestampMs: number,
): PoseLandmarkerResult | null {
  if (!landmarkerInstance) return null;
  try {
    return landmarkerInstance.detectForVideo(video, timestampMs);
  } catch {
    return null;
  }
}

/**
 * Close the landmarker and free WASM / GPU memory.
 */
export function closePoseLandmarker(): void {
  if (landmarkerInstance) {
    landmarkerInstance.close();
    landmarkerInstance = null;
  }
  initPromise = null;
}
