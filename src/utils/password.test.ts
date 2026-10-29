/// <reference types="jest" />

import bcrypt from "bcryptjs";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  test("hashes and verifies passwords with Argon2id", async () => {
    const hash = await hashPassword("correct horse battery staple");

    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(
      verifyPassword("correct horse battery staple", hash),
    ).resolves.toEqual({ valid: true, needsRehash: false });
    await expect(verifyPassword("wrong password", hash)).resolves.toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  test("verifies legacy bcrypt hashes and marks them for migration", async () => {
    const hash = await bcrypt.hash("legacy password", 4);

    await expect(verifyPassword("legacy password", hash)).resolves.toEqual({
      valid: true,
      needsRehash: true,
    });
    await expect(verifyPassword("wrong password", hash)).resolves.toEqual({
      valid: false,
      needsRehash: false,
    });
  });
});
