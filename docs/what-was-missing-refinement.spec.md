# what-was-missing-refinement — spec

Three small corrections the operator filed against the just-landed pre-launch work, plus one
backend defect found while filing them. Two are layout fixes on already-built surfaces; the third
is a wrong-result bug in the evidence archive's zip.

Source: `docs/what-was-missing-refinement.md` (the operator's own list).

**Repos:** `covera` (FE, branch `feature/48_additional-fixes`) and `covera-hono` (BE, branch
`feature/48_pre-launch-finishes`).

## Intent

1. **The link-language label costs a line on mobile.** The Access-links card and the Guest-message
   card each render a small "Language" caption beside the language control. Below `md` that caption
   pushes the control onto its own line for no gain — the control is self-evident next to a link and
   a message. Drop the caption on mobile only; desktop keeps it.
2. **The "optional" badge breaks the photo row's alignment.** The badge sits between a slot's label
   and its photo, so optional slots render their photo one line lower than required slots. Move the
   badge below the photo (or the empty placeholder) so every photo in the row sits on one line.
3. **The evidence zip carries photos of undamaged assets.** A host downloaded a claim's archive and
   found before photos for assets the claim never named. The archive appends a "pre" half built from
   the stay's proof shots, which cover the whole apartment; only the claim's assets belong in it.

## Behaviour after this lands

| Surface | Component / symbol | Change | i18n |
| --- | --- | --- | --- |
| `/apartments/:id/reservations/:rid` — Access-links card | `src/components/host/ReservationLinksSection.tsx` | The `reservationPage.links.languageLabel` caption renders only at `md` and up | no key change |
| `/apartments/:id/reservations/:rid` — Guest-message card | `src/components/host/GuestInspectionSection.tsx` | The `guestInspectionMessage.languageLabel` caption renders only at `md` and up | no key change |
| `/incident/:incidentId/proofs` | `src/components/host/incident/IncidentItemEvidence.tsx` | The `incidentPage.evidence.optionalBadge` caption renders BELOW the photo/placeholder | no key change |
| `/apartments/:id/reservations/:rid/incident` | same component (the incident page renders it too) | same | no key change |
| `GET /incidents/:id/evidence/archive` | `covera-hono` `incidentsService.evidenceArchive` + `beforePhotoRows` | The `_pre` half carries only assets named in the claim, numbered by the claim item's ordinal | n/a |

**Mobile detection.** Both FE surfaces branch on `useIsMobile()` (`src/hooks/useIsMobile.ts`),
which returns `false` — desktop — where `window.matchMedia` is absent (jsdom). This is the
operator's stated mechanism, not a CSS `md:` class.

**Badge placement.** The badge is a sibling of the label and of the photo/placeholder inside the
slot's `<li>`; it renders in every slot state (empty placeholder and filled photo alike).

## Data

- **No new API surface.** No generated-client change (`src/api/generated/` is untouched by hand —
  invariant 1).
- **No locale change.** Every key used here already exists in all four locales; no key is added,
  renamed, or removed. `optionalBadge` and both `languageLabel` keys keep their current values.
- **No route change.** All three surfaces already exist and are already reachable.
- **The archive's contract is unchanged**: same path, same `Content-Type: application/zip`, same
  `Content-Disposition` envelope, same "bytes go out exactly as R2 returns them" rule. Only the set
  of entries *inside* the zip narrows.

## Invariants this feature must not break

Inherited from `CLAUDE.md`'s list (1–8), plus:

- **9.** The guest link builders are single-sourced: `inspectionGuestUrl` and `accessLinkUrl` each
  have exactly one definition and are the only place a share URL is assembled.
- **10.** Every share surface renders the guest-message template through exactly one
  `t("guestInspectionMessage.messageTemplate", …)` call. This feature edits two of those surfaces and
  must not add or remove a call.
- **11.** The archive re-encodes nothing. `append` still passes the R2 body straight through to the
  zip, so EXIF survives.
- **12 (new).** The archive's `_pre` entries are a subset of the claim's assets — a shot covering an
  asset the claim does not name contributes no file.

## Out of scope

- The reservations-table guest-message popover (`GuestInspectionMessage.tsx`) — its label renders
  *inside* the field and is deliberately unchanged (D2).
- Any change to the archive's **post** half, its file naming scheme, its path, or its envelope.
- The `pre`/`post`/`doc` `ArchiveKind` union and `evidenceArchiveKind` — untouched (D13).
- Renaming, re-slotting, or re-translating any locale key.
- The mobile breakpoint itself, or `useIsMobile`'s behaviour.
- Ticket-style "while we're here" cleanups on the four files touched.

## Open questions

_none — every open choice is closed in `what-was-missing-refinement.decisions.md`._
