import { z } from "zod";

/**
 * D9/D11 (pre-launch prep): the forgotten-password request.
 *
 * The email rule matches `createReservationForm`'s existing guest-email refine rather than
 * `z.string().email()`, because zod 4 deprecated the bare method and the repo already
 * settled on the `refine(safeParse)` shape. One rule, one spelling.
 *
 * There is deliberately no "email exists" check: whether an address has an account is not
 * something this form may reveal. Supabase answers the same way either way, and the UI must
 * not undo that — see D-nav in step 6.2.
 */
export const RECOVERY_MESSAGE_KEYS = {
  emailRequired: "forgotPasswordForm.validation.emailRequired",
  emailInvalid: "forgotPasswordForm.validation.emailInvalid",
} as const;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, RECOVERY_MESSAGE_KEYS.emailRequired)
    .refine(
      (value) => z.string().email().safeParse(value).success,
      RECOVERY_MESSAGE_KEYS.emailInvalid,
    ),
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

/**
 * The redirect the recovery mail points back at.
 *
 * D12: built with `withLang` so the host lands in the language they were reading when they
 * asked — the same rule every in-app link already follows (lang.ts D24). `en` is omitted,
 * which is `withLang`'s own behaviour, so the default URL stays clean.
 */
export const RECOVERY_CALLBACK_PATH = "/update-password";