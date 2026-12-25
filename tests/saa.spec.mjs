/** The offline study app in public/saa/. Its rules are tested in scripts/lib/saa.test.mjs. */
import fs from "node:fs";
import { expect, test } from "@playwright/test";

const areas = ["iam", "vpc", "compute", "storage", "db", "resil", "decouple", "security", "cost", "edge"];
const questions = areas.flatMap((area) => JSON.parse(fs.readFileSync(`public/saa/content/${area}.json`, "utf8")).questions);
const heading = (page, name) => page.getByRole("heading", { level: 1, name });
const button = (page, name) => page.getByRole("button", { name });

test.beforeEach(async ({ page }) => {
  page.problems = [];
  page.on("pageerror", (error) => page.problems.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") page.problems.push(message.text()); });
});
test.afterEach(({ page }) => expect(page.problems).toEqual([]));

/** Answers the question on the screen, rightly or not. */
async function answer(page, isRight = true) {
  const stem = (await page.locator(".stem").textContent()).trim();
  const plain = (text) => text.replace(/\*\*|`/g, "").trim();
  const question = questions.find((q) => plain(q.q[0]) === stem);
  const wanted = question.options.filter((o) => Boolean(o[0]) === isRight).slice(0, question.options.filter((o) => o[0]).length);
  for (const option of wanted) {
    const texts = await page.locator("button.option > span:last-child").allTextContents();
    await page.locator("button.option").nth(texts.findIndex((text) => text.trim() === plain(option[1][0]))).click();
  }
}

test("a lesson goes from the first question to the check, and is remembered", async ({ page }) => {
  await page.goto("/saa/");
  await expect(heading(page, "What to do today")).toBeVisible();
  await page.locator("a.btn.main").click();
  await page.getByRole("textbox").fill("my guess");
  await button(page, "Show the answer and the lesson").click();
  await expect(page.getByText("You wrote: my guess")).toBeVisible();
  await button(page, "Check yourself to finish the lesson").click();
  await answer(page, false);
  await button(page, "Answer, I'm sure").click();
  await expect(page.getByText("Wrong, and you were sure.")).toBeVisible();
  await button(page, "Next").click();
  while (await page.locator("button.option").count()) {
    await answer(page);
    await button(page, "Answer, I'm sure").click();
    await button(page, "Next").click();
  }
  await expect(heading(page, "Round finished")).toBeVisible();
  await page.reload();
  await page.goto("/saa/#learn");
  await expect(page.getByText("· done")).toHaveCount(1);
});

test("a mock exam keeps answers and time over a restart, and explains the mistakes", async ({ page }) => {
  await page.goto("/saa/#exam/1");
  await button(page, "Start the clock").click();
  await answer(page);
  await button(page, "Next").click();
  await answer(page, false);
  await page.reload();
  await expect(page.locator("#timer")).toHaveText(/^1(29|30):/);
  await expect(page.getByText("2/65")).toBeVisible();
  await button(page, "Overview").click();
  await expect(page.getByText("63 questions without an answer.")).toBeVisible();
  await button(page, "Hand in").click();
  await button(page, "Really hand in with 63 open?").click();
  await expect(page.getByText("1 of 65 right")).toBeVisible();
  await page.locator("details").first().click();
  await expect(page.getByText("Right answer").first()).toBeVisible();
});

test("progress can be saved as a file and loaded elsewhere", async ({ page, browser }) => {
  await page.goto("/saa/#lesson/storage-1");
  await button(page, "Go to the check").click();
  await answer(page);
  await button(page, "Answer, I'm sure").click();
  await button(page, "Stop").click();
  await page.goto("/saa/#progress");
  const [download] = await Promise.all([page.waitForEvent("download"), button(page, "Save a file").click()]);
  const other = await (await browser.newContext()).newPage();
  await other.goto("/saa/#progress");
  await other.locator("input[type=file]").setInputFiles(await download.path());
  await expect(other.getByText("1 answered item")).toBeVisible();
  await other.getByRole("button", { name: "Replace" }).click();
  await other.goto("/saa/#progress");
  await expect(other.getByText("100% right")).toBeVisible();
  await other.context().close();
});

for (const place of ["today", "learn", "review", "practice", "exams", "progress", "find", "lab", "notes/vpc", "note/vpc/2", "lesson/vpc-1", "lesson/storage-2", "exam/2", "sim/packet", "sim/queue", "sim/recovery"]) {
  test(`${place} fits the screen in both languages`, async ({ page }) => {
    await page.goto(`/saa/#${place}`);
    for (const language of ["中文", "English"]) {
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const reveal = page.locator('[data-act="reveal"]');
      if (await reveal.count()) await reveal.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      await page.locator("#top").getByRole("button", { name: language }).click();
    }
  });
}

test("a diagram plays step by step and shows the failure", async ({ page }) => {
  await page.goto("/saa/#lesson/vpc-1");
  await button(page, "Show the answer and the lesson").click();
  const diagram = page.locator('[data-box="vpc-1/0"]');
  await expect(diagram.getByText(/^1\/\d/)).toBeVisible();
  await diagram.getByRole("button", { name: "Next step" }).click();
  await expect(diagram.getByText(/^2\/\d/)).toBeVisible();
  await diagram.locator('[data-act="scenario"]').nth(1).click();
  await expect(diagram.getByText(/^1\/\d/)).toBeVisible();
  await expect(diagram.locator("svg.flow")).toBeVisible();
});

test("a simulator answers each change at once", async ({ page }) => {
  await page.goto("/saa/#sim/packet");
  await expect(page.getByText("The page loads.")).toBeVisible();
  await page.getByRole("switch", { name: "Security group has an outbound rule" }).click();
  await expect(page.getByText("The page loads.")).toBeVisible();
  await page.getByRole("switch", { name: "NACL outbound allows 1024-65535" }).click();
  await expect(page.getByText("The packet stops here.")).toBeInViewport();
  await page.goto("/saa/#sim/purchase");
  await page.getByRole("slider").fill("4");
  await expect(page.getByText("The lowest cost")).toBeVisible();
});

test("earlier topics can be read, ticked, looked up and recalled", async ({ page }) => {
  await page.goto("/saa/#notes/iam");
  await page.getByRole("checkbox").first().check();
  await page.reload();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await page.goto("/saa/#find");
  await page.getByRole("searchbox").fill("trust policy");
  await expect(page.locator("#found a").first()).toBeVisible();
  await page.goto("/saa/#review");
  await page.locator("[data-scope]").selectOption("vpc");
  await button(page, "Cards from memory").click();
  await button(page, "Show the answer").click();
  await button(page, "Got it").click();
  await expect(page.getByText("Cards · 2/20")).toBeVisible();
});

test("the whole app works without a connection", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "only Chrome can go offline here with a service worker");
  await page.goto("/saa/");
  await expect(page.getByText("Works without a connection")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page, "What to do today")).toBeVisible();
  await page.goto("/saa/#sim/policy");
  await expect(page.getByText("✓ Allowed")).toBeVisible();
  await page.goto("/saa/#lesson/edge-6");
  await button(page, "Go to the check").click();
  await expect(page.locator("button.option").first()).toBeVisible();
  await context.setOffline(false);
});
