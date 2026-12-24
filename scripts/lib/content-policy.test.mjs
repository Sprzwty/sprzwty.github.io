import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { withContentPolicy } from "./content-policy.mjs";

const page = (body) => `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="UTF-8" />\n${body}\n</head>\n</html>`;
const policyOf = (html) => Object.fromEntries(
  html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1].split("; ").map((rule) => [rule.split(" ")[0], rule.split(" ").slice(1)]),
);
const hash = (code) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`;

test("only the site's own scripts may run", () => {
  const html = withContentPolicy(page(`<script>\none();\n</script><script type="module" src="/a.js"></script><script type="application/ld+json">{}</script>`));
  assert.deepEqual(policyOf(html)["script-src"], ["'self'", hash("\none();\n")]);
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<script"), "a policy only covers what follows it");
});

test("line breaks of Windows don't change the policy", () => {
  const html = page("<script>\none();\ntwo();\n</script>");
  assert.deepEqual(policyOf(withContentPolicy(html.replaceAll("\n", "\r\n"))), policyOf(withContentPolicy(html)));
});

test("the visitor counter is allowed once it is configured", () => {
  const without = policyOf(withContentPolicy(page("")));
  const policy = policyOf(withContentPolicy(page(""), { counterUrl: "https://me.goatcounter.com/count" }));
  assert.deepEqual(without["script-src"], ["'self'"]);
  assert.deepEqual(policy["script-src"], ["'self'", "https://gc.zgo.at"]);
  assert.ok(policy["connect-src"].includes("https://me.goatcounter.com") && !without["connect-src"].includes("https://me.goatcounter.com"));
});
