import argon2 from "argon2";
import bcrypt from "bcryptjs";

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { ...ARGON2_OPTIONS, raw: false });
}

/**
 * Verify both the new Argon2id format and legacy bcrypt hashes.
 * Legacy hashes are marked for rehashing after a successful login.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<{ valid: boolean; needsRehash: boolean }> {
  try {
    if (storedHash.startsWith("$argon2id$")) {
      return {
        valid: await argon2.verify(storedHash, password),
        needsRehash: false,
      };
    }

    if (/^\$2[aby]\$/.test(storedHash)) {
      const valid = await bcrypt.compare(password, storedHash);
      return {
        valid,
        needsRehash: valid,
      };
    }
  } catch {
    // Treat malformed or unsupported password hashes as invalid credentials.
  }

  return { valid: false, needsRehash: false };
}
