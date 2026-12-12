// Run with node --test tests/app_security.test.cjs. No browser or network required.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const source = readFileSync(join(__dirname, "../projects/static/projects/app.js"), "utf8");
const response = (data, ok = true) => ({ ok, json: async () => data });

function app(path, fetch) {
  const root = { addEventListener() {}, querySelectorAll: () => [], innerHTML: "" };
  const window = {
    __FR_BOOTSTRAP__: { isAuthenticated: true, currentUserHandle: "viewer", user_id: 42 },
    addEventListener() {},
    location: new URL(path, "https://example.test"),
    matchMedia: () => ({ matches: false }),
    confirm: () => false,
  };
  const document = {
    cookie: "",
    getElementById: () => root,
    querySelector: () => ({ setAttribute() {} }),
    addEventListener() {},
  };
  const copied = [];
  const navigator = { clipboard: { writeText: async text => copied.push(text) } };
  // Exercise the actual handlers with deterministic responses, without starting route loads.
  const api = vm.runInNewContext(source.replace("  init();", `
    applyRouteToState();
    return {
      state, render, getComputed, handleInput, draftFor, handlePostComment,
      handleSendDirectMessage, refreshComments, refreshApiTokens, changeToken,
      handleCopyAgentPromptFromSettings, handleCopyProjectAgentPrompt, removeLegacyAgentSecrets,
    };`), { window, document, navigator, fetch, URL, URLSearchParams });
  return { ...api, root, window, copied };
}

function type(app, draft, value) {
  app.handleInput({ target: { dataset: { draft: draft.key }, value } });
}

test("a pending message stays with its recipient and cannot clear another draft", async () => {
  const sent = [];
  let finish;
  const ui = app("/messages/ada/", (url, options) => {
    sent.push([url, JSON.parse(options.body).body, options.headers["X-FeatureRequest-Actor"]]);
    return new Promise(resolve => { finish = resolve; });
  });
  const ada = ui.draftFor("message", "handle:ada");
  type(ui, ada, "Only for Ada");
  const pending = ui.handleSendDirectMessage(ada.key);
  await ui.handleSendDirectMessage(ada.key);
  ui.state.selectedMessageThreadId = "handle:deniz";
  ui.render();
  assert.doesNotMatch(ui.root.innerHTML, /Only for Ada/);
  const deniz = ui.draftFor("message", "handle:deniz");
  type(ui, deniz, "Deniz draft");
  await ui.handleSendDirectMessage(ada.key);
  assert.deepEqual(sent, [["/api/owners/ada/messages", "Only for Ada", "42"]]);
  finish(response({ id: 1, sender_handle: "viewer", recipient_handle: "ada", body: "Only for Ada" }));
  await pending;
  assert.equal(ui.state.selectedMessageThreadId, "handle:deniz");
  assert.equal(ada.body, "");
  assert.equal(deniz.body, "Deniz draft");
  assert.equal(deniz.feedback, "");
  ui.state.currentUserId = 43;
  assert.equal(ui.draftFor("message", "handle:deniz").body, "");
});

test("failed delivery retains the original draft and error only on that conversation", async () => {
  const ui = app("/messages/ada/", async () => response({ detail: "Delivery failed" }, false));
  const ada = ui.draftFor("message", "handle:ada");
  type(ui, ada, "My draft");
  await ui.handleSendDirectMessage(ada.key);
  assert.equal(ada.body, "My draft");
  assert.equal(ada.feedback, "Delivery failed");
  ui.state.selectedMessageThreadId = "handle:deniz";
  ui.render();
  assert.doesNotMatch(ui.root.innerHTML, /My draft|Delivery failed/);
  ui.state.selectedMessageThreadId = "handle:ada";
  ui.render();
  assert.match(ui.root.innerHTML, /My draft/);
});

test("late comments and scope assessments cannot change a different issue", async () => {
  let post, read, assess;
  const ui = app("/owner/board/issues/14/", (url, options) => {
    if (options?.method === "POST") {
      assert.equal(url, "/api/issues/14/comments");
      assert.equal(JSON.parse(options.body).body, "On 14");
      return new Promise(resolve => { post = resolve; });
    }
    if (url === "/api/issues/14/comments") return new Promise(resolve => { read = resolve; });
    if (url === "/api/issues/14/scope-assessment") return new Promise(resolve => { assess = resolve; });
    return Promise.resolve(response([], !url.includes("scope-assessment")));
  });
  ui.state.issues = [13, 14].map(id => ({ id, title: "Request " + id, author_id: 1, status: "open" }));
  const original = ui.draftFor("comment", 14);
  type(ui, original, "On 14");
  const pending = ui.handlePostComment(original.key);
  ui.state.selectedIssueId = 13;
  ui.render();
  assert.doesNotMatch(ui.root.innerHTML, /On 14/);
  const next = ui.draftFor("comment", 13);
  type(ui, next, "On 13");
  await ui.handlePostComment(original.key);
  read(response([{ id: 2, issue_id: 14, body: "Earlier on 14" }]));
  assess(response({ summary: "Assessment on 14" }));
  post(response({ id: 3, issue_id: 14, body: "On 14" }));
  await pending;
  assert.equal(ui.state.comments.length, 0);
  assert.equal(ui.state.scopeAssessment, null);
  assert.equal(original.body, "");
  assert.equal(next.body, "On 13");
  assert.doesNotMatch(ui.root.innerHTML, /Earlier on 14|On 14|Comment posted/);
});

test("leaving settings discards a late token response", async () => {
  let finish;
  const ui = app("/settings/connect-agent/", async (url, options) => {
    if (options.method === "POST") return new Promise(resolve => { finish = resolve; });
    return response({ exists: false });
  });
  await ui.refreshApiTokens();
  const pending = ui.changeToken("connect");
  ui.state.view = "settingsGeneral";
  ui.render();
  finish(response({ id: 8, token: "late-secret", token_prefix: "demo" }));
  await pending;
  assert.equal(ui.state.latestCreatedTokenValue, "");
  assert.doesNotMatch(ui.root.innerHTML, /late-secret/);
});

test("status and prompts cannot mint, copy or persist a credential", async () => {
  const requests = [];
  const metadata = { id: 8, exists: true, token_prefix: "demo", can_write: false };
  const ui = app("/settings/connect-agent/", async (url, options) => {
    requests.push([url, options.method || "GET"]);
    return response(options.method === "POST" ? { ...metadata, token: "fake-secret" } : metadata);
  });
  const keys = ["unrelated", "fr_agent_token_secret:viewer", "fr_agent_token_secret:other"];
  ui.window.localStorage = {
    get length() { return keys.length; },
    key: index => keys[index],
    removeItem: key => keys.splice(keys.indexOf(key), 1),
  };
  ui.removeLegacyAgentSecrets();
  assert.deepEqual(keys, ["unrelated"]);
  await ui.refreshApiTokens();
  await ui.changeToken("refresh", 8); // Confirmation cancelled.
  assert.deepEqual(requests, [["/api/auth/agent-token", "GET"]]);
  ui.window.confirm = () => true;
  await ui.changeToken("refresh", 8);
  assert.match(ui.root.innerHTML, /fake-secret/);
  assert.equal(ui.state.apiTokens[0].token, undefined);
  await ui.handleCopyAgentPromptFromSettings();
  await ui.handleCopyProjectAgentPrompt({ id: 1, slug: "board", owner_handle: "viewer" });
  assert.equal(ui.copied.length, 2);
  assert.ok(ui.copied.every(prompt => !prompt.includes("fake-secret")));
  assert.equal(requests.length, 2);
  ui.state.view = "settingsGeneral";
  ui.render();
  assert.equal(ui.state.latestCreatedTokenValue, "");
  assert.doesNotMatch(ui.root.innerHTML, /fake-secret/);
});
