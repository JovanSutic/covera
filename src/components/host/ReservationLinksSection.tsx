/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Check, Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ActionButton } from "@/components/shared/ActionButton";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatusChip } from "@/components/shared/StatusChip";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  specialAccessListQueryKey,
  useSpecialAccessList,
} from "@/lib/api/queries/specialAccess";
import {
  createSpecialAccess,
  revokeSpecialAccess,
} from "@/lib/api/specialAccess";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import type { ActionWindow } from "@/lib/helpers/actionWindows";
import type { ClaimTone } from "@/lib/helpers/claimStatus";
import { accessLinkUrl } from "@/lib/helpers/accessLinkUrl";
import {
  grantState,
  grantStateLabelKey,
  isRevocable,
  latestGrant,
  type GrantState,
} from "@/lib/helpers/specialAccessState";
import { SUPPORTED_LANGS, type AppLang } from "@/lib/router/lang";

interface ReservationLinksSectionProps {
  /** The reservation the links are scoped to. */
  reservationId: string;
  /** For the apartment's reservation list invalidation after a revoke (invariant 6). */
  apartmentId: string;
  /**
   * The page's single clock, passed in rather than read here (invariant 10): the
   * reservation page already computes one `now`, and a second `Date.now()` in the same
   * render is a second answer to the same question. The list's chips are dated by it.
   */
  now: number;
  /**
   * Button 4's window, from the page's single `getActionWindows` call (invariant 9).
   * The rule needs the neighbouring stays, which the page already holds, so the section
   * is handed the answer rather than the inputs.
   */
  specialAccessWindow: ActionWindow;
}

/**
 * The chip's colour per grant state. `StatusChip` owns the tone→classes map, so this is the
 * only thing a caller decides: what a state MEANS. Active is the only state a host can still
 * act on; used is a fact, not a fault; expired and revoked are both over.
 */
const GRANT_TONES: Record<GrantState, ClaimTone> = {
  active: "success",
  used: "info",
  revoked: "danger",
  expired: "neutral",
};

/**
 * Prep 5 / the Feature section: a host with several apartments cannot always be on site,
 * so they mint a short-lived link for a photographer or a cleaner who has no account.
 *
 * The guest's own inspection link is NOT here: it lives beside the message that carries it
 * (`GuestInspectionSection`), because the two are only useful together. What is left is the
 * other half of the same idea — a link for someone the booking does not know — plus the list
 * that shows every link this reservation has, including the guest's.
 *
 * Button 4 is the CLEANER's link — an `inspection_proof` grant — and this section is now the
 * only surface that mints one. The guest's button used to mint the same object with the same
 * `reservationId`, which is what made a cleaner's link show up as the guest's; it creates the
 * reservation's inspection instead (`POST /inspections`), so the two no longer meet.
 *
 * D18: ONLY `inspection_proof` is offered. `damage_evidence` is in the API enum but no
 * endpoint accepts it, so a link minted with it would open nothing.
 *
 * D6: the LIST is the source of truth, not this component's memory. `GET
 * /special-access?reservationId=…` returns every grant for the stay — including the ones
 * minted in a previous session — so a reload no longer hides a live link, and any listed
 * grant can be revoked. Nothing is held in state: the create mutation refetches the list
 * instead of remembering the grant it just made (invariant 7).
 *
 * The copy affordance is `IncidentFieldLink`'s (D22): a readonly input, a copy button,
 * and a 2 s tick that clears the "Copied" label.
 *
 * Invariant 9: the button does no arithmetic of its own — `enabled` and its tooltip reason
 * are the page's `getActionWindows` answer for button 4.
 */
export function ReservationLinksSection({
  reservationId,
  apartmentId,
  now,
  specialAccessWindow,
}: ReservationLinksSectionProps) {
  const { t, i18n } = useTranslation("host");
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Refinement item 1 (this plan): the caption is desktop-only. `useIsMobile` is
  // false under jsdom (no `matchMedia`), so every existing test keeps the caption.
  const isMobile = useIsMobile();

  // D32: the link's language starts at the page's current language — resolved the way
  // `Header` resolves it (`i18n.language` narrowed to `AppLang`, falling back to `en`) — so a
  // host who never touches the control gets today's behaviour exactly. It is this section's
  // own state (D31): the guest's link has its own, in `GuestInspectionSection`.
  const currentLang: AppLang = SUPPORTED_LANGS.includes(i18n.language as AppLang)
    ? (i18n.language as AppLang)
    : "en";
  const [linkLang, setLinkLang] = useState<AppLang>(currentLang);

  const listQuery = useSpecialAccessList(reservationId);

  const grants = listQuery.data ?? [];

  // D14 (this plan): the card shows ONE link — the newest — at every width. The API lists
  // grants `createdAt DESC`, but the choice is made here rather than trusted: see the
  // helper's own note on why one comparison beats depending on the service's ordering.
  const latest = latestGrant(grants);

  const invalidateList = () => {
    // D6: the new grant appears because this read is refetched, not because the
    // component remembered it — and `SPECIAL_ACCESS_CREATE` is nothing's read key.
    queryClient.invalidateQueries({
      queryKey: specialAccessListQueryKey(reservationId),
    });
  };

  const specialAccessMutation = useMutation({
    mutationFn: () =>
      createSpecialAccess({ scope: "inspection_proof", reservationId }),
    onSuccess: () => {
      invalidateList();
      toast.success(t("reservationPage.links.created"));
    },
    onError: (error: any) => {
      toast.error(error?.error?.message || t("reservationPage.links.createError"));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (accessId: string) => revokeSpecialAccess(accessId),
    onSuccess: () => {
      invalidateList();
      queryClient.invalidateQueries({
        queryKey: [...QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT, apartmentId],
      });
      toast.success(t("reservationPage.links.revoked"));
    },
    onError: (error: any) => {
      toast.error(error?.error?.message || t("reservationPage.links.revokeError"));
    },
  });

  // The tick is a courtesy, exactly as in `IncidentFieldLink`: it clears the "Copied"
  // label without the host having to look at it. Not a timer in the data path.
  useEffect(() => {
    if (!copiedId) return;

    const timer = window.setTimeout(() => setCopiedId(null), 2_000);

    return () => window.clearTimeout(timer);
  }, [copiedId]);

  // D16: the accessId travels as a query parameter — the transport the backend reads. The
  // URL is DERIVED from the grant every render and never stored: a stored one would outlive
  // the `window.location.origin` it was built from. D5: it comes from the ONE builder for a
  // grant's link — the guest's own link is a different URL from a different builder.
  const copyLink = async (accessId: string) => {
    try {
      await navigator.clipboard.writeText(
        accessLinkUrl({
          apartmentId,
          reservationId,
          accessId,
          origin: window.location.origin,
          lang: linkLang,
        }),
      );
      setCopiedId(accessId);
    } catch {
      toast.error(t("reservationPage.links.copyError"));
    }
  };

  const specialAccessLabel = t("reservationPage.links.grantSpecialAccess");

  // D15/D17 (this plan): the newest link's own state and its in-flight revoke. Both are
  // null-safe because `latest` is undefined exactly when the list is empty — the branch
  // below renders nothing then, and the newest row reads neither.
  const state = latest ? grantState(latest, now) : null;
  const revokingLatest =
    revokeMutation.isPending && revokeMutation.variables === latest?.accessId;

  return (
    <SectionCard title={t("reservationPage.links.title")}>
      {/* Button 4 (D18). The cleaner collects the PRE-reservation state, so its window is
          the gap between the previous stay's check-out and this stay's check-in. */}
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("reservationPage.links.specialAccessIntro")}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ActionButton
          variant="primary"
          size="md"
          icon={<Camera className="w-4 h-4 shrink-0" />}
          label={
            specialAccessMutation.isPending
              ? t("reservationPage.links.creating")
              : specialAccessLabel
          }
          loading={specialAccessMutation.isPending}
          disabled={!specialAccessWindow.enabled}
          tooltip={t(specialAccessWindow.tooltipKey)}
          tooltipLabel={specialAccessLabel}
          onClick={() => specialAccessMutation.mutate()}
        />
      </div>

      {listQuery.isLoading && (
        <div className="mt-4 flex items-center" aria-busy="true">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-gray-400" />
        </div>
      )}

      {listQuery.isError && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {t("reservationPage.links.listError")}
        </div>
      )}

      {!listQuery.isLoading && !listQuery.isError && latest && state && (
        <>
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            {t("reservationPage.links.expiresHint")}
          </p>

          {/* D16 (this plan): the link is the FIRST thing in the row and takes the
              whole width below `md`; the controls wrap to the next line there and
              share the row above it. The break is pure CSS — `w-full` on the first
              child of a `flex-wrap` row IS the line break, so no breakpoint hook is
              needed and jsdom's missing `matchMedia` stays out of this file. */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full min-w-0 md:flex-1">
              <input
                readOnly
                value={accessLinkUrl({
                  apartmentId,
                  reservationId,
                  accessId: latest.accessId,
                  origin: window.location.origin,
                  lang: linkLang,
                })}
                aria-label={t("reservationPage.links.label")}
                onFocus={(event) => event.currentTarget.select()}
                className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-600 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* D17 (this plan): the state is stated only when it is NOT active. An
                  active link is the expected case and its chip is noise; expired (and
                  revoked/used, which are equally final) is the case the host must see. */}
              {state !== "active" && (
                <StatusChip tone={GRANT_TONES[state]} label={t(grantStateLabelKey(state))} />
              )}

              <ActionButton
                variant={copiedId === latest.accessId ? "neutral" : "info"}
                size="sm"
                icon={
                  copiedId === latest.accessId ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                  )
                }
                label={
                  copiedId === latest.accessId
                    ? t("reservationPage.links.copied")
                    : t("reservationPage.links.copy")
                }
                onClick={() => copyLink(latest.accessId)}
              />

              {/* D6: only an active grant is worth revoking — the rest are already
                  dead, and a revoke button on them would promise nothing. */}
              {isRevocable(state) && (
                <ActionButton
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="h-3.5 w-3.5 shrink-0" />}
                  label={
                    revokingLatest
                      ? t("reservationPage.links.revoking")
                      : t("reservationPage.links.revoke")
                  }
                  loading={revokingLatest}
                  disabled={revokeMutation.isPending}
                  onClick={() => revokeMutation.mutate(latest.accessId)}
                />
              )}

              {!isMobile && (
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {t("reservationPage.links.languageLabel")}
                </span>
              )}
              <LanguageSelect
                inline
                labelKey="reservationPage.links.languageLabel"
                value={linkLang}
                onChange={setLinkLang}
                className="w-24"
              />
            </div>
          </div>

          {grants.length > 1 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                {t("reservationPage.links.olderLinks", { count: grants.length - 1 })}
              </summary>
              <ul className="mt-3 space-y-3">
                {(latest ? grants.filter((grant) => grant.id !== latest.id) : []).map((grant) => {
                  const state = grantState(grant, now);
                  const revoking =
                    revokeMutation.isPending &&
                    revokeMutation.variables === grant.accessId;

                  return (
                    <li key={grant.id} className="flex flex-wrap items-center gap-2">
                      <input
                        readOnly
                        value={accessLinkUrl({
                          apartmentId,
                          reservationId,
                          accessId: grant.accessId,
                          origin: window.location.origin,
                          lang: linkLang,
                        })}
                        aria-label={t("reservationPage.links.label")}
                        onFocus={(event) => event.currentTarget.select()}
                        className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-600 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400"
                      />

                      <StatusChip
                        tone={GRANT_TONES[state]}
                        label={t(grantStateLabelKey(state))}
                      />

                      <ActionButton
                        variant={copiedId === grant.accessId ? "neutral" : "info"}
                        size="sm"
                        icon={
                          copiedId === grant.accessId ? (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 shrink-0" />
                          )
                        }
                        label={
                          copiedId === grant.accessId
                            ? t("reservationPage.links.copied")
                            : t("reservationPage.links.copy")
                        }
                        onClick={() => copyLink(grant.accessId)}
                      />

                      {/* D6: only an active grant is worth revoking — the rest are already
                          dead, and a revoke button on them would promise nothing. */}
                      {isRevocable(state) && (
                        <ActionButton
                          variant="danger"
                          size="sm"
                          icon={<Trash2 className="h-3.5 w-3.5 shrink-0" />}
                          label={
                            revoking
                              ? t("reservationPage.links.revoking")
                              : t("reservationPage.links.revoke")
                          }
                          loading={revoking}
                          disabled={revokeMutation.isPending}
                          onClick={() => revokeMutation.mutate(grant.accessId)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
        </>
      )}
    </SectionCard>
  );
}
