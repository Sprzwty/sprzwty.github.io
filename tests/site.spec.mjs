import { expect, test } from "@playwright/test";
import { posts } from "../src/app/data/posts.ts";
import { displayTitle } from "../src/app/lib/localized.ts";

const article = posts.find((post) => post.languages.includes("en"));
const articleTitle = displayTitle(article.title, "en");
const articlePath = `/articles/${article.slug}`;

const TYPES = { script: "text/javascript", stylesheet: "text/css" };

test.beforeEach(async ({ context }) => {
  // Fonts, comments and statistics stay out: tests must not depend on them, nor count as visits.
  await context.route((url) => url.hostname !== "127.0.0.1", (route) => (
    route.fulfill({ body: "", contentType: TYPES[route.request().resourceType()] })
  ));
});

/** The page title. Pages arrive with their text in several languages; the hidden ones don't count here. */
const title = (page) => page.getByRole("heading", { level: 1 });

/** Opens a page and waits until the app has replaced the text that came with it. */
async function open(page, address) {
  await page.goto(address);
  await expect(page.locator("#root > [data-page]")).toHaveCount(0);
  await expect(title(page)).toBeVisible();
}

const here = (page) => decodeURIComponent(new URL(page.url()).pathname);

for (const address of ["/", "/articles", articlePath, "/life", "/about", "/contact", "/fitness", "/deadlines", "/no-such-page"]) {
  test(`${address} opens without errors and fits the screen`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      const isMissingPage = address === "/no-such-page" && message.location().url.endsWith(address);
      if (message.type() === "error" && !isMissingPage) errors.push(message.text());
    });
    // Whatever the content policy refuses (scripts/lib/content-policy.mjs).
    await page.exposeFunction("refused", (what) => errors.push(`refused: ${what}`));
    await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (event) => (
      window.refused(`${event.effectiveDirective} ${event.blockedURI}`)
    )));
    await open(page, address);
    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(tooWide).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("a script that doesn't belong to the site is refused", async ({ page }) => {
  await open(page, "/");
  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.strangerWasHere = true";
    document.head.append(script);
    return "strangerWasHere" in window;
  });
  expect(ran).toBe(false);
});

test("the search opens an article and closes", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Search" }).click();
  const box = page.getByRole("combobox");
  await box.fill(articleTitle);
  await expect(page.getByRole("option").first()).toContainText(articleTitle);
  await box.press("Enter");
  await expect(title(page)).toHaveText(articleTitle);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(here(page)).toBe(articlePath);
});

test("the diary opens an entry", async ({ page }) => {
  await open(page, "/life");
  const entry = page.locator("main h3 button").first();
  await expect(entry).toHaveAttribute("aria-expanded", "false");
  await entry.click();
  await expect(entry).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("main .markdown-content").first()).toBeVisible();
});

test("the contents of an article lead to its sections", async ({ page }) => {
  await open(page, articlePath);
  const folded = page.locator("main summary", { hasText: "On this page" });
  if (await folded.isVisible()) await folded.click();
  const link = page.locator(`main li a[href^="${articlePath}#"]`).filter({ visible: true }).nth(1);
  const section = page.getByRole("heading", { name: await link.textContent(), exact: true });
  await link.click();
  await expect(section).toBeInViewport();
});

test("the chosen language and theme stay", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Dark" }).click();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "中文" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0d0e10");
});

test("feed readers get whole articles", async ({ page }) => {
  const response = await page.request.get("/feed.xml");
  const feed = await page.evaluate((text) => {
    const xml = new DOMParser().parseFromString(text, "text/xml");
    return {
      isValid: xml.getElementsByTagName("parsererror").length === 0,
      articles: xml.getElementsByTagName("item").length,
      hasText: xml.getElementsByTagName("content:encoded")[0]?.textContent.includes("<p>"),
    };
  }, await response.text());
  expect(feed).toEqual({ isValid: true, articles: Math.min(posts.length, 20), hasText: true });
});

test("a page that was open during a deploy still works", async ({ page }) => {
  await open(page, "/");
  // The new version has replaced the files this page knows. A fresh page load gets the new ones.
  let isOld = true;
  await page.route(/\/assets\/ArticlesPage-/, (route) => (isOld ? route.fulfill({ status: 404 }) : route.continue()));
  page.on("request", (request) => { if (request.isNavigationRequest()) isOld = false; });
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Articles" }).click();
  await expect(title(page)).toHaveText("All Articles");
  expect(isOld).toBe(false);
});
