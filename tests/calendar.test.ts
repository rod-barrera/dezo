import assert from "node:assert/strict";
import { test } from "node:test";
import { countLoggingStreak, getCalendarWeeks, getCivilWeek, shiftCivilDate, shiftCivilMonth } from "../src/calendar.ts";

test("el calendario usa semanas de lunes a domingo y permite navegar entre meses y años", () => {
  const weeks = getCalendarWeeks("2026-12");
  assert.deepEqual(weeks[0], [null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
  assert.deepEqual(weeks.at(-1), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
  assert.equal(shiftCivilDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftCivilMonth("2028-01-31", 1), "2028-02-29");
  assert.equal(shiftCivilMonth("2028-02-29", 12), "2029-02-28");
  assert.equal(shiftCivilDate("0000-01-01", -1), "0000-01-01");
});

test("la tira conserva la semana de lunes a domingo al cruzar de mes y año", () => {
  const yearEnd = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
  assert.deepEqual(getCivilWeek("2026-12-28"), yearEnd);
  assert.deepEqual(getCivilWeek("2027-01-03"), yearEnd);
  assert.equal(getCivilWeek("2027-01-04")[0], "2027-01-04");
  assert.deepEqual(getCivilWeek("0000-01-01").slice(4), [null, "0000-01-01", "0000-01-02"]);
  assert.deepEqual(getCivilWeek("9999-12-31").slice(4), ["9999-12-31", null, null]);
});

test("la racha solo cuenta días consecutivos desde hoy o desde ayer", () => {
  const loggedDates = new Set(["2026-09-03", "2026-09-05", "2026-09-06", "2026-09-08"]);
  assert.equal(countLoggingStreak("2026-09-07", loggedDates), 2);
  assert.equal(countLoggingStreak("2026-09-06", loggedDates), 2);
  assert.equal(countLoggingStreak("2026-09-04", loggedDates), 1);
  assert.equal(countLoggingStreak("2026-09-10", loggedDates), 0);
  assert.equal(countLoggingStreak("0000-01-01", new Set(["0000-01-01"])), 1);
});
