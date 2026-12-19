import { describe, expect, it } from "vitest";
import { isCaptchaError } from "./captcha";

describe("isCaptchaError", () => {
  it("reconhece a recusa do captcha pelo código ou pela mensagem", () => {
    expect(isCaptchaError({ code: "captcha_failed" })).toBe(true);
    expect(
      isCaptchaError({
        message: "captcha protection: request disallowed (timeout-or-duplicate)",
      }),
    ).toBe(true);
  });

  it("não confunde com outros erros de login", () => {
    expect(isCaptchaError({ message: "Invalid login credentials" })).toBe(false);
    expect(isCaptchaError({ code: "over_email_send_rate_limit" })).toBe(false);
  });
});
