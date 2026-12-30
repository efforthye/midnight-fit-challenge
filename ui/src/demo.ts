import { DAY_MS, MockChain, formatNight, parseNight, type Challenge, type ExerciseId, type Status } from "@fit-challenge/api";
import { EXERCISES, exerciseLabel } from "./counters/exercises";
import { $, $in, esc, fmtDate, on, toLocalInput, toast } from "./dom";
import { t, type Key } from "./i18n";
import { mountWorkout } from "./workout";

const ADMIN = "admin";
const STATE_KEY = "fit.demo.chain.v2";
const USERS_KEY = "fit.demo.users.v2";

function storage() {
  try {
    localStorage.setItem("fit.probe", "1");
    return { load: () => localStorage.getItem(STATE_KEY), save: (s: string) => localStorage.setItem(STATE_KEY, s) };
  } catch {
    return undefined;
  }
}

const chain = new MockChain(ADMIN, storage());
let users: string[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? "null") ?? [ADMIN, "alice", "bob", "carol"];
  } catch {
    return [ADMIN, "alice", "bob", "carol"];
  }
})();
let me = users[1];
let selected: number | "practice" = chain.challenges()[0]?.id ?? "practice";
let practiceExercise: ExerciseId = "jumping_jack";
let cleanupWorkout: (() => void) | null = null;
let workoutKey = "";

export function statusLabel(s: Status, day: number): string {
  const map: Record<Status, Key> = { matching: "stMatching", active: "stActive", ended: "stEnded", settled: "stSettled", canceled: "stCanceled" };
  return t(map[s], { day: day + 1 });
}

export function renderDemo(root: HTMLElement) {
  root.innerHTML = `<div class="split"><aside id="side"></aside><section class="main"><div id="detail"></div><div id="workout"></div></section></div>`;
  workoutKey = "";
  draw();
}

export function disposeDemo() {
  cleanupWorkout?.();
  cleanupWorkout = null;
}

function draw() {
  drawSide();
  drawDetail();
  drawWorkout();
}

function act(fn: () => unknown, ok?: string) {
  try {
    fn();
    if (ok) toast(ok);
  } catch (e) {
    toast((e as Error).message, true);
  }
  draw();
}

function drawSide() {
  const items = chain
    .challenges()
    .map((c) => {
      const sub = `${exerciseLabel(c.exercise)} ${t("targetVal", { reps: c.dailyReps, days: c.days })}`;
      return `<button data-id="${c.id}" class="${selected === c.id ? "sel" : ""}"><span>${esc(c.title)}</span><small>${sub}</small><small class="status">${statusLabel(chain.status(c), chain.currentDay(c))}</small></button>`;
    })
    .join("");

  const bal = me === ADMIN ? `${t("earned")} <b>${formatNight(chain.adminEarnings())}</b>` : `${t("balance")} <b>${formatNight(chain.balanceOf(me))}</b>`;

  $("#side").innerHTML = `
    <div class="panel who">
      <label>${t("actingAs")}</label>
      <select id="who">${users.map((u) => `<option value="${esc(u)}" ${u === me ? "selected" : ""}>${esc(u === ADMIN ? `${ADMIN} (${t("admin")})` : u)}</option>`).join("")}</select>
      <input id="newUser" placeholder="${t("addPerson")}" />
      <div class="bal">${bal} NIGHT</div>
      <div class="badge">${t("demoBadge")}</div>
    </div>
    <div class="list">
      <h2>${t("challenges")}</h2>
      ${items || `<p class="empty">${t("noChallenges")}</p>`}
      <button data-id="practice" class="${selected === "practice" ? "sel" : ""}"><span>${t("practice")}</span><small>${t("practiceSub")}</small></button>
    </div>
    ${me === ADMIN ? createForm() : ""}
    <div class="panel">
      <h2>${t("devClock")}</h2>
      <div class="actions"><button class="btn ghost" id="tH">${t("plusHour")}</button><button class="btn ghost" id="tD">${t("plusDay")}</button></div>
      <button class="btn ghost wide" id="resetAll">${t("resetDemo")}</button>
    </div>`;

  $in<HTMLSelectElement>(document, "#who").onchange = (e) => {
    me = (e.target as HTMLSelectElement).value;
    draw();
  };
  $in<HTMLInputElement>(document, "#newUser").onkeydown = (e) => {
    if (e.key !== "Enter") return;
    const name = (e.target as HTMLInputElement).value.trim().toLowerCase();
    if (!/^[a-z0-9]{2,20}$/.test(name)) return toast(t("nameRule"), true);
    if (!users.includes(name)) users.push(name);
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch {
      /* ignore */
    }
    me = name;
    draw();
  };
  document.querySelectorAll<HTMLButtonElement>(".list button").forEach((b) => {
    b.onclick = () => {
      selected = b.dataset.id === "practice" ? "practice" : Number(b.dataset.id);
      draw();
    };
  });
  on("tH", () => act(() => chain.travel(3_600_000)));
  on("tD", () => act(() => chain.travel(DAY_MS)));
  on("resetAll", () => {
    if (!confirm(t("resetConfirm"))) return;
    chain.reset();
    selected = "practice";
    draw();
  });
  on("cCreate", () =>
    act(() => {
      const c = chain.createChallenge(ADMIN, {
        title: $<HTMLInputElement>("#cTitle").value,
        exercise: $<HTMLSelectElement>("#cEx").value as ExerciseId,
        dailyReps: Number($<HTMLInputElement>("#cReps").value),
        days: Number($<HTMLInputElement>("#cDays").value),
        stake: parseNight($<HTMLInputElement>("#cStake").value),
        capacity: Number($<HTMLInputElement>("#cCap").value),
        startTime: new Date($<HTMLInputElement>("#cStart").value).getTime(),
      });
      selected = c.id;
    }, t("created")),
  );
}

function createForm() {
  const start = toLocalInput(chain.now() + 10 * 60_000);
  return `<div class="panel">
    <h2>${t("newChallenge")}</h2>
    <label>${t("title")}</label><input id="cTitle" value="${t("defaultTitle")}" />
    <label>${t("exercise")}</label><select id="cEx">${EXERCISES.map((e) => `<option value="${e.id}">${t(e.label)}</option>`).join("")}</select>
    <div class="row"><div><label>${t("repsPerDay")}</label><input id="cReps" type="number" min="1" value="30" /></div>
    <div><label>${t("days")}</label><input id="cDays" type="number" min="1" value="7" /></div></div>
    <div class="row"><div><label>${t("stake")} (NIGHT)</label><input id="cStake" inputmode="decimal" value="10" /></div>
    <div><label>${t("people")}</label><input id="cCap" type="number" min="2" value="3" /></div></div>
    <label>${t("startAt")}</label><input id="cStart" type="datetime-local" value="${start}" />
    <button class="btn wide" id="cCreate">${t("create")}</button>
  </div>`;
}

function drawDetail() {
  const el = $("#detail");
  if (selected === "practice") {
    el.innerHTML = `<h1>${t("practice")}</h1>
      <div class="panel narrow"><label>${t("exercise")}</label>
      <select id="pEx">${EXERCISES.map((e) => `<option value="${e.id}" ${e.id === practiceExercise ? "selected" : ""}>${t(e.label)}</option>`).join("")}</select></div>`;
    $in<HTMLSelectElement>(el, "#pEx").onchange = (e) => {
      practiceExercise = (e.target as HTMLSelectElement).value as ExerciseId;
      draw();
    };
    return;
  }
  const c = chain.challenge(selected);
  const st = chain.status(c);
  const day = chain.currentDay(c);
  const mine = c.participants.find((p) => p.id === me);
  const isAdmin = me === ADMIN;
  const pot = c.stake * BigInt(c.participants.length);

  const rows = c.participants
    .map((p) => {
      const pay = c.phase === "settled" ? chain.payoutFor(c, p.id) : null;
      const cells = Array.from({ length: c.days }, (_, d) => {
        const done = (p.repsByDay[d] ?? 0) >= c.dailyReps;
        return `<i class="${done ? "on" : ""}${st === "active" && d === day ? " today" : ""}"></i>`;
      }).join("");
      return `<tr>
        <td>${esc(p.id)}${p.id === me ? ` <em>${t("me")}</em>` : ""}</td>
        <td><div class="days">${cells}</div></td>
        <td class="num">${p.doneDays}/${c.days}</td>
        <td class="num">${pay ? formatNight(pay.refundQ) : ""}</td>
        <td class="num">${pay ? formatNight(pay.bonusQ) : ""}</td>
        <td class="num">${pay ? `<b>${formatNight(pay.payoutQ)}</b>${p.claimed ? ` <em>${t("claimed")}</em>` : ""}` : ""}</td>
      </tr>`;
    })
    .join("");

  const btns: string[] = [];
  if (!isAdmin && st === "matching" && !mine && c.participants.length < c.capacity) btns.push(`<button class="btn" id="aJoin">${t("join", { amount: formatNight(c.stake) })}</button>`);
  if (st === "ended" && chain.canFinalize(c)) btns.push(`<button class="btn" id="aFinal">${t("finalize")}</button>`);
  if (mine && c.phase === "settled" && !mine.claimed) btns.push(`<button class="btn" id="aClaim">${t("claim")}</button>`);
  if (mine && st === "canceled" && !mine.claimed) btns.push(`<button class="btn" id="aRefund">${t("refund")}</button>`);

  el.innerHTML = `
    <h1>${esc(c.title)}</h1>
    <p class="status">${statusLabel(st, day)}${st === "matching" ? ` ${t("startsIn", { time: fmtDate(c.startTime) })}` : ""}</p>
    <div class="meta">
      <span>${t("exercise")}<b>${exerciseLabel(c.exercise)}</b></span>
      <span>${t("target")}<b>${t("targetVal", { reps: c.dailyReps, days: c.days })}</b></span>
      <span>${t("stake")}<b>${formatNight(c.stake)}</b></span>
      <span>${t("people")}<b>${c.participants.length}/${c.capacity}</b></span>
      <span>${t("pot")}<b>${formatNight(pot)}</b></span>
      ${c.phase === "settled" ? `<span>${t("forfeited")}<b>${formatNight(c.forfeited)}</b></span><span>${t("fee")}<b>${formatNight(chain.fee(c))}</b></span>` : ""}
    </div>
    ${btns.length ? `<div class="actions">${btns.join("")}</div>` : ""}
    <div class="panel">
      <h2>${t("participants")}</h2>
      ${c.participants.length
        ? `<div class="scroll"><table><thead><tr><th>${t("thWho")}</th><th>${t("thDays")}</th><th class="num">${t("thDone")}</th><th class="num">${t("thRefund")}</th><th class="num">${t("thBonus")}</th><th class="num">${t("thPayout")}</th></tr></thead><tbody>${rows}</tbody></table></div>`
        : `<p class="empty">${t("nobody")}</p>`}
    </div>`;

  on("aJoin", () => act(() => chain.join(me, c.id), t("joined")));
  on("aFinal", () => act(() => chain.finalize(c.id), t("stSettled")));
  on("aClaim", () => act(() => toast(t("received", { amount: formatNight(chain.claim(me, c.id)) }))));
  on("aRefund", () => act(() => toast(t("received", { amount: formatNight(chain.refund(me, c.id)) }))));
}

function drawWorkout() {
  let opts: Parameters<typeof mountWorkout>[1] | null = null;
  let key = `${selected}|${me}`;
  let doneMsg = "";
  if (selected === "practice") {
    opts = { exercise: practiceExercise, target: 20, title: t("counter") };
    key += `|${practiceExercise}`;
  } else {
    const c: Challenge = chain.challenge(selected);
    const mine = c.participants.find((p) => p.id === me);
    const day = chain.currentDay(c);
    if (chain.status(c) === "active" && mine) {
      key += `|${day}|${mine.nextDay}`;
      if (mine.nextDay > day) doneMsg = t("dayDone", { day: day + 1 });
      else
        opts = {
          exercise: c.exercise,
          target: c.dailyReps,
          title: t("dayWorkout", { day: day + 1 }),
          onSubmit: async (reps) => {
            // demo attester: the admin key records the day
            const { counted } = chain.recordWorkout(ADMIN, c.id, me, reps);
            toast(counted ? t("recorded") : t("notEnough"), !counted);
            draw();
          },
        };
    }
  }
  if (key === workoutKey) return;
  workoutKey = key;
  cleanupWorkout?.();
  cleanupWorkout = null;
  const el = $("#workout");
  if (doneMsg) el.innerHTML = `<div class="panel"><h2>${t("todayWorkout")}</h2><p>${doneMsg}</p></div>`;
  else if (opts) cleanupWorkout = mountWorkout(el, opts);
  else el.innerHTML = "";
}
