/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { toast } from "sonner";

import { ActionButton } from "@/components/shared/ActionButton";
import { CopyMessageBody } from "@/components/shared/CopyMessageSection";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { SectionCard } from "@/components/shared/SectionCard";
import { StatusChip } from "@/components/shared/StatusChip";
import Typography from "@/components/Typography";
import { useLoadedLanguage } from "@/hooks/useLoadedLanguage";
import { useIsMobile } from "@/hooks/useIsMobile";
import type {
  DetailedInspection,
  Inspection,
} from "@/api/generated/requests/types.gen";
import { createInspection } from "@/lib/api/inspections";
import { useInspection } from "@/lib/api/queries/inspection";
import { reservationQueryKey } from "@/lib/api/queries/reservation";
import { QUERY_ACTIONS } from "@/lib/api/queryKeys";
import type { ActionWindow } from "@/lib/helpers/actionWindows";
import { inspectionGuestUrl } from "@/lib/helpers/inspectionGuestUrl";
import { SUPPORTED_LANGS, type AppLang } from "@/lib/router/lang";
import { GuestFlagList } from "./GuestFlagList";

interface GuestInspectionSectionProps {
  /** The reservation the inspection belongs to. */
  reservationId: string;
  /** For the apartment's reservation list invalidation after a create. */
  apartmentId: string;
  /** The guest's name, which the message opens with. */
  guestName: string;
  /**
   * The reservation's inspection, when it has one — `reservation.inspection`, passed in rather
   * than re-read here. Its presence IS the section's second state: the flag and the message
   * appear together for it, and neither exists without it.
   *
   * It is NOT the grant list. A grant is a cleaner's or a photographer's credential, and both
   * buttons used to mint the same one, which is how a cleaner's link came to be reported here as
   * the guest's. The guest's link is this record.
   */
  inspection: Inspection | undefined;
  /**
   * Button 2's window, from the page's single `getActionWindows` call (invariant 9). Named
   * `createWindow` rather than `window`, which the message's URL builder reads.
   */
  createWindow: ActionWindow;
}

/**
 * The guest's inspection link, and the message that carries it.
 *
 * The two belong to ONE section because neither is any use alone: the message's only content is the
 * link, so a message with no link is a paragraph of text with a hole in it, and a link with no
 * message is a URL the host has to assemble themselves. So the section states what the link is for,
 * offers the button, and — as soon as the inspection exists — says so on the section itself and
 * reveals the text to send.
 *
 * The reveal is `inspection`, not a "just created it" flag: the reservation read is the source of
 * truth, so an inspection created in an earlier session shows the message too. Nothing here is held
 * in state — the create mutation refetches the reservation, the page re-renders with the new
 * `inspection`, and the message appears because that prop changed (invariant 7).
 *
 * The button CREATES the inspection (`POST /inspections`), which is why its window is
 * `getActionWindows`' — the endpoint's own refusals (`RESERVATION_NOT_COVERED`,
 * `INSPECTION_NO_PHOTO_PROOF`, `INSPECTION_WINDOW_EXPIRED`, `409 INSPECTION_ALREADY_EXISTS`) are
 * that rule, and a disabled button with a reason beats a toast.
 *
 * The link is button 2 of the four action windows. The CLEANER's link is button 4, in the Access
 * links card, which also lists and revokes every grant this reservation has — the guest's
 * inspection is not one of them and does not appear there.
 *
 * The message itself is `CopyMessageBody`, the same body and the same three strings the incident
 * page's Request text uses; only the URL differs, and that comes from the ONE builder
 * (`inspectionGuestUrl`, invariant 11).
 */
export function GuestInspectionSection({
  reservationId,
  apartmentId,
  guestName,
  inspection,
  createWindow,
}: GuestInspectionSectionProps) {
  const { t, i18n } = useTranslation("host");
  const queryClient = useQueryClient();

  // D31/D32: the GUEST's language, independent of the cleaner's link control. It starts at the
  // page's language — resolved the way `Header` resolves it — and drives both the link and the
  // copied message (D34).
  const currentLang: AppLang = SUPPORTED_LANGS.includes(i18n.language as AppLang)
    ? (i18n.language as AppLang)
    : "en";
  const [guestLang, setGuestLang] = useState<AppLang>(currentLang);

  // Refinement item 1 (this plan): the caption is desktop-only (D1/D2).
  const isMobile = useIsMobile();

  // D1 (this plan): `lng` alone does not translate — the chosen language's bundle has to be
  // fetched first, or `t` resolves the template through `fallbackLng` and the textarea stays in
  // the UI's language while the link still gets `?lang=`. `undefined` until it is there, which is
  // the fallback text for that frame and the correct thing to show.
  const messageLang = useLoadedLanguage(guestLang);

  // The guest's reports, for the list at the bottom of the section. The reservation's own
  // `inspection` is the bare type and carries no flags, so the DETAILED read is the only source
  // (D3) — and it is the same anonymous hook the guest page reads through, not a `withAuth()`
  // variant: nothing on this page's inspection read has ever been authenticated, and the flag
  // list does not change that.
  //
  // `enabled` is `Boolean(inspection)`, not the default `true`: without it a reservation with no
  // inspection yet would hold a query that never runs and never resolves (the hook's own doc
  // comment says so). The two casts are the hook's union return narrowed to the detailed shape the
  // `detailed: true` query actually asks for.
  const { data: detailed } = useInspection(inspection?.id, Boolean(inspection));
  const flags = (detailed as DetailedInspection | undefined)?.flags ?? [];
  const shots = (detailed as DetailedInspection | undefined)?.shots ?? [];

  // D10: the inspection is read from the RESERVATION, so the reservation is what this write
  // invalidates — and the apartment's list too, because the table renders the same fact on
  // every row (`ReservationRow.inspection`).
  const invalidateInspection = () => {
    queryClient.invalidateQueries({ queryKey: reservationQueryKey(reservationId) });
    queryClient.invalidateQueries({
      queryKey: [...QUERY_ACTIONS.RESERVATIONS_GET_BY_APARTMENT, apartmentId],
    });
  };

  const createMutation = useMutation({
    mutationFn: () => createInspection({ reservationId }),
    onSuccess: () => {
      invalidateInspection();
      toast.success(t("reservationPage.guestInspection.inspectionCreated"));
    },
    onError: (error: any) => {
      // Refetched on failure too: a `409 INSPECTION_ALREADY_EXISTS` — another tab, or a stale
      // window rule — means the record IS there, and the section should show it rather than
      // leave the host with an error and no link.
      invalidateInspection();
      toast.error(error?.error?.message || t("reservationPage.links.createError"));
    },
  });

  const createLabel = t("reservationPage.guestInspection.create");
  const messageTitle = t("reservationPage.guestMessage.title");

  return (
    <SectionCard
      title={t("reservationPage.guestInspection.title")}
      // The flag is on the SECTION, in its heading row: "the inspection exists" is a fact about
      // the whole section's contents, and it is the reason the message is on screen at all.
      action={
        inspection ? (
          <StatusChip
            tone="success"
            label={t("reservationPage.guestInspection.inspectionCreated")}
          />
        ) : undefined
      }
    >
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("reservationPage.guestInspection.intro")}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ActionButton
          variant="primary"
          size="md"
          icon={<Link2 className="w-4 h-4 shrink-0" />}
          label={
            createMutation.isPending
              ? t("reservationPage.links.creating")
              : createLabel
          }
          loading={createMutation.isPending}
          disabled={!createWindow.enabled}
          tooltip={t(createWindow.tooltipKey)}
          tooltipLabel={createLabel}
          onClick={() => createMutation.mutate()}
        />
      </div>

      {/* The message is ABSENT until the inspection exists, rather than empty: there is no URL to
          put in it, and a textarea the host cannot send is worse than no textarea. A rule that
          hides it is not the same as a rule that disables it — this one has nothing to show. */}
      {inspection && (
        <div className="mt-5 border-t border-gray-200 pt-5 dark:border-gray-800">
          <Typography type="h4" className="mb-3">
            {messageTitle}
          </Typography>

          <CopyMessageBody
            label={messageTitle}
            message={t("guestInspectionMessage.messageTemplate", {
              guestName,
              // Absolute, because the host pastes this into a message. D4: the ONE builder for
              // the guest's link — the inspection id, which is the whole credential the public
              // `/inspection/<id>` page needs.
              guestInspectionUrl: inspectionGuestUrl({
                inspectionId: inspection.id,
                origin: window.location.origin,
                lang: guestLang,
              }),
              // D34: the template itself is rendered in the GUEST's language, so the copied text
              // is readable to them even when the host's UI is in another one (D35). The URL
              // above keeps `guestLang` — the link is language-correct the moment it is minted,
              // and waiting for a bundle to name the guest's language in a URL would be wrong.
              lng: messageLang,
            })}
            copyLabel={t("guestInspectionMessage.copyButton")}
            copySuccess={t("guestInspectionMessage.toastCopySuccess")}
            copyError={t("guestInspectionMessage.toastCopyError")}
            hint={t("reservationPage.guestMessage.hint")}
            rows={6}
            action={
              // Prep item 2 (this plan): the control reads as one more control in the row
              // rather than a 56px form field. `inline` drops the in-field floating label, so
              // the label is rendered here, beside it (D4). No new translation key: this is the
              // same sentence the field label carried.
              <div className="flex items-center gap-2">
                {!isMobile && (
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {t("guestInspectionMessage.languageLabel")}
                  </span>
                )}
                <LanguageSelect
                  inline
                  labelKey="guestInspectionMessage.languageLabel"
                  value={guestLang}
                  onChange={setGuestLang}
                  className="w-24"
                />
              </div>
            }
          />
        </div>
      )}

      {/* The guest's reports, under the message that invited them. Its own block rather than part
          of the message's: the message is how the guest was ASKED, this is what they ANSWERED, and
          a host scanning the page for "did anything come back" should not have to read a URL to
          find out. Same wrapper classes as the block above so the two read as siblings.

          Read-only (D4): there is no resolve, dismiss or delete here, and none exists to call. */}
      {inspection && (
        <div className="mt-5 border-t border-gray-200 pt-5 dark:border-gray-800">
          <Typography type="h4" className="mb-3">
            {t("reservationPage.guestFlags.title")}
          </Typography>

          <GuestFlagList flags={flags} shots={shots} />
        </div>
      )}
    </SectionCard>
  );
}
