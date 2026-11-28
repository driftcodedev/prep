// The ruler's unit math and label text (js/ruler.js). The interactive part is browser-only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rulerLabel, nextRulerUnit, RULER_UNITS } from "../js/ruler.js";

test("a mile reads the same length in each unit", () => {
  assert.equal(rulerLabel(1, "ft"), "5,280 ft");
  assert.equal(rulerLabel(1, "yd"), "1,760 yd");
  assert.equal(rulerLabel(1, "mi"), "1.00 mi");
});

test("feet and yards round to whole units with thousands separators", () => {
  assert.equal(rulerLabel(0.5, "ft"), "2,640 ft");
  assert.equal(rulerLabel(0.25, "yd"), "440 yd");
  assert.equal(rulerLabel(2, "ft"), "10,560 ft");
});

test("miles keep two decimals when short and one when long", () => {
  assert.equal(rulerLabel(0.42, "mi"), "0.42 mi");
  assert.equal(rulerLabel(12.34, "mi"), "12.3 mi");
});

test("a zero or bad length reads as zero", () => {
  assert.equal(rulerLabel(0, "ft"), "0 ft");
  assert.equal(rulerLabel(NaN, "yd"), "0 yd");
  assert.equal(rulerLabel(-3, "mi"), "0.00 mi");
});

test("the unit button cycles feet, yards, miles and back", () => {
  assert.deepEqual(RULER_UNITS, ["ft", "yd", "mi"]);
  assert.equal(nextRulerUnit("ft"), "yd");
  assert.equal(nextRulerUnit("yd"), "mi");
  assert.equal(nextRulerUnit("mi"), "ft");
});
