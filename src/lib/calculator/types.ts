/**
 * The four form steps plus the results view (D6). `results` is a view over the values the
 * other four collected, so it has no fields and no entry in `STEP_FIELDS`.
 *
 * `profile` leads because who is answering changes how every later figure is read: a host's
 * profit is revenue minus every cost, an operator's is the management fee minus the costs the
 * operator actually carries.
 */
export type StepId = "profile" | "revenue" | "costs" | "risks" | "results";

/** The form steps only, in order. The step indicator and the page both walk this. */
export const FORM_STEPS = ["profile", "revenue", "costs", "risks"] as const;
export type FormStepId = (typeof FORM_STEPS)[number];

/**
 * Enum value lists. Every value is a locale key (D20): `enum.<fieldKey>.<value>` for
 * `kind: "enum"`, and the shared `enum.yesNo.<value>` for `kind: "yesNo"`.
 *
 * No list has an i18next plural form — `three_plus` is its own key, never `three+` (D22).
 */
export const CHECKIN_MODES = ["self_checkin", "mixed", "in_person"] as const;
export const DAMAGE_FREQUENCIES = ["none", "one_two", "three_plus"] as const;
export const CLAIM_OUTCOMES = ["paid_full", "paid_partial", "denied_or_unclaimed"] as const;
export const PRE_STAY_STORAGE = ["chat_or_gallery", "live_timestamped"] as const;
export const YES_NO = ["yes", "no"] as const;

/**
 * Who is filling the form in. The two roles read the same figures as different businesses.
 *
 * The values are `owner` and `operator` — the user-facing copy calls the owner a HOST, because
 * that is what the trade calls them, but the value deliberately is not `"host"`: `host` is a
 * value of the AUTH role in `src/lib/router/access.ts`, and reusing the word in a second
 * vocabulary is how a comparison against the wrong one stops being visible in a diff.
 */
export const PARTIES = ["owner", "operator"] as const;

/**
 * Who carries a cost category. `owner` and `operator` are the two parties on the form; `shared`
 * splits the line between them, which is what a "we go halves on repairs" arrangement is.
 */
export const RESPONSIBILITIES = ["owner", "operator", "shared"] as const;

/** Cancellations the answering party made themselves in the last 12 months. */
export const CANCELLATION_COUNTS = ["none", "one_two", "three_plus"] as const;

export type CheckinMode = (typeof CHECKIN_MODES)[number];
export type DamageFrequency = (typeof DAMAGE_FREQUENCIES)[number];
export type ClaimOutcome = (typeof CLAIM_OUTCOMES)[number];
export type PreStayStorage = (typeof PRE_STAY_STORAGE)[number];
export type YesNo = (typeof YES_NO)[number];
export type Party = (typeof PARTIES)[number];
export type Responsibility = (typeof RESPONSIBILITIES)[number];
export type CancellationCount = (typeof CANCELLATION_COUNTS)[number];

/** Whether a number in the results breakdown came from the visitor or a default (D8). */
export type ValueOrigin = "entered" | "defaulted";
