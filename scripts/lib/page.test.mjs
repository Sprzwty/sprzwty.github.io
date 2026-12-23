import assert from "node:assert/strict";
import test from "node:test";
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
