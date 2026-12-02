import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

// OWASP's scrypt option: N=2^15, r=8, p=3 (32 MiB working memory).
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const keyLength = 64;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const passwordHash = scryptSync(password, salt, keyLength, options).toString('hex');
  return { salt, passwordHash };
}

export function verifyPassword(password, salt, passwordHash) {
  const valid = typeof salt === 'string' && /^[a-f0-9]{32}$/.test(salt) &&
    typeof passwordHash === 'string' && /^[a-f0-9]{128}$/.test(passwordHash);
  const candidate = scryptSync(password, valid ? salt : '0'.repeat(32), keyLength, options);
  const expected = valid ? Buffer.from(passwordHash, 'hex') : Buffer.alloc(keyLength);
  return timingSafeEqual(candidate, expected) && valid;
}
