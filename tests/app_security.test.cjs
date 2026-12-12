// Run with node --test tests/app_security.test.cjs. No browser or network required.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const source = readFileSync(join(__dirname, "../projects/static/projects/app.js"), "utf8");
const response = (data, ok = true) => ({ ok, json: async () => data });

function app(path, fetch) {
  const root = {
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, innerHTML: "",
    toggleAttribute(name, value) { this[name] = value; },
  };
  const window = {
    __FR_BOOTSTRAP__: { isAuthenticated: true, currentUserHandle: "viewer", user_id: 42, linkLifetimeSeconds: 1800 },
    addEventListener() {},
    setInterval: () => 1,
    clearInterval() {},
    location: new URL(path, "https://example.test"),
    matchMedia: () => ({ matches: false }),
    confirm: () => false,
  };
  const entries = [];
  window.history = {
    state: null,
    replaceState(state, title, url) {
      this.state = state;
      if (url) window.location = new URL(url, window.location);
    },
    pushState(state, title, url) {
      entries.push([this.state, window.location]);
      this.replaceState(state, title, url);
    },
    back() {
      [this.state, window.location] = entries.pop();
    },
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
      applyRouteToState, handleAction, refreshIssues, absoluteIssueDetailUrl, handleSubmitNewIssue,
      refreshMessages, buildIssueAgentPromptText, sendAuthLink, selectPlan, handleUpvote,
    };`), { window, document, navigator, fetch, URL, URLSearchParams });
  return { ...api, root, window, copied };
}

function type(app, draft, value) {
  app.handleInput({ target: { dataset: { draft: draft.key }, value } });
}

const projects = [
  { id: 1, name: "Tempo", slug: "tempo", owner_handle: "mira" },
  { id: 2, name: "Orbit & co", slug: "orbit", owner_handle: "mira" },
];
const issues = [
  { id: 14, title: "Export 14", project_id: 1, issue_type: "feature", status: "open" },
  { id: 15, title: "Export 15", project_id: 2, issue_type: "feature", status: "open" },
];

test("guest pricing waits for email verification and never starts checkout", async () => {
  for (const plan of ["free", "pro_30"]) {
    const calls = [];
    const ui = app("/", async url => { calls.push(url); return response({}); });
    Object.assign(ui.state, { isAuthenticated: false, currentUserHandle: "", isPricingOpen: true });
    await ui.selectPlan(plan);
    assert.equal(ui.state.isPricingOpen, false);
    assert.equal(ui.state.authMode, "signUp");
    assert.deepEqual(calls, []);
    ui.state.signUpEmail = "reader@example.test";
    ui.state.signUpHandle = "reader";
    await ui.sendAuthLink(true);
    const next = plan === "free" ? "" : "?next=" + encodeURIComponent("/?plan=pro_30");
    assert.deepEqual(calls, ["/auth/me", "/auth/sign-up" + next]);
    assert.match(ui.root.innerHTML, /Check your inbox/);
    assert.match(ui.root.innerHTML, /Expires in 30 minutes/);
    assert.match(ui.root.innerHTML, /Resend link/);
    assert.equal(ui.state.isAuthenticated, false);
  }
});

test("a guest vote retains the request URL without submitting a vote", async () => {
  const calls = [];
  const path = "/mira/tempo/issues/14/";
  const ui = app(path, async url => { calls.push(url); return response({}); });
  Object.assign(ui.state, { isAuthenticated: false, currentUserHandle: "", signInIdentity: "reader" });
  await ui.handleUpvote();
  assert.equal(ui.state.authMode, "signIn");
  await ui.sendAuthLink();
  assert.deepEqual(calls, ["/auth/me", "/auth/sign-in?next=" + encodeURIComponent(path)]);
});

test("first board, empty board and a board with only filtered requests have distinct actions", async () => {
  let existing = false;
  const ui = app("/viewer/", async url => response(existing && url.includes("limit=1") ? [issues[0]] : []));
  ui.state.projectsStatus = "ready";
  ui.render();
  assert.equal(ui.root.innerHTML.match(/data-action="open-project-form"/g)?.length, 1);
  assert.match(ui.root.innerHTML, /Create your first board/);
  assert.doesNotMatch(ui.root.innerHTML, /data-action="open-new-issue"|data-bind="statusFilter"/);
  ui.state.projects = [{ ...projects[0], owner_handle: "viewer" }];
  await ui.refreshIssues();
  assert.match(ui.root.innerHTML, /Copy board link/);
  assert.match(ui.root.innerHTML, /Install widget/);
  assert.doesNotMatch(ui.root.innerHTML, /Clear filters/);
  existing = true;
  await ui.refreshIssues();
  assert.match(ui.root.innerHTML, /Clear filters/);
  assert.doesNotMatch(ui.root.innerHTML, /Copy board link/);
});

test("one form connects the invalid request title to the error until it is corrected", async () => {
  const ui = app("/mira/tempo/", async () => response([]));
  ui.state.projects = projects;
  ui.handleAction("open-new-issue");
  await ui.handleSubmitNewIssue();
  assert.equal(ui.root.innerHTML.match(/id="request-title"/g)?.length, 1);
  assert.match(ui.root.innerHTML, /New request · Tempo/);
  assert.match(ui.root.innerHTML, /aria-invalid="true" aria-describedby="newIssueTitle-error"/);
  assert.match(ui.root.innerHTML, /role="alert" id="newIssueTitle-error"/);
  const target = { dataset: { bind: "newIssueTitle" }, value: "   " };
  ui.handleInput({ target });
  assert.equal(ui.state.fieldError, "newIssueTitle");
  target.value = "Export request";
  ui.handleInput({ target });
  ui.render();
  assert.doesNotMatch(ui.root.innerHTML, /newIssueTitle-error|Enter a title/);
});

test("All Projects links use each request's project and Back restores the latest row and filters", async () => {
  const ui = app("/mira/", async url => response(url.startsWith("/api/owners/mira/issues") ? issues : []));
  let focused;
  const list = {
    scrollTop: 520, clientHeight: 300,
    querySelector: selector => ({ focus() { focused = selector; } }),
  };
  ui.root.querySelector = () => list;
  Object.assign(ui.state, { projects, issues, typeFilter: "feature", searchQuery: "Export" });
  ui.render();
  assert.match(ui.root.innerHTML, /href="\/mira\/tempo\/issues\/14\/"/);
  assert.match(ui.root.innerHTML, /href="\/mira\/orbit\/issues\/15\/"/);
  assert.match(ui.root.innerHTML, /Orbit &amp; co/);
  ui.handleAction("select-issue", { dataset: { id: "14" } });
  assert.equal(ui.window.location.pathname, "/mira/tempo/issues/14/");
  assert.equal(ui.root["data-hide-feedback"], true);
  list.scrollTop = 680;
  ui.handleAction("select-issue", { dataset: { id: "15" } });
  assert.equal(ui.getComputed().selectedProject.id, 2);
  assert.equal(ui.window.location.pathname, "/mira/orbit/issues/15/");
  assert.equal(ui.absoluteIssueDetailUrl(15), ui.window.location.href);
  assert.ok(ui.buildIssueAgentPromptText(issues[1], projects[1]).includes(ui.window.location.href));
  ui.window.history.back();
  Object.assign(ui.state, { searchQuery: "", typeFilter: "" });
  ui.applyRouteToState();
  list.scrollTop = 0;
  await ui.refreshIssues();
  assert.equal(ui.window.location.pathname, "/mira/");
  assert.equal(ui.state.searchQuery, "Export");
  assert.equal(ui.state.typeFilter, "feature");
  assert.equal(list.scrollTop, 680);
  assert.equal(focused, '[data-id="15"]');
  assert.equal(ui.root["data-hide-feedback"], false);
});

test("All Projects requires an explicit destination before posting a request", async () => {
  const posts = [];
  const ui = app("/mira/", async (url, options) => {
    if (options?.method === "POST") {
      posts.push(url);
      return response(issues[1]);
    }
    if (url === "/api/owners/mira/projects") return response(projects);
    if (url.startsWith("/api/owners/mira/issues")) return response(issues);
    return response([]);
  });
  ui.state.projects = projects;
  ui.handleAction("open-new-issue");
  ui.state.newIssueTitle = "Export 15";
  await ui.handleSubmitNewIssue();
  assert.deepEqual(posts, []);
  assert.match(ui.root.innerHTML, /Choose a project/);
  ui.state.newIssueProjectId = "2";
  await ui.handleSubmitNewIssue();
  assert.deepEqual(posts, ["/api/projects/mira/orbit/issues"]);
  assert.equal(ui.window.location.pathname, "/mira/orbit/issues/15/");
});

test("mobile conversation Back restores the inbox and keeps the widget out of the reply area", async () => {
  const ui = app("/messages/", async () => response([]));
  ui.window.matchMedia = () => ({ matches: true });
  const list = { scrollTop: 430, querySelectorAll: () => [] };
  ui.root.querySelector = () => list;
  ui.handleAction("select-message-thread", { dataset: { thread: "handle:ada" } });
  assert.equal(ui.window.location.pathname, "/messages/ada/");
  assert.equal(ui.root["data-hide-feedback"], true);
  list.scrollTop = 0;
  ui.handleAction("back-to-messages");
  ui.applyRouteToState();
  await ui.refreshMessages();
  assert.equal(ui.window.location.pathname, "/messages/");
  assert.equal(ui.state.selectedMessageThreadId, "");
  assert.equal(list.scrollTop, 430);
});

test("the last message and inbox preview agree for messages received in the same millisecond", () => {
  const ui = app("/messages/ada/");
  const shared = { sender_handle: "ada", recipient_handle: "viewer", created_at: "2026-12-12T07:00:00.123Z" };
  ui.state.messages = [{ ...shared, id: 2, body: "Latest" }, { ...shared, id: 1, body: "Earlier" }];
  const thread = ui.getComputed().selectedMessageThread;
  assert.equal(thread.messages.at(-1).body, "Latest");
  assert.equal(thread.latestMessageText, "Latest");
});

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
