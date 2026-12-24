// Passwords are never stored. The table holds a salt and a hash made by a slow function.
import crypto from "node:crypto";

// The cost of the hash: OWASP's minimum for scrypt. maxmem has to be raised for it, or scryptSync throws.
export const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

// S04 step 1: write hashPassword(password).
// Make 16 random bytes for the salt, hash the password with it the same way verifyPassword does,
// and return the salt and the hash as hex text joined by a colon.
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64, COST);
  return salt.toString("hex") + ":" + hash.toString("hex");
}

// Hashes what was typed with the stored salt and compares the two hashes in constant time.
export function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored || "").split(":");
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(String(password), Buffer.from(saltHex, "hex"), 64, COST);
  const want = Buffer.from(hashHex, "hex");
  return want.length === hash.length && crypto.timingSafeEqual(hash, want);
}

// A stored value that no password matches. Session 4's extension uses it.
export const DUMMY_HASH = "00".repeat(16) + ":" + "00".repeat(64);
