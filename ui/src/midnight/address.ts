import { MidnightBech32m, UnshieldedAddress } from '@midnightntwrk/wallet-sdk-address-format';
import type { UserAddress } from '@fit-challenge/contract';
import { NETWORK_ID } from './wallet';

/** Lace gives a Bech32m unshielded address; the contract stores its 32 bytes. */
export function userAddressFromBech32(addr: string): UserAddress {
  const decoded = MidnightBech32m.parse(addr).decode(UnshieldedAddress, NETWORK_ID);
  return { bytes: new Uint8Array(decoded.data) };
}
