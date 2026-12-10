/**
 * Password-based encryption for data published on a public static host.
 * JSON -> gzip -> AES-256-GCM (256-bit symmetric cipher, post-quantum secure under NIST CNSA 2.0).
 *
 * v2 (current): Argon2id (memory-hard KDF, OWASP #1 recommendation against offline cracking) + AES-256-GCM.
 * v1 (legacy):  PBKDF2-HMAC-SHA256 (600,000 iterations) + AES-256-GCM — kept readable for seamless migration.
 */

import { argon2idAsync } from '@noble/hashes/argon2.js';

export interface EncryptedPayloadV1 {
  v: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  data: string;
}

export interface EncryptedPayloadV2 {
  v: 2;
  kdf: 'Argon2id';
  /** Memory cost in KiB (65536 = 64 MiB). */
  m: number;
  /** Time cost (iterations). */
  t: number;
  /** Parallelism. */
  p: number;
  salt: string;
  iv: string;
  data: string;
}

export type EncryptedPayload = EncryptedPayloadV1 | EncryptedPayloadV2;

/** OWASP Argon2id parameters: 64 MiB RAM, 3 passes, 1 lane -> 256-bit AES key. */
const ARGON2_M = 65_536;
const ARGON2_T = 3;
const ARGON2_P = 1;
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const BASE64_CHUNK = 0x8000;

export class WrongPasswordError extends Error {}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK));
  }
  return btoa(bin);
}

type Bytes = Uint8Array<ArrayBuffer>;

function fromBase64(b64: string): Bytes {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

async function transform(bytes: Bytes, stream: CompressionStream | DecompressionStream): Promise<Bytes> {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

async function deriveKeyPbkdf2(password: string, salt: Bytes, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function deriveKeyArgon2id(password: string, salt: Bytes, m: number, t: number, p: number): Promise<CryptoKey> {
  const raw = await argon2idAsync(new TextEncoder().encode(password), salt, { m, t, p, dkLen: KEY_BYTES });
  const keyBytes = new Uint8Array(raw);
  return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptJson(value: unknown, password: string): Promise<EncryptedPayloadV2> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKeyArgon2id(password, salt, ARGON2_M, ARGON2_T, ARGON2_P);
  const plain = await transform(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  return {
    v: 2,
    kdf: 'Argon2id',
    m: ARGON2_M,
    t: ARGON2_T,
    p: ARGON2_P,
    salt: toBase64(salt),
    iv: toBase64(iv),
    data: toBase64(cipher),
  };
}

export async function decryptJson<T>(payload: EncryptedPayload, password: string): Promise<T> {
  const salt = fromBase64(payload.salt);
  const key =
    payload.v === 2
      ? await deriveKeyArgon2id(password, salt, payload.m, payload.t, payload.p)
      : await deriveKeyPbkdf2(password, salt, payload.iterations);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(payload.iv) }, key, fromBase64(payload.data));
  } catch {
    throw new WrongPasswordError();
  }
  const json = await transform(new Uint8Array(plain), new DecompressionStream('gzip'));
  return JSON.parse(new TextDecoder().decode(json)) as T;
}
