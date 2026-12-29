import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * OWASP-aligned memory-hard scrypt configuration using Node.js built-in crypto
 * (zero native compilation issues across Linux, macOS, Windows, and containers).
 * We do NOT weaken these parameters for low-tier compute limits.
 *
 * Parameters: N = 2^17 (131072), r = 8, p = 1 (~128 MiB RAM), 64-byte key, 16-byte salt.
 * Note: requires explicit maxmem because Node defaults to 32 MiB.
 */
export const SCRYPT_PARAMS = {
  N: 131_072,
  r: 8,
  p: 1,
  keyLength: 64,
  saltLength: 16,
  maxmem: 256 * 1024 * 1024,
} as const;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize('NFKC'),
      salt,
      SCRYPT_PARAMS.keyLength,
      {
        N: SCRYPT_PARAMS.N,
        r: SCRYPT_PARAMS.r,
        p: SCRYPT_PARAMS.p,
        maxmem: SCRYPT_PARAMS.maxmem,
      },
      (err, derived) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(derived);
      },
    );
  });
}

/**
 * Hashes a user password with a unique CSPRNG salt and encodes parameters for future rotation.
 * Format: scrypt$N=131072,r=8,p=1$<saltHex>$<hashHex>
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  if (plainPassword.length < 12) {
    throw new Error('Password must be at least 12 characters long.');
  }
  const salt = randomBytes(SCRYPT_PARAMS.saltLength);
  const derived = await deriveKey(plainPassword, salt);
  return `scrypt$N=${SCRYPT_PARAMS.N},r=${SCRYPT_PARAMS.r},p=${SCRYPT_PARAMS.p}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/**
 * Constant-time verification of a password against an encoded scrypt hash string.
 */
export async function verifyPassword(plainPassword: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, paramPart, saltHex, hashHex] = parts;
  if (!paramPart || !saltHex || !hashHex) {
    return false;
  }

  const expectedParams = `N=${SCRYPT_PARAMS.N},r=${SCRYPT_PARAMS.r},p=${SCRYPT_PARAMS.p}`;
  if (paramPart !== expectedParams) {
    return false;
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  if (salt.length !== SCRYPT_PARAMS.saltLength || expected.length !== SCRYPT_PARAMS.keyLength) {
    return false;
  }

  const derived = await deriveKey(plainPassword, salt);
  return timingSafeEqual(derived, expected);
}
