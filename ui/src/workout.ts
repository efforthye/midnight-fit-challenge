import type { ExerciseId } from "@fit-challenge/api";
import { startCamera, type CameraSession } from "./camera";
import type { CounterState } from "./counters/counter";
import { createCounter, exerciseHint, exerciseLabel } from "./counters/exercises";
import { t } from "./i18n";
import { $in, toast } from "./dom";

export interface WorkoutOptions {
  exercise: ExerciseId;
  target: number;
  title: string;
  /** omitted in practice mode */
  onSubmit?: (reps: number) => Promise<void>;
}

/** Renders the camera counter into `el`. Returns a cleanup function. */
export function mountWorkout(el: HTMLElement, o: WorkoutOptions): () => void {
  let cam: CameraSession | null = null;
  const counter = createCounter(o.exercise);
  let reps = 0;

  el.innerHTML = `
    <div class="panel">
      <h2>${o.title}</h2>
      <div class="cam">
        <div class="stage"><video data-r="vid"></video><canvas data-r="cvs"></canvas><div class="idle" data-r="idle">${t("cameraOff")}</div></div>
        <div class="counter">
          <div class="ex">${exerciseLabel(o.exercise)}</div>
          <div class="reps"><span data-r="reps">0</span><small>/ ${o.target}</small></div>
          <div class="bar"><div data-r="bar"></div></div>
          <div class="phase" data-r="phase">${t("pressStart")}</div>
          <div class="actions">
            <button class="btn" data-r="cam">${t("startCamera")}</button>
            <button class="btn ghost" data-r="reset">${t("resetCount")}</button>
          </div>
          ${o.onSubmit ? `<button class="btn" data-r="submit" disabled>${t("submit", { reps: o.target })}</button>` : ""}
          <p class="hint">${exerciseHint(o.exercise)}<br />${t("privacy")}</p>
        </div>
      </div>
    </div>`;

  const r = <T extends HTMLElement>(name: string) => $in<T>(el, `[data-r="${name}"]`);
  const submit = el.querySelector<HTMLButtonElement>('[data-r="submit"]');

  const update = (s: CounterState) => {
    reps = s.reps;
    r("reps").textContent = String(s.reps);
    r("bar").style.width = `${Math.min(100, (s.reps / o.target) * 100)}%`;
    const ph = r("phase");
    ph.textContent = s.tracking ? t(s.phase) : t("stepBack");
    ph.classList.toggle("lost", !s.tracking);
    if (submit) submit.disabled = s.reps < o.target;
  };

  const stop = () => {
    cam?.stop();
    cam = null;
    r("cam").textContent = t("startCamera");
    r("idle").style.display = "";
    r("idle").textContent = t("cameraOff");
  };

  r<HTMLButtonElement>("cam").onclick = async () => {
    const btn = r<HTMLButtonElement>("cam");
    if (cam) return stop();
    btn.disabled = true;
    r("idle").textContent = t("loadingModel");
    try {
      cam = await startCamera(r<HTMLVideoElement>("vid"), r<HTMLCanvasElement>("cvs"), counter, update);
      r("idle").style.display = "none";
      btn.textContent = t("stopCamera");
    } catch (e) {
      r("idle").textContent = t("cameraError", { msg: e instanceof Error ? e.message : String(e) });
    } finally {
      btn.disabled = false;
    }
  };
  r<HTMLButtonElement>("reset").onclick = () => {
    counter.reset();
    update(counter.state());
  };
  if (submit && o.onSubmit) {
    const send = o.onSubmit;
    submit.onclick = async () => {
      submit.disabled = true;
      try {
        await send(reps);
        stop();
      } catch (e) {
        toast((e as Error).message, true);
        submit.disabled = reps < o.target;
      }
    };
  }
  return stop;
}
