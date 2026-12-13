import { chromium } from "playwright";
import assert from "node:assert/strict";

const base = "http://127.0.0.1:4173";
const mockSupabase = "(() => {\n  const state = window.__THOCI_TEST_STATE__ || {};\n  const result = (table, action, values, single) => {\n    if (table === \"heirs_profiles\" && action === \"select\") return { data: state.profile || null, error: null };\n    if (table === \"heirs_connect_pages\" && action === \"insert\") return { data: { id: \"page-preview\", ...values }, error: null };\n    return { data: [], error: null };\n  };\n  const makeQuery = (table) => {\n    let action = \"select\", values = null;\n    const q = {\n      select() { return q; }, eq() { return q; }, neq() { return q; }, ilike() { return q; },\n      order() { return q; }, limit() { return q; }, gt() { return q; }, or() { return q; },\n      is() { return q; }, in() { return q; },\n      insert(v) { action = \"insert\"; values = v; return q; },\n      update(v) { action = \"update\"; values = v; if (table === \"heirs_profiles\") Object.assign(state.profile || {}, v); return q; },\n      delete() { action = \"delete\"; return q; },\n      maybeSingle() { return Promise.resolve(result(table, action, values, true)); },\n      single() { return Promise.resolve(result(table, action, values, true)); },\n      then(resolve, reject) { return Promise.resolve(result(table, action, values, false)).then(resolve, reject); }\n    };\n    return q;\n  };\n  const db = {\n    auth: {\n      async getSession() { return { data: { session: state.session || null }, error: null }; },\n      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },\n      async signUp(args) {\n        state.lastSignup = args;\n        return { data: { user: { id: \"new-connect-user\", email: args.email }, session: null }, error: null };\n      },\n      async signInWithPassword(args) {\n        state.session = { user: { id: \"legacy-connect-user\", email: args.email } };\n        return { data: { user: state.session.user, session: state.session }, error: null };\n      },\n      async signOut() { state.session = null; return { error: null }; },\n      async resetPasswordForEmail() { return { data: {}, error: null }; }\n    },\n    from: makeQuery,\n    async rpc(name) {\n      if (name === \"thoci_accept_connect_membership\") {\n        state.profile = { ...(state.profile || {}), connect_enabled: true, membership_status: \"active\", thoci_connect_membership_number: \"THOCI-TEST-2026\" };\n        return { data: { connect_enabled: true, membership_number: \"THOCI-TEST-2026\" }, error: null };\n      }\n      return { data: null, error: null };\n    },\n    channel() { const ch = { on() { return ch; }, subscribe() { return ch; } }; return ch; },\n    removeChannel() { return Promise.resolve(); },\n    storage: { from() { return { async upload() { return { error: null }; }, getPublicUrl(path) { return { data: { publicUrl: \"https://media.example.invalid/\" + path } }; } }; } },\n    functions: { async invoke() { return { data: {}, error: null }; } }\n  };\n  window.supabase = { createClient() { return db; } };\n})();";
async function mock(page, state = {}) {
  await page.addInitScript(({ value, source }) => { window.__THOCI_TEST_STATE__ = value; (0, eval)(source); }, { value: state, source: mockSupabase });
  await page.route("**/supabase-js@2**", route => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
  await page.route("**/esm.sh/@supabase/supabase-js**", route => route.fulfill({ status: 200, contentType: "application/javascript", body: "export const createClient = (...args) => window.supabase.createClient(...args);" }));
}
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const errors = [];
try {
  {
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push("signup: " + e.stack));
    await mock(page);
    await page.goto(base + "/connect.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#tc-auth:not([hidden])");
    await page.locator('#tc-signup input[name="full_name"]').fill("Browser Test Heir");
    await page.locator('#tc-signup input[name="email"]').fill("browser-test@example.invalid");
    await page.locator('#tc-signup input[name="password"]').fill("TestPassword123!");
    await page.locator('#tc-signup input[name="consent"]').check();
    await page.locator('#tc-signup button[type="submit"]').click();
    await page.waitForFunction(() => document.querySelector("#tc-auth-status")?.textContent.includes("Check your email"));
    const consent = await page.evaluate(() => window.__THOCI_TEST_STATE__.lastSignup?.options?.data?.thoci_membership_consent);
    assert.equal(consent, true, "signup must send explicit THOCI membership consent");
    await page.close();
  }
  {
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push("legacy consent: " + e.stack));
    await mock(page, {
      session: { user: { id: "legacy-connect-user", email: "legacy@example.invalid" } },
      profile: { user_id: "legacy-connect-user", display_name: "Legacy Heir", membership_number: "HEIR-OLD", connect_enabled: false, membership_status: "active", created_at: "2026-01-01T00:00:00Z" }
    });
    await page.goto(base + "/connect.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#tc-consent:not([hidden])");
    await page.locator("#tc-existing-consent").check();
    await page.locator("#tc-accept-existing").click();
    await page.waitForSelector("#tc-app:not([hidden])");
    assert.match(await page.locator("#tc-member-no").textContent(), /THOCI-TEST-2026/);
    await page.close();
  }
  {
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push("member app: " + e.stack));
    await mock(page, {
      session: { user: { id: "connect-member", email: "member@example.invalid" } },
      profile: { user_id: "connect-member", display_name: "Connect Member", membership_number: "HEIR-OLD", thoci_connect_membership_number: "THOCI-TEST-1234", connect_enabled: true, membership_status: "active", created_at: "2026-01-01T00:00:00Z" }
    });
    await page.goto(base + "/connect.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#tc-app:not([hidden])");
    for (const view of ["stories", "friends", "messages", "notifications", "groups", "pages", "profile", "live", "feed"]) {
      await page.locator('[data-view="' + view + '"]').click();
      await page.waitForFunction(v => document.querySelector("#view-" + v)?.classList.contains("active"), view);
    }
    await page.locator('[data-view="profile"]').click();
    await page.waitForFunction(() => document.querySelector("#tc-profile-card")?.textContent.includes("THOCI-TEST-1234"));
    await page.close();
  }
  // Visitors can use only the public TV, Radio, Connect and advert-registration areas.
  {
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push("visitor gate: " + e.stack));
    await mock(page);
    await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.body.classList.contains("tc-visitor-mode"), null, { timeout: 15000 });
    assert.equal(await page.locator("#home").isVisible(), false);
    assert.equal(await page.locator("#live").isVisible(), true);
    assert.equal(await page.locator("#radio").isVisible(), true);
    assert.equal(await page.locator(".tc-presenter-booking-panel").first().isVisible(), false);
    assert.equal(await page.locator('.links a[href="./connect.html"]').isVisible(), true);
    assert.equal(await page.locator('.links a[href="./advertise.html"]').isVisible(), true);
    assert.equal(await page.locator("a.brand").getAttribute("href"), "#live");
    await page.close();
  }

  {
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push("route guard: " + e.stack));
    await mock(page);
    await page.goto(base + "/radio-presenter.html", { waitUntil: "domcontentloaded" });
    await page.waitForURL("**/connect.html?next=*");
    await page.goto(base + "/advertise.html", { waitUntil: "domcontentloaded" });
    assert.match(page.url(), /\/advertise\.html$/);
    await page.close();
  }
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("THOCI Connect browser smoke tests passed.");
} finally {
  await browser.close();
}
