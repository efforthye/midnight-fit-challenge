import { DAY_SECONDS, FINALIZE_DELAY_SECONDS, MARK_GRACE_SECONDS, Phase, type Ledger } from '@fit-challenge/contract';
import { toHex } from '@fit-challenge/api';

export function currentDay(l: Ledger, nowSec = BigInt(Math.floor(Date.now() / 1000))): bigint | null {
  if (nowSec < l.startTime) return null;
  return (nowSec - l.startTime) / DAY_SECONDS;
}

export function statusOf(l: Ledger, nowSec = BigInt(Math.floor(Date.now() / 1000))): string {
  if (l.phase === Phase.settled) return 'settled';
  if (l.phase === Phase.canceled) return 'canceled';
  if (nowSec < l.startTime) return 'matching';
  if (l.participants < 2n) return 'canceled';
  const end = l.startTime + l.days * DAY_SECONDS;
  if (nowSec < end) return 'active';
  return nowSec >= end + FINALIZE_DELAY_SECONDS ? 'ended (finalize open)' : 'ended';
}

export function canMark(l: Ledger, who: Uint8Array, day: bigint, nowSec = BigInt(Math.floor(Date.now() / 1000))): string | null {
  if (l.phase !== Phase.open) return 'challenge closed';
  if (l.participants < 2n) return 'challenge did not start';
  if (day >= l.days) return 'day out of range';
  if (!l.payTo.member(who)) return 'not a participant';
  if (day < l.nextDay.lookup(who)) return 'day already recorded';
  const start = l.startTime + day * DAY_SECONDS;
  if (nowSec < start) return 'day has not started';
  if (nowSec >= start + DAY_SECONDS + MARK_GRACE_SECONDS) return 'day is closed';
  return null;
}

export function participantsOf(l: Ledger) {
  return [...l.payTo].map(([id]) => ({
    id: toHex(id),
    doneDays: l.doneDays.lookup(id),
    nextDay: l.nextDay.lookup(id),
    claimed: l.claimed.member(id),
  }));
}
