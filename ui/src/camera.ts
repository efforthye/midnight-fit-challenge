import { DrawingUtils, FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import type { RepCounter, CounterState } from "./counters/counter";
import type { Landmark } from "./counters/pose";

// Served from public/mediapipe/wasm (copied from node_modules by scripts/copy-wasm.mjs).
const WASM_BASE = new URL(`${import.meta.env.BASE_URL}mediapipe/wasm`, location.href).href.replace(/\/$/, "");
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let landmarkerPromise: Promise<PoseLandmarker> | null = null;

function getLandmarker(): Promise<PoseLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
      const opts = (delegate: "GPU" | "CPU") => ({
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: "VIDEO" as const,
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      try {
        return await PoseLandmarker.createFromOptions(fileset, opts("GPU"));
      } catch {
        return await PoseLandmarker.createFromOptions(fileset, opts("CPU"));
      }
    })();
    landmarkerPromise.catch(() => (landmarkerPromise = null));
  }
  return landmarkerPromise;
}

export interface CameraSession {
  stop(): void;
}

/**
 * Start the webcam, run pose detection on every frame, feed the counter and
 * draw the skeleton. `onState` fires whenever the counter state changes.
 */
export async function startCamera(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  counter: RepCounter,
  onState: (s: CounterState) => void,
): Promise<CameraSession> {
  // Load the model first so a failed download never leaves the webcam on.
  const landmarker = await getLandmarker();
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
    audio: false,
  });
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  try {
    await video.play();
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
  const ctx = canvas.getContext("2d")!;
  const draw = new DrawingUtils(ctx);
  let stopped = false;
  let lastTime = -1;
  let last = "";
  let raf = 0;

  const loop = () => {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastTime) return;
    lastTime = video.currentTime;

    if (canvas.width !== video.videoWidth) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    const res = landmarker.detectForVideo(video, performance.now());
    const lms = res.landmarks[0] as Landmark[] | undefined;
    const st = counter.update(lms);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (lms) {
      const color = st.tracking ? "#7CF2C8" : "#F27C7C";
      draw.drawConnectors(lms as never, PoseLandmarker.POSE_CONNECTIONS, { color, lineWidth: 4 });
      draw.drawLandmarks(lms as never, { color: "#FFFFFF", fillColor: color, radius: 4, lineWidth: 1 });
    }

    const key = `${st.reps}|${st.phase}|${st.tracking}`;
    if (key !== last) {
      last = key;
      onState(st);
    }
  };
  loop();

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
