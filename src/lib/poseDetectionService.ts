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

// Pin WASM fileset to the exact installed @mediapipe/tasks-vision version (1.2.3).
// Using @latest caused a mismatch once 1.3.0 was published on jsDelivr.
const TASKS_VISION_VERSION = '1.2.3';
const WASM_SOURCES = [
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`,
  `https://unpkg.com/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`,
];
const MODEL_SOURCES = [
  '/models/pose_landmarker_lite.task',
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
];

let landmarkerInstance: PoseLandmarker | null = null;
let initPromise: Promise<PoseLandmarker> | null = null;
let initGeneration = 0;
let lastDetectTimestampMs = -1;

async function createLandmarkerWithFallback(
  wasmUrl: string,
  modelAssetPath: string,
): Promise<PoseLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(wasmUrl);

  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch (gpuErr) {
    console.warn('[PoseService] GPU delegate unavailable, falling back to CPU.', gpuErr);
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }
}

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

  const currentGen = ++initGeneration;

  initPromise = (async () => {
    onStatusChange?.('loading-model');

    let lastError: unknown = null;

    for (const wasmUrl of WASM_SOURCES) {
      for (const modelAssetPath of MODEL_SOURCES) {
        try {
          const landmarker = await createLandmarkerWithFallback(wasmUrl, modelAssetPath);
          if (currentGen !== initGeneration) {
            landmarker.close();
            throw new Error('Pose landmarker initialization was cancelled.');
          }
          landmarkerInstance = landmarker;
          lastDetectTimestampMs = -1;
          onStatusChange?.('camera-ready');
          return landmarker;
        } catch (err) {
          lastError = err;
          console.warn(`[PoseService] Init attempt failed (${wasmUrl}, ${modelAssetPath}):`, err);
        }
      }
    }

    initPromise = null; // allow retry
    const msg = lastError instanceof Error ? lastError.message : String(lastError ?? 'Unknown initialization error');
    onStatusChange?.('error', `Model load failed: ${msg}`);
    throw lastError instanceof Error ? lastError : new Error(msg);
  })();

  return initPromise;
}

/**
 * Run inference on a single video frame.
 * Returns the full PoseLandmarkerResult or null when nothing is detected.
 * Enforces strictly monotonically increasing timestamps for MediaPipe VIDEO mode.
 */
export function detectPose(
  video: HTMLVideoElement,
  timestampMs: number,
): PoseLandmarkerResult | null {
  if (!landmarkerInstance) return null;
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const safeTimestamp = Math.max(Math.round(timestampMs), lastDetectTimestampMs + 1);
  lastDetectTimestampMs = safeTimestamp;

  try {
    return landmarkerInstance.detectForVideo(video, safeTimestamp);
  } catch (err) {
    console.warn('[PoseService] detectForVideo frame error:', err);
    return null;
  }
}

/**
 * Close the landmarker and free WASM / GPU memory.
 */
export function closePoseLandmarker(): void {
  initGeneration++;
  if (landmarkerInstance) {
    landmarkerInstance.close();
    landmarkerInstance = null;
  }
  initPromise = null;
  lastDetectTimestampMs = -1;
}
