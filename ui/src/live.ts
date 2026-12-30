import { claimArgs, finalizeArgs, formatNight, toHex, type ExerciseId, type Status } from "@fit-challenge/api";
import { DAY_SECONDS, FINALIZE_DELAY_SECONDS, Phase, PRIVATE_STATE_ID, createPrivateState, pureCircuits, type FitPrivateState, type Ledger } from "@fit-challenge/contract";
import type { ConnectedAPI } from "@midnightntwrk/dapp-connector-api";
import { findDeployedContract } from "@midnightntwrk/midnight-js-contracts";
import { EXERCISES, exerciseLabel } from "./counters/exercises";
import { statusLabel } from "./demo";
import { $, esc, fmtDate, on, toast } from "./dom";
import { t } from "./i18n";
import { userAddressFromBech32 } from "./midnight/address";
import { compiledFitChallenge, readLedger, type FitContract, type FitProviders } from "./midnight/contract";
import { buildProviders, publicReader } from "./midnight/providers";
import { NETWORK_ID, connectWallet, findWallets } from "./midnight/wallet";
import { mountWorkout } from "./workout";

const ATTESTER_URL: string = import.meta.env.VITE_ATTESTER_URL ?? "http://127.0.0.1:8787";

interface Deployment {
  contractAddress: string;
  title?: string;
  exercise?: ExerciseId;
}

let deployment: Deployment | null = null;
let ledger: Ledger | null = null;
let api: ConnectedAPI | null = null;
let providers: FitProviders | null = null;
let contract: FitContract | null = null;
let secret: Uint8Array | null = null;
let busy = false;
let poll: number | undefined;
let cleanupWorkout: (() => void) | null = null;
let workoutKey = "";
let root: HTMLElement;

const nowSec = () => BigInt(Math.floor(Date.now() / 1000));
const short = (s: string) => (s.length > 18 ? `${s.slice(0, 10)}…${s.slice(-6)}` : s);

export async function renderLive(el: HTMLElement) {
  root = el;
  workoutKey = "";
  el.innerHTML = `<div class="live"><div id="lv-head"></div><div id="lv-body"></div><div id="workout"></div></div>`;
  if (!deployment) deployment = await loadDeployment();
  draw();
  await refresh();
  window.clearInterval(poll);
  poll = window.setInterval(refresh, 15_000);
}

export function disposeLive() {
  window.clearInterval(poll);
  cleanupWorkout?.();
  cleanupWorkout = null;
}

async function loadDeployment(): Promise<Deployment | null> {
  const q = new URLSearchParams(location.search);
  const fromUrl = q.get("contract");
  if (fromUrl) return { contractAddress: fromUrl, exercise: validExercise(q.get("exercise")) };
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}deployments/${NETWORK_ID}.json`, { cache: "no-store" });
    if (r.ok) {
      const d = (await r.json()) as Deployment;
      return { contractAddress: String(d.contractAddress), title: d.title ? String(d.title) : undefined, exercise: validExercise(d.exercise) };
    }
  } catch {
    /* no deployment file */
  }
  return null;
}

function validExercise(v: unknown): ExerciseId | undefined {
  return EXERCISES.find((e) => e.id === v)?.id;
}

async function refresh() {
  if (!deployment) return;
  try {
    ledger = await readLedger(providers?.publicDataProvider ?? publicReader(), deployment.contractAddress);
  } catch (e) {
    toast((e as Error).message, true);
  }
  if (root.isConnected) draw();
}

function status(l: Ledger): Status {
  if (l.phase === Phase.settled) return "settled";
  if (l.phase === Phase.canceled) return "canceled";
  const n = nowSec();
  if (n < l.startTime) return "matching";
  if (l.participants < 2n) return "canceled";
  if (n < l.startTime + l.days * DAY_SECONDS) return "active";
  return "ended";
}

const dayOf = (l: Ledger) => Number((nowSec() - l.startTime) / DAY_SECONDS);
const myId = () => (secret ? pureCircuits.participantKey(secret) : null);

async function run(label: string, fn: () => Promise<unknown>) {
  if (busy) return;
  busy = true;
  draw();
  toast(`${label} ${t("working")}`);
  try {
    await fn();
    toast(t("txDone"));
  } catch (e) {
    toast((e as Error).message, true);
  } finally {
    busy = false;
    await refresh();
  }
}

function draw() {
  drawHead();
  drawBody();
  drawWorkout();
}

function drawHead() {
  const head = $("#lv-head");
  const wallets = findWallets();
  let wallet = "";
  if (!api) {
    wallet = wallets.length
      ? `<button class="btn" id="lvConnect">${t("connect")}</button>`
      : `<span class="muted">${t("noWallet")}</span> <a class="btn ghost" href="https://www.lace.io" target="_blank" rel="noopener">${t("getLace")}</a>`;
  } else if (!providers) {
    wallet = `<div class="pw"><label>${t("password")}</label><input id="lvPw" type="password" autocomplete="current-password" /><button class="btn" id="lvUnlock">${t("unlock")}</button><small class="muted">${t("passwordHint")}</small></div>`;
  } else {
    wallet = `<span class="ok">${t("connected")}</span>`;
  }
  head.innerHTML = `
    <div class="panel lv-top">
      <div><label>${t("contract")}</label>
        ${deployment ? `<code title="${esc(deployment.contractAddress)}">${esc(short(deployment.contractAddress))}</code> <span class="muted">${NETWORK_ID}</span>` : `<span class="muted">${t("noDeployment")}</span>`}
      </div>
      <div class="addr"><input id="lvAddr" placeholder="${t("contractInput")}" /><button class="btn ghost" id="lvOpen">${t("open")}</button></div>
      <div class="wallet">${wallet}</div>
    </div>`;

  on("lvOpen", async () => {
    const v = (document.getElementById("lvAddr") as HTMLInputElement).value.trim();
    if (!v) return;
    deployment = { contractAddress: v };
    contract = null;
    secret = null;
    await refresh();
  });
  on("lvConnect", async () => {
    try {
      api = await connectWallet(wallets[0]);
    } catch (e) {
      toast((e as Error).message, true);
    }
    draw();
  });
  on("lvUnlock", async () => {
    const pw = (document.getElementById("lvPw") as HTMLInputElement).value;
    try {
      providers = await buildProviders(api!, pw);
      await attach();
    } catch (e) {
      providers = null;
      toast((e as Error).message, true);
    }
    draw();
  });
}

/** Find the contract and load (or create) this device's secret. */
async function attach() {
  if (!providers || !deployment) return;
  const address = deployment.contractAddress;
  // private state is stored per contract address
  const stored = await providers.privateStateProvider.forContract(address).get(PRIVATE_STATE_ID);
  const initial: FitPrivateState = stored ?? createPrivateState();
  contract = await findDeployedContract(providers, {
    contractAddress: address,
    compiledContract: compiledFitChallenge,
    privateStateId: PRIVATE_STATE_ID,
    ...(stored === null ? { initialPrivateState: initial } : {}),
  });
  secret = initial.secretKey;
  await refresh();
}

function drawBody() {
  const body = $("#lv-body");
  if (!deployment || !ledger) {
    body.innerHTML = "";
    return;
  }
  const l = ledger;
  const st = status(l);
  const day = dayOf(l);
  const id = myId();
  const joined = !!id && l.payTo.member(id);
  const claimedMine = !!id && l.claimed.member(id);
  const exercise = deployment.exercise ?? "jumping_jack";

  const rows = [...l.payTo]
    .map(([pid]) => {
      const mine = id !== null && toHex(pid) === toHex(id);
      const done = l.doneDays.lookup(pid);
      const pay = l.phase === Phase.settled ? claimArgs({ stake: l.stake, days: l.days, participants: l.participants, winners: l.winners }, l.forfeited, done) : null;
      return `<tr><td><code>${short(toHex(pid))}</code>${mine ? ` <em>${t("me")}</em>` : ""}</td>
        <td class="num">${done}/${l.days}</td>
        <td class="num">${pay ? formatNight(pay.refundQ) : ""}</td>
        <td class="num">${pay ? formatNight(pay.bonusQ) : ""}</td>
        <td class="num">${pay ? `<b>${formatNight(pay.payoutQ)}</b>${l.claimed.member(pid) ? ` <em>${t("claimed")}</em>` : ""}` : ""}</td></tr>`;
    })
    .join("");

  const ready = !!contract && !!secret && !busy;
  const btns: string[] = [];
  if (st === "matching" && !joined && l.participants < l.capacity) btns.push(`<button class="btn" id="lvJoin" ${ready ? "" : "disabled"}>${t("join", { amount: formatNight(l.stake) })}</button>`);
  if (st === "ended" && nowSec() >= l.startTime + l.days * DAY_SECONDS + FINALIZE_DELAY_SECONDS) btns.push(`<button class="btn" id="lvFinal" ${ready ? "" : "disabled"}>${t("finalize")}</button>`);
  if (st === "settled" && joined && !claimedMine) btns.push(`<button class="btn" id="lvClaim" ${ready ? "" : "disabled"}>${t("claim")}</button>`);
  if (st === "canceled" && joined && !claimedMine) btns.push(`<button class="btn" id="lvRefund" ${ready ? "" : "disabled"}>${t("refund")}</button>`);

  body.innerHTML = `
    <h1>${esc(deployment.title ?? exerciseLabel(exercise))}</h1>
    <p class="status">${statusLabel(st, day)}${st === "matching" ? ` ${t("startsIn", { time: fmtDate(Number(l.startTime) * 1000) })}` : ""}${joined ? "" : id ? ` <span class="muted">${t("notJoined")}</span>` : ""}</p>
    <div class="meta">
      <span>${t("exercise")}<b>${exerciseLabel(exercise)}</b></span>
      <span>${t("target")}<b>${t("targetVal", { reps: String(l.dailyReps), days: String(l.days) })}</b></span>
      <span>${t("stake")}<b>${formatNight(l.stake)}</b></span>
      <span>${t("people")}<b>${l.participants}/${l.capacity}</b></span>
      <span>${t("pot")}<b>${formatNight(l.stake * l.participants)}</b></span>
      <span>${t("winners")}<b>${l.winners}</b></span>
      ${l.phase === Phase.settled ? `<span>${t("forfeited")}<b>${formatNight(l.forfeited)}</b></span>` : ""}
    </div>
    ${btns.length ? `<div class="actions">${btns.join("")}</div>` : ""}
    <div class="panel"><h2>${t("participants")}</h2>
      ${rows ? `<div class="scroll"><table><thead><tr><th>${t("thWho")}</th><th class="num">${t("thDone")}</th><th class="num">${t("thRefund")}</th><th class="num">${t("thBonus")}</th><th class="num">${t("thPayout")}</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="empty">${t("nobody")}</p>`}
    </div>`;

  on("lvJoin", () =>
    run(t("joined"), async () => {
      const { unshieldedAddress } = await api!.getUnshieldedAddress();
      await contract!.callTx.join(userAddressFromBech32(unshieldedAddress), secret!);
    }),
  );
  on("lvFinal", () =>
    run(t("finalize"), async () => {
      const a = finalizeArgs({ stake: l.stake, days: l.days, participants: l.participants, totalDone: l.totalDone, winners: l.winners });
      await contract!.callTx.finalize(a.forfeitedQ, a.feeQ);
    }),
  );
  on("lvClaim", () =>
    run(t("claim"), async () => {
      const a = claimArgs({ stake: l.stake, days: l.days, participants: l.participants, winners: l.winners }, l.forfeited, l.doneDays.lookup(id!));
      await contract!.callTx.claim(secret!, a.refundQ, a.bonusQ, a.payoutQ);
    }),
  );
  on("lvRefund", () => run(t("refund"), async () => void (await contract!.callTx.refund(secret!))));
}

function drawWorkout() {
  const el = $("#workout");
  const l = ledger;
  const id = myId();
  let key = "none";
  if (l && id && deployment && status(l) === "active" && l.payTo.member(id)) {
    const day = dayOf(l);
    const done = l.nextDay.lookup(id) > BigInt(day);
    key = `${deployment.contractAddress}|${day}|${done}`;
    if (key === workoutKey) return;
    workoutKey = key;
    cleanupWorkout?.();
    cleanupWorkout = null;
    if (done) {
      el.innerHTML = `<div class="panel"><h2>${t("todayWorkout")}</h2><p>${t("dayDone", { day: day + 1 })}</p></div>`;
      return;
    }
    const dep = deployment;
    cleanupWorkout = mountWorkout(el, {
      exercise: dep.exercise ?? "jumping_jack",
      target: Number(l.dailyReps),
      title: t("dayWorkout", { day: day + 1 }),
      onSubmit: async (reps) => {
        let res: Response;
        try {
          res = await fetch(`${ATTESTER_URL}/attest`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contractAddress: dep.contractAddress, participant: toHex(id), reps }),
          });
        } catch {
          throw new Error(t("attesterDown"));
        }
        const body = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !body.ok) throw new Error(body.error ?? t("attesterDown"));
        toast(t("recorded"));
        await refresh();
      },
    });
    return;
  }
  if (key === workoutKey) return;
  workoutKey = key;
  cleanupWorkout?.();
  cleanupWorkout = null;
  el.innerHTML = "";
}
