import { Buffer } from 'node:buffer';
import { HDWallet, Roles, createKeystore, validateMnemonic } from '@midnightntwrk/wallet-sdk';
import { mnemonicToSeedSync } from '@scure/bip39';
import { NETWORK_ID } from './config.js';

export const seedFromMnemonic = (phrase: string): Uint8Array => {
  const mnemonic = phrase.trim().toLowerCase().split(/\s+/).join(' ');
  if (!validateMnemonic(mnemonic)) throw new Error('WALLET_MNEMONIC is not a valid BIP-39 phrase');
  return mnemonicToSeedSync(mnemonic);
};

export const seedFromHex = (hex: string): Uint8Array => {
  if (!/^(?:[0-9a-fA-F]{2}){16,64}$/.test(hex)) throw new Error('WALLET_SEED must be 32 to 128 hex characters');
  return Buffer.from(hex, 'hex');
};

/** Wallet secret from .env: a recovery phrase or a hex seed. */
export const readSeed = (): Uint8Array => {
  if (process.env.WALLET_MNEMONIC) return seedFromMnemonic(process.env.WALLET_MNEMONIC);
  if (process.env.WALLET_SEED) return seedFromHex(process.env.WALLET_SEED.trim());
  throw new Error('Set WALLET_MNEMONIC or WALLET_SEED in .env');
};

export const deriveWalletKeys = (seed: Uint8Array) => {
  const hd = HDWallet.fromSeed(seed);
  if (hd.type !== 'seedOk') throw new Error('Invalid seed');
  const result = hd.hdWallet.selectAccount(0).selectRoles([Roles.Zswap, Roles.NightExternal, Roles.Dust]).deriveKeysAt(0);
  if (result.type !== 'keysDerived') throw new Error('Key derivation failed');
  hd.hdWallet.clear();
  const seeds = {
    shielded: result.keys[Roles.Zswap],
    unshielded: result.keys[Roles.NightExternal],
    dust: result.keys[Roles.Dust],
  };
  return { seeds, unshieldedKeystore: createKeystore({ kind: 'schnorr', secret: seeds.unshielded }, NETWORK_ID) };
};

export type WalletKeys = ReturnType<typeof deriveWalletKeys>;

/** The attester secret (32 bytes hex) that controls markDay. */
export const readAttesterSecret = (): Uint8Array => {
  const hex = process.env.ATTESTER_SECRET?.trim();
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('Set ATTESTER_SECRET (64 hex characters) in .env. Run npm run keygen -w @fit-challenge/cli');
  return Uint8Array.from(Buffer.from(hex, 'hex'));
};
