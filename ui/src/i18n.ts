export type Lang = "ko" | "en";

const ko = {
  appTitle: "Fit Challenge",
  modeDemo: "체험",
  modeLive: "Preview 네트워크",
  install: "앱 설치",
  language: "언어",

  // shared
  night: "NIGHT",
  exercise: "운동",
  target: "목표",
  targetVal: "{reps}회 × {days}일",
  stake: "참가비",
  pot: "모인 금액",
  people: "인원",
  start: "시작",
  winners: "완주",
  forfeited: "실패 몫",
  fee: "수수료 1%",
  participants: "참가자",
  nobody: "참가자 없음",
  thWho: "참가자",
  thDays: "기록",
  thDone: "완료",
  thRefund: "환급",
  thBonus: "보너스",
  thPayout: "지급",
  me: "나",
  claimed: "수령 완료",
  stMatching: "모집 중",
  stActive: "{day}일차 진행 중",
  stEnded: "종료 정산 대기",
  stSettled: "정산 완료",
  stCanceled: "인원 미달 취소",
  join: "{amount} NIGHT 걸고 참가",
  joined: "참가 완료",
  claim: "지급액 받기",
  refund: "참가비 돌려받기",
  finalize: "정산하기",
  received: "{amount} NIGHT 수령",
  startsIn: "{time} 시작",

  // demo
  actingAs: "사용자",
  admin: "관리자",
  addPerson: "이름 추가",
  balance: "잔액",
  earned: "수수료 수입",
  demoBadge: "로컬 체험 데이터",
  challenges: "챌린지",
  noChallenges: "챌린지 없음",
  practice: "연습",
  practiceSub: "기록 없이 카운터만",
  newChallenge: "새 챌린지",
  title: "제목",
  defaultTitle: "1월 팔벌려뛰기",
  repsPerDay: "하루 목표",
  days: "기간",
  startAt: "시작 시각",
  create: "만들기",
  created: "챌린지 생성",
  resetDemo: "체험 데이터 초기화",
  resetConfirm: "체험 데이터를 모두 지울까요",
  devClock: "시간 이동",
  plusHour: "+1시간",
  plusDay: "+1일",
  nameRule: "영문 소문자 숫자 2~20자",

  // live
  contract: "컨트랙트",
  contractInput: "컨트랙트 주소",
  open: "열기",
  noDeployment: "배포된 챌린지 없음",
  connect: "Lace 연결",
  connected: "연결됨",
  noWallet: "Lace 지갑 필요",
  getLace: "Lace 설치",
  password: "로컬 저장 비밀번호",
  passwordHint: "이 기기에 비밀키를 암호화해 저장",
  unlock: "확인",
  dust: "DUST",
  working: "처리 중",
  txDone: "트랜잭션 완료",
  attesterDown: "인증 서버 연결 실패",
  notJoined: "참가하지 않음",

  // workout
  todayWorkout: "오늘 운동",
  dayDone: "{day}일차 기록 완료",
  dayWorkout: "{day}일차 운동",
  counter: "카메라 카운터",
  cameraOff: "카메라 꺼짐",
  loadingModel: "자세 인식 모델 불러오는 중",
  pressStart: "카메라 시작 후 운동",
  startCamera: "카메라 시작",
  stopCamera: "카메라 끄기",
  resetCount: "다시 세기",
  submit: "{reps}회 제출",
  privacy: "영상 저장 없음 횟수만 전송",
  cameraError: "카메라 오류 {msg}",
  stepBack: "전신이 보이게 뒤로",
  recorded: "기록 완료",
  notEnough: "횟수 부족",

  exJumpingJack: "팔벌려뛰기",
  exSquat: "스쿼트",
  exHighKnees: "제자리 무릎 들기",
  hintJumpingJack: "손끝부터 발끝까지 화면 안에",
  hintSquat: "엉덩이 무릎 발목이 보이게 살짝 옆으로",
  hintHighKnees: "정면에서 무릎을 엉덩이 높이까지",

  phOpen: "벌림",
  phClosed: "모음",
  phUp: "일어섬",
  phDown: "앉음",
  phKneeUp: "무릎 올림",
  phRunning: "진행",
  phReady: "준비",
};

type Dict = typeof ko;
export type Key = keyof Dict;

const en: Dict = {
  appTitle: "Fit Challenge",
  modeDemo: "Demo",
  modeLive: "Preview network",
  install: "Install app",
  language: "Language",

  night: "NIGHT",
  exercise: "Exercise",
  target: "Target",
  targetVal: "{reps} reps × {days} days",
  stake: "Stake",
  pot: "Pot",
  people: "People",
  start: "Start",
  winners: "Finishers",
  forfeited: "Forfeited",
  fee: "Fee 1%",
  participants: "Participants",
  nobody: "No participants",
  thWho: "Who",
  thDays: "Days",
  thDone: "Done",
  thRefund: "Refund",
  thBonus: "Bonus",
  thPayout: "Payout",
  me: "you",
  claimed: "Claimed",
  stMatching: "Open to join",
  stActive: "Day {day}",
  stEnded: "Ended, awaiting settlement",
  stSettled: "Settled",
  stCanceled: "Canceled, not enough people",
  join: "Join with {amount} NIGHT",
  joined: "Joined",
  claim: "Claim payout",
  refund: "Get stake back",
  finalize: "Settle",
  received: "Received {amount} NIGHT",
  startsIn: "Starts {time}",

  actingAs: "User",
  admin: "admin",
  addPerson: "Add name",
  balance: "Balance",
  earned: "Fees earned",
  demoBadge: "Local demo data",
  challenges: "Challenges",
  noChallenges: "No challenges",
  practice: "Practice",
  practiceSub: "Counter only, nothing recorded",
  newChallenge: "New challenge",
  title: "Title",
  defaultTitle: "January jumping jacks",
  repsPerDay: "Reps per day",
  days: "Days",
  startAt: "Start time",
  create: "Create",
  created: "Challenge created",
  resetDemo: "Reset demo data",
  resetConfirm: "Clear all demo data?",
  devClock: "Time travel",
  plusHour: "+1 hour",
  plusDay: "+1 day",
  nameRule: "2 to 20 lowercase letters or digits",

  contract: "Contract",
  contractInput: "Contract address",
  open: "Open",
  noDeployment: "No deployed challenge",
  connect: "Connect Lace",
  connected: "Connected",
  noWallet: "Lace wallet required",
  getLace: "Get Lace",
  password: "Local storage password",
  passwordHint: "Encrypts your secret on this device",
  unlock: "OK",
  dust: "DUST",
  working: "Working",
  txDone: "Transaction confirmed",
  attesterDown: "Could not reach the attester",
  notJoined: "Not joined",

  todayWorkout: "Today",
  dayDone: "Day {day} recorded",
  dayWorkout: "Day {day} workout",
  counter: "Camera counter",
  cameraOff: "Camera off",
  loadingModel: "Loading pose model",
  pressStart: "Start the camera and go",
  startCamera: "Start camera",
  stopCamera: "Stop camera",
  resetCount: "Reset",
  submit: "Submit {reps} reps",
  privacy: "No video stored, only the count is sent",
  cameraError: "Camera error {msg}",
  stepBack: "Step back, full body in view",
  recorded: "Recorded",
  notEnough: "Not enough reps",

  exJumpingJack: "Jumping jacks",
  exSquat: "Squats",
  exHighKnees: "High knees",
  hintJumpingJack: "Hands to feet inside the frame",
  hintSquat: "Turn slightly so hip, knee and ankle show",
  hintHighKnees: "Face the camera, knees to hip height",

  phOpen: "open",
  phClosed: "closed",
  phUp: "up",
  phDown: "down",
  phKneeUp: "knee up",
  phRunning: "going",
  phReady: "ready",
};

const DICTS: Record<Lang, Dict> = { ko, en };
export const LANGS: { id: Lang; label: string }[] = [
  { id: "ko", label: "한국어" },
  { id: "en", label: "English" },
];

const LANG_KEY = "fit.lang";

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "ko" || saved === "en") return saved;
  } catch {
    /* storage unavailable */
  }
  return typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("ko") ? "ko" : "en";
}

let current: Lang = initialLang();

export const lang = () => current;

export function setLang(l: Lang) {
  current = l;
  try {
    localStorage.setItem(LANG_KEY, l);
  } catch {
    /* ignore */
  }
  document.documentElement.lang = l;
}

export function t(key: Key, params: Record<string, string | number> = {}): string {
  return DICTS[current][key].replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? `{${k}}`));
}

export function missingKeys(): string[] {
  const out: string[] = [];
  for (const [l, d] of Object.entries(DICTS)) for (const k of Object.keys(ko)) if (!(k in d)) out.push(`${l}.${k}`);
  return out;
}

/** strings that must never show up in UI copy */
export const BANNED = ["·", "—", "핵심"];
export function bannedHits(): string[] {
  const out: string[] = [];
  for (const [l, d] of Object.entries(DICTS))
    for (const [k, v] of Object.entries(d)) {
      if (BANNED.some((b) => v.includes(b))) out.push(`${l}.${k}`);
      if (l === "ko" && /[.,]$/.test(v)) out.push(`${l}.${k} ends with punctuation`);
    }
  return out;
}
