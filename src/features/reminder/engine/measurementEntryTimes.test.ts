import { nextMeasurementEntryTime } from "./measurementEntryTimes";
it("starts at eight and advances two hours, then fills the odd hours after wrapping", () => {
  const values = ["08:00"];
  while (values.length < 24) values.push(nextMeasurementEntryTime(values));
  expect(values.slice(0, 4)).toEqual(["08:00", "10:00", "12:00", "14:00"]);
  expect(values[11]).toBe("06:00");
  expect(values[12]).toBe("09:00");
  expect(values[13]).toBe("11:00");
  expect(new Set(values).size).toBe(24);
});
