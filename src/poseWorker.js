import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

let landmarker = null;
let ready = false;

async function init() {
  const vision = await FilesetResolver.forVisionTasks('/wasm');
  // CPU (XNNPACK): не отбирает GPU и второй WebGL-контекст у игры — именно GPU-делегат
  // в воркере ронял FPS в несколько раз. Lite-модель на 256×192 успевает с запасом.
  const options = {
    baseOptions: {
      modelAssetPath: '/models/pose_landmarker_lite.task',
      delegate: 'CPU',
    },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.3,
    minPosePresenceConfidence: 0.3,
    minTrackingConfidence: 0.3,
  };
  try {
    landmarker = await PoseLandmarker.createFromOptions(vision, options);
  } catch {
    options.baseOptions.delegate = 'GPU';
    landmarker = await PoseLandmarker.createFromOptions(vision, options);
  }
  ready = true;
  self.postMessage({ type: 'ready' });
}

function poseScore(lm) {
  if (!lm || lm.length < 29) return -1;
  const shoulderSpan = Math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y);
  const torso = Math.hypot(lm[11].y - lm[23].y, lm[11].x - lm[23].x);
  return shoulderSpan + torso;
}

function pickBest(poses) {
  let best = null;
  let bestScore = -1;
  for (const pose of poses || []) {
    const score = poseScore(pose);
    if (score > bestScore) {
      bestScore = score;
      best = pose;
    }
  }
  return best;
}

function pack(landmarks, worldLandmarks) {
  return {
    landmarks: landmarks ? landmarks.map((p) => ({ x: p.x, y: p.y })) : null,
    world: worldLandmarks ? worldLandmarks.map((p) => ({ x: p.x, y: p.y, z: p.z })) : null,
  };
}

self.onmessage = async (event) => {
  const msg = event.data;

  if (msg.type === 'init') {
    try {
      await init();
    } catch (err) {
      self.postMessage({ type: 'error', message: String(err) });
    }
    return;
  }

  if (msg.type === 'frame') {
    const { bitmap, ts } = msg;
    if (!ready) {
      bitmap.close?.();
      return;
    }
    try {
      const result = landmarker.detectForVideo(bitmap, ts);
      bitmap.close?.();
      const pose = pickBest(result.landmarks);
      let world = null;
      if (pose && result.worldLandmarks) {
        const index = result.landmarks.indexOf(pose);
        world = result.worldLandmarks[index] || null;
      }
      self.postMessage({ type: 'result', ...pack(pose, world), ts });
    } catch (err) {
      bitmap.close?.();
      self.postMessage({ type: 'error', message: String(err) });
    }
  }
};
