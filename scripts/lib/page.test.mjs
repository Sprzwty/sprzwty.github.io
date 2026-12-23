import assert from "node:assert/strict";
import test from "node:test";
import { hslToRgb, isReadable, makeReadable } from "../../src/app/lib/contrast.ts";
import { extractHeadings, headingDepths } from "../../src/app/lib/headings.ts";

test("headings have no gaps, whatever levels the author used", () => {
  assert.deepEqual(headingDepths([1, 3, 3, 1, 2]), [1, 2, 2, 1, 2]);
  assert.deepEqual(headingDepths([3, 3]), [1, 1]);
  assert.deepEqual(headingDepths([2, 3, 4, 2]), [1, 2, 3, 1]);
  assert.deepEqual(headingDepths([3, 2, 3]), [1, 1, 2]);
});

test("the table of contents skips code and tells equal headings apart", () => {
  const headings = extractHeadings("## Setup\n\n```sh\n# not a heading\n```\n\n### Step `one`\n\n## Setup");
  assert.deepEqual(headings, [
    { id: "setup", depth: 1, text: "Setup" },
    { id: "step-one", depth: 2, text: "Step one" },
    { id: "setup-1", depth: 1, text: "Setup" },
  ]);
});

test("every accent colour can be read in both themes", () => {
  for (let hue = 0; hue < 360; hue++) {
    assert.ok(isReadable(makeReadable(hslToRgb(hue, 0.74, 0.38), "light"), "light"), `hue ${hue}, light`);
    assert.ok(isReadable(makeReadable(hslToRgb(hue, 0.88, 0.58), "dark"), "dark"), `hue ${hue}, dark`);
  }
  // Colours that are readable already stay as they are.
  assert.deepEqual(makeReadable([102, 8, 116], "light"), [102, 8, 116]);
  assert.deepEqual(makeReadable([228, 184, 239], "dark"), [228, 184, 239]);
});
