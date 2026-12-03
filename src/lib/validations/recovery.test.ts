import { describe, expect, it } from "vitest";
import { RECOVERY_MESSAGE_KEYS, forgotPasswordSchema } from "./recovery";

describe("forgotPasswordSchema", () => {
  it("accepts an ordinary address", () => {
    expect(forgotPasswordSchema.safeParse({ email: "host@example.com" }).success).toBe(true);
  });

  it("requires a value, with the required key rather than the invalid one", () => {
    const result = forgotPasswordSchema.safeParse({ email: "" });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(RECOVERY_MESSAGE_KEYS.emailRequired);
  });

  it("rejects a malformed address with the invalid key", () => {
    for (const email of ["host", "host@", "@example.com", "host@example"]) {
      const result = forgotPasswordSchema.safeParse({ email });

      expect(result.success, email).toBe(false);
      expect(result.error?.issues[0]?.message, email).toBe(
        RECOVERY_MESSAGE_KEYS.emailInvalid,
      );
    }
  });
});