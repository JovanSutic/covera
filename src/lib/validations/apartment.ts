import { z } from "zod";
import { TIME_OF_DAY_PATTERN } from "@/lib/helpers/stayTimes";

/**
 * D1 (pre-launch prep): the apartment form's fields, extracted so the CREATE and EDIT
 * forms cannot drift — the same reason `createAlternativeDatesSchema` was extracted from
 * the reservation form. The strings are i18n KEYS, resolved by the caller's `t()`.
 *
 * `z.iso.time()` is deliberately NOT used: with the default precision it also accepts
 * `15:00:00`, which the input never sends, so the rule would be looser than the contract.
 * The backend validates the same shape (`TimeOfDaySchema`) and wins at runtime; this
 * schema exists so the host gets the message before the round trip.
 */
export const APARTMENT_TIME_MESSAGE_KEYS = {
  checkInTimeInvalid: "apartmentForm.validation.checkInTimeInvalid",
  checkOutTimeInvalid: "apartmentForm.validation.checkOutTimeInvalid",
} as const;

export const apartmentTimeSchema = (messageKey: string) =>
  z.string().regex(TIME_OF_DAY_PATTERN, messageKey);

export const apartmentFieldsSchema = {
  name: z.string().min(1, "createApartmentForm.validation.nameRequired"),
  address: z.string().min(1, "createApartmentForm.validation.addressRequired"),
  externalId: z.string().optional(),
  checkInTime: apartmentTimeSchema(APARTMENT_TIME_MESSAGE_KEYS.checkInTimeInvalid),
  checkOutTime: apartmentTimeSchema(APARTMENT_TIME_MESSAGE_KEYS.checkOutTimeInvalid),
};

/** D8: the update body is partial — an omitted time leaves the stored value alone. */
export const updateApartmentSchema = z.object({
  name: apartmentFieldsSchema.name,
  address: apartmentFieldsSchema.address,
  externalId: apartmentFieldsSchema.externalId,
  checkInTime: apartmentFieldsSchema.checkInTime,
  checkOutTime: apartmentFieldsSchema.checkOutTime,
});

export type UpdateApartmentValues = z.infer<typeof updateApartmentSchema>;
