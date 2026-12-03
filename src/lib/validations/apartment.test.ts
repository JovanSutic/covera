import { describe, expect, it } from "vitest";
import { APARTMENT_TIME_MESSAGE_KEYS, updateApartmentSchema } from "./apartment";

const valid = {
  name: "Flat",
  address: "1 Main St",
  externalId: "",
  checkInTime: "15:00",
  checkOutTime: "11:00",
};

describe("updateApartmentSchema", () => {
  it("accepts a well-formed apartment", () => {
    expect(updateApartmentSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts the boundary times of the day", () => {
    for (const time of ["00:00", "23:59"]) {
      expect(
        updateApartmentSchema.safeParse({ ...valid, checkInTime: time }).success,
        time,
      ).toBe(true);
    }
  });

  it("rejects a seconds-precision time, which the input never sends", () => {
    const result = updateApartmentSchema.safeParse({ ...valid, checkInTime: "15:00:00" });

    expect(result.success).toBe(false);
  });

  it("rejects an out-of-range or malformed time with the field's own key", () => {
    for (const time of ["24:00", "15:60", "3:00 PM", ""]) {
      const result = updateApartmentSchema.safeParse({ ...valid, checkOutTime: time });

      expect(result.success, time).toBe(false);
      expect(result.error?.issues[0]?.message).toBe(
        APARTMENT_TIME_MESSAGE_KEYS.checkOutTimeInvalid,
      );
    }
  });

  it("rejects a blank name or address", () => {
    expect(updateApartmentSchema.safeParse({ ...valid, name: "" }).success).toBe(false);
    expect(updateApartmentSchema.safeParse({ ...valid, address: "" }).success).toBe(false);
  });
});
