(() => {
  const TYPE_OPTIONS = [
    { value: "", label: "All Types" },
    { value: "feature", label: "Feature" },
    { value: "bug", label: "Bug" },
  ];

  const STATUS_OPTIONS = [
    { value: "", label: "All Statuses" },
    { value: "active", label: "Active" },
    { value: "open", label: "Open" },
    { value: "planned", label: "Planned" },
    { value: "in_progress", label: "In Progress" },
    { value: "done", label: "Done" },
    { value: "closed", label: "Closed" },
    { value: "declined", label: "Declined" },
  ];

  const DETAIL_STATUS_OPTIONS = STATUS_OPTIONS.filter(
    (item) => item.value && item.value !== "active",
  );

  const PAGE_SIZE = 25;
  const SORT_OPTIONS = [
    { value: "recent", label: "Recent" },
    { value: "newest", label: "Newest" },
    { value: "votes", label: "Most votes" },
  ];

  const PRIORITY_OPTIONS = [
    { value: "", label: "All Priorities" },
    { value: "1", label: "Low" },
    { value: "2", label: "Medium" },
    { value: "3", label: "High" },
    { value: "4", label: "Critical" },
  ];

  const SAMPLE_REQUESTS = [
    {
      id: "#182",
      title: "Offline mode with conflict handling",
      type: "Feature",
      status: "Planned",
      upvotes: 76,
    },
    {
      id: "#121",
      title: "Export votes and request timeline as CSV",
      type: "Feature",
      status: "In Progress",
      upvotes: 43,
    },
    {
      id: "#77",
      title: "Email digest shows stale status tags",
      type: "Bug",
      status: "Open",
      upvotes: 18,
    },
  ];

  const PRICING_PLANS = [
    {
      id: "free",
      title: "Starter",
      name: "Free",
      description: "Free for 1 project",
      cta: "Start free",
    },
    {
      id: "pro_30",
      title: "Growth",
      name: "Pro",
      description: "$3/mo for up to 30 projects",
      cta: "Upgrade",
    },
  ];

  const PROJECT_UPGRADE_PLAN = {
    id: "pro_30",
    title: "Growth",
    name: "Pro",
    description: "$3/mo for up to 30 projects",
    cta: "Upgrade",
  };

  const PROJECT_SPEC_TEMPLATE = `## In scope

- List capabilities and use cases the product supports.

## Out of scope

- List capabilities and use cases the product will not support.`;

  const APP_NAME = "Feature Request";
  const APP_BASE_DESCRIPTION =
    "Feature Request helps you collect, prioritize, and manage feedback, feature requests, and bug reports for your projects.";
  const FEATURE_REQUEST_SKILL_PATH = ".agents/skills/feature-request/SKILL.md";
  const AGENT_PROMPT_PRESETS = [
    {
      value: "portfolio-triage",
      label: "Portfolio triage",
      description: "Read-only queue snapshot across all owned projects.",
    },
    {
      value: "project-triage",
      label: "Project triage",
      description: "Read-only queue snapshot for one selected project.",
    },
    {
      value: "project-implementation",
      label: "Project implementation",
      description: "Plan and implement one ready issue in the local repo.",
    },
  ];
  const PROJECT_AGENT_PROMPT_PRESETS = new Set(["project-triage", "project-implementation"]);
  const HANDLE_REGEX = /^[a-z0-9_]+$/;
  const SETTINGS_SECTIONS = new Set(["general", "api", "connect-agent"]);
  const PROJECT_SETTINGS_TABS = [
    { value: "general", label: "General" },
    { value: "spec", label: "Product scope" },
    { value: "agent-prompt", label: "Agent prompt" },
    { value: "widget", label: "Embed widget" },
  ];

  const ADMIN_PATH = (() => {
    const raw = typeof window.__FR_ADMIN_PATH__ === "string" ? window.__FR_ADMIN_PATH__ : "/admin/";
    const segment = String(raw || "").trim().replace(/^\/+|\/+$/g, "");
    return segment ? `/${segment}/` : "/admin/";
  })();
  const ADMIN_PATH_PARTS = ADMIN_PATH.split("/").filter(Boolean).map((segment) => normalizeHandle(segment));
  const RESERVED_HANDLES = new Set(["messages", "settings", ADMIN_PATH_PARTS[0]].filter(Boolean));

  const root = document.getElementById("app");
  let embedWidgetCopyFeedbackTimeoutId = null;
  const bootstrap = window.__FR_BOOTSTRAP__ || {};
  const WIDGET_SCRIPT_URL = new URL(
    typeof window.__FR_WIDGET_SCRIPT_URL__ === "string" && window.__FR_WIDGET_SCRIPT_URL__
      ? window.__FR_WIDGET_SCRIPT_URL__
      : "/static/projects/embed-widget.js",
    window.location.origin,
  ).href;
  const isInitialMobileViewport =
    typeof window.matchMedia === "function" && window.matchMedia("(max-width: 767px)").matches;

  const state = {
    projects: [],
    projectsStatus: "idle",
    requestsStatus: "idle",
    hasRequests: false,
    boardCopyStatus: "",
    fieldError: "",
    vote: null,
    archivedProjects: [],
    isArchivedProjectsLoading: false,
    archivedProjectsFeedback: "",
    archivedProjectsFeedbackTone: "",
    projectArchivePendingId: null,
    interactedProjects: [],
    issues: [],
    issueDetail: null,
    detailStatus: "idle",
    requestSort: "recent",
    pageCursors: [""],
    nextCursor: null,
    requestTotal: 0,
    failedPage: null,
    loadedPageUrl: "",
    comments: [],
    selectedProjectSlug: "",
    selectedIssueId: null,
    isIssueDetailOpen: false,
    typeFilter: "",
    statusFilter: "active",
    priorityFilter: "",
    searchQuery: "",
    statusLine: "",
    statusError: false,
    view: "issues",
    isRouteNotFound: false,
    isBooting: false,
    loadedCommentsIssueId: null,
    editingCommentId: null,
    commentEditDraft: "",
    commentEditFeedback: "",
    isCommentEditSubmitting: false,
    isIssueUpdating: false,
    isIssueEditOpen: false,
    issueTitleDraft: "",
    issueDescriptionDraft: "",
    issueEditFeedback: "",
    issueCopiedAction: "",
    messages: [],
    isMessagesLoading: false,
    selectedMessageThreadId: "",
    messageSidebarProjects: [],
    isMessageSidebarProjectsLoading: false,
    isInteractedProjectsLoading: false,
    projectSidebarSectionsOpen: {
      owned: !isInitialMobileViewport,
      interacted: false,
    },
    apiTokens: [],
    tokenWriteAccess: false,
    tokenStatusReady: false,
    isApiTokensLoading: false,
    apiTokenFeedback: "",
    apiTokenFeedbackTone: "",
    agentPromptCopyFeedback: "",
    agentPromptCopyFeedbackTone: "",
    latestCreatedTokenValue: "",
    agentPromptPreset: "portfolio-triage",
    agentPromptProjectSlug: "",
    agentPromptProjects: [],
    isAgentPromptProjectsLoading: false,
    isAgentRefreshSubmitting: false,
    isContactOpen: false,
    isNewIssueOpen: false,
    newIssueProjectId: "",
    newIssueTitle: "",
    newIssueDescription: "",
    newIssueType: "feature",
    newIssuePriority: "2",
    newIssueFeedback: "",
    isNewIssueSubmitting: false,
    isDeleteModalOpen: false,
    deleteSlugConfirm: "",
    projectNameDraft: "",
    projectTaglineDraft: "",
    projectUrlDraft: "",
    projectFeedback: "",
    projectFeedbackTone: "",
    projectSettingsTab: "general",
    projectAgentPromptCopyFeedback: "",
    projectAgentPromptCopyFeedbackTone: "",
    isProjectAgentPromptCopying: false,
    projectSpec: null,
    projectSpecDraft: PROJECT_SPEC_TEMPLATE,
    projectSpecAutoDecline: false,
    projectSpecFeedback: "",
    projectSpecFeedbackTone: "",
    projectSpecDraftProjectId: null,
    isProjectSpecLoading: false,
    isProjectSpecSaving: false,
    isProjectSpecDeleting: false,
    scopeAssessment: null,
    loadedScopeAssessmentIssueId: null,
    isScopeAssessmentLoading: false,
    isScopeAssessmentActionRunning: false,
    specProposals: [],
    isSpecProposalsLoading: false,
    embedWidgetPosition: "right",
    embedWidgetColor: "#06B6D4",
    embedWidgetCodeTab: "script",
    embedWidgetCopyFeedback: "",
    projectDraftProjectId: null,
    isProjectSaving: false,
    isNewProjectSubmitting: false,
    newProjectFeedback: "",
    isProjectDeleting: false,
    isUpgradePlanOpen: false,
    isUpgradePlanSubmitting: false,
    upgradePlanFeedback: "",
    currentUserId: bootstrap.user_id || null,
    isAuthenticated: Boolean(bootstrap.isAuthenticated),
    currentUserHandle: String(bootstrap.currentUserHandle || "").trim(),
    currentUserAvatarUrl: String(bootstrap.currentUserAvatarUrl || "").trim(),
    subscriptionTier: String(bootstrap.subscription_tier || "free").toLowerCase(),
    subscriptionStatus: String(bootstrap.subscription_status || "").toLowerCase(),
    projectLimit: Number(bootstrap.project_limit || 1),
    signInIdentity: "",
    signUpEmail: "",
    signUpHandle: "",
    authMode: null,
    linkSentTo: "",
    linkExpiresAt: 0,
    planAfterAuth: "",
    authFeedback: "",
    isAuthSubmitting: false,
    isProfileMenuOpen: false,
    isPricingOpen: false,
    selectedPlanId: "free",
    pricingFeedback: "",
    isPricingSubmitting: false,
    ownerHandle: "",
  };

  // Private, per-page drafts. A late request keeps its original draft object.
  const drafts = new Map();
  let issuesRequest = 0;
  let detailRequest = 0;
  let searchTimer;
  let pageController;
  let detailController;
  let pendingListRestore = null;
  let commentsRequest = 0;
  let voteRequest = 0;
  let assessmentRequest = 0;
  let messagesRequest = 0;
  let tokenRequest = 0;
  let tokenContext = "";

  function draftFor(kind, target) {
    const key = JSON.stringify([state.currentUserId, kind, target]);
    if (!drafts.has(key)) {
      drafts.set(key, { key, body: "", senderName: "", senderEmail: "", feedback: "", tone: "", sending: false });
    }
    return drafts.get(key);
  }

  function contactDraft() {
    return draftFor("contact", [state.ownerHandle, state.selectedProjectSlug]);
  }

  function actorHeaders() {
    return { "X-FeatureRequest-Actor": String(state.currentUserId || "guest") };
  }

  function privateWriteHeaders() {
    return { ...actorHeaders(), "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() };
  }

  const ICONS = {
    "alert-triangle": '<path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    "external-link": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    key: '<path d="m15.5 7.5 2 2"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    "layout-dashboard": '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    "list-todo": '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    message: '<path d="M21 15a4 4 0 0 1-4 4H7l-4 4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/>',
    "message-square": '<path d="M21 15a4 4 0 0 1-4 4H7l-4 4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/>',
    pencil: '<path d="M21.17 6.83a2.82 2.82 0 0 0-4-4L3 17v4h4Z"/><path d="m15 5 4 4"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8A2 2 0 0 1 21 8.8V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.72l.15-.1a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    "thumbs-up": '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  };

  function normalizeHandle(value) {
    return String(value || "").trim().toLowerCase();
  }

  function cls(...values) {
    return values.filter(Boolean).join(" ");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }

  function icon(name, size = 16, className = "") {
    const paths = ICONS[name] || "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${escapeAttr(className)}" aria-hidden="true">${paths}</svg>`;
  }

  function selectedAttr(value, current) {
    return String(value) === String(current) ? " selected" : "";
  }

  function disabledAttr(value) {
    return value ? " disabled" : "";
  }

  function renderOptions(options, selectedValue) {
    return options
      .map((option) => `<option value="${escapeAttr(option.value)}"${selectedAttr(option.value, selectedValue)}>${escapeHtml(option.label)}</option>`)
      .join("");
  }

  function isValidHandle(value) {
    return HANDLE_REGEX.test(normalizeHandle(value));
  }

  function isReservedHandle(value) {
    return RESERVED_HANDLES.has(normalizeHandle(value));
  }

  function isAdminRoute(pathname = window.location.pathname) {
    const pathParts = String(pathname || "").split("/").filter(Boolean).map((part) => normalizeHandle(part));
    if (!ADMIN_PATH_PARTS.length || pathParts.length < ADMIN_PATH_PARTS.length) {
      return false;
    }
    return ADMIN_PATH_PARTS.every((segment, index) => pathParts[index] === segment);
  }

  function isLandingRoute(pathname = window.location.pathname) {
    const pathParts = String(pathname || "").split("/").filter(Boolean);
    const first = normalizeHandle(pathParts[0] || "");
    return !pathParts.length || ["sign-in", "signin", "login", "sign-up", "signup"].includes(first);
  }

  function initialAuthModeFromRoute(pathname = window.location.pathname) {
    const first = normalizeHandle(String(pathname || "").split("/").filter(Boolean)[0] || "");
    if (first === "sign-up" || first === "signup") {
      return "signUp";
    }
    if (first === "sign-in" || first === "signin" || first === "login") {
      return "signIn";
    }
    return null;
  }

  function parseRoute(pathname = window.location.pathname) {
    const pathParts = String(pathname || "").split("/").filter(Boolean);
    if (!pathParts.length) {
      return { kind: "landing" };
    }

    const first = normalizeHandle(pathParts[0]);
    if (["sign-in", "signin", "login", "sign-up", "signup"].includes(first)) {
      return pathParts.length === 1 ? { kind: "landing" } : { kind: "notFound" };
    }

    if (first === "messages") {
      if (pathParts.length > 2) {
        return { kind: "notFound" };
      }
      const selectedMessageHandle = normalizeHandle(pathParts[1] || "");
      if (selectedMessageHandle && (!isValidHandle(selectedMessageHandle) || isReservedHandle(selectedMessageHandle))) {
        return { kind: "notFound" };
      }
      return { kind: "messages", selectedMessageHandle };
    }

    if (first === "settings") {
      if (pathParts.length === 1) {
        return { kind: "settings", section: "general" };
      }
      if (pathParts.length === 2 && SETTINGS_SECTIONS.has(normalizeHandle(pathParts[1]))) {
        return { kind: "settings", section: normalizeHandle(pathParts[1]) };
      }
      return { kind: "notFound" };
    }

    if (isAdminRoute(pathname) || !isValidHandle(first) || isReservedHandle(first)) {
      return { kind: "notFound" };
    }

    if (pathParts.length === 1) {
      return { kind: "board", ownerHandle: first, projectSlug: "", isProjectFormRoute: false };
    }
    if (pathParts.length === 2) {
      return { kind: "board", ownerHandle: first, projectSlug: String(pathParts[1] || ""), isProjectFormRoute: false };
    }
    if (pathParts.length === 3 && ["scope", "spec"].includes(pathParts[2])) {
      return { kind: "board", ownerHandle: first, projectSlug: String(pathParts[1] || ""), isProjectFormRoute: false, isProjectSpecRoute: true };
    }
    if (pathParts.length === 3 && pathParts[2] === "settings") {
      return { kind: "board", ownerHandle: first, projectSlug: String(pathParts[1] || ""), isProjectFormRoute: false, isProjectSettingsRoute: true };
    }
    if (pathParts.length === 4 && pathParts[2] === "issues" && /^\d+$/.test(pathParts[3])) {
      return {
        kind: "board",
        ownerHandle: first,
        projectSlug: String(pathParts[1] || ""),
        issueId: Number(pathParts[3]),
        isProjectFormRoute: false,
      };
    }
    if (pathParts.length === 3 && pathParts[1] === "projects" && pathParts[2] === "new") {
      return { kind: "board", ownerHandle: first, projectSlug: "", isProjectFormRoute: true };
    }
    return { kind: "notFound" };
  }

  function settingsSectionToView(section) {
    if (section === "api") {
      return "settingsApi";
    }
    if (section === "connect-agent") {
      return "settingsConnectAgent";
    }
    return "settingsGeneral";
  }

  function viewToSettingsSection(view) {
    if (view === "settingsApi") {
      return "api";
    }
    if (view === "settingsConnectAgent") {
      return "connect-agent";
    }
    return "general";
  }

  function messageThreadIdFromHandle(handle) {
    const normalized = normalizeHandle(handle);
    return normalized ? `handle:${normalized}` : "";
  }

  function getHandleFromThreadId(threadId) {
    if (!String(threadId || "").startsWith("handle:")) {
      return "";
    }
    return normalizeHandle(String(threadId).replace("handle:", ""));
  }

  function applyRouteToState() {
    const route = parseRoute();
    cancelIssueSearch();
    detailRequest++;
    detailController?.abort();
    state.issueDetail = null;
    state.detailStatus = "idle";
    setStatus("");
    pendingListRestore = window.history?.state?.list || null;
    state.boardCopyStatus = "";
    state.fieldError = "";
    // Desktop can replace the detail several times without leaving the same list.
    if (pendingListRestore?.kind === "requests" && state.view === "issues" && state.isIssueDetailOpen &&
        state.ownerHandle === route.ownerHandle && state.selectedProjectSlug === route.projectSlug) {
      const list = root.querySelector('[data-list="requests"]');
      if (list?.clientHeight) {
        pendingListRestore = { ...pendingListRestore, top: list.scrollTop,
          issueId: state.selectedIssueId, pageCursors: state.pageCursors };
      }
    }
    state.isNewIssueOpen = false;
    state.isRouteNotFound = route.kind === "notFound";
    if (route.kind === "board") {
      const nextOwnerHandle = normalizeHandle(route.ownerHandle);
      if (state.ownerHandle !== nextOwnerHandle) {
        state.projectsStatus = "idle";
        state.requestsStatus = "idle";
        state.projects = [];
        state.interactedProjects = [];
        state.issues = [];
        state.comments = [];
        state.selectedIssueId = null;
        state.isIssueDetailOpen = false;
        state.loadedCommentsIssueId = null;
      }
      const slug = route.isProjectFormRoute ? "" : String(route.projectSlug || "");
      if (state.selectedProjectSlug !== slug || state.ownerHandle !== nextOwnerHandle) {
        state.issues = [];
        state.requestsStatus = "idle";
        state.hasRequests = false;
      }
      state.ownerHandle = nextOwnerHandle;
      state.selectedProjectSlug = slug;
      state.pageCursors = [""];
      if (pendingListRestore?.kind !== "requests") state.nextCursor = null;
      state.selectedIssueId = route.issueId || null;
      state.isIssueDetailOpen = Boolean(route.issueId);
      if (route.issueId) {
        state.typeFilter = "";
        state.statusFilter = "";
        state.priorityFilter = "";
        state.searchQuery = "";
      } else if (pendingListRestore?.kind === "requests") {
        const { typeFilter, statusFilter, priorityFilter, searchQuery, requestSort, pageCursors } = pendingListRestore;
        Object.assign(state, { typeFilter, statusFilter, priorityFilter, searchQuery,
          requestSort: requestSort || "recent", pageCursors: pageCursors || [""] });
      }
      state.view = route.isProjectFormRoute ? "newProject" : route.isProjectSpecRoute ? "productSpec" : route.isProjectSettingsRoute ? "projectSettings" : "issues";
      if (route.isProjectSettingsRoute) {
        state.projectSettingsTab = projectSettingsTabFromHash();
      }
      return;
    }
    if (route.kind === "messages") {
      state.ownerHandle = "";
      state.view = "messages";
      state.selectedMessageThreadId = messageThreadIdFromHandle(route.selectedMessageHandle);
      return;
    }
    if (route.kind === "settings") {
      state.ownerHandle = "";
      state.view = settingsSectionToView(route.section);
      return;
    }
  }

  function csrfTokenFromCookie() {
    const tokenPart = document.cookie
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith("csrftoken="));
    return tokenPart ? decodeURIComponent(tokenPart.slice("csrftoken=".length)) : "";
  }

  async function ensureCsrfCookie() {
    await fetch("/auth/me");
  }

  function authEndpoint(action) {
    const route = parseRoute();
    let next = "";
    if (state.planAfterAuth === "pro_30") {
      next = "/?plan=pro_30";
    } else if (route.kind === "board" || route.kind === "messages") {
      next = window.location.pathname + window.location.search + window.location.hash;
    } else {
      const requested = new URLSearchParams(window.location.search).get("next");
      if (requested?.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\")) next = requested;
    }
    return `/auth/${action}${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  }

  function detailFromPayload(payload, fallback) {
    if (typeof payload?.detail === "string") {
      return payload.detail;
    }
    if (Array.isArray(payload?.detail) && payload.detail.length) {
      return payload.detail.map((item) => item.msg || item.message || String(item)).join(" ");
    }
    return fallback;
  }

  async function jsonOrEmpty(response) {
    return response.json().catch(() => ({}));
  }

  function setStatus(text, isError = false) {
    state.statusLine = text;
    state.statusError = Boolean(isError);
  }

  function toReadableStatus(status) {
    if (status === "in_progress") {
      return "In Progress";
    }
    return String(status || "")
      .replaceAll("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function toReadableType(value) {
    return value === "bug" ? "Bug" : "Feature";
  }

  function toReadablePriority(priority) {
    const map = { 1: "Low", 2: "Medium", 3: "High", 4: "Critical" };
    return map[Number(priority)] || "Priority";
  }

  function priorityTone(priority) {
    const map = {
      1: "border-emerald-100 text-emerald-700",
      2: "border-blue-100 text-blue-700",
      3: "border-amber-100 text-amber-700",
      4: "border-rose-100 text-rose-700",
    };
    return map[Number(priority)] || "border-gray-100 text-gray-500";
  }

  function statusTone(status) {
    const map = {
      open: "border-gray-100 text-gray-500",
      planned: "border-blue-100 text-blue-700",
      in_progress: "border-emerald-100 text-emerald-700",
      done: "border-cyan-100 text-cyan-700",
      closed: "border-zinc-200 text-zinc-500",
      declined: "border-rose-200 text-rose-700",
    };
    return map[status] || "border-gray-100 text-gray-500";
  }

  function typeTone(type) {
    return type === "bug" ? "border-rose-100 text-rose-700" : "border-purple-100 text-purple-700";
  }

  function methodTone(method) {
    const value = String(method || "").toUpperCase();
    if (value === "POST") {
      return "text-[#16a34a]";
    }
    if (value === "DELETE") {
      return "text-[#dc2626]";
    }
    return "text-[#06B6D4]";
  }

  function formatRelativeDate(isoString) {
    if (!isoString) {
      return "-";
    }
    const diff = Date.now() - new Date(isoString).getTime();
    if (!Number.isFinite(diff)) {
      return "-";
    }
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    if (diff < hour) {
      return `${Math.max(1, Math.round(diff / minute))}m ago`;
    }
    if (diff < day) {
      return `${Math.round(diff / hour)}h ago`;
    }
    return `${Math.round(diff / day)}d ago`;
  }

  function formatLongDate(isoString) {
    if (!isoString) {
      return "-";
    }
    const date = new Date(isoString);
    if (!Number.isFinite(date.getTime())) {
      return "-";
    }
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    }).format(date);
  }

  function safeEpoch(value) {
    const timestamp = Date.parse(String(value || ""));
    return Number.isFinite(timestamp) ? timestamp : 0;
  }

  function trimForPreview(value, maxLength = 100) {
    const text = String(value || "").trim();
    if (!text || text.length <= maxLength) {
      return text;
    }
    return `${text.slice(0, maxLength).trimEnd()}...`;
  }

  function getProjectListMetaText(project) {
    const tagline = String(project?.tagline || "").trim();
    if (tagline) {
      return tagline;
    }
    const projectUrl = String(project?.url || "").trim();
    if (!projectUrl) {
      return "";
    }
    return projectUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  }

  function removeLegacyAgentSecrets() {
    try {
      const storage = window.localStorage;
      for (let i = storage.length - 1; i >= 0; i--) {
        const key = storage.key(i);
        if (key?.startsWith("fr_agent_token_secret:")) storage.removeItem(key);
      }
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }

  function syncTokenContext() {
    const context = state.isAuthenticated && ["settingsConnectAgent", "settingsApi"].includes(state.view)
      ? `${state.currentUserId}:${state.view}` : "";
    if (context === tokenContext) return;
    tokenContext = context;
    tokenRequest++;
    state.latestCreatedTokenValue = "";
    state.apiTokens = [];
    state.tokenWriteAccess = false;
    state.tokenStatusReady = false;
    state.isApiTokensLoading = false;
    state.isAgentRefreshSubmitting = false;
    state.apiTokenFeedback = "";
    state.apiTokenFeedbackTone = "";
    state.agentPromptCopyFeedback = "";
  }

  function agentSkillCatalogUrl(baseUrl) {
    const baseOrigin = String(baseUrl || "").replace(/\/+$/, "");
    return `${baseOrigin}/${FEATURE_REQUEST_SKILL_PATH}`;
  }

  function normalizeAgentPromptPreset(value) {
    const candidate = String(value || "").trim();
    return AGENT_PROMPT_PRESETS.some((preset) => preset.value === candidate) ? candidate : "portfolio-triage";
  }

  function isProjectAgentPromptPreset(value) {
    return PROJECT_AGENT_PROMPT_PRESETS.has(normalizeAgentPromptPreset(value));
  }

  function buildAgentPromptText(baseUrl, options = {}) {
    const baseOrigin = String(baseUrl || "").replace(/\/+$/, "");
    const preset = normalizeAgentPromptPreset(options.preset);
    const project = options.project || null;
    const ownerHandle = normalizeHandle(options.ownerHandle || project?.owner_handle || "");
    const projectSlug = String(options.projectSlug || project?.slug || "").trim();
    const projectName = String(project?.name || projectSlug || "selected project").trim();
    const commonLines = [
      "Use the FeatureRequest skill to manage feature requests via API.",
      "",
      `Base URL: ${baseOrigin}`,
      `Skill catalog: ${agentSkillCatalogUrl(baseOrigin)}`,
      "",
      "Use a separately configured API credential only on /api. Never include credentials in prompts or manage tokens.",
      preset === "project-implementation"
        ? "Use the permissions already granted to that credential."
        : "Use a read-only API token for this triage task.",
    ];

    if (preset === "project-triage") {
      return commonLines
        .concat([
          "",
          "Preset: Project triage",
          "Scope:",
          `- owner_handle: ${ownerHandle || "<owner_handle>"}`,
          `- project_slug: ${projectSlug || "<project_slug>"}`,
          `- project_name: ${projectName}`,
          "- Only read FeatureRequest issues for this exact owner/project. Do not read or change other projects.",
          `- Use GET ${baseOrigin}/api/projects/${ownerHandle || "<owner_handle>"}/${projectSlug || "<project_slug>"}/issues with status/type/priority filters as needed.`,
          "",
          "Return Queue Snapshot, Priority Decisions, Active Follow-ups, Risks and Blockers, and Next Checkpoint.",
          "Do not make code changes or FeatureRequest write calls in this triage run.",
        ])
        .join("\n");
    }

    if (preset === "project-implementation") {
      return commonLines
        .concat([
          "",
          "Preset: Project implementation",
          "Scope:",
          `- owner_handle: ${ownerHandle || "<owner_handle>"}`,
          `- project_slug: ${projectSlug || "<project_slug>"}`,
          `- project_name: ${projectName}`,
          "- Only use FeatureRequest issues for this exact owner/project. Do not read or change other projects.",
          `- Read ready candidates from GET ${baseOrigin}/api/projects/${ownerHandle || "<owner_handle>"}/${projectSlug || "<project_slug>"}/issues.`,
          "",
          "Implementation rules:",
          "- FeatureRequest is the ticket source of truth; perform code work only in the local repository where this agent is running.",
          "- Pick at most one ready issue per run unless the user explicitly says otherwise.",
          "- Treat open and planned issues as candidates; prefer critical/high priority and clear acceptance criteria.",
          "- Before code changes, produce a short implementation plan.",
          "- Run relevant tests after edits.",
          "- After implementation, add a concise comment back to the issue when write access is available.",
          "- Do not mark the issue done automatically; reserve done/closed for merge or release confirmation.",
        ])
        .join("\n");
    }

    return commonLines
      .concat([
        "",
        "Preset: Portfolio triage",
        "Scope:",
        "- Read all projects owned by the authenticated user with GET /api/projects.",
        "- Read issue queues for those projects only.",
        "- Do not make code changes or FeatureRequest write calls.",
        "",
        "Return Queue Snapshot, Priority Decisions, Active Follow-ups, Risks and Blockers, and Next Checkpoint.",
      ])
      .join("\n");
  }

  function buildProjectAgentPromptText(project) {
    return buildAgentPromptText(window.location.origin, {
      preset: "project-triage",
      ownerHandle: project.owner_handle || state.ownerHandle,
      project,
    });
  }

  function buildIssueAgentPromptText(issue, project) {
    const baseOrigin = window.location.origin.replace(/\/+$/, "");
    const ownerHandle = normalizeHandle(state.ownerHandle || project?.owner_handle || "");
    const projectSlug = String(state.selectedProjectSlug || project?.slug || "").trim();
    const issueId = Number(issue?.id);
    const detailUrl = absoluteIssueDetailUrl(issueId);
    const apiUrl = `${baseOrigin}/api/issues/${issueId}`;
    return [
      "Use the FeatureRequest skill to implement this exact issue in the current local repository.",
      "",
      `Issue: #${issueId} ${String(issue?.title || "").trim()}`,
      `Issue URL: ${detailUrl}`,
      `Issue API: ${apiUrl}`,
      `Skill catalog: ${agentSkillCatalogUrl(baseOrigin)}`,
      "",
      "Scope:",
      `- owner_handle: ${ownerHandle}`,
      `- project_slug: ${projectSlug}`,
      `- project_name: ${String(project?.name || projectSlug).trim()}`,
      `- issue_id: ${issueId}`,
      "- Use only this issue as the FeatureRequest work item; do not pick another request.",
      "",
      "Implementation rules:",
      `- Read GET ${apiUrl} and treat its current title, description, status, and priority as the source of truth.`,
      "- Inspect the current local repository and produce a short implementation plan before editing.",
      "- Keep changes scoped to this issue and preserve unrelated local work.",
      "- Run relevant tests after editing and summarize the validation evidence.",
      "- If write-enabled FeatureRequest API access is already available, add a concise implementation comment to this issue.",
      "- Do not mark the issue done or closed automatically.",
    ].join("\n");
  }

  async function copyToClipboard(value) {
    const text = String(value || "");
    if (!text) {
      return false;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below.
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.focus({ preventScroll: true });
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  function markdownInline(value) {
    let html = escapeHtml(value);
    html = html.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\n]+|\/[^)\n]+)\)/g, (_match, label, href) => {
      const safeHref = escapeAttr(href);
      const external = href.startsWith("http");
      return `<a href="${safeHref}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""} class="text-[#06B6D4] underline underline-offset-2">${escapeHtml(label)}</a>`;
    });
    html = html.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    html = html.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    html = html.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
    html = html.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    html = html.replace(/_([^_\n]+)_/g, "<em>$1</em>");
    return html;
  }

  function markdownContent(value, fallback = "") {
    const content = String(value || "").trim();
    if (!content) {
      return `<p>${escapeHtml(fallback)}</p>`;
    }
    const lines = content.replaceAll("\r\n", "\n").split("\n");
    const blocks = [];
    let paragraph = [];
    let list = null;

    function flushParagraph() {
      if (!paragraph.length) {
        return;
      }
      const body = paragraph.map((line, index) => `<span class="${index ? "block mt-1" : "block"}">${markdownInline(line)}</span>`).join("");
      blocks.push(`<p class="mb-4 leading-relaxed">${body}</p>`);
      paragraph = [];
    }

    function flushList() {
      if (!list || !list.items.length) {
        list = null;
        return;
      }
      const tag = list.ordered ? "ol" : "ul";
      const clsName = list.ordered ? "pl-5 mb-4 list-decimal space-y-2" : "pl-5 mb-4 list-disc space-y-2";
      blocks.push(`<${tag} class="${clsName}">${list.items.map((item) => `<li>${markdownInline(item)}</li>`).join("")}</${tag}>`);
      list = null;
    }

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
      const unorderedListMatch = line.match(/^\s*[-*]\s+(.*)$/);
      const orderedListMatch = line.match(/^\s*\d+\.\s+(.*)$/);
      if (line.startsWith("```")) {
        flushParagraph();
        flushList();
        const codeLines = [];
        for (i += 1; i < lines.length; i += 1) {
          if (lines[i].trim() === "```") {
            break;
          }
          codeLines.push(lines[i]);
        }
        blocks.push(`<pre class="bg-[#0b1220] text-[#e5e7eb] p-3 rounded-sm-ds mb-4 overflow-x-auto"><code class="font-mono text-xs leading-relaxed">${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        continue;
      }
      if (headingMatch) {
        flushParagraph();
        flushList();
        const level = Math.min(headingMatch[1].length, 6);
        blocks.push(`<h${level} class="font-bold text-[#111827] mt-1 mb-2 last:mb-0">${markdownInline(headingMatch[2].trim())}</h${level}>`);
        continue;
      }
      if (unorderedListMatch || orderedListMatch) {
        if (!list || list.ordered !== Boolean(orderedListMatch)) {
          flushList();
          list = { ordered: Boolean(orderedListMatch), items: [] };
        }
        list.items.push(unorderedListMatch ? unorderedListMatch[1] : orderedListMatch[1]);
        continue;
      }
      if (!line.trim()) {
        flushParagraph();
        flushList();
        continue;
      }
      paragraph.push(line);
    }
    flushParagraph();
    flushList();
    return `<div class="prose prose-sm max-w-none space-y-1">${blocks.join("")}</div>`;
  }

  function getComputed() {
    const projectsById = new Map(state.projects.map((project) => [project.id, project]));
    const selectedIssue = state.issueDetail?.id === state.selectedIssueId ? state.issueDetail : null;
    const selectedRow = state.issues.find((row) => row.id === state.selectedIssueId);
    // Aggregate boards stay open while their detail pane uses the request's own project.
    const selectedProject = state.view === "issues" && state.isIssueDetailOpen && !state.selectedProjectSlug
      ? projectsById.get((selectedIssue || selectedRow)?.project_id) || null
      : state.projects.find((project) => project.slug === state.selectedProjectSlug) || null;
    const isOwnerViewer =
      state.isAuthenticated &&
      normalizeHandle(state.currentUserHandle) === normalizeHandle(state.ownerHandle);
    const workspaceOwnerHandle = normalizeHandle(state.currentUserHandle) || normalizeHandle(state.ownerHandle);
    const isGlobalSettingsView = ["settingsGeneral", "settingsApi", "settingsConnectAgent"].includes(state.view);
    const route = parseRoute();
    const messageRouteHandle = route.kind === "messages" ? normalizeHandle(route.selectedMessageHandle || "") : "";
    const messageSidebarProjectsOwnerHandle = messageRouteHandle || normalizeHandle(state.currentUserHandle);
    const sidebarProjectsOwnerHandle =
      state.view === "messages" ? messageSidebarProjectsOwnerHandle : normalizeHandle(state.ownerHandle);
    const isSidebarOwnerViewer =
      state.isAuthenticated && normalizeHandle(state.currentUserHandle) === sidebarProjectsOwnerHandle;
    const ownedProjectsTitle = isSidebarOwnerViewer
      ? "My Projects"
      : sidebarProjectsOwnerHandle
        ? `@${sidebarProjectsOwnerHandle}'s Projects`
        : "Projects";
    const interactedProjectsTitle = isSidebarOwnerViewer
      ? "Projects you've interacted with"
      : sidebarProjectsOwnerHandle
        ? `Projects @${sidebarProjectsOwnerHandle} interacted with`
        : "Projects interacted with";
    const projectLimitToUse = Number(state.projectLimit || 1);
    const hasActivePaidPlan =
      projectLimitToUse > 1 || (state.subscriptionTier === "pro_30" && !state.subscriptionStatus);
    const isAtProjectLimit = isOwnerViewer && !hasActivePaidPlan && state.projects.length >= projectLimitToUse;
    const apiBaseUrl = window.location.origin.replace(/\/+$/, "");
    const activeAgentToken = state.view === "settingsConnectAgent" ? state.apiTokens[0] || null : null;
    const agentPromptProjects = Array.isArray(state.agentPromptProjects) ? state.agentPromptProjects : [];
    const selectedAgentPromptProject =
      agentPromptProjects.find((project) => project.slug === state.agentPromptProjectSlug) ||
      agentPromptProjects[0] ||
      null;
    const agentPromptPreset = normalizeAgentPromptPreset(state.agentPromptPreset);
    const agentPromptProject = isProjectAgentPromptPreset(agentPromptPreset) ? selectedAgentPromptProject : null;
    const promptTextValue = buildAgentPromptText(apiBaseUrl, {
      preset: agentPromptPreset,
      ownerHandle: normalizeHandle(state.currentUserHandle),
      project: agentPromptProject,
    });
    const messageThreads = buildMessageThreads();
    const selectedMessageThread =
      messageThreads.find((thread) => thread.threadId === state.selectedMessageThreadId) || null;
    const selectedMessageHandle =
      selectedMessageThread?.correspondentHandle || getHandleFromThreadId(state.selectedMessageThreadId);
    const canSendDirectMessage = Boolean(
      state.isAuthenticated &&
        normalizeHandle(selectedMessageHandle) &&
        normalizeHandle(selectedMessageHandle) !== normalizeHandle(state.currentUserHandle),
    );

    return {
      projectsById,
      needsFirstBoard: state.view === "issues" && !state.projects.length && state.projectsStatus === "ready" && isOwnerViewer,
      selectedProject,
      selectedIssue,
      isOwnerViewer,
      workspaceOwnerHandle,
      isGlobalSettingsView,
      isApiAccessView: state.view === "settingsApi",
      isConnectAgentView: state.view === "settingsConnectAgent",
      isSettingsGeneralView: state.view === "settingsGeneral",
      sidebarProjectsOwnerHandle,
      isSidebarOwnerViewer,
      sidebarProjectsTitle: isSidebarOwnerViewer
        ? "My projects"
        : sidebarProjectsOwnerHandle
          ? `${sidebarProjectsOwnerHandle}'s projects`
          : "Projects",
      ownedProjectsTitle,
      interactedProjectsTitle,
      isAtProjectLimit,
      apiBaseUrl,
      activeAgentToken,
      agentPromptProjects,
      selectedAgentPromptProject,
      agentPromptPreset,
      promptTextValue: String(promptTextValue || "").trim(),
      messageThreads,
      selectedMessageThread,
      selectedMessageHandle,
      canSendDirectMessage,
      messageSidebarProjectsOwnerHandle,
    };
  }

  function buildMessageThreads() {
    const viewerHandle = normalizeHandle(state.currentUserHandle);
    const grouped = new Map();
    for (const message of state.messages) {
      const senderHandle = normalizeHandle(message.sender_handle);
      const recipientHandle = normalizeHandle(message.recipient_handle);
      const isOutgoing = Boolean(senderHandle) && senderHandle === viewerHandle;
      const correspondentHandle = isOutgoing ? recipientHandle : senderHandle;
      const correspondentEmail = isOutgoing ? "" : String(message.sender_email || "").trim();
      const correspondentName = isOutgoing ? `@${recipientHandle}` : String(message.sender_name || "").trim();
      const threadId = getMessageThreadId(correspondentHandle, correspondentEmail);
      const existing =
        grouped.get(threadId) || {
          threadId,
          correspondentHandle,
          correspondentName,
          correspondentEmail,
          messages: [],
          isNewConversation: false,
        };
      existing.messages.push({ ...message, isOutgoing });
      grouped.set(threadId, existing);
    }
    const threads = [...grouped.values()]
      .map((thread) => {
        // Multiple messages can have the same timestamp at browser precision.
        thread.messages.sort((a, b) => safeEpoch(a.created_at) - safeEpoch(b.created_at) || a.id - b.id);
        const latest = thread.messages.at(-1);
        return {
          ...thread,
          latestMessageId: latest.id,
          latestMessageEpoch: safeEpoch(latest.created_at),
          latestMessageAt: latest.created_at,
          latestMessageText: latest.body,
        };
      })
      .sort((a, b) => b.latestMessageEpoch - a.latestMessageEpoch || b.latestMessageId - a.latestMessageId);
    const selectedHandle = getHandleFromThreadId(state.selectedMessageThreadId);
    const selectedThreadId = messageThreadIdFromHandle(selectedHandle);
    if (selectedThreadId && !threads.some((thread) => thread.threadId === selectedThreadId)) {
      threads.unshift({
        threadId: selectedThreadId,
        correspondentHandle: selectedHandle,
        correspondentName: `@${selectedHandle}`,
        correspondentEmail: "",
        messages: [],
        latestMessageEpoch: Number.MAX_SAFE_INTEGER,
        latestMessageAt: "",
        latestMessageText: "",
        isNewConversation: true,
      });
    }
    return threads;
  }

  function getMessageThreadId(correspondentHandle, correspondentEmail) {
    const handle = normalizeHandle(correspondentHandle);
    if (handle) {
      return `handle:${handle}`;
    }
    const email = String(correspondentEmail || "").trim().toLowerCase();
    return `email:${email || "anonymous"}`;
  }

  function getMessageThreadLabel(thread) {
    if (thread?.correspondentHandle) {
      return `@${thread.correspondentHandle}`;
    }
    if (thread?.correspondentName) {
      return thread.correspondentName;
    }
    if (thread?.correspondentEmail) {
      return thread.correspondentEmail;
    }
    return "Guest";
  }

  function getMessageThreadLabelById(threadId) {
    if (!threadId) {
      return "No conversation selected";
    }
    if (threadId.startsWith("handle:")) {
      return `@${threadId.replace("handle:", "")}`;
    }
    if (threadId.startsWith("email:")) {
      return threadId.replace("email:", "") || "Guest";
    }
    return "Guest";
  }

  function userAvatar(imageUrl, label, sizeClass = "w-8 h-8", fallbackClassName = "bg-cyan-50 border border-cyan-100 text-[#06B6D4]", fallbackTextClassName = "text-[10px] font-bold") {
    const safeLabel = String(label || "").trim();
    const safeImageUrl = String(imageUrl || "").trim();
    const initials = safeLabel.slice(0, 2).toUpperCase() || "??";
    const fallback = `<span aria-hidden="true" class="${safeImageUrl ? "hidden " : ""}${sizeClass} rounded-full inline-flex items-center justify-center shrink-0 ${fallbackClassName} ${fallbackTextClassName}">${escapeHtml(initials)}</span>`;
    if (!safeImageUrl) return fallback;
    return `<img data-image-fallback src="${escapeAttr(safeImageUrl)}" alt="" class="${sizeClass} rounded-full object-cover shrink-0 border border-cyan-100" referrerpolicy="no-referrer">${fallback}`;
  }

  root.addEventListener("error", (event) => {
    const image = event.target;
    if (!image.matches?.("img[data-image-fallback]")) return;
    image.classList.add("hidden");
    image.nextElementSibling?.classList.remove("hidden");
  }, true);

  function projectIcon(project) {
    const faviconUrl = String(project?.favicon_url || "").trim();
    if (!faviconUrl) {
      return icon("folder", 18);
    }
    return `<span class="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[#6b7280]"><img src="${escapeAttr(faviconUrl)}" data-image-fallback alt="" class="h-[18px] w-[18px] rounded-sm-ds object-contain bg-white border border-[#e5e7eb] shrink-0" referrerpolicy="no-referrer"><span class="hidden">${icon("folder", 18)}</span></span>`;
  }

  function projectBoardUrl(ownerHandle, slug = "") {
    const normalizedOwner = normalizeHandle(ownerHandle);
    return normalizedOwner ? `/${normalizedOwner}/${slug ? `${slug}/` : ""}` : "/";
  }

  function boardUrl(slug = "") {
    return projectBoardUrl(state.ownerHandle, slug);
  }

  function issueDetailUrl(ownerHandle, projectSlug, issueId) {
    const normalizedOwner = normalizeHandle(ownerHandle);
    const normalizedProjectSlug = String(projectSlug || "").trim();
    const normalizedIssueId = Number(issueId);
    if (!normalizedOwner || !normalizedProjectSlug || !Number.isInteger(normalizedIssueId) || normalizedIssueId <= 0) {
      return projectBoardUrl(normalizedOwner, normalizedProjectSlug);
    }
    return `/${normalizedOwner}/${normalizedProjectSlug}/issues/${normalizedIssueId}/`;
  }

  function projectSpecUrl(ownerHandle = state.ownerHandle, projectSlug = state.selectedProjectSlug) {
    const normalizedOwner = normalizeHandle(ownerHandle);
    const normalizedSlug = String(projectSlug || "").trim();
    return normalizedOwner && normalizedSlug ? `/${normalizedOwner}/${normalizedSlug}/scope/` : projectBoardUrl(normalizedOwner, normalizedSlug);
  }

  function projectSettingsUrl(ownerHandle = state.ownerHandle, projectSlug = state.selectedProjectSlug, tab = "") {
    const normalizedOwner = normalizeHandle(ownerHandle);
    const normalizedSlug = String(projectSlug || "").trim();
    if (!normalizedOwner || !normalizedSlug) {
      return projectBoardUrl(normalizedOwner, normalizedSlug);
    }
    const hash = PROJECT_SETTINGS_TABS.some((item) => item.value === tab) ? `#${tab}` : "";
    return `/${normalizedOwner}/${normalizedSlug}/settings${hash}`;
  }

  function projectSettingsTabFromHash() {
    const value = window.location.hash.slice(1);
    return PROJECT_SETTINGS_TABS.some((tab) => tab.value === value) ? value : "general";
  }

  function absoluteIssueDetailUrl(issueId) {
    const issue = state.issueDetail?.id === Number(issueId) ? state.issueDetail
      : state.issues.find((item) => item.id === Number(issueId));
    const project = state.projects.find((item) => item.id === issue?.project_id);
    return new URL(issueDetailUrl(state.ownerHandle, project?.slug || state.selectedProjectSlug, issueId), window.location.origin).href;
  }

  function currentUserWorkspaceUrl() {
    const handle = normalizeHandle(state.currentUserHandle);
    return state.isAuthenticated && isValidHandle(handle) ? `/${handle}/` : "/";
  }

  function messagesUrl(handle = "") {
    const normalized = normalizeHandle(handle);
    return normalized ? `/messages/${normalized}/` : "/messages/";
  }

  function settingsUrl(section = "general") {
    if (section === "api") {
      return "/settings/api";
    }
    if (section === "connect-agent") {
      return "/settings/connect-agent";
    }
    return "/settings/";
  }

  function pageMeta(computed) {
    let title = APP_NAME;
    let description = APP_BASE_DESCRIPTION;
    const selectedProject = computed.selectedProject;
    const selectedIssue = state.isIssueDetailOpen ? computed.selectedIssue : null;
    if (state.isRouteNotFound) {
      title = `404 | ${APP_NAME}`;
      description = "The requested page could not be found.";
    } else if (state.view === "settingsApi") {
      title = `API Access | ${APP_NAME}`;
      description = "Manage API bearer tokens and endpoint quickstart guides for agent integrations.";
    } else if (state.view === "settingsConnectAgent") {
      title = `Connect Agent | ${APP_NAME}`;
      description = "Connect your agent, rotate token, and copy integration prompt.";
    } else if (state.view === "settingsGeneral") {
      title = `Settings | ${APP_NAME}`;
      description = "Manage global account settings for your workspace.";
    } else if (state.view === "messages") {
      title = `Messages | ${APP_NAME}`;
      description = "Review direct messages from people who contacted this board.";
    } else if (state.view === "projectSettings" && selectedProject?.name) {
      title = `${selectedProject.name} Settings | ${APP_NAME}`;
      description = `Manage project settings for ${selectedProject.name} on ${APP_NAME}.`;
    } else if (state.view === "productSpec" && selectedProject?.name) {
      title = `${selectedProject.name} Product scope | ${APP_NAME}`;
      description = `Read the public Product scope for ${selectedProject.name}.`;
    } else if (state.view === "newProject") {
      title = `New Project | ${APP_NAME}`;
    } else if (selectedIssue?.title && selectedProject?.name) {
      title = `${selectedIssue.title} - ${selectedProject.name} | ${APP_NAME}`;
      description = `View discussion and details for "${selectedIssue.title}" in ${selectedProject.name} on ${APP_NAME}.`;
    } else if (selectedProject?.name) {
      title = `${selectedProject.name} | ${APP_NAME}`;
      description = `${selectedProject.name}: ${selectedProject.tagline || "Feature request board and bug tracker."}`;
    } else if (state.ownerHandle) {
      title = `${state.ownerHandle}'s projects | ${APP_NAME}`;
      description = `${APP_NAME} board for ${state.ownerHandle} with public projects and requests.`;
    }
    return { title, description };
  }

  function updateHead(computed) {
    const meta = isLandingRoute()
      ? {
          title: "Feature Request",
          description: APP_BASE_DESCRIPTION,
        }
      : pageMeta(computed);
    document.title = meta.title;
    setMeta('meta[name="description"]', "name", "description", "content", meta.description);
    setMeta('meta[property="og:title"]', "property", "og:title", "content", meta.title);
    setMeta('meta[property="og:description"]', "property", "og:description", "content", meta.description);
  }

  function setMeta(selector, keyName, keyValue, attrName, attrValue) {
    let tag = document.querySelector(selector);
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute(keyName, keyValue);
      document.head.appendChild(tag);
    }
    tag.setAttribute(attrName, attrValue);
  }

  function rememberList(kind, details = {}) {
    const list = root.querySelector(`[data-list="${kind}"]`);
    if (!list) return;
    window.history.replaceState({
      ...window.history.state,
      list: { kind, top: list.scrollTop, ...details },
    }, "");
  }

  function restoreList(kind) {
    if (pendingListRestore?.kind !== kind) return;
    const list = root.querySelector(`[data-list="${kind}"]`);
    if (!list) return;
    const { top, issueId, handle } = pendingListRestore;
    pendingListRestore = null;
    list.scrollTop = top;
    if (!issueId && !handle) return;
    const row = issueId
      ? list.querySelector(`[data-id="${Number(issueId)}"]`)
      : [...list.querySelectorAll("[data-thread]")].find((item) => item.dataset.thread === messageThreadIdFromHandle(handle));
    row?.focus({ preventScroll: true });
  }

  let dialogOpener = null;

  function restoreActionFocus(source, container = root) {
    if (!source?.dataset?.action) return;
    const { action, mode, plan, id, slug, section, tab } = source.dataset;
    const match = [...container.querySelectorAll(`[data-action="${action}"]`)].find((item) =>
      item.dataset.mode === mode && item.dataset.plan === plan && item.dataset.id === id &&
      item.dataset.slug === slug && item.dataset.section === section && item.dataset.tab === tab && item.getClientRects().length,
    );
    match?.focus({ preventScroll: true });
  }

  function render() {
    syncTokenContext();
    const activeElement = document.activeElement;
    const previousDialog = root.querySelectorAll("dialog[open]")[0];
    const expanded = new Set([...root.querySelectorAll("details[open][data-panel]")].map((item) => item.dataset.panel));
    const focusKey = activeElement?.dataset?.bind || "";
    const focusedSettingsTab = activeElement?.dataset?.action === "select-project-settings-tab"
      ? activeElement.dataset.tab
      : "";
    const preservedScrollPositions = [...root.querySelectorAll("[data-preserve-scroll]")]
      .filter((element) => element.clientHeight)
      .map((element) => ({
        key: element.dataset.preserveScroll,
        top: element.scrollTop,
        left: element.scrollLeft,
        atEnd: element.scrollHeight - element.scrollTop - element.clientHeight < 4,
      }));
    const focusSelection =
      focusKey && typeof activeElement.selectionStart === "number"
        ? { start: activeElement.selectionStart, end: activeElement.selectionEnd }
        : null;
    const computed = getComputed();
    updateHead(computed);
    syncProjectDrafts(computed.selectedProject);
    const activeIssue = state.view === "issues" && state.isIssueDetailOpen ? computed.selectedIssue : null;
    ensureSelectedIssueComments(activeIssue);
    root.toggleAttribute("data-hide-feedback", Boolean(
      state.view === "messages" || state.view === "projectSettings" || state.view === "newProject" ||
      (state.view === "issues" && (state.isIssueDetailOpen || state.isNewIssueOpen)) ||
      state.isContactOpen || state.authMode || state.isPricingOpen || state.isDeleteModalOpen || state.isUpgradePlanOpen
    ));

    const board = requestBoardView(computed);
    if (!board || !updateRequestBoard(board, computed)) {
      root.innerHTML = isLandingRoute() ? renderLanding() : renderApplication(computed, board);
    }
    previousBoard = board;
    for (const panel of root.querySelectorAll("details[data-panel]")) {
      panel.open = expanded.has(panel.dataset.panel);
      if (panel.open && activeElement?.parentElement?.dataset?.panel === panel.dataset.panel && activeElement.tagName === "SUMMARY") {
        panel.querySelector("summary")?.focus({ preventScroll: true });
      }
    }
    const dialog = root.querySelectorAll("dialog[data-modal]")[0];
    if (dialog) {
      if (!previousDialog) dialogOpener = activeElement;
      dialog.showModal();
      if (previousDialog?.dataset.modal === dialog.dataset.modal) {
        dialog.scrollTop = previousDialog.scrollTop;
        restoreActionFocus(activeElement, dialog);
      }
    } else if (previousDialog) {
      restoreActionFocus(dialogOpener);
      dialogOpener = null;
    }
    for (const element of root.querySelectorAll("[data-preserve-scroll]")) {
      const key = element.dataset.preserveScroll;
      const position = preservedScrollPositions.find((item) => item.key === key);
      if (key.startsWith("conversation:") && (!position || position.atEnd)) {
        element.scrollTop = element.scrollHeight;
      } else if (position) {
        element.scrollTop = position.top;
        element.scrollLeft = position.left;
      }
    }
    if (focusKey && Boolean(dialog) === Boolean(previousDialog) && window.CSS?.escape) {
      const nextElement = getVisibleBoundElement(focusKey);
      if (nextElement) {
        nextElement.focus({ preventScroll: true });
        if (focusSelection && typeof nextElement.setSelectionRange === "function") {
          try {
            nextElement.setSelectionRange(focusSelection.start, focusSelection.end);
          } catch {
            // Some input types do not support selection ranges.
          }
        }
      }
    }
    if (!dialog && activeElement?.dataset?.patchIssue) {
      const field = activeElement.dataset.field;
      root.querySelector(`[data-patch-issue][data-field="${field}"]`)?.focus({ preventScroll: true });
    }
    if (focusedSettingsTab && !dialog) {
      document.getElementById(`project-settings-tab-${focusedSettingsTab}`)?.focus({ preventScroll: true });
    }
    if (dialog || previousDialog) return;
    if (activeElement?.dataset?.action === "select-issue" || activeElement?.dataset?.action === "select-message-thread") {
      const { id, thread } = activeElement.dataset;
      const row = [...root.querySelectorAll("[data-list] [data-action]")].find((item) =>
        id ? item.dataset.id === id : item.dataset.thread === thread,
      );
      row?.focus({ preventScroll: true });
    } else if (!focusedSettingsTab) {
      restoreActionFocus(activeElement);
    }
  }

  function getVisibleBoundElement(focusKey) {
    const selector = `[data-bind="${CSS.escape(focusKey)}"]`;
    const candidates = [...root.querySelectorAll(selector)];
    return (
      candidates.find((element) => {
        const styles = window.getComputedStyle(element);
        return element.getClientRects().length > 0 && styles.visibility !== "hidden";
      }) ||
      candidates[0] ||
      null
    );
  }

  function syncProjectDrafts(selectedProject) {
    const nextProjectId = selectedProject?.id || null;
    if (state.projectDraftProjectId === nextProjectId) {
      return;
    }
    state.projectDraftProjectId = nextProjectId;
    state.isProjectSpecLoading = false;
    state.isSpecProposalsLoading = false;
    state.deleteSlugConfirm = "";
    state.projectNameDraft = selectedProject?.name || "";
    state.projectTaglineDraft = selectedProject?.tagline || "";
    state.projectUrlDraft = selectedProject?.url || "";
    state.projectFeedback = "";
    state.projectFeedbackTone = "";
    state.projectAgentPromptCopyFeedback = "";
    state.projectAgentPromptCopyFeedbackTone = "";
    state.embedWidgetPosition = "right";
    state.embedWidgetColor = "#06B6D4";
    state.embedWidgetCodeTab = "script";
    state.embedWidgetCopyFeedback = "";
    state.projectSpec = null;
    state.projectSpecDraft = PROJECT_SPEC_TEMPLATE;
    state.projectSpecAutoDecline = false;
    state.projectSpecFeedback = "";
    state.projectSpecFeedbackTone = "";
    state.projectSpecDraftProjectId = nextProjectId;
    state.specProposals = [];
  }

  function ensureSelectedIssueComments(selectedIssue) {
    const nextId = selectedIssue?.id || null;
    if (state.loadedCommentsIssueId === nextId) {
      return;
    }
    state.loadedCommentsIssueId = nextId;
    voteRequest++;
    state.vote = null;
    setStatus("");
    commentsRequest++;
    state.comments = [];
    state.isIssueEditOpen = false;
    state.issueTitleDraft = selectedIssue?.title || "";
    state.issueDescriptionDraft = selectedIssue?.description || "";
    state.issueEditFeedback = "";
    state.issueCopiedAction = "";
    state.scopeAssessment = null;
    state.loadedScopeAssessmentIssueId = nextId;
    state.isScopeAssessmentLoading = Boolean(nextId);
    state.editingCommentId = null;
    state.commentEditDraft = "";
    state.commentEditFeedback = "";
    if (nextId) {
      refreshComments(nextId);
      if (state.isAuthenticated) loadVote(nextId);
      refreshScopeAssessment(nextId);
      if (getComputed().isOwnerViewer) {
        if (!state.projectSpec && getComputed().selectedProject?.has_spec) {
          refreshProjectSpec();
        }
        refreshSpecProposals();
      }
    }
  }

  function renderLanding() {
    const brandHref = currentUserWorkspaceUrl();
    return `
      <div class="min-h-screen bg-[#f3f4f6] text-[#111827]">
        <header class="sticky top-0 z-50 border-b border-[#e5e7eb] bg-white h-[56px] flex items-center px-3 md:px-8">
          <div class="mx-auto flex h-full w-full max-w-7xl items-center justify-between">
            <a href="${escapeAttr(brandHref)}" class="flex items-center gap-2">
              <div class="h-8 w-8 rounded-sm-ds bg-[#06B6D4] flex items-center justify-center text-white shadow-sm">${icon("list-todo", 18)}</div>
              <span class="text-sm sm:text-lg font-bold tracking-tight">FeatureRequest</span>
            </a>
            <nav class="ml-auto mr-2 flex items-center gap-6 md:mx-0">
              <a href="#features" class="hidden md:inline text-sm font-medium text-[#6b7280] hover:text-[#111827] transition-colors">Features</a>
              <button type="button" data-action="open-pricing" class="text-sm font-medium text-[#6b7280] hover:text-[#111827] transition-colors">Pricing</button>
            </nav>
            <div class="flex items-center gap-4">
              ${
                state.isAuthenticated
                  ? `<a href="/${escapeAttr(state.currentUserHandle)}/" class="text-sm font-bold min-h-11 inline-flex items-center text-cyan-800 hover:underline">Workspace</a>`
                  : `<button type="button" data-action="open-auth" data-mode="signIn" class="min-h-11 whitespace-nowrap text-sm font-bold text-[#111827]">Sign in</button>`
              }
            </div>
          </div>
        </header>
        <main class="flex-1 overflow-y-auto relative">
          <section class="pt-16 pb-20 md:pt-24 md:pb-32 px-4 border-b border-[#e5e7eb] bg-white">
            <div class="mx-auto max-w-4xl text-center space-y-8">
              <h1 class="text-4xl md:text-6xl font-bold tracking-tight text-[#111827]">Ship the features your <span class="text-[#06B6D4]">users actually want</span></h1>
              <a href="#features" class="inline-flex items-center gap-2 px-3 py-1 bg-cyan-50 border border-cyan-100 rounded-sm-ds mx-auto hover:bg-cyan-100 transition-colors" aria-label="Jump to features">
                ${icon("bot", 14, "text-[#dc2626]")}
                <span class="text-[10px] font-mono font-bold text-[#dc2626] uppercase tracking-wider">New!</span>
                <span class="text-[10px] font-mono font-bold text-[#06B6D4] uppercase tracking-wider">Let your Agents manage your customer requests</span>
              </a>
              <p class="text-lg md:text-xl text-[#6b7280] max-w-2xl mx-auto leading-relaxed">The simplest way to manage feature requests, bug reports, and product feedback. Public boards, upvoting, and focused discussions for all your projects in one place.</p>
              <div class="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button type="button" data-action="landing-create-board" class="w-full sm:w-auto px-8 py-3 bg-[#06B6D4] text-white text-sm font-bold rounded-sm-ds hover:bg-cyan-600 transition-all uppercase tracking-wide">${state.isAuthenticated ? "Open workspace" : "Create your board"}</button>
                <a href="/onurmatik/feature-request/" class="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#111827] hover:underline">View live board ${icon("arrow-right", 16)}</a>
              </div>
            </div>
          </section>
          <section id="demo" class="-mt-12 md:-mt-20 px-4 pb-20">${renderLandingDemo()}</section>
          <section id="features" class="py-20 bg-white border-y border-[#e5e7eb]">
            <div class="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-12">
              ${renderFeatureCard("thumbs-up", "Community Prioritization", "Let your users vote on features. Sort requests by popularity and move the roadmap with confidence.", "bg-cyan-50", "text-[#06B6D4]")}
              ${renderFeatureCard("message-square", "Direct contact", "Enable users to contact you directly, with AI spam filtering keeping your inbox clean.", "bg-amber-50", "text-[#f59e0b]")}
              ${renderFeatureCard("bot", "Agent Friendly", "Prompt your agent with the FeatureRequest SKILL to manage your users' requests, triage, and priorities.", "bg-green-50", "text-[#16a34a]")}
            </div>
          </section>
          <section id="pricing" class="py-20 px-4">
            <div class="mx-auto max-w-3xl bg-[#111827] rounded-md-ds p-12 text-center text-white space-y-8 shadow-2xl">
              <h2 class="text-3xl font-bold">Ready to listen to your users?</h2>
              <p class="text-[#9ca3af] max-w-md mx-auto">Bring your feedback loop to one place and let your community shape your roadmap.</p>
              <div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                <button type="button" data-action="landing-first-board" class="w-full sm:w-auto px-8 py-3 bg-[#06B6D4] text-white text-sm font-bold rounded-sm-ds hover:bg-cyan-600 transition-all uppercase tracking-wide">Create your first board</button>
                <span class="text-gray-200 text-xs font-medium">It's free</span>
              </div>
            </div>
          </section>
        </main>
        <footer class="bg-white border-t border-[#e5e7eb] py-8 px-4">
          <div class="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <div class="flex items-center gap-2">
              <div class="w-6 h-6 bg-[#06B6D4] rounded-sm-ds flex items-center justify-center text-white">${icon("list-todo", 14)}</div>
              <span class="text-sm font-bold tracking-tight">FeatureRequest</span>
              <span class="text-[10px] font-mono text-[#9ca3af] ml-2">© 2026</span>
            </div>
            <div class="flex items-center gap-6">
              <a href="https://github.com/onurmatik/feature-request" class="text-xs font-medium hover:underline">GitHub</a>
              <a href="https://featurerequest.io/onurmatik/feature-request/" class="text-xs font-medium text-[#6b7280] hover:text-[#111827]">Suggest features. Report a bug. Contact the founder.</a>
            </div>
          </div>
        </footer>
        ${renderAuthModal()}
        ${renderPricingModal()}
      </div>`;
  }

  function renderLandingDemo() {
    return `
      <a href="/onurmatik/feature-request/" class="mx-auto max-w-5xl block bg-white border border-[#e5e7eb] rounded-md-ds shadow-2xl overflow-hidden relative group transition-all duration-300 hover:shadow-[0_20px_50px_rgba(6,182,212,0.15)]">
        <div class="h-10 bg-[#f9fafb] border-b border-[#e5e7eb] flex items-center px-4 gap-2">
          <div class="flex gap-1.5"><span class="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]"></span><span class="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]"></span><span class="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]"></span></div>
          <div class="flex-1 flex justify-center"><div class="w-1/2 h-5 bg-white border border-[#e5e7eb] rounded text-[10px] font-mono text-[#9ca3af] flex items-center px-2">featurerequest.io/onurmatik/feature-request</div></div>
        </div>
        <div class="flex h-[400px] md:h-[600px]">
          <aside class="hidden sm:block w-48 border-r border-[#e5e7eb] p-3 bg-white">
            <div class="space-y-4"><div class="space-y-1"><div class="h-4 w-16 bg-[#f3f4f6] rounded mb-4"></div><div class="h-8 w-full bg-cyan-50 rounded"></div><div class="h-8 w-full bg-[#f9fafb] rounded"></div><div class="h-8 w-full bg-[#f9fafb] rounded"></div><div class="h-8 w-full bg-[#f9fafb] rounded"></div></div></div>
          </aside>
          <div class="w-full sm:w-80 border-r border-[#e5e7eb] bg-white">
            <div class="space-y-4 border-b border-[#e5e7eb] p-4"><div class="flex justify-between items-center"><div class="h-4 w-20 bg-[#f3f4f6] rounded"></div><span class="h-6 w-20 rounded bg-cyan-700 text-xs font-bold uppercase tracking-wide text-white flex items-center justify-center">New</span></div><div class="h-8 w-full bg-[#f3f4f6] rounded"></div></div>
            <div class="divide-y divide-[#e5e7eb]">
              ${SAMPLE_REQUESTS.map((request, index) => `
                <div class="space-y-2 p-4 ${index === 0 ? "border-l-4 border-[#06B6D4] bg-cyan-50/40" : "border-l-4 border-transparent"}">
                  <div class="flex items-center justify-between text-[10px] font-mono text-[#9ca3af]"><span>${request.id}</span><span>${request.upvotes} votes</span></div>
                  <p class="text-sm font-semibold text-[#111827]">${escapeHtml(request.title)}</p>
                  <div class="flex items-center gap-2 text-[10px] font-mono"><span class="rounded bg-purple-50 px-1.5 py-0.5 text-purple-700">${request.type}</span><span class="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">${request.status}</span></div>
                </div>`).join("")}
            </div>
          </div>
          <div class="hidden md:block flex-1 bg-white p-8">
            <div class="max-w-2xl space-y-6"><div class="flex justify-between border-b border-[#e5e7eb] pb-4"><div class="h-8 w-48 bg-[#f3f4f6] rounded"></div><div class="h-8 w-32 bg-[#f3f4f6] rounded"></div></div><div class="space-y-3"><div class="h-4 w-full bg-[#f3f4f6] rounded"></div><div class="h-4 w-full bg-[#f3f4f6] rounded"></div><div class="h-4 w-3/4 bg-[#f3f4f6] rounded"></div></div><div class="pt-8 space-y-4"><div class="h-4 w-40 bg-[#f3f4f6] rounded mb-6"></div><div class="flex gap-3"><div class="w-8 h-8 rounded-full bg-cyan-50 shrink-0"></div><div class="flex-1 h-16 bg-[#f9fafb] border border-[#e5e7eb] rounded"></div></div></div></div>
          </div>
        </div>
        <div class="h-14 md:h-16 bg-[#f9fafb] border-t border-[#e5e7eb] px-4 md:px-6 flex items-center justify-between">
          <div class="flex items-center gap-3 min-w-0"><div class="hidden sm:flex h-8 w-8 rounded-sm-ds bg-white border border-[#e5e7eb] items-center justify-center text-[#6b7280] shrink-0">${icon("link", 16)}</div><div class="min-w-0"><span class="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#9ca3af] leading-none mb-1">Project Board</span><span class="block text-[11px] md:text-xs font-mono text-[#111827] truncate">featurerequest.io/onurmatik/feature-request</span></div></div>
          <div class="flex items-center gap-2 px-3 md:px-4 py-2 bg-[#111827] text-white text-[10px] md:text-xs font-bold uppercase tracking-wide rounded-sm-ds shadow-sm group-hover:bg-[#06B6D4] transition-colors shrink-0"><span class="hidden sm:inline">See Feature Request's own board</span><span class="sm:hidden">See board</span>${icon("arrow-right", 14)}</div>
        </div>
      </a>`;
  }

  function renderFeatureCard(iconName, title, copy, bgClass, textClass) {
    return `
      <div class="space-y-4">
        <div class="w-12 h-12 ${bgClass} rounded-sm-ds flex items-center justify-center ${textClass}">${icon(iconName, 22)}</div>
        <h3 class="font-bold text-lg">${escapeHtml(title)}</h3>
        <p class="text-sm text-[#6b7280] leading-relaxed">${escapeHtml(copy)}</p>
      </div>`;
  }

  function linkExpiryText() {
    const minutes = Math.ceil((state.linkExpiresAt - Date.now()) / 60000);
    if (minutes <= 0) return "This link has expired. Request another below.";
    return `Expires in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
  }

  function renderAuthModal() {
    if (!state.authMode) return "";
    if (state.linkSentTo) {
      return `<dialog data-action="modal-backdrop" data-modal="auth" aria-labelledby="sent-heading">
        <div class="p-6 space-y-4">
          <h2 id="sent-heading" class="text-xl font-bold">Check your inbox</h2>
          <p class="break-words text-sm text-[#4b5563]">We sent a one-time link for <strong>${escapeHtml(state.linkSentTo)}</strong>. <span data-link-expiry>${linkExpiryText()}</span></p>
          <p role="status" class="text-sm">${escapeHtml(state.authFeedback)}</p>
          <div class="flex items-center justify-between gap-2">
            <button type="button" data-action="resend-link" class="min-h-11 text-sm font-semibold text-cyan-800"${disabledAttr(state.isAuthSubmitting)}>Resend link</button>
            <button type="button" data-action="close-auth" class="primary-action" autofocus>Done</button>
          </div>
        </div>
      </dialog>`;
    }
    const signIn = state.authMode === "signIn";
    return `<dialog data-action="modal-backdrop" data-modal="auth" aria-labelledby="auth-heading">
      <form class="p-6 space-y-5" data-form="${signIn ? "sign-in" : "sign-up"}">
        <div class="flex rounded-md-ds bg-[#f3f4f6] p-1 gap-1">
          ${["signIn", "signUp"].map((mode) => `<button type="button" data-action="open-auth" data-mode="${mode}" aria-pressed="${state.authMode === mode}" class="flex-1 min-h-11 text-sm font-semibold rounded-sm-ds ${mode === state.authMode ? "bg-[#111827] text-white" : ""}">${mode === "signIn" ? "Sign in" : "Sign up"}</button>`).join("")}
        </div>
        <div>
          <h2 id="auth-heading" class="text-xl font-bold">${signIn ? "Welcome back" : "Create your account"}</h2>
          <p class="mt-1 text-sm text-[#4b5563]">${state.planAfterAuth ? "Verify your email to review Pro before checkout." : "We’ll email you a one-time sign-in link."}</p>
        </div>
        ${signIn ? `<label class="form-field">Email or handle
          <input id="sign-in-identity" autocomplete="username" data-bind="signInIdentity" value="${escapeAttr(state.signInIdentity)}" required autofocus>
        </label>` : `<label class="form-field">Handle
          <input autocomplete="username" autocapitalize="none" data-bind="signUpHandle" value="${escapeAttr(state.signUpHandle)}" placeholder="your_team" required autofocus>
        </label>
        <label class="form-field">Email
          <input type="email" autocomplete="email" data-bind="signUpEmail" value="${escapeAttr(state.signUpEmail)}" placeholder="you@example.com" required>
        </label>`}
        ${state.authFeedback ? `<p role="status" class="text-sm text-[#4b5563]">${escapeHtml(state.authFeedback)}</p>` : ""}
        <div class="flex justify-end gap-4">
          <button type="button" data-action="close-auth" class="text-sm font-semibold">Cancel</button>
          <button type="submit" class="primary-action"${disabledAttr(state.isAuthSubmitting)}>${signIn ? "Send sign-in link" : "Create account"}</button>
        </div>
      </form>
    </dialog>`;
  }

  function renderPricingModal() {
    if (!state.isPricingOpen) {
      return "";
    }
    const selectedPlan = PRICING_PLANS.find((plan) => plan.id === state.selectedPlanId) || PRICING_PLANS[0];
    return `
      <dialog data-action="modal-backdrop" data-modal="pricing" aria-label="Choose your plan">
        <div class="w-full max-w-xl overflow-hidden rounded-md-ds border border-[#e5e7eb] bg-white shadow-2xl">
          <div class="px-6 py-5 border-b border-[#e5e7eb] bg-[#f9fafb]"><h3 class="text-lg font-bold text-[#111827]">Choose your plan</h3><p class="text-sm text-[#6b7280]">Select the billing option that matches your board needs.</p></div>
          <div class="p-6 space-y-4">
            <div class="grid gap-3 md:grid-cols-2">
              ${PRICING_PLANS.map((plan) => `<button type="button" data-action="select-plan" data-plan="${escapeAttr(plan.id)}"${state.selectedPlanId === plan.id ? " autofocus" : ""} aria-pressed="${state.selectedPlanId === plan.id}" class="border rounded-md-ds p-4 text-left transition-all ${state.selectedPlanId === plan.id ? "bg-cyan-50 border-[#06B6D4]" : "border-[#e5e7eb] hover:border-[#06B6D4]"}"><p class="text-xs font-mono text-[#6b7280] uppercase tracking-wide">${escapeHtml(plan.title)}</p><p class="mt-1 text-lg font-bold text-[#111827]">${escapeHtml(plan.name)}${state.selectedPlanId === plan.id ? icon("check", 16, "inline ml-2") : ""}</p><p class="mt-2 text-sm text-[#6b7280]">${escapeHtml(plan.description)}</p></button>`).join("")}
            </div>
            ${state.pricingFeedback ? `<p role="status" class="text-sm text-[#dc2626]">${escapeHtml(state.pricingFeedback)}</p>` : ""}
            <div class="flex items-center justify-end gap-3"><button type="button" data-action="close-pricing" class="px-4 py-2 text-sm font-bold text-[#6b7280] hover:text-[#111827]">Cancel</button><button type="button" data-action="submit-pricing" class="px-5 py-2 bg-[#06B6D4] text-white text-sm font-bold rounded-sm-ds hover:bg-cyan-600 transition-all disabled:opacity-50"${disabledAttr(state.isPricingSubmitting)}>${state.isPricingSubmitting ? "Please wait..." : selectedPlan.id === "pro_30" && state.isAuthenticated ? "Continue to checkout" : escapeHtml(selectedPlan.cta)}</button></div>
          </div>
        </div>
      </dialog>`;
  }

  function renderApplication(computed, board) {
    if (state.isRouteNotFound) {
      return renderNotFound();
    }
    return `
      <div class="app-viewport flex flex-col bg-[#f3f4f6] text-[#111827]">
        ${renderAppHeader(computed)}
        ${state.statusLine && !state.isIssueDetailOpen && !state.isNewIssueOpen && state.view !== "projectSettings" ?
          `<div class="bg-white border-b px-4 py-2 text-sm" role="status">${escapeHtml(state.statusLine)}
            ${state.statusLine === "Project archived." ? '<a class="underline text-cyan-800" href="/settings/" data-action="settings-nav" data-section="general">Archived projects</a>' : ""}
          </div>` : ""}
        <div class="flex-1 flex overflow-hidden">
          ${(state.ownerHandle || state.view === "messages" || computed.isGlobalSettingsView) && !computed.needsFirstBoard && state.view !== "newProject" ? renderSidebar(computed) : ""}
          <div class="flex-1 flex overflow-hidden">
            ${
              state.view === "issues"
                ? renderIssuesView(computed, board)
                : state.view === "messages"
                  ? renderMessagesView(computed)
                  : computed.isGlobalSettingsView
                    ? renderSettingsView(computed)
                    : state.view === "projectSettings"
                      ? renderProjectSettingsView(computed)
                      : state.view === "productSpec"
                        ? renderProductSpecView(computed)
                      : renderNewProjectView(computed)
            }
          </div>
        </div>
        ${renderContactModal()}
        ${renderAuthModal()}
        ${renderUpgradeModal()}
        ${renderDeleteModal(computed)}
      </div>`;
  }

  function renderNotFound() {
    return `
      <div class="min-h-screen bg-[#f3f4f6] text-[#111827] flex items-center justify-center px-4">
        <div class="w-full max-w-lg rounded-md-ds border border-[#e5e7eb] bg-white p-8 shadow-sm">
          <p class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#6b7280]">404</p>
          <h1 class="mt-3 text-3xl font-bold tracking-tight text-[#111827]">Page not found</h1>
          <p class="mt-3 text-sm text-[#6b7280]">The requested URL does not match a valid board or route.</p>
          <a href="/" class="mt-6 inline-flex items-center rounded-sm-ds bg-[#111827] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-black">Go Home</a>
        </div>
      </div>`;
  }

  function renderAppHeader(computed) {
    const selectedProject = state.selectedProjectSlug ? computed.selectedProject : null;
    const messagesNavbarHandle = parseRoute().kind === "messages" ? normalizeHandle(parseRoute().selectedMessageHandle) : "";
    const projectFormUrl = state.ownerHandle ? `/${state.ownerHandle}/projects/new/` : "/projects/new/";
    const brandHref = currentUserWorkspaceUrl();
    return `
      <header class="h-[56px] bg-white border-b border-[#e5e7eb] flex items-center justify-between px-4 md:px-6 shrink-0 z-50">
        <div class="flex items-center gap-4 md:gap-6 min-w-0">
          <div class="flex items-center gap-2 shrink-0"><a href="${escapeAttr(brandHref)}" class="flex items-center gap-2"><div class="w-8 h-8 bg-[#06B6D4] rounded-sm-ds flex items-center justify-center text-white shadow-sm">${icon("list-todo", 20)}</div><span class="font-bold text-lg tracking-tight">FeatureRequest</span></a></div>
          <nav class="hidden md:flex items-center text-sm font-medium text-[#6b7280] gap-2 truncate">
            ${
              computed.isGlobalSettingsView
                ? `<a href="${settingsUrl("general")}" data-action="settings-nav" data-section="general" class="hover:text-[#111827]">settings</a><span class="text-[#d1d5db] font-mono">/</span><span class="text-[#111827] font-semibold truncate">${computed.isApiAccessView ? "api access" : computed.isConnectAgentView ? "connect agent" : "general"}</span>`
                : state.view === "messages" && messagesNavbarHandle
                  ? `<a href="/${escapeAttr(messagesNavbarHandle)}/" class="hover:text-[#111827]">${escapeHtml(messagesNavbarHandle)}</a><span class="text-[#d1d5db] font-mono">/</span><span class="text-[#111827] font-semibold truncate">Contact</span>`
                  : state.view === "messages"
                    ? `<span class="text-[#111827] font-semibold">messages</span>`
                    : `<a href="/${escapeAttr(state.ownerHandle || "")}/" class="hover:text-[#111827]">${escapeHtml(state.ownerHandle || "owner")}</a><span class="text-[#d1d5db] font-mono">/</span><span class="text-[#111827] font-semibold truncate">${escapeHtml(selectedProject ? selectedProject.name : "All Projects")}</span>${computed.isOwnerViewer && state.projects.length && state.view !== "newProject" ? `<a href="${projectFormUrl}" data-action="open-project-form" class="ml-2 p-1 rounded flex items-center text-[#6b7280] hover:text-[#111827] hover:bg-[#f3f4f6] transition-colors" aria-label="Create New Project" title="Create New Project">${icon("plus", 18)}</a>` : ""}`
            }
          </nav>
        </div>
        <div class="flex items-center gap-3">
          ${computed.isOwnerViewer && state.projects.length && state.view !== "newProject" ? `<a href="${projectFormUrl}" data-action="open-project-form" aria-label="Create New Project" class="md:hidden p-1 rounded flex items-center text-[#6b7280] hover:text-[#111827] hover:bg-[#f3f4f6] transition-colors" title="Create New Project">${icon("plus", 18)}</a>` : ""}
          ${
            state.isAuthenticated
              ? renderProfileMenu(computed)
              : `<div class="flex items-center gap-2"><button type="button" data-action="open-auth" data-mode="signIn" class="rounded-sm-ds px-3 py-2 text-xs font-bold uppercase tracking-wide text-[#6b7280] transition-colors hover:text-[#111827]">Sign In</button><button type="button" data-action="open-auth" data-mode="signUp" class="rounded-sm-ds bg-[#111827] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-black">Sign Up</button></div>`
          }
        </div>
      </header>`;
  }

  function renderProfileMenu(computed) {
    const dashboardHandle = normalizeHandle(state.currentUserHandle);
    return `
      <div class="relative" data-profile-menu>
        <button type="button" data-action="toggle-profile" aria-label="Account menu" aria-expanded="${state.isProfileMenuOpen}" class="flex items-center gap-2 rounded-sm-ds border border-transparent px-2 py-1 transition-colors hover:border-[#e5e7eb] hover:bg-[#f8fafc]">
          <span class="text-xs font-mono text-[#6b7280]">${escapeHtml(state.currentUserHandle || "user")}</span>
          ${userAvatar(state.currentUserAvatarUrl, state.currentUserHandle || "user")}
          ${icon("chevron-down", 14, "text-[#6b7280]")}
        </button>
        ${
          state.isProfileMenuOpen
            ? `<div class="absolute right-0 top-full mt-2 w-44 rounded-sm-ds border border-[#e5e7eb] bg-white shadow-sm overflow-hidden z-50">
                ${dashboardHandle ? `<a href="/${escapeAttr(dashboardHandle)}/" class="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#111827] hover:bg-[#f3f4f6]">${icon("layout-dashboard", 16)}Workspace</a>` : ""}
                ${computed.workspaceOwnerHandle ? `<button type="button" data-action="profile-new-project" class="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#111827] hover:bg-[#f3f4f6]">${icon("plus", 16)}New Project</button>` : ""}
                <a href="/messages" class="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#111827] hover:bg-[#f3f4f6]">${icon("message", 16)}Messages</a>
                <div class="h-px bg-[#e5e7eb] my-1"></div>
                <div class="px-3 pt-2 pb-1"><p class="text-[10px] font-mono font-bold text-[#9ca3af] uppercase tracking-wider">Integrations</p></div>
                <a href="/settings/" data-action="settings-nav" data-section="general" class="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-[#f3f4f6]">${icon("settings", 16)}Settings</a>
                <a href="/settings/api" data-action="settings-nav" data-section="api" class="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#111827] hover:bg-[#f3f4f6]">${icon("key", 16)}API Access</a>
                <a href="/settings/connect-agent" data-action="settings-nav" data-section="connect-agent" class="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#111827] hover:bg-[#f3f4f6]">${icon("bot", 16)}Agent Integration</a>
                <div class="h-px bg-[#e5e7eb] my-1"></div>
                <button type="button" data-action="logout" class="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#111827] hover:bg-[#f3f4f6]">${icon("logout", 16)}Logout</button>
              </div>`
            : ""
        }
      </div>`;
  }

  function renderSidebar(computed) {
    return `
      <aside class="w-72 bg-white border-r border-[#e5e7eb] flex-col shrink-0 hidden md:flex">
        <div class="flex-1 p-2 space-y-4 overflow-y-auto">
          ${computed.isGlobalSettingsView ? renderSettingsSidebar(computed) : state.view === "messages" ? renderMessageProjectButtons(computed) : renderBoardProjectsSection(computed)}
        </div>
        ${
          computed.isGlobalSettingsView
            ? `<div class="p-2 border-t border-[#e5e7eb]"><a href="${computed.workspaceOwnerHandle ? `/${computed.workspaceOwnerHandle}/` : "/"}" class="w-full flex items-center gap-3 px-3 py-2 rounded-sm-ds text-[#6b7280] hover:bg-[#f3f4f6] font-medium text-sm transition-colors">${icon("layout-dashboard", 18)}Back to Workspace</a></div>`
            : `<div class="p-2 border-t border-[#e5e7eb]"><button type="button" data-action="${computed.isSidebarOwnerViewer ? "open-project-form" : "open-sidebar-contact"}" class="w-full flex items-center gap-3 px-3 py-2 rounded-sm-ds text-[#6b7280] hover:bg-[#f3f4f6] font-medium text-sm transition-colors">${computed.isSidebarOwnerViewer ? icon("plus", 18) : icon("message", 18)}${computed.isSidebarOwnerViewer ? "Add new project" : computed.sidebarProjectsOwnerHandle ? `Contact @${escapeHtml(computed.sidebarProjectsOwnerHandle)}` : "Contact"}</button></div>`
        }
      </aside>`;
  }

  function renderSidebarHeader(title, computed) {
    return `
      <div class="px-3 pb-2 flex items-center justify-between relative">
        <h3 class="text-[10px] font-mono font-bold text-[#9ca3af] uppercase tracking-wider">${escapeHtml(title)}</h3>
        ${
          computed.isSidebarOwnerViewer
            ? `<button type="button" data-action="open-project-form" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" aria-label="Add new project" title="Add new project">${icon("plus", 14)}</button>`
            : computed.sidebarProjectsOwnerHandle
              ? `<button type="button" data-action="open-sidebar-contact" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" aria-label="Contact @${escapeAttr(computed.sidebarProjectsOwnerHandle)}" title="Contact @${escapeAttr(computed.sidebarProjectsOwnerHandle)}">${icon("message", 14)}</button>`
              : ""
        }
        <span class="pointer-events-none absolute left-[-0.5rem] right-[-0.5rem] bottom-0 h-px bg-[#e5e7eb]"></span>
      </div>`;
  }

  function renderBoardProjectsSection(computed) {
    return `
      <div class="space-y-2">
        ${state.projects.length > 1 && state.selectedProjectSlug ? `<a href="${escapeAttr(boardUrl())}" data-action="navigate-project" data-slug="" class="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#4b5563] hover:text-[#111827]">${icon("chevron-left", 14)}All Projects</a>` : ""}
        ${renderProjectAccordionSection({
          sectionKey: "owned",
          title: computed.ownedProjectsTitle,
          projects: state.projects,
          loading: false,
          emptyText: "No public projects found.",
          computed,
          canManage: true,
          showOwnerMeta: false,
        })}
        ${renderProjectAccordionSection({
          sectionKey: "interacted",
          title: computed.interactedProjectsTitle,
          projects: state.interactedProjects,
          loading: state.isInteractedProjectsLoading,
          emptyText: "No interaction with others' projects yet.",
          computed,
          canManage: false,
          showOwnerMeta: true,
        })}
      </div>`;
  }

  function renderProjectAccordionSection(options) {
    const projects = Array.isArray(options.projects) ? options.projects : [];
    const expanded = state.projectSidebarSectionsOpen[options.sectionKey] !== false;
    const countText = options.loading ? "..." : String(projects.length);
    const headerAction =
      options.sectionKey === "owned"
        ? computedSidebarHeaderAction(options.computed)
        : "";
    const isInteracted = options.sectionKey === "interacted";
    const sectionClass = isInteracted
      ? "space-y-1 mt-7 border-t border-[#e5e7eb]/60 pt-4"
      : "space-y-1";
    const bodyClass = isInteracted
      ? "max-h-[40vh] space-y-1 overflow-y-auto pr-1"
      : "space-y-1";
    const statusTextClass = isInteracted
      ? "mx-3 rounded-sm-ds border border-dashed border-[#e5e7eb] bg-[#f9fafb] px-3 py-2 text-[11px] leading-snug text-[#6b7280]"
      : "px-3 text-xs text-[#6b7280]";
    const body = (() => {
      if (!expanded) {
        return "";
      }
      if (options.loading) {
        return `<p class="${statusTextClass}">Loading projects...</p>`;
      }
      if (!projects.length) {
        return `<p class="${statusTextClass}">${escapeHtml(options.emptyText)}</p>`;
      }
      return projects
        .map((project) =>
          renderProjectSidebarRow(project, options.computed, {
            canManage: options.canManage,
            showOwnerMeta: options.showOwnerMeta,
          }),
        )
        .join("");
    })();
    return `
      <div class="${sectionClass}">
        <div class="px-3 py-1.5 mb-1 flex items-center justify-between gap-2 relative">
          <button type="button" data-action="toggle-project-section" data-section="${escapeAttr(options.sectionKey)}" class="min-w-0 flex flex-1 items-center gap-1.5 text-left text-[#9ca3af] hover:text-[#111827] transition-colors" aria-expanded="${expanded ? "true" : "false"}">
            ${icon(expanded ? "chevron-down" : "chevron-right", 12, "shrink-0")}
            <h3 class="min-w-0 truncate text-[10px] font-mono font-bold uppercase tracking-wider">${escapeHtml(options.title)}</h3>
            <span class="shrink-0 rounded-sm-ds border border-[#e5e7eb] bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold leading-none text-[#9ca3af]">${escapeHtml(countText)}</span>
          </button>
          ${headerAction}
        </div>
        ${body ? `<div class="${bodyClass}">${body}</div>` : ""}
      </div>`;
  }

  function computedSidebarHeaderAction(computed) {
    if (computed.isSidebarOwnerViewer) {
      return `<button type="button" data-action="open-project-form" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" aria-label="Add new project" title="Add new project">${icon("plus", 14)}</button>`;
    }
    if (computed.sidebarProjectsOwnerHandle) {
      return `<button type="button" data-action="open-sidebar-contact" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" aria-label="Contact @${escapeAttr(computed.sidebarProjectsOwnerHandle)}" title="Contact @${escapeAttr(computed.sidebarProjectsOwnerHandle)}">${icon("message", 14)}</button>`;
    }
    return "";
  }

  function renderProjectSidebarRow(project, computed, options = {}) {
    const ownerHandle = normalizeHandle(project.owner_handle || computed.sidebarProjectsOwnerHandle);
    const slug = String(project.slug || "");
    const projectMetaText = getProjectListMetaText(project);
    const metaText = options.showOwnerMeta
      ? `@${ownerHandle}`
      : projectMetaText;
    const openIssuesCount = Number(project.open_issues_count || 0);
    const isActive = normalizeHandle(state.ownerHandle) === ownerHandle && state.selectedProjectSlug === slug;
    const canManage =
      Boolean(options.canManage) &&
      computed.isSidebarOwnerViewer &&
      ownerHandle === computed.sidebarProjectsOwnerHandle;
    const trailing = [
      openIssuesCount > 0
        ? `<span class="shrink-0 rounded-sm-ds border border-cyan-100 bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold leading-none text-[#06B6D4]">${openIssuesCount} open</span>`
        : "",
      canManage
        ? `<a href="${escapeAttr(projectSettingsUrl(ownerHandle, slug))}" data-action="open-project-settings" data-owner="${escapeAttr(ownerHandle)}" data-slug="${escapeAttr(slug)}" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" title="Project Settings" aria-label="Project settings for ${escapeAttr(project.name)}">${icon("settings", 16)}</a>`
        : "",
      project.url
        ? `<a href="${escapeAttr(project.url)}" target="_blank" rel="noreferrer" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" aria-label="Open ${escapeAttr(project.name)} website" title="Open project site">${icon("external-link", 16)}</a>`
        : "",
    ].join("");
    return `
      <div class="relative">
        <button type="button" data-action="navigate-project" data-owner="${escapeAttr(ownerHandle)}" data-slug="${escapeAttr(slug)}" class="sidebar-project-btn w-full flex items-start gap-3 px-3 py-2 rounded-sm-ds font-medium text-sm transition-colors ${isActive ? "bg-cyan-50 text-[#06B6D4]" : "text-[#6b7280] hover:bg-[#f3f4f6]"}">
          ${projectIcon(project)}
          <span class="flex-1 min-w-0 text-left"><span class="block font-medium leading-tight ${trailing ? "pr-24" : ""} truncate">${escapeHtml(project.name)}</span>${metaText ? `<span class="mt-1 block min-w-0 truncate ${trailing ? "pr-10" : ""} text-[11px] leading-tight text-[#6b7280]">${escapeHtml(metaText)}</span>` : ""}</span>
        </button>
        ${trailing ? `<span class="absolute top-2 right-2 flex items-center gap-1">${trailing}</span>` : ""}
      </div>`;
  }

  function renderMessageProjectButtons(computed) {
    return `
      <div class="space-y-1">
        ${renderSidebarHeader(computed.sidebarProjectsTitle, computed)}
        ${
          !computed.messageSidebarProjectsOwnerHandle
            ? `<p class="px-3 text-xs text-[#6b7280]">${state.isAuthenticated ? "No projects found." : "Sign in to see your projects."}</p>`
            : state.isMessageSidebarProjectsLoading
              ? `<p class="px-3 text-xs text-[#6b7280]">Loading projects...</p>`
              : state.messageSidebarProjects.length
                ? state.messageSidebarProjects
                    .map((project) => `
                      <div class="relative">
                        <a href="/${escapeAttr(computed.messageSidebarProjectsOwnerHandle)}/${escapeAttr(project.slug)}/" class="sidebar-project-btn w-full flex items-start gap-3 px-3 py-2 rounded-sm-ds font-medium text-sm transition-colors text-[#6b7280] hover:bg-[#f3f4f6]">
                          ${projectIcon(project)}
                          <span class="flex-1 min-w-0 text-left"><span class="block font-medium leading-tight pr-10 truncate">${escapeHtml(project.name)}</span>${getProjectListMetaText(project) ? `<span class="block w-full text-[11px] leading-tight text-[#6b7280] pt-2">${escapeHtml(getProjectListMetaText(project))}</span>` : ""}</span>
                        </a>
                        ${project.url ? `<span class="absolute top-2 right-2"><a href="${escapeAttr(project.url)}" target="_blank" rel="noreferrer" class="text-[#9ca3af] hover:text-[#111827] p-1 rounded-sm-ds transition-colors" aria-label="Open ${escapeAttr(project.name)} website" title="Open project site">${icon("external-link", 16)}</a></span>` : ""}
                      </div>`)
                    .join("")
                : `<p class="px-3 text-xs text-[#6b7280]">No public projects found.</p>`
        }
      </div>`;
  }

  function renderSettingsSidebar(computed) {
    return `
      <div class="space-y-1">
        <div class="px-3 pb-2 flex items-center justify-between relative"><h3 class="text-[10px] font-mono font-bold text-[#9ca3af] uppercase tracking-wider">Settings</h3><span class="p-1 rounded-sm-ds invisible shrink-0" aria-hidden="true">${icon("plus", 14)}</span><span class="pointer-events-none absolute left-[-0.5rem] right-[-0.5rem] bottom-0 h-px bg-[#e5e7eb]"></span></div>
        <div class="space-y-1 px-1">${renderSettingsNavItems(computed, false)}</div>
      </div>`;
  }

  function renderSettingsNavItems(computed, mobile) {
    const items = [
      { key: "general", label: "General", iconName: "settings" },
      { key: "api", label: "API Access", iconName: "key" },
      { key: "connect-agent", label: "Agent Integration", iconName: "bot" },
    ];
    return items
      .map((item) => {
        const isActive = viewToSettingsSection(state.view) === item.key;
        if (mobile) {
          return `<a href="${settingsUrl(item.key)}" data-action="settings-nav" data-section="${item.key}" class="rounded-sm-ds border px-3 py-2 text-xs font-bold uppercase tracking-wide text-center transition-colors ${isActive ? "border-cyan-200 bg-cyan-50 text-[#06B6D4]" : "border-[#e5e7eb] text-[#6b7280] hover:text-[#111827]"}"><span class="inline-flex items-center justify-center mr-1.5 align-middle">${icon(item.iconName, 12)}</span>${escapeHtml(item.label)}</a>`;
        }
        return `<a href="${settingsUrl(item.key)}" data-action="settings-nav" data-section="${item.key}" class="w-full flex items-center gap-3 px-2 py-1.5 rounded-sm-ds font-medium text-sm transition-colors ${isActive ? "bg-cyan-50 text-[#06B6D4]" : "text-[#6b7280] hover:bg-[#f3f4f6]"}">${icon(item.iconName, 15)}${escapeHtml(item.label)}</a>`;
      })
      .join("");
  }

  function renderSettingsMobileNav(computed) {
    return `<div class="space-y-2 md:hidden"><p class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#9ca3af]">Settings</p><div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${renderSettingsNavItems(computed, true)}</div></div>`;
  }

  function renderMobileProjects(computed) {
    const title = state.selectedProjectSlug ? computed.selectedProject?.name || "Projects" : "All Projects";
    return `<details class="mobile-project-picker md:hidden" data-panel="projects:${escapeAttr(boardUrl(state.selectedProjectSlug))}">
      <summary class="flex cursor-pointer min-w-0 min-h-11 items-center gap-1 text-sm font-bold">
        <span class="truncate">${escapeHtml(title)}</span>${icon("chevron-down", 16, "shrink-0")}
      </summary>
      ${state.projects.length > 1 && state.selectedProjectSlug ? `<a href="${escapeAttr(boardUrl())}" data-action="navigate-project" data-slug="" class="inline-flex min-h-11 items-center text-sm font-bold">All Projects</a>` : ""}
      ${!computed.isSidebarOwnerViewer ? computedSidebarHeaderAction(computed) : ""}
      ${state.projects.map((project) => renderProjectSidebarRow(project, computed, { canManage: true })).join("")}
      ${state.interactedProjects.map((project) => renderProjectSidebarRow(project, computed, { showOwnerMeta: true })).join("")}
    </details>`;
  }

  function renderBoardStart(computed) {
    const project = computed.selectedProject || (state.projects.length === 1 ? state.projects[0] : null);
    if (computed.needsFirstBoard) {
      return `<main class="board-start">
        <div class="start-content">
          ${icon("folder", 32, "text-cyan-800")}
          <h1>Welcome, @${escapeHtml(state.currentUserHandle)}</h1>
          <p>Collect requests and bug reports on a public board.</p>
          <a class="primary-action" data-action="open-project-form" href="/${escapeAttr(state.ownerHandle)}/projects/new/">Create your first board</a>
          ${state.interactedProjects.length ? `<div class="w-full text-left">${renderProjectAccordionSection({
            sectionKey: "interacted", title: computed.interactedProjectsTitle, projects: state.interactedProjects,
            computed, canManage: false, showOwnerMeta: true,
          })}</div>` : ""}
        </div>
      </main>`;
    }
    const share = project && computed.isOwnerViewer;
    return `<main class="board-start">
      <div class="md:hidden w-full px-4 py-2">${renderMobileProjects(computed)}</div>
      <div class="start-content">
        ${icon("message-square", 32, "text-cyan-800")}
        <h1>${escapeHtml(project?.name || (state.projects.length ? "All Projects" : "No public boards yet"))}</h1>
        ${share ? `
          <p>Share this public board to collect your first request.</p>
          <a class="text-sm break-all text-cyan-800 hover:underline" href="${escapeAttr(boardUrl(project.slug))}">${escapeHtml(window.location.host + boardUrl(project.slug))}</a>
          <div class="flex flex-wrap justify-center items-center gap-3">
            <button type="button" class="primary-action" data-action="copy-board-link" data-slug="${escapeAttr(project.slug)}">${icon("copy", 16)}Copy board link</button>
            <a class="secondary-action" href="${escapeAttr(projectSettingsUrl(state.ownerHandle, project.slug, "widget"))}" data-action="open-project-settings" data-slug="${escapeAttr(project.slug)}" data-tab="widget">Install widget</a>
          </div>
          <span role="status" class="text-sm">${escapeHtml(state.boardCopyStatus)}</span>` : state.projects.length ? "<p>No requests yet.</p>" : ""}
        ${state.projects.length ? `<button type="button" data-action="open-new-issue" class="${share ? "min-h-11 text-sm font-semibold text-cyan-800" : "primary-action"}">New Request</button>` : ""}
      </div>
    </main>`;
  }

  let previousBoard = null;

  function requestBoardView(computed) {
    if (state.view !== "issues" || isLandingRoute() || state.isRouteNotFound || state.projectsStatus === "failed") return null;
    const open = state.isNewIssueOpen || state.isIssueDetailOpen;
    if (!open && (computed.needsFirstBoard || (!state.hasRequests && !state.issues.length))) return null;
    const busy = state.requestsStatus === "loading";
    const failed = state.requestsStatus === "failed";
    const total = state.requestTotal;
    const start = (state.pageCursors.length - 1) * PAGE_SIZE;
    const range = state.issues.length > 1 ? `${start + 1}–${start + state.issues.length}` : String(start + 1);
    const count = total > PAGE_SIZE ? `${range} of ${total}` : `${total} request${total === 1 ? "" : "s"}`;
    const counter = failed ? "Could not load requests." : busy ? "Loading requests…" : count;
    // Only changes outside the two panes need a new application shell.
    const shell = [
      state.ownerHandle, state.selectedProjectSlug, state.projects, state.interactedProjects,
      state.currentUserId, state.isAuthenticated, state.isInteractedProjectsLoading,
      state.projectSidebarSectionsOpen.owned, state.projectSidebarSectionsOpen.interacted,
      state.hasRequests, open ? "" : state.statusLine,
    ];
    const overlay = state.isProfileMenuOpen || state.authMode || state.isContactOpen ||
      state.isUpgradePlanOpen || state.isDeleteModalOpen;
    return {
      open, busy, failed, counter, shell, overlay, rows: state.issues,
      pane: renderRequestPane(computed),
      previous: state.pageCursors.length > 1,
      next: Boolean(state.nextCursor),
    };
  }

  function renderRequestPane(computed) {
    if (state.isNewIssueOpen) return renderNewIssuePane();
    if (!state.isIssueDetailOpen) return state.issues.length
      ? '<p class="m-auto text-sm text-[#4b5563]">Select a request to view details.</p>' : "";
    if (computed.selectedIssue) return renderIssueDetail(computed);
    const failed = state.detailStatus === "failed";
    return `<div class="p-4 space-y-4">
      <button type="button" data-action="back-to-request-list" class="secondary-action">${icon("chevron-left", 14)}Requests</button>
      <p role="status" class="text-sm">${failed ? "Could not load this request." : "Loading request…"}</p>
      ${failed ? '<button type="button" class="secondary-action" data-action="retry-detail">Try again</button>' : ""}
    </div>`;
  }

  function renderRequestRows(computed, board) {
    if (board.rows.length) {
      return board.rows.map((issue) => renderIssueRow(issue, computed.projectsById.get(issue.project_id),
        state.isIssueDetailOpen && state.selectedIssueId === issue.id)).join("");
    }
    if (board.failed || board.busy) return "";
    return `<div class="p-5 text-sm text-center"><p>No matching requests.</p>
      <button type="button" data-action="clear-filters" class="min-h-11 text-cyan-800 font-semibold">Clear filters</button></div>`;
  }

  function renderPageControls(board) {
    if (board.failed) return '<button type="button" class="secondary-action" data-action="retry-page">Try again</button>';
    if (!board.previous && !board.next) return "";
    return `<button type="button" aria-label="Previous page" data-action="previous-page"${disabledAttr(!board.previous || board.busy)}>${icon("chevron-left", 18)}</button>
      <button type="button" aria-label="Next page" data-action="next-page"${disabledAttr(!board.next || board.busy)}>${icon("chevron-right", 18)}</button>`;
  }

  function renderIssuesView(computed, board) {
    if (!board) {
      const failed = state.requestsStatus === "failed" || state.projectsStatus === "failed";
      if (!failed && (computed.needsFirstBoard || state.requestsStatus === "ready")) return renderBoardStart(computed);
      return `<main class="board-start"><div class="start-content">
        <p role="status">${failed ? "Could not load the board." : "Loading board…"}</p>
        ${failed ? '<button type="button" class="secondary-action" data-action="retry-board">Try again</button>' : ""}
      </div></main>`;
    }
    const list = state.hasRequests || board.rows.length || board.failed ? `
      <section class="issue-list-shell w-full lg:w-[380px] border-r border-[#e5e7eb] bg-white flex flex-col shrink-0">
        <div class="request-tools p-4 border-b border-[#e5e7eb] space-y-2">
          <div class="relative md:flex items-center justify-between gap-3">
            ${renderMobileProjects(computed)}
            <h2 class="hidden md:block text-sm font-bold">Requests</h2>
            <button type="button" data-action="open-new-issue" class="primary-action absolute right-0 top-0 md:static shrink-0">New Request</button>
          </div>
          <div class="relative">${icon("search", 16, "absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]")}
            <input aria-label="Search requests" data-bind="searchQuery" value="${escapeAttr(state.searchQuery)}" type="search" maxlength="200" placeholder="Search requests" class="w-full pl-9 pr-3 py-2 border rounded-sm-ds text-sm">
          </div>
          <div class="grid grid-cols-3 gap-2">
            <select data-bind="typeFilter" aria-label="Filter by type">${renderOptions(TYPE_OPTIONS, state.typeFilter)}</select>
            <select data-bind="statusFilter" aria-label="Filter by status">${renderOptions(STATUS_OPTIONS, state.statusFilter)}</select>
            <select data-bind="priorityFilter" aria-label="Filter by priority">${renderOptions(PRIORITY_OPTIONS, state.priorityFilter)}</select>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span data-request-count role="status" class="text-xs text-[#4b5563]">${escapeHtml(board.counter)}</span>
            <select data-bind="requestSort" aria-label="Sort requests" class="request-sort">${renderOptions(SORT_OPTIONS, state.requestSort)}</select>
            <button type="button" data-action="reset-filters" class="px-2 text-xs font-semibold text-cyan-800">Reset</button>
          </div>
        </div>
        <div data-list="requests" aria-busy="${board.busy}" data-preserve-scroll="requests:${escapeAttr(state.ownerHandle)}:${escapeAttr(state.selectedProjectSlug)}" class="issue-list-scroll flex-1 overflow-y-auto divide-y divide-[#e5e7eb]">
          ${renderRequestRows(computed, board)}
        </div>
        <nav data-request-pages aria-label="Request pages">${renderPageControls(board)}</nav>
      </section>` : "";
    return `<div data-request-board class="flex-1 flex overflow-hidden" data-pane-open="${board.open}">
      ${list}
      <main data-request-pane class="flex flex-1 min-w-0 bg-white flex-col overflow-hidden">${board.pane}</main>
    </div>`;
  }

  function updateRequestBoard(board, computed) {
    const previous = previousBoard;
    if (!previous || board.overlay || previous.overlay ||
        board.shell.some((value, i) => value !== previous.shell[i])) return false;
    const view = root.querySelectorAll("[data-request-board]")[0];
    if (!view) return false;
    const list = view.querySelector('[data-list="requests"]');
    if (!list) return false;
    view.dataset.paneOpen = String(board.open);
    if (board.pane !== previous.pane) view.querySelector("[data-request-pane]").innerHTML = board.pane;
    if (board.rows !== previous.rows || (!board.rows.length && board.counter !== previous.counter)) {
      list.innerHTML = renderRequestRows(computed, board);
    }
    const current = list.querySelector('[aria-current="page"]');
    const selected = state.isIssueDetailOpen ? list.querySelector(`[data-id="${Number(state.selectedIssueId)}"]`) : null;
    if (current !== selected) {
      current?.removeAttribute("aria-current");
      selected?.setAttribute("aria-current", "page");
    }
    const votes = selected?.querySelector("[data-votes]");
    if (votes && computed.selectedIssue) {
      const count = String(computed.selectedIssue.upvotes_count || 0);
      if (votes.textContent !== count) votes.textContent = count;
    }
    if (board.counter !== previous.counter) view.querySelector("[data-request-count]").textContent = board.counter;
    if (board.busy !== previous.busy || board.previous !== previous.previous ||
        board.next !== previous.next || board.failed !== previous.failed) {
      list.setAttribute("aria-busy", String(board.busy));
      view.querySelector("[data-request-pages]").innerHTML = renderPageControls(board);
    }
    for (const field of view.querySelectorAll(".request-tools [data-bind]")) {
      const value = state[field.dataset.bind];
      if (field.value !== value) field.value = value;
    }
    return true;
  }

  function renderIssueRow(issue, project, active) {
    if (!project) return "";
    const href = issueDetailUrl(project.owner_handle, project.slug, issue.id);
    const source = !state.selectedProjectSlug
      ? `<span class="truncate text-xs font-medium text-[#4b5563]">${escapeHtml(project.name)}</span>`
      : "";
    return `
      <a href="${escapeAttr(href)}" data-action="select-issue" data-id="${issue.id}"${active ? ' aria-current="page"' : ""} class="issue-list-item block w-full text-left p-4 transition-colors group focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-600 hover:bg-[#f9fafb] border-l-4 border-transparent">
        <div class="flex items-center gap-2 mb-1"><span class="text-xs font-mono font-bold text-[#6b7280]">#${issue.id}</span>${source}<span class="ml-auto shrink-0 text-xs text-[#6b7280]">${formatRelativeDate(issue.created_at)}</span></div>
        <h3 class="text-sm leading-tight mb-2 break-words font-medium text-[#111827]">${escapeHtml(issue.title)}</h3>
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-1.5 py-0.5 bg-white border text-[11px] font-semibold rounded ${typeTone(issue.issue_type)}">${toReadableType(issue.issue_type)}</span>
          <span class="px-1.5 py-0.5 bg-white border text-[11px] font-semibold rounded ${priorityTone(issue.priority)}">${toReadablePriority(issue.priority)}</span>
          <span class="px-1.5 py-0.5 bg-white border text-[11px] font-semibold rounded ${statusTone(issue.status)}">${toReadableStatus(issue.status)}</span>
          <div class="flex-1"></div><div class="flex items-center gap-1 text-[#6b7280]">${icon("thumbs-up", 14)}<span data-votes class="text-xs font-mono font-bold">${Number(issue.upvotes_count || 0)}</span></div>
        </div>
      </a>`;
  }

  function showFieldError(field, message) {
    state.fieldError = field;
    if (field === "projectNameDraft") state.newProjectFeedback = message;
    else if (field === "issueTitleDraft") state.issueEditFeedback = message;
    else state.newIssueFeedback = message;
    render();
    root.querySelector(`[data-bind="${field}"]`)?.focus?.();
  }

  function invalidAttributes(field) {
    return state.fieldError === field ? ` aria-invalid="true" aria-describedby="${field}-error"` : "";
  }

  function fieldError(field, message) {
    return state.fieldError === field
      ? `<p class="text-sm text-[#b91c1c]" role="alert" id="${field}-error">${escapeHtml(message)}</p>`
      : "";
  }

  function renderNewIssuePane() {
    const project = state.projects.find((item) => item.slug === state.selectedProjectSlug);
    return `
      <form data-form="new-request" novalidate data-preserve-scroll="new-request" class="flex-1 overflow-y-auto p-5 md:p-8 space-y-5">
        <header class="flex flex-wrap items-center justify-between gap-2">
          <h1 class="text-xl font-bold break-words">New request${project ? ` · ${escapeHtml(project.name)}` : ""}</h1>
          <span class="public-label">Public</span>
        </header>
        ${!project ? `<div class="form-field">
          <label for="request-project">Project</label>
          <select id="request-project" data-bind="newIssueProjectId" required${invalidAttributes("newIssueProjectId")}${disabledAttr(state.isNewIssueSubmitting)}>
            <option value="" disabled${selectedAttr("", state.newIssueProjectId)}>Choose a project</option>
            ${state.projects.map((item) => `<option value="${item.id}"${selectedAttr(String(item.id), state.newIssueProjectId)}>${escapeHtml(item.name)}</option>`).join("")}
          </select>
          ${fieldError("newIssueProjectId", state.newIssueFeedback)}
        </div>` : ""}
        <div class="form-field">
          <label for="request-title">Title</label>
          <input id="request-title" data-bind="newIssueTitle" value="${escapeAttr(state.newIssueTitle)}" required${invalidAttributes("newIssueTitle")}>
          ${fieldError("newIssueTitle", state.newIssueFeedback)}
        </div>
        <label class="form-field">Description (optional)
          <textarea data-bind="newIssueDescription" rows="4">${escapeHtml(state.newIssueDescription)}</textarea>
        </label>
        <div class="grid grid-cols-2 gap-4">
          <label class="form-field">Type
            <select data-bind="newIssueType">${renderOptions(TYPE_OPTIONS.filter((option) => option.value), state.newIssueType)}</select>
          </label>
          <label class="form-field">Priority
            <select data-bind="newIssuePriority">${renderOptions(PRIORITY_OPTIONS.filter((option) => option.value), state.newIssuePriority)}</select>
          </label>
        </div>
        ${state.newIssueFeedback && !state.fieldError ? `<p role="status" class="text-sm">${escapeHtml(state.newIssueFeedback)}</p>` : ""}
        <div class="flex flex-wrap justify-end gap-3">
          <button type="button" data-action="close-new-issue" class="secondary-action">Cancel</button>
          <button type="submit" class="primary-action"${disabledAttr(state.isNewIssueSubmitting)}>${state.isNewIssueSubmitting ? "Creating…" : "Create request"}</button>
        </div>
      </form>`;
  }

  function renderIssueDetail(computed) {
    const issue = computed.selectedIssue;
    const draft = draftFor("comment", issue.id);
    const voted = state.vote?.upvoted;
    const voteFailed = state.vote?.failed;
    const loadingVote = state.isAuthenticated && !state.vote;

    const canEditSelectedIssue = state.isAuthenticated &&
      (computed.isOwnerViewer || issue.author_id === state.currentUserId);
    return `
      <header class="request-actions px-4 py-2 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-action="back-to-request-list" class="lg:hidden inline-flex min-h-11 items-center gap-1 text-xs font-bold text-[#4b5563]">${icon("chevron-left", 14)}Requests</button>
          <button type="button" data-action="upvote" class="secondary-action" aria-pressed="${Boolean(voted)}"${disabledAttr(state.isIssueUpdating || loadingVote)}>
            ${icon(voted ? "check" : "thumbs-up", 16)}
            ${voteFailed ? "Retry vote status" : loadingVote ? "Loading vote…" : `${voted ? "Upvoted" : "Upvote"} (${Number(issue.upvotes_count || 0)})`}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-action="copy-issue-url" class="inline-flex min-h-11 min-w-11 justify-center items-center gap-1.5 border border-[#e5e7eb] rounded-sm-ds px-2 py-1.5 text-xs font-bold text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111827] transition-colors" title="${state.issueCopiedAction === "share" ? "Issue URL copied" : "Copy issue URL"}">${icon(state.issueCopiedAction === "share" ? "check" : "link", 14, state.issueCopiedAction === "share" ? "text-[#16a34a]" : "")}<span class="sr-only sm:not-sr-only">Share</span></button>
        </div>
      </header>
      ${state.statusLine ? `<p role="status" class="px-4 py-2 text-sm ${state.statusError ? "text-rose-700" : "text-cyan-800"}">${escapeHtml(state.statusLine)}</p>` : ""}
      <div class="flex-1 overflow-hidden flex flex-col">
        <div data-preserve-scroll="issue:${issue.id}" class="flex-1 overflow-y-auto px-4 py-5 md:px-8 space-y-6">
          <div>${state.isIssueEditOpen ? renderIssueEditForm() : renderIssueDisplay(issue, canEditSelectedIssue, computed)}</div>
          <details data-panel="request-tools:${issue.id}">
            <summary class="cursor-pointer py-3 text-sm font-medium text-gray-600">${state.scopeAssessment ? "Product scope and tools" : "Request tools"}</summary>
            ${renderScopeAssessmentBanner(computed)}
            <button type="button" data-action="copy-issue-agent-prompt" class="inline-flex min-h-11 items-center gap-1.5 border border-[#e5e7eb] rounded-sm-ds px-2 py-1.5 text-xs font-bold text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111827] transition-colors" title="${state.issueCopiedAction === "prompt" ? "Agent prompt copied" : "Copy agent prompt for this issue"}">${icon(state.issueCopiedAction === "prompt" ? "check" : "bot", 14, state.issueCopiedAction === "prompt" ? "text-[#16a34a]" : "")}Copy agent prompt</button>
          </details>
          <div class="border-t border-[#e5e7eb] pt-8">
            <h4 class="text-xs font-bold text-[#6b7280] uppercase tracking-widest mb-6">Activity & Comments (${state.comments.length})</h4>
            <div class="space-y-6">${state.comments.length ? state.comments.map((comment) => renderComment(comment, computed)).join("") : `<p class="text-sm text-[#6b7280]">No comments yet.</p>`}</div>
          </div>
        </div>
        ${state.isAuthenticated ? `
        <div class="reply-composer border-t border-[#e5e7eb] bg-[#f9fafb] p-4 space-y-3">
          <textarea data-bind="commentDraft" data-draft="${escapeAttr(draft.key)}" aria-label="Comment on request #${issue.id}" rows="3" class="w-full bg-white border border-[#e5e7eb] rounded-sm-ds p-3 text-sm focus:ring-1 focus:ring-[#06B6D4] outline-none resize-none" placeholder="Type your comment..."${disabledAttr(draft.sending)}>${escapeHtml(draft.body)}</textarea>
          <div class="flex items-center justify-between">
            ${
              draft.feedback
                ? `<span data-draft-feedback role="status" class="text-[10px] font-mono ${draft.tone === "error" ? "text-[#b91c1c]" : "text-[#6b7280]"}">${escapeHtml(draft.feedback)}</span>`
                : String(issue.status || "").toLowerCase() === "closed"
                  ? `<span class="text-[10px] font-mono text-[#b45309]">This item is closed. You can still post here but I suggest creating a new request.</span>`
                  : `<span class="text-[10px] font-mono text-[#d1d5db]">Markdown supported</span>`
            }
            <button type="button" data-action="post-comment" data-draft="${escapeAttr(draft.key)}" class="px-4 py-1.5 bg-[#111827] text-white text-xs font-bold rounded-sm-ds hover:bg-black transition-colors disabled:opacity-45 disabled:cursor-not-allowed"${disabledAttr(draft.sending || !draft.body.trim())}>Post Comment</button>
          </div>
        </div>` : `
        <div class="border-t p-3"><button type="button" class="secondary-action" data-action="open-auth" data-mode="signIn">Sign in to comment</button></div>`}
      </div>`;
  }

  function renderScopeAssessmentBanner(computed) {
    if (state.isScopeAssessmentLoading) {
      return `<div class="rounded-md-ds border border-[#e5e7eb] bg-[#f9fafb] p-4 text-xs text-[#6b7280]">Checking this request against the Product scope…</div>`;
    }
    const assessment = state.scopeAssessment;
    if (!assessment) {
      return "";
    }
    if (assessment.state === "failed") {
      return computed.isOwnerViewer
        ? `<div class="rounded-md-ds border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between"><div><p class="text-xs font-bold uppercase tracking-wide text-amber-800">Scope assessment needs attention</p><p class="mt-1 text-xs text-amber-700">The request stayed open. Provider details are visible only to the project owner.</p></div><button type="button" data-action="retry-scope-assessment" class="shrink-0 rounded-sm-ds bg-[#111827] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-white disabled:opacity-45"${disabledAttr(state.isScopeAssessmentActionRunning)}>Retry</button></div>`
        : "";
    }
    const verdictLabel = assessment.verdict === "spec_gap" ? "Scope gap" : String(assessment.verdict || "needs_review").replaceAll("_", " ");
    const tone = assessment.verdict === "out_of_scope" ? "border-rose-200 bg-rose-50" : assessment.verdict === "spec_gap" ? "border-amber-200 bg-amber-50" : "border-cyan-200 bg-cyan-50";
    const issueProposals = state.specProposals.filter((proposal) => Number(proposal.issue_id) === Number(computed.selectedIssue?.id));
    return `<div class="rounded-md-ds border ${tone} p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#6b7280]">Product scope assessment · revision ${Number(assessment.spec_revision || 0)}</p><p class="mt-1 text-sm font-bold capitalize text-[#111827]">${escapeHtml(verdictLabel)}</p></div>${assessment.auto_declined ? `<span class="rounded-sm-ds border border-rose-200 bg-white px-2 py-1 text-[10px] font-bold uppercase text-rose-700">Auto-declined</span>` : ""}</div>
      ${assessment.public_reason ? `<p class="text-sm text-[#4b5563]">${escapeHtml(assessment.public_reason)}</p>` : ""}
      ${assessment.out_of_scope_quote ? `<blockquote class="border-l-2 border-rose-300 pl-3 text-xs italic text-[#6b7280]">${escapeHtml(assessment.out_of_scope_quote)}</blockquote>` : ""}
      ${assessment.spec_gap_summary ? `<p class="text-xs text-[#6b7280]"><strong>Scope gap:</strong> ${escapeHtml(assessment.spec_gap_summary)}</p>` : ""}
      ${computed.isOwnerViewer && assessment.verdict === "spec_gap" && !issueProposals.length ? `<button type="button" data-action="propose-spec-update" class="rounded-sm-ds bg-[#111827] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-white disabled:opacity-45"${disabledAttr(state.isScopeAssessmentActionRunning)}>Suggest scope update</button>` : ""}
      ${issueProposals.map((proposal) => renderSpecProposal(proposal)).join("")}
    </div>`;
  }

  function renderSpecProposal(proposal) {
    return `<div class="rounded-sm-ds border border-[#e5e7eb] bg-white p-4 space-y-3"><div class="flex items-center justify-between gap-3"><div><p class="text-xs font-bold text-[#111827]">Private scope proposal</p><p class="text-[10px] font-mono text-[#6b7280]">Base revision ${Number(proposal.base_spec_revision || 0)}</p></div><span class="text-[10px] font-bold uppercase text-amber-700">${escapeHtml(proposal.status)}</span></div><p class="text-xs text-[#4b5563]">${escapeHtml(proposal.summary)}</p><pre class="max-h-72 overflow-auto rounded-sm-ds bg-[#0b1220] p-3 text-[10px] leading-relaxed text-[#e5e7eb] whitespace-pre-wrap"><code>${escapeHtml(proposal.diff)}</code></pre>${proposal.status === "pending" ? `<div class="flex justify-end gap-2"><button type="button" data-action="resolve-spec-proposal" data-id="${proposal.id}" data-decision="reject" class="rounded-sm-ds border border-[#e5e7eb] px-3 py-2 text-[10px] font-bold uppercase text-[#6b7280] disabled:opacity-45"${disabledAttr(state.isScopeAssessmentActionRunning)}>Reject</button><button type="button" data-action="resolve-spec-proposal" data-id="${proposal.id}" data-decision="accept" class="rounded-sm-ds bg-[#06B6D4] px-3 py-2 text-[10px] font-bold uppercase text-white disabled:opacity-45"${disabledAttr(state.isScopeAssessmentActionRunning)}>Accept & publish</button></div>` : ""}</div>`;
  }

  function renderIssueDisplay(issue, canEditSelectedIssue, computed) {
    const project = state.projects.find((item) => item.id === issue.project_id);
    return `
      <p class="text-xs font-semibold text-gray-600 break-words mb-1">${project ? escapeHtml(project.name) + " · " : ""}#${issue.id}</p>
      <div class="mb-4 flex items-start justify-between gap-4">
        <h1 class="text-xl md:text-2xl min-w-0 break-words font-bold text-[#111827]">${escapeHtml(issue.title)}</h1>
        ${canEditSelectedIssue ? `<button type="button" data-action="edit-issue" aria-label="Edit request" class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm-ds border border-[#e5e7eb] text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111827] disabled:opacity-45" title="Edit request"${disabledAttr(state.isIssueUpdating)}>${icon("pencil", 15)}</button>` : ""}
      </div>
      <div class="flex min-w-0 items-center gap-2 mb-2">${userAvatar(issue.author_avatar_url, issue.author_display_name || issue.author_handle || `user-${issue.author_id}`, "w-6 h-6", "bg-cyan-50 border border-cyan-100 text-[#06B6D4]", "text-[9px] font-bold")}<span class="text-xs text-[#6b7280]">Created by ${escapeHtml(issue.author_display_name || `@${issue.author_handle || `user-${issue.author_id}`}`)} • ${formatLongDate(issue.created_at)}</span></div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        ${canEditSelectedIssue && (computed.isOwnerViewer || issue.status !== "declined") ? `
          <label class="issue-property">Status
            <select data-patch-issue="true" data-field="status"${disabledAttr(state.isIssueUpdating)}>
              ${renderOptions(computed.isOwnerViewer ? DETAIL_STATUS_OPTIONS : DETAIL_STATUS_OPTIONS.filter((item) => item.value !== "declined"), issue.status)}
            </select>
          </label>` : `<span class="issue-property">Status <strong>${toReadableStatus(issue.status)}</strong></span>`}
        ${canEditSelectedIssue ? `
          <label class="issue-property">Priority
            <select data-patch-issue="true" data-field="priority"${disabledAttr(state.isIssueUpdating)}>
              ${renderOptions(PRIORITY_OPTIONS.filter((item) => item.value), String(issue.priority))}
            </select>
          </label>` : `<span class="issue-property">Priority <strong>${toReadablePriority(issue.priority)}</strong></span>`}
      </div>
      ${issue.description ? `<div class="mt-5 text-[#4b5563]">${markdownContent(issue.description)}</div>` : ""}`;
  }

  function renderIssueEditForm() {
    const disabled = disabledAttr(state.isIssueUpdating);
    return `
      <form data-form="edit-request" novalidate class="space-y-4">
        <div class="form-field">
          <label for="issueTitleDraft">Title</label>
          <input id="issueTitleDraft" data-bind="issueTitleDraft" required value="${escapeAttr(state.issueTitleDraft)}"${invalidAttributes("issueTitleDraft")}${disabled}>
          ${fieldError("issueTitleDraft", state.issueEditFeedback)}
        </div>
        <label class="form-field">Description (optional)
          <textarea data-bind="issueDescriptionDraft" rows="6"${disabled}>${escapeHtml(state.issueDescriptionDraft)}</textarea>
        </label>
        ${state.issueEditFeedback && !state.fieldError ? `<p role="status" class="text-sm text-rose-700">${escapeHtml(state.issueEditFeedback)}</p>` : ""}
        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" data-action="cancel-issue-edit" class="secondary-action"${disabled}>Cancel</button>
          <button type="submit" class="primary-action"${disabled}>Save request</button>
        </div>
      </form>`;
  }

  function canEditComment(comment, computed) {
    return (
      state.isAuthenticated &&
      (computed.isOwnerViewer || normalizeHandle(comment?.author_handle) === normalizeHandle(state.currentUserHandle))
    );
  }

  function renderComment(comment, computed) {
    const editableComment = canEditComment(comment, computed);
    const isEditingComment = state.editingCommentId === comment.id;
    return `
      <div class="flex gap-4">
        ${userAvatar(comment.author_avatar_url, comment.author_handle)}
        <div class="flex-1">
          <div class="flex items-center justify-between gap-3 mb-1"><span class="text-xs font-bold">@${escapeHtml(comment.author_handle)}</span><span class="flex items-center gap-2"><span class="text-[10px] font-mono text-[#d1d5db]">${formatRelativeDate(comment.created_at)}</span>${editableComment && !isEditingComment ? `<button type="button" data-action="edit-comment" data-id="${comment.id}" class="inline-flex h-6 w-6 items-center justify-center rounded-sm-ds text-[#9ca3af] hover:bg-[#f3f4f6] hover:text-[#111827]" title="Edit comment" aria-label="Edit comment">${icon("pencil", 13)}</button>` : ""}</span></div>
          ${
            isEditingComment
              ? `<div class="space-y-2"><textarea data-bind="commentEditDraft" aria-label="Edit comment" rows="4" class="w-full bg-white border border-[#e5e7eb] rounded-sm-ds p-3 text-sm text-[#111827] focus:ring-1 focus:ring-[#06B6D4] outline-none resize-y disabled:bg-[#f9fafb]"${disabledAttr(state.isCommentEditSubmitting)}>${escapeHtml(state.commentEditDraft)}</textarea><div class="flex items-center justify-between gap-3"><span class="text-[10px] font-mono text-[#dc2626]">${escapeHtml(state.commentEditFeedback)}</span><span class="flex items-center gap-2"><button type="button" data-action="cancel-comment-edit" class="inline-flex h-7 w-7 items-center justify-center rounded-sm-ds border border-[#e5e7eb] text-[#6b7280] hover:bg-[#f3f4f6] disabled:opacity-45" title="Cancel edit" aria-label="Cancel edit"${disabledAttr(state.isCommentEditSubmitting)}>${icon("x", 14)}</button><button type="button" data-action="save-comment-edit" data-id="${comment.id}" class="inline-flex h-7 w-7 items-center justify-center rounded-sm-ds bg-[#111827] text-white hover:bg-black disabled:opacity-45" title="Save comment" aria-label="Save comment"${disabledAttr(state.isCommentEditSubmitting || !state.commentEditDraft.trim())}>${icon("save", 14)}</button></span></div></div>`
              : `<div class="p-3 bg-[#f9fafb] border border-[#e5e7eb] rounded-sm-ds text-sm text-[#6b7280]">${markdownContent(comment.body)}</div>`
          }
        </div>
      </div>`;
  }

  function renderMessagesView(computed) {
    const showConversation = Boolean(state.selectedMessageThreadId);
    return `
      <div class="flex-1 flex overflow-hidden">
        <section class="${showConversation ? "hidden lg:flex" : "flex"} w-full lg:w-[360px] border-r border-[#e5e7eb] bg-white flex-col shrink-0">
          <div class="p-4 border-b border-[#e5e7eb] space-y-2"><div class="flex items-center justify-between"><h2 class="text-sm font-bold uppercase tracking-widest text-[#6b7280]">Messages</h2>${state.isAuthenticated ? `<button type="button" data-action="refresh-messages" class="text-[10px] font-mono font-bold text-[#6b7280] hover:text-[#111827] uppercase">Refresh</button>` : ""}</div><p class="text-xs text-[#6b7280]">${state.isMessagesLoading ? "Loading conversations..." : computed.messageThreads.length ? "Select a conversation to view messages." : "No conversations found yet."}</p></div>
          <div data-list="messages" data-preserve-scroll="messages" class="flex-1 overflow-y-auto divide-y divide-[#e5e7eb]">
            ${
              state.isMessagesLoading && !computed.messageThreads.length
                ? `<p class="p-4 text-sm text-[#6b7280]">Loading messages...</p>`
                : computed.messageThreads.length
                  ? computed.messageThreads.map((thread) => renderMessageThreadRow(thread)).join("")
                  : `<p class="p-4 text-sm text-[#6b7280]">No messages found yet.</p>`
            }
          </div>
        </section>
        <main class="${showConversation ? "flex" : "hidden lg:flex"} flex-1 bg-white flex-col overflow-hidden">${renderMessageThreadDetail(computed)}</main>
      </div>`;
  }

  function renderMessageThreadRow(thread) {
    const isActive = thread.threadId === state.selectedMessageThreadId;
    return `
      <button type="button" data-action="select-message-thread" data-thread="${escapeAttr(thread.threadId)}" class="w-full text-left px-4 py-3 transition-colors ${isActive ? "bg-cyan-50 border-l-4 border-[#06B6D4]" : "hover:bg-[#f9fafb] border-l-4 border-transparent"}">
        <div class="flex items-center justify-between gap-2"><span class="text-sm font-semibold ${isActive ? "text-[#06B6D4]" : "text-[#111827]"}">${escapeHtml(getMessageThreadLabel(thread))}</span><span class="text-[10px] text-[#6b7280]">${thread.isNewConversation ? "new" : formatRelativeDate(thread.latestMessageAt)}</span></div>
        <p class="text-xs text-[#6b7280] mt-1">${escapeHtml(thread.isNewConversation ? "Start a new conversation." : trimForPreview(thread.latestMessageText))}</p>
      </button>`;
  }

  function renderMessageThreadDetail(computed) {
    const thread = computed.selectedMessageThread;
    const selectedHandle = computed.selectedMessageHandle;
    return `
      <div class="border-b border-[#e5e7eb] px-4 py-3">
        <button type="button" data-action="back-to-messages" class="lg:hidden flex items-center gap-1 py-2 text-xs font-bold">${icon("chevron-left", 14)}Messages</button>
        <div class="flex items-center justify-between gap-2"><h2 class="text-sm font-bold uppercase tracking-widest text-[#6b7280]">${escapeHtml(thread ? getMessageThreadLabel(thread) : getMessageThreadLabelById(state.selectedMessageThreadId))}</h2>${selectedHandle ? `<span class="text-[10px] font-mono text-[#6b7280]">${thread ? thread.messages.length : 0} message${thread?.messages.length === 1 ? "" : "s"}</span>` : `<span class="text-[10px] font-mono text-[#6b7280]">No conversation selected</span>`}</div>
        ${!state.isAuthenticated ? `<p class="mt-2 text-xs text-[#6b7280]">Sign in to open your message inbox.</p>` : ""}
      </div>
      <div data-preserve-scroll="conversation:${escapeAttr(state.selectedMessageThreadId)}" class="flex-1 overflow-y-auto space-y-3 px-4 py-4">
        ${
          thread && thread.messages.length
            ? thread.messages.map((message) => renderMessageBubble(message, thread)).join("")
            : selectedHandle
              ? `<div class="text-sm text-[#6b7280]">Start a new conversation with ${escapeHtml(getMessageThreadLabelById(state.selectedMessageThreadId))}.</div>`
              : `<div class="text-sm text-[#6b7280]">Select a user from the left to open a conversation.</div>`
        }
      </div>
      <div class="reply-composer border-t border-[#e5e7eb] bg-[#f9fafb] p-4 space-y-3">${renderMessageComposer(computed)}</div>`;
  }

  function renderMessageBubble(message, thread) {
    return `
      <div class="flex ${message.isOutgoing ? "justify-end" : "justify-start"}">
        <div class="max-w-[88%] rounded-sm-ds border p-3 text-sm break-words space-y-1 ${message.isOutgoing ? "bg-cyan-50 border-cyan-100 text-[#0f172a]" : "bg-[#f9fafb] border-[#e5e7eb] text-[#6b7280]"}">
          <div class="flex items-center justify-between gap-2"><span class="text-[10px] font-mono font-bold uppercase text-[#6b7280]">${message.isOutgoing ? `@${normalizeHandle(state.currentUserHandle) || "you"}` : escapeHtml(getMessageThreadLabel(thread))}</span><span class="text-[10px] text-[#9ca3af]">${formatRelativeDate(message.created_at)}</span></div>
          <div>${escapeHtml(message.body)}</div>
        </div>
      </div>`;
  }

  function renderMessageComposer(computed) {
    const draft = draftFor("message", state.selectedMessageThreadId);
    if (!computed.selectedMessageHandle) {
      return `<p class="text-xs text-[#6b7280]">Select a conversation to send a message.</p>`;
    }
    if (!state.isAuthenticated) {
      return `<div class="flex items-center justify-between gap-3"><p class="text-xs text-[#6b7280]">Sign in to send a direct message.</p><button type="button" data-action="open-auth" data-mode="signIn" class="px-3 py-1.5 bg-[#111827] text-white text-xs font-bold rounded-sm-ds hover:bg-black transition-colors">Sign In</button></div>`;
    }
    if (!computed.canSendDirectMessage) {
      return `<p class="text-xs text-[#6b7280]">Select another user to start a conversation.</p>`;
    }
    return `
      <textarea data-bind="messageComposerBody" data-draft="${escapeAttr(draft.key)}" aria-label="Message @${escapeAttr(computed.selectedMessageHandle)}" rows="3" placeholder="Message ${escapeAttr(getMessageThreadLabelById(state.selectedMessageThreadId))}..." class="w-full bg-white border border-[#e5e7eb] rounded-sm-ds p-3 text-sm focus:ring-1 focus:ring-[#06B6D4] outline-none resize-none"${disabledAttr(draft.sending)}>${escapeHtml(draft.body)}</textarea>
      <div class="flex items-center justify-between gap-3">
        ${draft.feedback ? `<span data-draft-feedback role="status" class="text-xs ${draft.tone === "error" ? "text-[#dc2626]" : draft.tone === "success" ? "text-[#16a34a]" : "text-[#6b7280]"}">${escapeHtml(draft.feedback)}</span>` : `<span class="text-xs text-[#6b7280]">To @${escapeHtml(computed.selectedMessageHandle)}</span>`}
        <button type="button" data-action="send-direct-message" data-draft="${escapeAttr(draft.key)}" class="px-4 py-1.5 bg-[#06B6D4] text-white text-xs font-bold rounded-sm-ds hover:bg-cyan-600 transition-colors disabled:opacity-45"${disabledAttr(draft.sending || !draft.body.trim())}>${draft.sending ? "Sending..." : "Send"}</button>
      </div>`;
  }

  function renderSettingsView(computed) {
    if (computed.isSettingsGeneralView) {
      return `
        <div class="flex-1 bg-white flex flex-col overflow-hidden">
          <div class="flex-1 overflow-y-auto">
            <div class="max-w-6xl mx-auto w-full px-6 md:px-8 py-10 space-y-8">
              ${renderSettingsMobileNav(computed)}
              <div><h2 class="text-2xl font-bold text-[#111827] mb-2">General Settings</h2><p class="text-sm text-[#6b7280]">Global workspace settings live here. API access applies to all of your projects.</p></div>
              ${renderArchivedProjects()}
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section class="rounded-md-ds border border-[#e5e7eb] bg-white p-6 space-y-4"><h3 class="text-sm font-bold uppercase tracking-widest text-[#6b7280]">API Access</h3>${state.isAuthenticated ? `<div class="space-y-1"><p class="text-sm text-[#111827]">Generate and manage tokens for programmatic access.</p><p class="text-xs text-[#6b7280]">Check each token’s access before sharing it with an integration.</p><a href="${settingsUrl("api")}" data-action="settings-nav" data-section="api" class="inline-flex items-center gap-2 rounded-sm-ds bg-[#111827] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-black transition-colors">${icon("key", 14)}Open API Access</a></div>` : `<div class="space-y-3"><p class="text-sm text-[#6b7280]">Sign in to manage settings and API tokens.</p><button type="button" data-action="open-auth" data-mode="signIn" class="px-4 py-2 bg-[#111827] text-white text-xs font-bold rounded-sm-ds hover:bg-black transition-colors">Sign In</button></div>`}</section>
                <section class="rounded-md-ds border border-[#e5e7eb] bg-white p-6 space-y-4"><h3 class="text-sm font-bold uppercase tracking-widest text-[#6b7280]">Agent Integration</h3><div class="space-y-2 text-sm text-[#6b7280]"><p>Create a read-only token or explicitly allow writes. Prompts never include your token.</p></div><a href="${settingsUrl("connect-agent")}" data-action="settings-nav" data-section="connect-agent" class="inline-flex items-center gap-2 rounded-sm-ds bg-[#06B6D4] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-cyan-600 transition-colors">${icon("bot", 14)}Open Agent Integration</a></section>
              </div>
            </div>
          </div>
        </div>`;
    }
    return renderApiOrAgentSettings(computed);
  }

  function renderArchivedProjects() {
    if (!state.isAuthenticated || (!state.archivedProjects.length && !state.isArchivedProjectsLoading && !state.archivedProjectsFeedback)) {
      return "";
    }
    return `<section id="archived-projects" class="rounded-md-ds border border-[#e5e7eb] bg-white p-6 space-y-4" aria-labelledby="archived-projects-title">
      <h3 id="archived-projects-title" tabindex="-1" class="text-sm font-bold text-[#111827]">Archived projects</h3>
      ${state.isArchivedProjectsLoading ? `<p role="status" class="text-xs text-[#6b7280]">Loading…</p>` : ""}
      ${state.archivedProjects.map((project) => `<div class="flex items-center justify-between gap-4">
        <div class="min-w-0"><p class="truncate text-sm font-bold text-[#111827]">${escapeHtml(project.name)}</p><p class="truncate text-xs text-[#6b7280]">${escapeHtml(project.slug)}</p></div>
        <button type="button" data-action="restore-project" data-id="${project.id}" aria-label="Restore ${escapeAttr(project.name)}" class="shrink-0 rounded-sm-ds border border-[#e5e7eb] bg-white px-4 py-2 text-xs font-bold text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-45"${disabledAttr(state.projectArchivePendingId !== null)}>${state.projectArchivePendingId === project.id ? "Restoring…" : "Restore"}</button>
      </div>`).join("")}
      ${state.archivedProjectsFeedback ? `<p id="archive-feedback" tabindex="-1" role="status" class="text-xs ${state.archivedProjectsFeedbackTone === "error" ? "text-[#dc2626]" : "text-[#16a34a]"}">${escapeHtml(state.archivedProjectsFeedback)}</p>` : ""}
    </section>`;
  }

  function renderApiOrAgentSettings(computed) {
    const apiQuickstartEndpoints = [
      { method: "GET", path: "/api/projects", description: "List current user's projects" },
      { method: "POST", path: "/api/projects/<owner_handle>/<project_slug>/issues", description: "Create an issue in a project" },
      { method: "GET", path: "/api/issues/<issue_id>", description: "Get issue details" },
    ];
    return `
      <div class="flex-1 bg-white flex flex-col overflow-hidden">
        <div class="p-4 border-b border-[#e5e7eb] bg-white md:hidden">${renderSettingsMobileNav(computed)}</div>
        <div class="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          <section class="shrink-0 lg:flex-1 flex flex-col min-w-0 bg-white lg:overflow-y-auto lg:border-r border-[#e5e7eb]">
            <div class="p-6 space-y-4 ${computed.isConnectAgentView ? "" : "border-b border-[#e5e7eb]"}">
              <div class="flex items-start justify-between gap-4"><h1 class="text-xl font-bold tracking-tight text-[#111827]">${computed.isConnectAgentView ? "Connect Agent" : "API Access"}</h1></div>
              ${
                computed.isConnectAgentView
                  ? `${renderAgentToken(computed)}${renderAgentPromptPresetPicker(computed)}`
                  : `<p class="text-sm text-[#6b7280]">Active API tokens for this account. <a class="underline" href="${settingsUrl("connect-agent")}" data-action="settings-nav" data-section="connect-agent">Manage agent token</a></p>`
              }
              ${state.apiTokenFeedback ? `<p role="status" class="text-xs ${state.apiTokenFeedbackTone === "error" ? "text-[#dc2626]" : state.apiTokenFeedbackTone === "success" ? "text-[#16a34a]" : "text-[#6b7280]"}">${escapeHtml(state.apiTokenFeedback)}</p>` : ""}
            </div>
            <div class="flex-1 overflow-y-auto">${computed.isConnectAgentView ? "" : renderApiTokensTable()}</div>
          </section>
          <aside class="w-full shrink-0 lg:w-[420px] flex flex-col bg-[#f9fafb] border-t border-[#e5e7eb] lg:border-t-0">
            <div class="p-6 border-b border-[#e5e7eb] bg-white"><h2 class="text-sm font-bold uppercase tracking-widest text-[#6b7280] flex items-center gap-2">${icon("key", 14)}${computed.isConnectAgentView ? "Agent Prompt" : "API Quickstart"}</h2></div>
            ${
              computed.isConnectAgentView
                ? `<div class="flex-1 overflow-y-auto p-6 space-y-4"><p class="text-sm text-[#6b7280]">Configure credentials separately. A prompt preset does not change token access.</p><div class="rounded-sm-ds border border-[#e5e7eb] bg-white p-3 space-y-3"><pre class="block w-full overflow-x-auto whitespace-pre-wrap rounded-sm-ds bg-[#f9fafb] border border-[#e5e7eb] px-2 py-2 text-[11px] text-[#111827]">${escapeHtml(computed.promptTextValue)}</pre><div class="flex items-center border-t border-[#e5e7eb] pt-2 ${state.agentPromptCopyFeedback ? "justify-between" : "justify-end"}">${state.agentPromptCopyFeedback ? `<p class="text-[11px] ${state.agentPromptCopyFeedbackTone === "error" ? "text-[#dc2626]" : "text-[#16a34a]"}">${escapeHtml(state.agentPromptCopyFeedback)}</p>` : ""}<button type="button" data-action="copy-agent-prompt" class="inline-flex items-center gap-1 rounded-sm-ds border border-[#e5e7eb] bg-white px-2 py-1 text-[10px] font-bold text-[#111827] hover:bg-[#f3f4f6]">${icon("copy", 12)}Copy Prompt</button></div></div></div>`
                : `<div class="flex-1 overflow-y-auto p-6 space-y-6"><div class="space-y-3"><h3 class="text-xs font-bold uppercase font-mono text-[#6b7280] tracking-wider">Endpoint URL</h3><div class="bg-[#111827] text-white p-3 rounded-sm-ds font-mono text-xs break-all">${escapeHtml(computed.apiBaseUrl)}</div><button type="button" data-action="copy-base-url" class="text-[10px] font-mono font-bold uppercase text-[#6b7280] hover:text-[#111827]">Copy base URL</button></div><div class="space-y-4"><h3 class="text-xs font-bold uppercase font-mono text-[#6b7280] tracking-wider">Authentication</h3><p class="text-xs text-[#6b7280] leading-relaxed">Include your API token in the <code class="bg-[#e5e7eb] px-1 rounded text-[#111827]">Authorization</code> header as a Bearer token.</p><div class="bg-[#111827] text-gray-300 p-3 rounded-sm-ds font-mono text-[11px] overflow-x-auto">curl -H "Authorization: Bearer YOUR_TOKEN" \\<br>${escapeHtml(computed.apiBaseUrl)}/api/projects</div></div><div class="space-y-4"><h3 class="text-xs font-bold uppercase font-mono text-[#6b7280] tracking-wider">Common Endpoints</h3><div class="space-y-2">${apiQuickstartEndpoints.map((item) => `<div class="flex items-center justify-between text-[11px] font-mono border-b border-[#e5e7eb] pb-2"><span class="font-bold ${methodTone(item.method)}">${item.method}</span><span class="text-[#111827]">${escapeHtml(item.path.replace("<token_id>", ":token_id"))}</span></div>`).join("")}</div></div><div class="bg-white border border-[#e5e7eb] p-4 rounded-md-ds space-y-2"><p class="text-[11px] text-[#6b7280]">Need the full API spec?</p><a href="/api/docs" target="_blank" rel="noreferrer" class="text-xs font-bold text-[#06B6D4] hover:underline flex items-center gap-1">View Full Docs${icon("external-link", 12)}</a></div></div>`
            }
          </aside>
        </div>
      </div>`;
  }

  function renderAgentToken(computed) {
    if (!state.isAuthenticated) {
      return `<button type="button" data-action="open-auth" data-mode="signIn" class="text-sm font-bold underline">Sign in to manage tokens</button>`;
    }
    if (state.isApiTokensLoading) return `<p role="status" class="text-sm">Checking token status…</p>`;
    if (!state.tokenStatusReady) {
      return `<button type="button" data-action="reload-tokens" class="text-sm font-bold underline">Reload token status</button>`;
    }
    const token = computed.activeAgentToken;
    const busy = state.isAgentRefreshSubmitting;
    const button = "rounded-sm-ds bg-[#111827] px-3 py-2 text-xs font-bold text-white disabled:opacity-45";
    const label = token ? (token.can_write ? "Read and write" : "Read only") : "No token";
    return `<section class="space-y-3 rounded-sm-ds border border-[#e5e7eb] p-4">
      <div class="flex items-center justify-between gap-2 text-sm">
        <h2 class="font-bold">Agent token</h2><span>${label}</span>
      </div>
      ${state.latestCreatedTokenValue ? `
        <p role="status" class="text-xs text-[#6b7280]">Save this token now. It is shown only once.</p>
        <code class="block break-all rounded-sm-ds bg-[#f9fafb] p-3 text-xs">${escapeHtml(state.latestCreatedTokenValue)}</code>
        <div class="flex gap-3"><button type="button" data-action="copy-agent-token" class="${button}">Copy token</button>
        <button type="button" data-action="dismiss-agent-token" class="px-3 py-2 text-xs font-bold">Done</button></div>
      ` : `
        ${token ? `<code class="block text-xs">${escapeHtml(token.token_prefix)}••••••••</code>` : ""}
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" data-bind="tokenWriteAccess"${state.tokenWriteAccess ? " checked" : ""}${disabledAttr(busy)}>
          Allow writes${token ? " on replacement" : ""}
        </label>
        <p class="text-xs text-[#6b7280]">Access covers all your projects.${token ? " Rotating disconnects the old token." : ""}</p>
        <div class="flex flex-wrap gap-3">
          <button type="button" data-action="${token ? "refresh-agent-token" : "create-agent-token"}" data-id="${token?.id || ""}" class="${button}"${disabledAttr(busy)}>${busy ? "Updating…" : token ? "Rotate token" : "Create token"}</button>
          ${token ? renderRevokeButton(token) : ""}
        </div>
      `}
    </section>`;
  }

  function renderRevokeButton(token) {
    return `<button type="button" data-action="revoke-token" data-id="${token.id}" aria-label="Revoke ${escapeAttr(token.name)} ${escapeAttr(token.token_prefix)}" class="px-3 py-2 text-xs font-bold text-[#b91c1c] disabled:opacity-45"${disabledAttr(state.isAgentRefreshSubmitting)}>Revoke</button>`;
  }

  function renderAgentPromptPresetPicker(computed) {
    const projectPreset = isProjectAgentPromptPreset(state.agentPromptPreset);
    return `
      <div class="space-y-3">
        <p class="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6b7280]">Prompt Preset</p>
        <div class="grid gap-2">
          ${AGENT_PROMPT_PRESETS.map((preset) => {
            const isActive = computed.agentPromptPreset === preset.value;
            return `<button type="button" data-action="select-agent-prompt-preset" data-preset="${escapeAttr(preset.value)}" class="w-full rounded-sm-ds border px-3 py-2 text-left transition-colors ${isActive ? "border-cyan-200 bg-cyan-50 text-[#111827]" : "border-[#e5e7eb] bg-white text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111827]"}"><span class="block text-xs font-bold">${escapeHtml(preset.label)}</span><span class="mt-1 block text-[11px] leading-tight text-[#6b7280]">${escapeHtml(preset.description)}</span></button>`;
          }).join("")}
        </div>
        ${projectPreset ? renderAgentPromptProjectSelect(computed) : ""}
      </div>`;
  }

  function renderAgentPromptProjectSelect(computed) {
    if (state.isAgentPromptProjectsLoading) {
      return `<p class="text-xs text-[#6b7280]">Loading projects...</p>`;
    }
    if (!computed.agentPromptProjects.length) {
      return `<p class="text-xs text-[#6b7280]">No owned projects found for project-scoped prompts.</p>`;
    }
    return `
      <div class="space-y-1.5">
        <label class="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6b7280]" for="agentPromptProjectSlug">Project Scope</label>
        <select id="agentPromptProjectSlug" data-bind="agentPromptProjectSlug" class="w-full rounded-sm-ds border border-[#e5e7eb] bg-white px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-[#06B6D4]">
          ${computed.agentPromptProjects.map((project) => `<option value="${escapeAttr(project.slug)}"${selectedAttr(project.slug, computed.selectedAgentPromptProject?.slug || "")}>${escapeHtml(project.owner_handle)}/${escapeHtml(project.slug)} - ${escapeHtml(project.name)}</option>`).join("")}
        </select>
      </div>`;
  }

  function renderApiTokensTable() {
    if (!state.isAuthenticated) {
      return `<div class="p-6"><div class="rounded-sm-ds border border-[#e5e7eb] bg-[#f9fafb] p-4 space-y-3"><p class="text-sm text-[#6b7280]">Sign in to manage your API tokens.</p><button type="button" data-action="open-auth" data-mode="signIn" class="px-4 py-2 bg-[#111827] text-white text-xs font-bold rounded-sm-ds hover:bg-black transition-colors">Sign In</button></div></div>`;
    }
    if (state.isApiTokensLoading) {
      return `<p class="p-6 text-sm text-[#6b7280]">Loading tokens...</p>`;
    }
    if (!state.tokenStatusReady) {
      return `<button type="button" data-action="reload-tokens" class="p-6 text-sm font-bold underline">Reload token status</button>`;
    }
    if (!state.apiTokens.length) return `<p class="p-6 text-sm text-[#6b7280]">No active tokens.</p>`;
    return `<ul class="divide-y divide-[#e5e7eb]">${state.apiTokens.map((token) => `
      <li class="flex items-center justify-between gap-2 px-6 py-4">
        <div class="min-w-0 space-y-1">
          <p class="break-words text-sm font-bold">${escapeHtml(token.name)}</p>
          <p class="text-xs"><code>${escapeHtml(token.token_prefix)}••••</code> · ${token.can_write ? "Read and write" : "Read only"}</p>
          <p class="text-xs text-[#6b7280]">Created ${formatLongDate(token.created_at)} · ${token.last_used_at ? `Last used ${formatRelativeDate(token.last_used_at)}` : "Never used"}</p>
        </div>
        ${renderRevokeButton(token)}
      </li>`).join("")}</ul>`;
  }

  function renderProductSpecView(computed) {
    const project = computed.selectedProject;
    return `<div class="flex-1 bg-white overflow-y-auto" data-preserve-scroll="product-spec"><div class="mx-auto w-full max-w-3xl px-6 py-10 md:px-8"><div class="mb-8 flex flex-wrap items-start justify-between gap-4"><div><p class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#06B6D4]">Public Product scope</p><h1 class="mt-2 text-3xl font-bold text-[#111827]">${escapeHtml(project?.name || "Product scope")}</h1>${state.projectSpec ? `<p class="mt-2 text-xs text-[#6b7280]">Revision ${Number(state.projectSpec.revision)} · updated ${formatRelativeDate(state.projectSpec.updated_at)}</p>` : ""}</div><div class="flex gap-2"><a href="${boardUrl(state.selectedProjectSlug)}" data-action="back-to-project-board" class="rounded-sm-ds border border-[#e5e7eb] px-3 py-2 text-xs font-bold text-[#6b7280] hover:bg-[#f3f4f6]">Requests</a>${computed.isOwnerViewer ? `<a href="${escapeAttr(projectSettingsUrl(state.ownerHandle, state.selectedProjectSlug, "spec"))}" data-action="open-project-settings" data-tab="spec" data-slug="${escapeAttr(state.selectedProjectSlug)}" class="rounded-sm-ds bg-[#111827] px-3 py-2 text-xs font-bold text-white">Edit scope</a>` : ""}</div></div>${state.isProjectSpecLoading ? `<p class="text-sm text-[#6b7280]">Loading Product scope…</p>` : state.projectSpec ? `<article class="rounded-md-ds border border-[#e5e7eb] bg-white p-6 md:p-8">${markdownContent(state.projectSpec.content)}</article>` : `<div class="rounded-md-ds border border-dashed border-[#d1d5db] bg-[#f9fafb] p-8 text-center"><p class="text-sm font-bold text-[#111827]">No Product scope published yet</p><p class="mt-2 text-xs text-[#6b7280]">Requests continue through the normal moderation and intake flow.</p></div>`}</div></div>`;
  }

  function renderProjectSpecSettings(project, computed) {
    const disabled = !computed.isOwnerViewer || state.isProjectSpecSaving || state.isProjectSpecDeleting;
    return `
      <section class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs text-[#6b7280]">List what the product intentionally includes and excludes.</p>
          ${state.projectSpec ? `<a href="${projectSpecUrl()}" data-action="open-product-spec" class="shrink-0 text-xs font-bold text-[#06B6D4] hover:underline">View public scope</a>` : ""}
        </div>
        ${state.isProjectSpecLoading ? `<p class="text-sm text-[#6b7280]">Loading scope…</p>` : `
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div class="min-w-0 space-y-3">
              <div class="flex items-center justify-between gap-3">
                <label for="project-spec-editor" class="text-[10px] font-mono font-bold uppercase text-[#6b7280]">Markdown</label>
                <span id="project-spec-count" class="text-[10px] font-mono text-[#9ca3af]">${state.projectSpecDraft.length.toLocaleString()}/10,000</span>
              </div>
              <textarea id="project-spec-editor" data-bind="projectSpecDraft" data-preserve-scroll="project-spec-editor" aria-describedby="project-spec-count" maxlength="10000" class="block h-[28rem] w-full resize-none rounded-sm-ds border border-[#e5e7eb] bg-white p-4 font-mono text-xs leading-relaxed overflow-auto outline-none focus:ring-1 focus:ring-[#06B6D4]"${disabledAttr(disabled)}>${escapeHtml(state.projectSpecDraft)}</textarea>
            </div>
            <div class="min-w-0 space-y-3">
              <p class="text-[10px] font-mono font-bold uppercase text-[#6b7280]">Preview</p>
              <div class="h-[28rem] rounded-sm-ds border border-[#e5e7eb] bg-[#f9fafb] p-4 overflow-auto break-words" data-preserve-scroll="project-spec-preview">${markdownContent(state.projectSpecDraft, "Start from the template to preview your scope.")}</div>
            </div>
          </div>
          <label class="flex items-start gap-3 rounded-sm-ds border border-[#e5e7eb] bg-[#f9fafb] p-3">
            <input type="checkbox" data-bind="projectSpecAutoDecline" class="mt-0.5"${state.projectSpecAutoDecline ? " checked" : ""}${disabledAttr(disabled)}>
            <span><span class="block text-xs font-bold text-[#111827]">Enable guarded auto-decline</span><span class="mt-1 block text-[10px] leading-relaxed text-[#6b7280]">Only exact, unambiguous out-of-scope matches decline automatically. Requires non-empty In scope and Out of scope sections.</span></span>
          </label>
          <div class="flex flex-wrap items-center justify-start gap-3">
            <button type="button" data-action="save-project-spec" class="rounded-sm-ds bg-[#06B6D4] px-4 py-2 text-xs font-bold text-white disabled:opacity-45"${disabledAttr(disabled || !state.projectSpecDraft.trim())}>${state.isProjectSpecSaving ? "Publishing…" : state.projectSpec ? "Publish revision" : "Publish scope"}</button>
            ${state.projectSpec ? `<button type="button" data-action="delete-project-spec" class="rounded-sm-ds border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 disabled:opacity-45"${disabledAttr(disabled)}>Delete scope</button>` : ""}
            ${state.projectSpecFeedback ? `<p role="status" class="text-xs ${state.projectSpecFeedbackTone === "error" ? "text-[#dc2626]" : state.projectSpecFeedbackTone === "success" ? "text-[#16a34a]" : "text-[#6b7280]"}">${escapeHtml(state.projectSpecFeedback)}</p>` : ""}
          </div>`}
      </section>`;
  }

  function renderProjectSettingsView(computed) {
    const project = computed.selectedProject;
    const activeTab = state.projectSettingsTab;
    return `
      <div class="flex-1 min-w-0 bg-white flex flex-col overflow-hidden">
        <div class="shrink-0 px-6 pt-8 md:px-8">
          <h2 class="text-2xl font-bold text-[#111827] mb-6">Project Settings</h2>
          <div role="tablist" aria-label="Project settings" class="flex gap-4 sm:gap-6 overflow-x-auto border-b border-[#e5e7eb]">
            ${PROJECT_SETTINGS_TABS.map((tab) => `<a href="${escapeAttr(projectSettingsUrl(state.ownerHandle, state.selectedProjectSlug, tab.value))}" id="project-settings-tab-${tab.value}" role="tab" aria-selected="${activeTab === tab.value}" aria-controls="project-settings-panel" tabindex="${activeTab === tab.value ? "0" : "-1"}" data-action="select-project-settings-tab" data-tab="${tab.value}" class="shrink-0 border-b-2 pb-3 pt-1 text-xs sm:text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#06B6D4] ${activeTab === tab.value ? "border-[#06B6D4] text-[#111827]" : "border-transparent text-[#6b7280] hover:text-[#111827]"}">${tab.label}</a>`).join("")}
          </div>
        </div>
        <div id="project-settings-panel" role="tabpanel" aria-labelledby="project-settings-tab-${activeTab}" tabindex="0" class="flex-1 min-h-0 overflow-y-auto px-6 py-6 md:px-8 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#06B6D4]" data-preserve-scroll="project-settings-${activeTab}">
          ${activeTab === "general" ? renderProjectGeneralSettings(project, computed)
            : !project ? `<p class="text-sm text-[#6b7280]">Select a project from sidebar and open settings.</p>`
              : activeTab === "spec" ? renderProjectSpecSettings(project, computed)
                : activeTab === "agent-prompt" ? renderProjectAgentPromptSettings(project, computed)
                  : renderEmbedWidgetSettings(project, computed)}
        </div>
      </div>`;
  }

  function renderProjectAgentPromptSettings(project, computed) {
    const feedback = state.projectAgentPromptCopyFeedback;
    const feedbackTone = state.projectAgentPromptCopyFeedbackTone;
    return `
      <section class="space-y-4">
        <div class="flex items-center justify-end gap-3">
          ${feedback ? `<p role="status" class="mr-auto text-xs ${feedbackTone === "error" ? "text-[#dc2626]" : "text-[#16a34a]"}">${escapeHtml(feedback)}</p>` : ""}
          <button type="button" data-action="copy-project-agent-prompt" class="inline-flex items-center gap-1.5 shrink-0 rounded-sm-ds border border-[#e5e7eb] bg-white px-3 py-2 text-xs font-bold text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-45"${disabledAttr(!computed.isOwnerViewer || state.isProjectAgentPromptCopying)}>${icon("copy", 14)}${state.isProjectAgentPromptCopying ? "Copying…" : "Copy prompt"}</button>
        </div>
        <pre class="whitespace-pre-wrap break-words rounded-sm-ds border border-[#e5e7eb] bg-[#f9fafb] p-4 font-mono text-xs leading-relaxed text-[#111827]">${escapeHtml(buildProjectAgentPromptText(project))}</pre>
      </section>`;
  }

  function renderProjectGeneralSettings(project, computed) {
    const actionsDisabled = !project || !computed.isOwnerViewer || state.isProjectDeleting || state.isProjectSaving || state.projectArchivePendingId !== null;
    return `
      <div class="space-y-12">
        <section class="space-y-6">
          ${!computed.isOwnerViewer ? `<p class="text-xs text-[#6b7280]">You are viewing this board as a visitor. Only @${escapeHtml(state.ownerHandle)} can edit project settings.</p>` : ""}
          ${project ? renderProjectFields(computed, false) : `<p class="text-sm text-[#6b7280]">Select a project from sidebar and open settings.</p>`}
          ${state.projectFeedback ? `<p role="status" class="text-xs ${state.projectFeedbackTone === "error" ? "text-[#dc2626]" : state.projectFeedbackTone === "success" ? "text-[#16a34a]" : "text-[#6b7280]"}">${escapeHtml(state.projectFeedback)}</p>` : ""}
          <div class="flex justify-end"><button type="button" data-action="save-project" class="px-6 py-2 bg-[#06B6D4] text-white text-sm font-bold rounded-sm-ds hover:bg-cyan-600 shadow-sm transition-all disabled:opacity-45"${disabledAttr(!project || !computed.isOwnerViewer || state.isProjectSaving)}>${state.isProjectSaving ? "Saving..." : "Save Changes"}</button></div>
        </section>
        <section class="space-y-4">
          <h3 class="text-sm font-bold uppercase tracking-widest text-[#dc2626]">Danger Zone</h3>
          <div class="p-4 border border-rose-100 bg-rose-50 rounded-md-ds flex flex-col md:flex-row gap-4 md:items-center md:justify-between"><div class="space-y-1"><p class="text-sm font-bold text-[#111827]">Archive or delete project</p><p class="text-xs text-[#6b7280]">Archive hides the project until you restore it. Delete is permanent.</p></div><div class="flex flex-wrap shrink-0 gap-3"><button type="button" data-action="archive-project" class="px-4 py-2 border border-[#e5e7eb] bg-white text-[#111827] text-xs font-bold rounded-sm-ds hover:bg-[#f3f4f6] disabled:opacity-45"${disabledAttr(actionsDisabled)}>${state.projectArchivePendingId === project?.id ? "Archiving…" : "Archive"}</button><button type="button" data-action="open-delete-modal" class="px-4 py-2 bg-[#dc2626] text-white text-xs font-bold rounded-sm-ds hover:bg-red-700 transition-all shadow-sm disabled:opacity-45"${disabledAttr(actionsDisabled)}>Delete Project</button></div></div>
        </section>
      </div>`;
  }

  function selectProjectSettingsTab(value, { updateHistory = true, focus = true } = {}) {
    if (!PROJECT_SETTINGS_TABS.some((tab) => tab.value === value)) {
      return;
    }
    state.projectSettingsTab = value;
    const nextUrl = projectSettingsUrl(state.ownerHandle, state.selectedProjectSlug, value);
    if (updateHistory && `${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history.pushState({ view: "projectSettings", tab: value }, "", nextUrl);
    }
    render();
    if (focus) {
      document.getElementById(`project-settings-tab-${value}`)?.focus({ preventScroll: true });
    }
  }

  function normalizedEmbedWidgetColor() {
    const candidate = String(state.embedWidgetColor || "").trim().toUpperCase();
    return /^#[0-9A-F]{6}$/.test(candidate) ? candidate : "#06B6D4";
  }

  function hasValidEmbedWidgetColor() {
    return /^#[0-9A-F]{6}$/i.test(String(state.embedWidgetColor || "").trim());
  }

  function embedWidgetSnippet(project) {
    const position = state.embedWidgetPosition === "left" ? "left" : "right";
    return [
      "<script",
      `  src="${escapeAttr(WIDGET_SCRIPT_URL)}"`,
      `  data-fr-origin="${escapeAttr(window.location.origin)}"`,
      `  data-fr-owner="${escapeAttr(project.owner_handle || state.ownerHandle)}"`,
      `  data-fr-project="${escapeAttr(project.slug)}"`,
      `  data-fr-position="${position}"`,
      `  data-fr-color="${normalizedEmbedWidgetColor()}"`,
      "  defer",
      "></script>",
    ].join("\n");
  }

  function embedWidgetAgentInstructions(project) {
    const position = state.embedWidgetPosition === "left" ? "bottom left" : "bottom right";
    const scriptOrigin = new URL(WIDGET_SCRIPT_URL, window.location.origin).origin;
    return [
      "Install the FeatureRequest feedback widget in this project.",
      "",
      "Requirements:",
      "- Add the script below once in the shared site layout, immediately before the closing </body> tag, so it loads on every page.",
      "- Keep the owner and project values exactly as provided.",
      `- Keep the icon-only conversation-bubble launcher at the ${position} of the viewport.`,
      "- Preserve the launcher's accessible name and do not add a visible text label.",
      `- If the site uses a strict Content Security Policy, allow script-src ${scriptOrigin}, style-src ${scriptOrigin}, and frame-src ${window.location.origin}.`,
      "- Do not add an API token or expose any secret.",
      "",
      "Script:",
      embedWidgetSnippet(project),
      "",
      "After implementation, verify that the launcher opens the feedback panel and that Escape closes it.",
    ].join("\n");
  }

  function embedWidgetCodeValue(project) {
    return state.embedWidgetCodeTab === "agent"
      ? embedWidgetAgentInstructions(project)
      : embedWidgetSnippet(project);
  }

  function embedWidgetCopyLabel() {
    return state.embedWidgetCodeTab === "agent" ? "Copy instructions" : "Copy code";
  }

  function renderEmbedWidgetSettings(project, computed) {
    const disabled = !computed.isOwnerViewer;
    const color = normalizedEmbedWidgetColor();
    const previewUrl = `/embed/${encodeURIComponent(project.owner_handle || state.ownerHandle)}/${encodeURIComponent(project.slug)}/?preview=1&accent=${encodeURIComponent(color)}`;
    const codeValue = embedWidgetCodeValue(project);
    const isAgentTab = state.embedWidgetCodeTab === "agent";
    const scriptOrigin = new URL(WIDGET_SCRIPT_URL, window.location.origin).origin;
    return `
      <section class="space-y-6">
        <p class="text-xs text-[#6b7280]">Theme options apply to the copied snippet and are not saved to the project.</p>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div class="min-w-0 space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5"><label class="text-[10px] font-mono font-bold text-[#6b7280] uppercase" for="embedWidgetPosition">Position</label><select id="embedWidgetPosition" data-bind="embedWidgetPosition" class="w-full px-3 py-2 border border-[#e5e7eb] rounded-sm-ds text-sm bg-white outline-none focus:ring-1 focus:ring-[#06B6D4]"${disabledAttr(disabled)}><option value="right"${selectedAttr("right", state.embedWidgetPosition)}>Bottom right</option><option value="left"${selectedAttr("left", state.embedWidgetPosition)}>Bottom left</option></select></div>
              <div class="space-y-1.5"><label class="text-[10px] font-mono font-bold text-[#6b7280] uppercase" for="embedWidgetColor">Accent color</label><div class="flex gap-2"><span class="w-9 h-9 shrink-0 border border-[#e5e7eb] rounded-sm-ds" style="background:${color}"></span><input type="text" maxlength="7" id="embedWidgetColor" data-bind="embedWidgetColor" value="${escapeAttr(state.embedWidgetColor)}" class="min-w-0 w-full px-3 py-2 border border-[#e5e7eb] rounded-sm-ds font-mono text-xs uppercase bg-white outline-none focus:ring-1 focus:ring-[#06B6D4]"${disabledAttr(disabled)}></div>${state.embedWidgetColor && !hasValidEmbedWidgetColor() ? `<p class="text-[10px] text-[#dc2626]">Use a six-digit hex color such as #06B6D4.</p>` : ""}</div>
            </div>
            <div class="p-4 bg-[#f9fafb] border border-[#e5e7eb] rounded-md-ds space-y-3">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-4 border-b border-[#e5e7eb] mb-1" role="tablist" aria-label="Embed widget code">
                  <button type="button" role="tab" tabindex="${isAgentTab ? -1 : 0}" aria-controls="embed-code" aria-selected="${isAgentTab ? "false" : "true"}" data-action="select-embed-widget-code-tab" data-tab="script" class="pb-2 text-[10px] font-mono font-bold uppercase tracking-wider ${isAgentTab ? "text-[#6b7280] hover:text-[#111827]" : "text-[#111827] border-b border-[#06B6D4]"}">Script</button>
                  <button type="button" role="tab" tabindex="${isAgentTab ? 0 : -1}" aria-controls="embed-code" aria-selected="${isAgentTab ? "true" : "false"}" data-action="select-embed-widget-code-tab" data-tab="agent" class="pb-2 text-[10px] font-mono font-bold uppercase tracking-wider ${isAgentTab ? "text-[#111827] border-b border-[#06B6D4]" : "text-[#6b7280] hover:text-[#111827]"}">Agent</button>
                </div>
                <button type="button" data-action="copy-embed-widget" aria-live="polite" class="text-[10px] font-mono font-bold text-[#06B6D4] uppercase hover:underline"${disabledAttr(disabled)}>${state.embedWidgetCopyFeedback || embedWidgetCopyLabel()}</button>
              </div>
              <div role="tabpanel" id="embed-code" tabindex="0" aria-label="${isAgentTab ? "Agent instructions" : "Installation script"}">
                <pre class="max-h-56 overflow-auto p-3 bg-white border border-[#e5e7eb] rounded-sm-ds text-[10px] leading-relaxed font-mono text-[#4b5563] whitespace-pre-wrap break-all"><code>${escapeHtml(codeValue)}</code></pre>
                ${isAgentTab ? "" : `<p class="mt-3 text-[10px] leading-relaxed text-[#9ca3af]">Strict CSP: allow <code class="font-mono">script-src ${escapeHtml(scriptOrigin)}</code>, <code class="font-mono">style-src ${escapeHtml(scriptOrigin)}</code>, and <code class="font-mono">frame-src ${escapeHtml(window.location.origin)}</code>.</p>`}
              </div>
            </div>
          </div>
          <div class="min-w-0 min-h-[560px] border border-[#e5e7eb] rounded-md-ds bg-[#f3f4f6] overflow-hidden relative">
            <div class="h-9 px-3 flex items-center justify-between border-b border-[#e5e7eb] bg-[#f9fafb]"><span class="text-[10px] font-mono font-bold uppercase tracking-wider text-[#9ca3af]">Live panel preview</span><span class="px-2 py-0.5 bg-white border border-[#e5e7eb] rounded-sm-ds text-[9px] font-mono text-[#6b7280]">Submit disabled</span></div>
            <iframe src="${escapeAttr(previewUrl)}" title="${escapeAttr(project.name)} feedback widget preview" class="block w-full h-[520px] border-0 bg-white" sandbox="allow-scripts allow-same-origin"></iframe>
          </div>
        </div>
      </section>`;
  }

  function renderProjectFields(computed, isNewProject) {
    const disabled = disabledAttr(!computed.isOwnerViewer || (isNewProject ? state.isNewProjectSubmitting : state.isProjectSaving));
    return `<div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div class="form-field">
        <label for="project-name">Project name</label>
        <input id="project-name" data-bind="projectNameDraft" maxlength="120" required value="${escapeAttr(state.projectNameDraft)}"${invalidAttributes("projectNameDraft")}${disabled}>
        ${fieldError("projectNameDraft", state.newProjectFeedback)}
        ${!isNewProject ? `<a href="${escapeAttr(boardUrl(state.selectedProjectSlug))}" class="break-all text-xs text-cyan-800 hover:underline">Board · ${escapeHtml(boardUrl(state.selectedProjectSlug))}</a>` : ""}
      </div>
      <label class="form-field">Website (optional)
        <input type="url" data-bind="projectUrlDraft" value="${escapeAttr(state.projectUrlDraft)}" placeholder="https://example.com"${disabled}>
      </label>
      <label class="form-field md:col-span-2">Tagline (optional)
        <input data-bind="projectTaglineDraft" maxlength="160" value="${escapeAttr(state.projectTaglineDraft)}"${disabled}>
      </label>
    </div>`;
  }

  function renderNewProjectView(computed) {
    return `<main class="flex-1 bg-white overflow-y-auto" data-preserve-scroll="new-project">
      <form data-form="new-project" class="max-w-2xl mx-auto p-5 md:p-10 space-y-6" novalidate>
        <div class="flex items-center justify-between gap-3">
          <h1 class="text-xl font-bold">New project</h1><span class="public-label">Public board</span>
        </div>
        ${!computed.isOwnerViewer ? '<p>Only the board owner can create a project.</p>' : ""}
        ${renderProjectFields(computed, true)}
        ${state.newProjectFeedback && !state.fieldError ? `<p role="status" class="text-sm">${escapeHtml(state.newProjectFeedback)}</p>` : ""}
        <div class="flex justify-end gap-3">
          <button type="button" data-action="close-new-project" class="secondary-action">Cancel</button>
          <button type="submit" class="primary-action"${disabledAttr(!computed.isOwnerViewer || state.isNewProjectSubmitting)}>${state.isNewProjectSubmitting ? "Creating…" : "Create project"}</button>
        </div>
      </form>
    </main>`;
  }

  function renderContactModal() {
    if (!state.isContactOpen) {
      return "";
    }
    const draft = contactDraft();
    return `
      <dialog data-action="modal-backdrop" data-modal="contact" aria-label="Contact project owner">
        <div class="bg-white rounded-md-ds shadow-2xl max-w-md w-full overflow-hidden">
          <div class="p-6">
            <h3 class="text-lg font-bold text-[#111827] mb-2">Message @${escapeHtml(state.ownerHandle || "owner")}</h3>
            <p class="text-sm text-[#6b7280] mb-6">Have a question or feedback? Send a direct message to the project maintainer.</p>
            ${
              !state.isAuthenticated
                ? `<div class="space-y-3 mb-4"><div><label class="text-[10px] font-mono font-bold text-[#6b7280] uppercase" for="contactSenderName">Name</label><input id="contactSenderName" data-bind="contactSenderName" autocomplete="name" data-field="senderName" data-draft="${escapeAttr(draft.key)}"${disabledAttr(draft.sending)} value="${escapeAttr(draft.senderName)}" type="text" class="mt-1 w-full px-3 py-2 border border-[#e5e7eb] rounded-sm-ds text-sm focus:ring-1 focus:ring-[#06B6D4] outline-none"></div><div><label class="text-[10px] font-mono font-bold text-[#6b7280] uppercase" for="contactSenderEmail">Email</label><input id="contactSenderEmail" data-bind="contactSenderEmail" autocomplete="email" data-field="senderEmail" data-draft="${escapeAttr(draft.key)}"${disabledAttr(draft.sending)} value="${escapeAttr(draft.senderEmail)}" type="email" class="mt-1 w-full px-3 py-2 border border-[#e5e7eb] rounded-sm-ds text-sm focus:ring-1 focus:ring-[#06B6D4] outline-none"></div></div>`
                : ""
            }
            <div class="space-y-3"><label class="text-[10px] font-mono font-bold text-[#6b7280] uppercase" for="contactBody">Your Message</label><textarea id="contactBody" data-bind="contactBody" data-draft="${escapeAttr(draft.key)}"${disabledAttr(draft.sending)} rows="4" placeholder="How can we help?" class="w-full px-3 py-2 border border-[#e5e7eb] rounded-sm-ds text-sm focus:ring-1 focus:ring-[#06B6D4] outline-none resize-none">${escapeHtml(draft.body)}</textarea>${draft.feedback ? `<p data-draft-feedback class="text-xs ${draft.tone === "error" ? "text-[#dc2626]" : draft.tone === "success" ? "text-[#16a34a]" : "text-[#6b7280]"}">${escapeHtml(draft.feedback)}</p>` : ""}</div>
          </div>
          <div class="bg-[#f9fafb] px-6 py-4 flex justify-end gap-3"><button type="button" data-action="close-contact" class="px-4 py-2 text-sm font-bold text-[#6b7280] hover:text-[#111827]">Cancel</button><button type="button" data-action="submit-contact" data-draft="${escapeAttr(draft.key)}" class="px-4 py-2 bg-[#06B6D4] text-white text-sm font-bold rounded-sm-ds hover:bg-cyan-600 transition-all shadow-sm disabled:opacity-45"${disabledAttr(draft.sending)}>Send Message</button></div>
        </div>
      </dialog>`;
  }

  function renderUpgradeModal() {
    if (!state.isUpgradePlanOpen) {
      return "";
    }
    return `
      <dialog data-action="modal-backdrop" data-modal="upgrade" aria-label="Upgrade plan">
        <div class="w-full max-w-md overflow-hidden rounded-md-ds border border-[#e5e7eb] bg-white shadow-2xl">
          <div class="px-6 py-5 border-b border-[#e5e7eb] bg-[#f9fafb]"><h3 class="text-lg font-bold text-[#111827]">Project limit reached</h3><p class="text-sm text-[#6b7280]">You have reached your plan's project limit. Upgrade to add another project.</p></div>
          <div class="p-6"><div class="border rounded-sm-ds border-[#e5e7eb] p-4"><p class="text-xs font-mono text-[#6b7280] uppercase tracking-wide">${PROJECT_UPGRADE_PLAN.title}</p><p class="mt-1 text-lg font-bold text-[#111827]">${PROJECT_UPGRADE_PLAN.name}</p><p class="mt-2 text-sm text-[#6b7280]">${PROJECT_UPGRADE_PLAN.description}</p></div>${state.upgradePlanFeedback ? `<p role="status" class="mt-3 text-xs text-[#dc2626]">${escapeHtml(state.upgradePlanFeedback)}</p>` : ""}</div>
          <div class="bg-[#f9fafb] px-6 py-4 flex justify-end gap-3"><button type="button" data-action="close-upgrade" class="px-4 py-2 text-sm font-bold text-[#6b7280] hover:text-[#111827]">Maybe later</button><button type="button" data-action="upgrade-plan" class="px-4 py-2 bg-[#06B6D4] text-white text-sm font-bold rounded-sm-ds hover:bg-cyan-600 transition-all shadow-sm disabled:opacity-45"${disabledAttr(state.isUpgradePlanSubmitting)}>${state.isUpgradePlanSubmitting ? "Please wait..." : PROJECT_UPGRADE_PLAN.cta}</button></div>
        </div>
      </dialog>`;
  }

  function renderDeleteModal(computed) {
    const project = computed.selectedProject;
    if (!state.isDeleteModalOpen || !project) {
      return "";
    }
    return `
      <dialog data-action="modal-backdrop" data-modal="delete" aria-label="Delete project">
        <div class="bg-white rounded-md-ds shadow-2xl max-w-md w-full overflow-hidden">
          <div class="p-6"><div class="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center text-[#dc2626] mb-4">${icon("alert-triangle", 24)}</div><h3 class="text-lg font-bold text-[#111827] mb-2">Are you absolutely sure?</h3><p class="text-sm text-[#6b7280] mb-6">This action cannot be undone. This will permanently delete the <span class="font-mono font-bold text-[#111827]"> ${escapeHtml(project.slug || "project")}</span> project and all associated data.</p><div class="space-y-3"><p class="text-[10px] font-mono font-bold text-[#6b7280] uppercase">Type project slug to confirm</p><input type="text" id="deleteSlugConfirm" aria-label="Type project slug to confirm" data-bind="deleteSlugConfirm" value="${escapeAttr(state.deleteSlugConfirm)}" placeholder="${escapeAttr(project.slug || "project-slug")}" class="w-full px-3 py-2 border border-[#e5e7eb] rounded-sm-ds text-sm focus:ring-1 focus:ring-red-500 outline-none"></div></div>
          <div class="bg-[#f9fafb] px-6 py-4 flex justify-end gap-3"><button type="button" data-action="close-delete-modal" class="px-4 py-2 text-sm font-bold text-[#6b7280] hover:text-[#111827]">Cancel</button><button type="button" data-action="confirm-delete-project" class="px-4 py-2 bg-[#dc2626] text-white text-sm font-bold rounded-sm-ds hover:bg-red-700 transition-all disabled:opacity-45"${disabledAttr(!project || !computed.isOwnerViewer || state.isProjectDeleting || state.deleteSlugConfirm.trim() !== project.slug)}>${state.isProjectDeleting ? "Deleting..." : "Confirm Delete"}</button></div>
        </div>
      </dialog>`;
  }

  async function refreshSession() {
    const response = await fetch("/auth/me");
    if (!response.ok) {
      state.isAuthenticated = false;
      state.currentUserId = null;
      state.currentUserHandle = "";
      state.currentUserAvatarUrl = "";
      state.subscriptionTier = "free";
      state.subscriptionStatus = "";
      state.projectLimit = 1;
      return;
    }
    const data = await response.json();
    state.currentUserId = data.user_id || null;
    state.isAuthenticated = Boolean(data.is_authenticated);
    state.currentUserHandle = String(data.current_user_handle || "");
    state.currentUserAvatarUrl = String(data.current_user_avatar_url || "");
    state.subscriptionTier = String(data.subscription_tier || "free").toLowerCase();
    state.subscriptionStatus = String(data.subscription_status || "").toLowerCase();
    state.projectLimit = Number(data.project_limit || 1);
  }

  async function refreshProjects() {
    if (!state.ownerHandle) {
      state.projects = [];
      return;
    }
    const owner = state.ownerHandle;
    let response;
    let data;
    try {
      response = await fetch(`/api/owners/${encodeURIComponent(owner)}/projects`);
      if (response.ok) data = await response.json();
    } catch {
      response = null;
    }
    if (owner !== state.ownerHandle) return;
    if (!response || (response.status !== 404 && !Array.isArray(data))) {
      state.projectsStatus = "failed";
      render();
      return;
    }
    state.projectsStatus = "ready";
    if (response.status === 404) {
      clearProjectContent();
      state.projects = [];
      state.isRouteNotFound = true;
      render();
      return;
    }
    const route = parseRoute();
    if (
      route.kind === "board" &&
      route.ownerHandle === state.ownerHandle &&
      route.projectSlug &&
      !route.isProjectFormRoute &&
      !data.some((project) => project.slug === route.projectSlug)
    ) {
      clearProjectContent();
      state.projects = Array.isArray(data) ? data : [];
      state.isRouteNotFound = true;
      render();
      return;
    }
    state.projects = Array.isArray(data) ? data : [];
    if (state.selectedProjectSlug && !state.projects.some((project) => project.slug === state.selectedProjectSlug)) {
      state.selectedProjectSlug = "";
    }
    render();
  }

  async function refreshArchivedProjects() {
    if (!state.isAuthenticated) {
      state.archivedProjects = [];
      return;
    }
    state.isArchivedProjectsLoading = true;
    render();
    try {
      const response = await fetch("/api/projects/archived");
      const data = await jsonOrEmpty(response);
      if (!response.ok) {
        throw new Error(detailFromPayload(data, "Archived projects could not be loaded."));
      }
      state.archivedProjects = Array.isArray(data) ? data : [];
    } catch (error) {
      state.archivedProjectsFeedback = error.message || "Archived projects could not be loaded.";
      state.archivedProjectsFeedbackTone = "error";
    } finally {
      state.isArchivedProjectsLoading = false;
      render();
    }
  }

  function clearProjectContent() {
    cancelIssueSearch();
    detailRequest++;
    detailController?.abort();
    state.issueDetail = null;
    state.pageCursors = [""];
    state.nextCursor = null;
    state.requestTotal = 0;
    state.loadedPageUrl = "";
    state.issues = [];
    state.comments = [];
    state.selectedIssueId = null;
    state.isIssueDetailOpen = false;
    state.loadedCommentsIssueId = null;
    state.projectSpec = null;
    state.projectSpecDraft = PROJECT_SPEC_TEMPLATE;
    state.projectSpecDraftProjectId = null;
    state.scopeAssessment = null;
    state.loadedScopeAssessmentIssueId = null;
    state.specProposals = [];
  }

  async function refreshProjectSpec() {
    const project = getComputed().selectedProject;
    if (!project || !state.ownerHandle) {
      state.projectSpec = null;
      state.projectSpecDraft = PROJECT_SPEC_TEMPLATE;
      state.projectSpecAutoDecline = false;
      state.isProjectSpecLoading = false;
      render();
      return;
    }
    state.isProjectSpecLoading = true;
    render();
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(state.ownerHandle)}/${encodeURIComponent(project.slug)}/spec`);
      if (state.projectDraftProjectId !== project.id) return;
      if (response.status === 404) {
        state.projectSpec = null;
        state.projectSpecDraft = PROJECT_SPEC_TEMPLATE;
        state.projectSpecAutoDecline = false;
        return;
      }
      const payload = await jsonOrEmpty(response);
      if (state.projectDraftProjectId !== project.id) return;
      if (!response.ok) {
        state.projectSpecFeedback = detailFromPayload(payload, "Product scope could not be loaded.");
        state.projectSpecFeedbackTone = "error";
        return;
      }
      state.projectSpec = payload;
      state.projectSpecDraft = String(payload.content || "");
      state.projectSpecAutoDecline = Boolean(payload.auto_decline_enabled);
    } catch {
      if (state.projectDraftProjectId !== project.id) return;
      state.projectSpecFeedback = "Product scope could not be loaded.";
      state.projectSpecFeedbackTone = "error";
    } finally {
      if (state.projectDraftProjectId === project.id) {
        state.isProjectSpecLoading = false;
        render();
      }
    }
  }

  async function refreshScopeAssessment(issueId) {
    const request = ++assessmentRequest;
    let assessment;
    try {
      const response = await fetch(`/api/issues/${Number(issueId)}/scope-assessment`);
      assessment = response.ok ? await jsonOrEmpty(response) : null;
    } catch {
      assessment = null;
    }
    if (request !== assessmentRequest || state.loadedScopeAssessmentIssueId !== issueId) return;
    state.scopeAssessment = assessment;
    state.isScopeAssessmentLoading = false;
    render();
  }

  async function refreshSpecProposals() {
    const project = getComputed().selectedProject;
    if (!project || !getComputed().isOwnerViewer) {
      state.specProposals = [];
      return;
    }
    state.isSpecProposalsLoading = true;
    try {
      const response = await fetch(`/api/projects/${project.id}/spec-change-proposals?status=pending`);
      const payload = await jsonOrEmpty(response);
      if (state.projectDraftProjectId !== project.id) return;
      state.specProposals = response.ok && Array.isArray(payload) ? payload : [];
    } catch {
      if (state.projectDraftProjectId === project.id) state.specProposals = [];
    } finally {
      if (state.projectDraftProjectId === project.id) {
        state.isSpecProposalsLoading = false;
        render();
      }
    }
  }

  async function refreshInteractedProjects() {
    if (!state.ownerHandle) {
      state.interactedProjects = [];
      state.isInteractedProjectsLoading = false;
      return;
    }
    const owner = state.ownerHandle;
    state.isInteractedProjectsLoading = true;
    render();
    try {
      const response = await fetch(`/api/owners/${encodeURIComponent(owner)}/interacted-projects`);
      if (owner !== state.ownerHandle) return;
      if (response.status === 404) {
        state.interactedProjects = [];
        state.isRouteNotFound = true;
        render();
        return;
      }
      const data = response.ok ? await response.json() : [];
      if (owner === state.ownerHandle) state.interactedProjects = Array.isArray(data) ? data : [];
    } catch {
      if (owner === state.ownerHandle) state.interactedProjects = [];
    } finally {
      if (owner === state.ownerHandle) {
        state.isInteractedProjectsLoading = false;
        render();
      }
    }
  }

  function cancelIssueSearch() {
    issuesRequest++;
    pageController?.abort();
    if (searchTimer) window.clearTimeout(searchTimer);
    searchTimer = null;
  }

  function requestPageUrl(cursor) {
    const params = new URLSearchParams({ limit: String(PAGE_SIZE), sort: state.requestSort });
    if (state.selectedProjectSlug) params.set("project_slug", state.selectedProjectSlug);
    if (state.typeFilter) params.set("issue_type", state.typeFilter);
    if (state.statusFilter) params.set("status", state.statusFilter);
    if (state.priorityFilter) params.set("priority", state.priorityFilter);
    if (state.searchQuery.trim()) params.set("q", state.searchQuery.trim());
    if (cursor) params.set("cursor", cursor);
    return `/api/owners/${encodeURIComponent(state.ownerHandle)}/issue-summaries?${params}`;
  }

  async function refreshIssues({ cursors = [""], moveFocus = false } = {}) {
    cancelIssueSearch();
    if (!state.ownerHandle) return;
    const request = issuesRequest;
    const url = requestPageUrl(cursors.at(-1));
    const preserveScroll = url === state.loadedPageUrl && !moveFocus;
    const current = () => request === issuesRequest && state.view === "issues";
    pageController = new AbortController();
    state.requestsStatus = "loading";
    state.boardCopyStatus = "";
    render();
    try {
      const response = await fetch(url, { signal: pageController.signal });
      if (!current()) return;
      if (response.status === 404) {
        state.isRouteNotFound = true;
        render();
        return;
      }
      if (response.status === 400 && cursors.length > 1) {
        pendingListRestore = null;
        return refreshIssues();
      }
      if (!response.ok) throw new Error();
      const page = await response.json();
      if (!current()) return;
      if (!Array.isArray(page.items)) throw new Error();
      if (cursors.length > 1 && !page.items.length) {
        // The last row may have been closed or moved while the detail was open.
        pendingListRestore = null;
        return refreshIssues();
      }
      state.loadedPageUrl = url;
      state.issues = page.items;
      state.pageCursors = cursors;
      state.nextCursor = page.next_cursor;
      state.requestTotal = page.total;
      state.hasRequests = page.has_requests;
      state.requestsStatus = "ready";
      state.failedPage = null;
    } catch {
      if (!current()) return;
      state.failedPage = cursors;
      state.requestsStatus = "failed";
      render();
      return;
    }
    render();
    const list = root.querySelector('[data-list="requests"]');
    if (list && !preserveScroll && pendingListRestore?.kind !== "requests") {
      list.scrollTop = 0;
      if (moveFocus) list.querySelector('[data-action="select-issue"]')?.focus({ preventScroll: true });
    }
    restoreList("requests");
    if (!state.isIssueDetailOpen && !state.isNewIssueOpen && parseRoute().kind === "board" &&
        (moveFocus || window.history.state?.list?.kind === "requests")) {
      rememberList("requests", requestListPosition());
    }
  }

  function requestListPosition() {
    const { typeFilter, statusFilter, priorityFilter, searchQuery, requestSort, pageCursors } = state;
    return { typeFilter, statusFilter, priorityFilter, searchQuery, requestSort, pageCursors };
  }

  async function refreshIssueDetail(issueId) {
    const request = ++detailRequest;
    detailController?.abort();
    detailController = new AbortController();
    const current = () => request === detailRequest && state.view === "issues" &&
      state.selectedIssueId === issueId && state.isIssueDetailOpen;
    state.issueDetail = null;
    state.detailStatus = "loading";
    render();
    try {
      const response = await fetch(`/api/issues/${issueId}`, { signal: detailController.signal });
      if (!current()) return;
      if (response.status === 404) {
        state.isRouteNotFound = true;
      } else {
        if (!response.ok) throw new Error();
        const issue = await response.json();
        if (!current()) return;
        const board = state.projects.find((project) => project.id === issue.project_id);
        if (issue.id !== issueId || !board || board.owner_handle !== state.ownerHandle ||
            board.slug !== parseRoute().projectSlug) {
          state.isRouteNotFound = true;
        } else {
          state.issueDetail = issue;
          state.detailStatus = "ready";
        }
      }
    } catch {
      if (!current()) return;
      state.detailStatus = "failed";
    }
    render();
  }

  async function refreshComments(issueId) {
    const request = ++commentsRequest;
    try {
      const response = await fetch(`/api/issues/${issueId}/comments`);
      if (!response.ok) throw new Error();
      const comments = await response.json();
      if (request !== commentsRequest || state.loadedCommentsIssueId !== issueId) return;
      state.comments = comments;
    } catch {
      if (request !== commentsRequest || state.loadedCommentsIssueId !== issueId) return;
      setStatus("Comments could not be loaded.", true);
    }
    render();
  }

  async function refreshMessages() {
    const request = ++messagesRequest;
    const actor = state.currentUserId;
    if (!state.isAuthenticated) {
      state.messages = [];
      state.isMessagesLoading = false;
      render();
      return;
    }
    state.isMessagesLoading = true;
    render();
    try {
      const response = await fetch("/api/me/messages", { headers: actorHeaders() });
      if (!response.ok) throw new Error();
      const messages = await response.json();
      if (request !== messagesRequest || actor !== state.currentUserId) return;
      state.messages = messages;
      if (!state.selectedMessageThreadId && !window.matchMedia("(max-width: 1023px)").matches) {
        state.selectedMessageThreadId = buildMessageThreads()[0]?.threadId || "";
      }
    } catch {
      if (request === messagesRequest && actor === state.currentUserId) {
        setStatus("Messages could not be loaded.", true);
      }
    } finally {
      if (request === messagesRequest) {
        state.isMessagesLoading = false;
        render();
        restoreList("messages");
      }
    }
  }

  async function refreshMessageSidebarProjects() {
    const owner = getComputed().messageSidebarProjectsOwnerHandle;
    if (!owner) {
      state.messageSidebarProjects = [];
      state.isMessageSidebarProjectsLoading = false;
      render();
      return;
    }
    state.isMessageSidebarProjectsLoading = true;
    render();
    try {
      const response = await fetch(`/api/owners/${encodeURIComponent(owner)}/projects`);
      const projects = response.ok ? await response.json() : [];
      if (owner === getComputed().messageSidebarProjectsOwnerHandle) state.messageSidebarProjects = projects;
    } catch {
      if (owner === getComputed().messageSidebarProjectsOwnerHandle) state.messageSidebarProjects = [];
    } finally {
      if (owner === getComputed().messageSidebarProjectsOwnerHandle) {
        state.isMessageSidebarProjectsLoading = false;
        render();
      }
    }
  }

  async function refreshAgentPromptProjects() {
    if (!state.isAuthenticated) {
      state.agentPromptProjects = [];
      state.agentPromptProjectSlug = "";
      state.isAgentPromptProjectsLoading = false;
      render();
      return;
    }
    state.isAgentPromptProjectsLoading = true;
    render();
    try {
      const response = await fetch("/api/projects");
      const data = response.ok ? await response.json() : [];
      state.agentPromptProjects = Array.isArray(data) ? data : [];
      if (
        state.agentPromptProjects.length &&
        (!state.agentPromptProjectSlug || !state.agentPromptProjects.some((project) => project.slug === state.agentPromptProjectSlug))
      ) {
        state.agentPromptProjectSlug = state.agentPromptProjects[0].slug;
      }
      if (!state.agentPromptProjects.length) {
        state.agentPromptProjectSlug = "";
      }
    } catch {
      state.agentPromptProjects = [];
      state.agentPromptProjectSlug = "";
    } finally {
      state.isAgentPromptProjectsLoading = false;
      render();
    }
  }

  function tokenMetadata({ id, name, token_prefix, can_write, created_at, last_used_at }) {
    return { id, name, token_prefix, can_write, created_at, last_used_at };
  }

  async function refreshApiTokens() {
    syncTokenContext();
    if (!tokenContext || state.isAgentRefreshSubmitting) return;
    const request = ++tokenRequest;
    const agent = state.view === "settingsConnectAgent";
    state.latestCreatedTokenValue = "";
    state.tokenStatusReady = false;
    state.isApiTokensLoading = true;
    state.apiTokenFeedback = "";
    render();
    try {
      const response = await fetch(agent ? "/api/auth/agent-token" : "/api/auth/tokens", {
        cache: "no-store", headers: actorHeaders(),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (request !== tokenRequest) return;
      const tokens = agent ? (data.exists ? [data] : []) : data;
      state.apiTokens = tokens.map(tokenMetadata);
      state.tokenWriteAccess = agent && Boolean(data.can_write);
      state.tokenStatusReady = true;
    } catch {
      if (request !== tokenRequest) return;
      state.apiTokens = [];
      state.apiTokenFeedback = "Token status unavailable. Reload before making changes.";
      state.apiTokenFeedbackTone = "error";
    } finally {
      if (request === tokenRequest) {
        state.isApiTokensLoading = false;
        render();
      }
    }
  }

  async function handleCopyAgentPromptFromSettings() {
    const computed = getComputed();
    if (isProjectAgentPromptPreset(state.agentPromptPreset) && !computed.selectedAgentPromptProject) {
      state.agentPromptCopyFeedback = "Select a project for this prompt.";
      state.agentPromptCopyFeedbackTone = "error";
      render();
      return;
    }
    const copied = await copyToClipboard(computed.promptTextValue);
    state.agentPromptCopyFeedback = copied ? "Agent prompt copied." : "Copy failed. Please copy manually.";
    state.agentPromptCopyFeedbackTone = copied ? "success" : "error";
    render();
  }

  async function handleCopyProjectAgentPrompt(project) {
    if (!state.isAuthenticated) {
      openAuth("signIn");
      return;
    }
    if (!project || state.isProjectAgentPromptCopying) {
      return;
    }
    state.isProjectAgentPromptCopying = true;
    state.projectAgentPromptCopyFeedback = "";
    state.projectAgentPromptCopyFeedbackTone = "";
    render();
    try {
      const copied = await copyToClipboard(buildProjectAgentPromptText(project));
      if (getComputed().selectedProject?.id === project.id) {
        state.projectAgentPromptCopyFeedback = copied ? "Prompt copied." : "Copy failed. Please copy manually.";
        state.projectAgentPromptCopyFeedbackTone = copied ? "success" : "error";
      }
    } catch {
      if (getComputed().selectedProject?.id === project.id) {
        state.projectAgentPromptCopyFeedback = "Copy failed. Please copy manually.";
        state.projectAgentPromptCopyFeedbackTone = "error";
      }
    } finally {
      state.isProjectAgentPromptCopying = false;
      render();
    }
  }

  async function handleCopyIssueUrl(issue) {
    const copied = await copyToClipboard(absoluteIssueDetailUrl(issue?.id));
    state.issueCopiedAction = copied ? "share" : "";
    if (!copied) {
      setStatus("Copy failed. Please copy manually.", true);
    }
    render();
  }

  async function handleCopyIssueAgentPrompt(issue, project) {
    const copied = await copyToClipboard(buildIssueAgentPromptText(issue, project));
    state.issueCopiedAction = copied ? "prompt" : "";
    if (!copied) {
      setStatus("Copy failed. Please copy manually.", true);
    }
    render();
  }

  let authAttempt = 0;
  let expiryTimer;

  function openAuth(mode) {
    authAttempt++;
    state.authMode = mode;
    state.linkSentTo = "";
    state.isAuthSubmitting = false;
    state.authFeedback = "";
    render();
  }

  function closeAuth() {
    if (expiryTimer) window.clearInterval(expiryTimer);
    state.planAfterAuth = "";
    openAuth(null);
  }

  async function sendAuthLink(signUp = false) {
    if (state.isAuthSubmitting) return;
    const attempt = ++authAttempt;
    const email = state.signUpEmail.trim().toLowerCase();
    const handle = state.signUpHandle.trim().toLowerCase();
    const resending = Boolean(state.linkSentTo);
    const identity = state.linkSentTo || state.signInIdentity.trim();
    const action = signUp ? "sign-up" : "sign-in";
    state.isAuthSubmitting = true;
    state.authFeedback = "Sending link…";
    render();
    try {
      await ensureCsrfCookie();
      if (attempt !== authAttempt) return;
      const response = await fetch(authEndpoint(action), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify(signUp ? { email, handle, display_name: handle } : { email_or_handle: identity }),
      });
      const payload = await jsonOrEmpty(response);
      if (attempt !== authAttempt) return;
      if (!response.ok) {
        state.authFeedback = detailFromPayload(payload, "Could not send the link. Please try again.");
        return;
      }
      state.linkSentTo = signUp ? email : identity;
      state.authFeedback = resending ? "New link sent." : "";
      state.linkExpiresAt = Date.now() + bootstrap.linkLifetimeSeconds * 1000;
      if (expiryTimer) window.clearInterval(expiryTimer);
      expiryTimer = window.setInterval(() => {
        const note = root.querySelector("[data-link-expiry]");
        if (note) note.textContent = linkExpiryText();
        if (!note || Date.now() >= state.linkExpiresAt) window.clearInterval(expiryTimer);
      }, 30000);
    } catch {
      if (attempt === authAttempt) state.authFeedback = "Could not send the link. Please try again.";
    } finally {
      if (attempt === authAttempt) {
        state.isAuthSubmitting = false;
        render();
      }
    }
  }

  async function handleLogout() {
    try {
      const response = await fetch("/auth/logout", { method: "POST", headers: { "X-CSRFToken": csrfTokenFromCookie() } });
      if (!response.ok) {
        setStatus("Logout failed.", true);
        render();
        return;
      }
    } catch {
      setStatus("Logout failed. Please try again.", true);
      render();
      return;
    }
    drafts.clear();
    state.messages = [];
    state.currentUserId = null;
    state.isAuthenticated = false;
    state.latestCreatedTokenValue = "";
    window.location.assign("/");
  }

  function collapseMobileProjectPicker() {
    if (typeof window.matchMedia !== "function" || !window.matchMedia("(max-width: 767px)").matches) {
      return;
    }
    state.projectSidebarSectionsOpen = {
      ...state.projectSidebarSectionsOpen,
      owned: false,
      interacted: false,
    };
  }

  function openIssueDetailAndHistory(issueId, created = null) {
    const normalizedIssueId = Number(issueId);
    const issue = created || state.issues.find((item) => item.id === normalizedIssueId);
    const project = state.projects.find((item) => item.id === issue?.project_id);
    if (!project || project.owner_handle !== state.ownerHandle ||
        (state.selectedProjectSlug && project.slug !== state.selectedProjectSlug)) return;
    if (searchTimer) {
      cancelIssueSearch();
      state.searchQuery = new URL(state.loadedPageUrl, window.location.origin).searchParams.get("q") || "";
    }
    const currentRoute = parseRoute();
    const nextUrl = issueDetailUrl(project.owner_handle, project.slug, normalizedIssueId);
    const openedFromBoard = Boolean(window.history.state?.fromBoard || (currentRoute.kind === "board" && !currentRoute.issueId));
    if (!currentRoute.issueId) {
      rememberList("requests", { ...requestListPosition(), issueId: issue.id });
    }
    pendingListRestore = null;
    state.selectedIssueId = normalizedIssueId;
    state.isIssueDetailOpen = true;
    state.isNewIssueOpen = false;
    if (window.location.pathname !== nextUrl) {
      const method = currentRoute.kind === "board" && currentRoute.issueId ? "replaceState" : "pushState";
      window.history[method]({ slug: project.slug, issueId: normalizedIssueId, fromBoard: openedFromBoard }, "", nextUrl);
    }
    if (created) {
      detailRequest++;
      state.issueDetail = created;
      state.detailStatus = "ready";
      render();
    } else {
      refreshIssueDetail(normalizedIssueId);
    }
    if (window.matchMedia("(max-width: 1023px)").matches) {
      root.querySelector('[data-action="back-to-request-list"]')?.focus({ preventScroll: true });
    }
  }

  function closeIssueDetailAndHistory({ useBrowserBack = false } = {}) {
    if (useBrowserBack && window.history.state?.fromBoard) {
      window.history.back();
      return;
    }
    detailRequest++;
    detailController?.abort();
    state.issueDetail = null;
    state.selectedIssueId = null;
    state.isIssueDetailOpen = false;
    state.isNewIssueOpen = false;
    const nextUrl = boardUrl(state.selectedProjectSlug);
    if (window.location.pathname === nextUrl) {
      render();
      return;
    }
    window.history.replaceState({ slug: state.selectedProjectSlug }, "", nextUrl);
    render();
  }

  function setProjectSlugAndHistory(slug) {
    setStatus("");
    state.view = "issues";
    if (slug !== state.selectedProjectSlug) {
      state.issues = [];
      state.hasRequests = false;
      state.requestsStatus = "idle";
    }
    state.fieldError = "";
    state.selectedProjectSlug = slug;
    state.selectedIssueId = null;
    state.isIssueDetailOpen = false;
    state.loadedCommentsIssueId = null;
    state.comments = [];
    state.isNewIssueOpen = false;
    collapseMobileProjectPicker();
    const url = boardUrl(slug);
    if (window.location.pathname !== url) {
      window.history.pushState({ slug }, "", url);
    }
    refreshIssues().catch(() => {
      setStatus("Requests could not be loaded.", true);
      render();
    });
  }

  function navigateProjectAndHistory(ownerHandle, slug) {
    const targetOwnerHandle = normalizeHandle(ownerHandle || state.ownerHandle);
    if (!targetOwnerHandle || targetOwnerHandle === normalizeHandle(state.ownerHandle)) {
      setProjectSlugAndHistory(slug);
      return;
    }
    state.view = "issues";
    state.selectedProjectSlug = slug;
    state.selectedIssueId = null;
    state.isIssueDetailOpen = false;
    state.loadedCommentsIssueId = null;
    state.comments = [];
    state.isNewIssueOpen = false;
    collapseMobileProjectPicker();
    const url = projectBoardUrl(targetOwnerHandle, slug);
    if (window.location.pathname !== url) {
      window.history.pushState({ ownerHandle: targetOwnerHandle, slug }, "", url);
    }
    applyRouteToState();
    render();
    runRouteLoads().catch(() => {
      setStatus("Workspace could not be loaded.", true);
      render();
    });
  }

  function setSettingsSectionAndHistory(section, replaceHistory = false) {
    setStatus("");
    const normalizedSection = SETTINGS_SECTIONS.has(section) ? section : "general";
    state.view = settingsSectionToView(normalizedSection);
    state.isProfileMenuOpen = false;
    const nextUrl = settingsUrl(normalizedSection);
    if (window.location.pathname !== nextUrl) {
      window.history[replaceHistory ? "replaceState" : "pushState"]({ view: state.view }, "", nextUrl);
    }
    render();
    if (state.view === "settingsGeneral") {
      state.archivedProjectsFeedback = "";
      refreshArchivedProjects();
    }
    if (state.view === "settingsApi" || state.view === "settingsConnectAgent") {
      refreshApiTokens().catch(() => {
        state.apiTokenFeedback = "API tokens could not be loaded.";
        state.apiTokenFeedbackTone = "error";
        render();
      });
    }
    if (state.view === "settingsConnectAgent") {
      refreshAgentPromptProjects().catch(() => {
        state.agentPromptProjects = [];
        state.agentPromptProjectSlug = "";
        state.isAgentPromptProjectsLoading = false;
        render();
      });
    }
  }

  function setMessagesThreadAndHistory(threadId, replaceHistory = false) {
    const targetHandle = getHandleFromThreadId(threadId);
    const fromMessages = Boolean(threadId && state.view === "messages" && !parseRoute().selectedMessageHandle);
    if (fromMessages) rememberList("messages", { handle: targetHandle });
    pendingListRestore = threadId ? null : window.history.state?.list;
    state.view = "messages";
    state.selectedMessageThreadId = threadId;
    const nextUrl = messagesUrl(targetHandle);
    if (window.location.pathname !== nextUrl) {
      window.history[replaceHistory ? "replaceState" : "pushState"]({ view: "messages", selectedMessageHandle: targetHandle, fromMessages }, "", nextUrl);
    }
    render();
    if (state.isAuthenticated) {
      refreshMessages().catch(() => {
        setStatus("Messages could not be loaded.", true);
        render();
      });
    }
    refreshMessageSidebarProjects();
  }

  function openProjectFormForHandle(handle) {
    const ownerHandle = normalizeHandle(handle || state.ownerHandle || state.currentUserHandle);
    if (!ownerHandle) {
      return;
    }
    const targetUrl = `/${ownerHandle}/projects/new/`;
    if (ownerHandle !== normalizeHandle(state.ownerHandle)) {
      window.location.assign(targetUrl);
      return;
    }
    if (getComputed().isAtProjectLimit) {
      state.isUpgradePlanOpen = true;
      render();
      return;
    }
    state.selectedProjectSlug = "";
    state.projectNameDraft = "";
    state.projectTaglineDraft = "";
    state.projectUrlDraft = "";
    state.projectDraftProjectId = null;
    state.newProjectFeedback = "";
    state.fieldError = "";
    state.view = "newProject";
    if (window.location.pathname !== targetUrl) {
      window.history.pushState({ slug: "projects", isProjectForm: true }, "", targetUrl);
    }
    render();
    root.querySelector('[data-bind="projectNameDraft"]')?.focus();
  }

  function openMessagesForContactHandle(handle) {
    const ownerHandle = normalizeHandle(handle);
    if (!ownerHandle) {
      return;
    }
    setMessagesThreadAndHistory(messageThreadIdFromHandle(ownerHandle));
  }

  async function handleIssuePatch(payload) {
    const selectedIssue = getComputed().selectedIssue;
    if (!state.isAuthenticated) {
      setStatus("Authentication required for this action.", true);
      render();
      return null;
    }
    if (!selectedIssue?.id) {
      return null;
    }
    const field = document.activeElement?.dataset?.patchIssue ? document.activeElement.dataset.field : "";
    const current = () => state.isIssueDetailOpen && state.selectedIssueId === selectedIssue.id;
    state.isIssueUpdating = true;
    render();
    try {
      const response = await fetch(`/api/issues/${selectedIssue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify(payload),
      });
      const responsePayload = await jsonOrEmpty(response);
      if (!response.ok) {
        if (current()) setStatus(detailFromPayload(responsePayload, "Issue update failed."), true);
        return null;
      }
      const updated = responsePayload;
      if (current()) state.issueDetail = updated;
      // A status, priority or title edit may move a row out of the active filter.
      if (state.view === "issues" && state.projects.some((project) => project.id === updated.project_id)) {
        refreshIssues({ cursors: state.pageCursors });
      }
      if (Object.prototype.hasOwnProperty.call(payload, "status")) {
        refreshProjects().catch(() => {});
      }
      if (current()) setStatus("Issue updated.");
      return updated;
    } catch {
      if (current()) setStatus("Could not confirm the update. Reload the request to check.", true);
      return null;
    } finally {
      state.isIssueUpdating = false;
      render();
      if (field && current() && document.activeElement === document.body) {
        root.querySelector(`[data-patch-issue][data-field="${field}"]`)?.focus({ preventScroll: true });
      }
    }
  }

  async function loadVote(issueId, toggle = false) {
    const request = ++voteRequest;
    const current = () => request === voteRequest && state.loadedCommentsIssueId === issueId;
    const url = `/api/issues/${issueId}/upvote`;
    try {
      const response = toggle
        ? await fetch(`${url}/toggle`, { method: "POST", headers: privateWriteHeaders() })
        : await fetch(url, { headers: actorHeaders(), cache: "no-store" });
      const data = await jsonOrEmpty(response);
      if (!current()) return;
      if (!response.ok || data.issue_id !== issueId) throw new Error();
      state.vote = data;
      if (state.issueDetail?.id === issueId) state.issueDetail.upvotes_count = data.upvotes_count;
      const row = state.issues.find((item) => item.id === issueId);
      if (row) row.upvotes_count = data.upvotes_count;
      if (toggle && state.requestSort === "votes") refreshIssues({ cursors: state.pageCursors });
      if (toggle) setStatus(data.upvoted ? "Upvoted." : "Upvote removed.");
    } catch {
      if (current()) {
        state.vote = { failed: true };
        if (toggle) setStatus("Vote unconfirmed. Check its status before trying again.", true);
      }
    } finally {
      if (current()) render();
    }
  }

  async function handleUpvote() {
    if (!state.isAuthenticated) {
      openAuth("signIn");
      return;
    }
    const issueId = state.selectedIssueId;
    if (!issueId || state.isIssueUpdating || !state.vote) return;
    const refocus = document.activeElement?.dataset?.action === "upvote";
    const toggle = !state.vote.failed;
    state.isIssueUpdating = true;
    setStatus(toggle ? "Updating vote…" : "Checking vote…");
    render();
    try {
      await loadVote(issueId, toggle);
      if (!toggle && state.selectedIssueId === issueId) setStatus(state.vote?.failed ? "Could not load your vote." : "");
    } finally {
      state.isIssueUpdating = false;
      render();
      if (refocus && state.selectedIssueId === issueId && document.activeElement === document.body) {
        root.querySelector('[data-action="upvote"]')?.focus({ preventScroll: true });
      }
    }
  }

  async function sendDraft(draft, url, fields, successText) {
    const body = draft.body.trim();
    if (draft.sending || !body) return null;
    draft.sending = true;
    draft.feedback = "Sending...";
    draft.tone = "";
    render();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: privateWriteHeaders(),
        body: JSON.stringify({ ...fields, body }),
      });
      const data = await jsonOrEmpty(response);
      if (!response.ok) {
        draft.feedback = detailFromPayload(data, "Could not send. Check the conversation before trying again.");
        draft.tone = "error";
        return null;
      }
      if (!data.id) throw new Error();
      draft.body = "";
      draft.senderName = "";
      draft.senderEmail = "";
      draft.feedback = successText;
      draft.tone = "success";
      return data;
    } catch {
      draft.feedback = "Delivery unconfirmed. Check before sending again.";
      draft.tone = "error";
      return null;
    } finally {
      draft.sending = false;
      render();
    }
  }

  async function handlePostComment(key) {
    const issueId = getComputed().selectedIssue?.id;
    if (!state.isAuthenticated || state.view !== "issues" || !state.isIssueDetailOpen || !issueId) return;
    const draft = draftFor("comment", issueId);
    if (draft.key !== key) return;
    const comment = await sendDraft(draft, `/api/issues/${issueId}/comments`, {}, "Comment posted.");
    if (!comment || drafts.get(key) !== draft) return;
    if (state.issueDetail?.id === issueId) {
      state.issueDetail.comments_count = Number(state.issueDetail.comments_count || 0) + 1;
    }
    if (state.loadedCommentsIssueId === issueId) {
      if (!state.comments.some((item) => item.id === comment.id)) state.comments.push(comment);
      render();
      await refreshComments(issueId);
    }
  }

  async function handleSaveCommentEdit(commentId) {
    const selectedIssue = getComputed().selectedIssue;
    if (!state.isAuthenticated) {
      state.commentEditFeedback = "Please log in to edit this comment.";
      render();
      return;
    }
    if (!selectedIssue || state.editingCommentId !== commentId || state.isCommentEditSubmitting) return;
    const body = state.commentEditDraft.trim();
    if (!body) {
      state.commentEditFeedback = "Comment body is required.";
      render();
      return;
    }
    state.isCommentEditSubmitting = true;
    state.commentEditFeedback = "";
    render();
    try {
      const response = await fetch(`/api/issues/${selectedIssue.id}/comments/${commentId}`, {
        method: "PATCH",
        headers: privateWriteHeaders(),
        body: JSON.stringify({ body }),
      });
      const responsePayload = await jsonOrEmpty(response);
      if (state.loadedCommentsIssueId !== selectedIssue.id || state.editingCommentId !== commentId) return;
      if (!response.ok) {
        state.commentEditFeedback = detailFromPayload(responsePayload, "Comment could not be updated.");
        return;
      }
      state.comments = state.comments.map((item) => (item.id === responsePayload.id ? responsePayload : item));
      state.editingCommentId = null;
      state.commentEditDraft = "";
      state.commentEditFeedback = "";
      setStatus("Comment updated.");
    } finally {
      state.isCommentEditSubmitting = false;
      render();
    }
  }

  async function handleSubmitContact(key) {
    const draft = contactDraft();
    const owner = normalizeHandle(state.ownerHandle);
    if (!state.isContactOpen || !owner || draft.key !== key || draft.sending) return;
    const fields = {};
    if (state.selectedProjectSlug) fields.project_slug = state.selectedProjectSlug;
    if (!state.isAuthenticated) {
      fields.sender_name = draft.senderName.trim();
      fields.sender_email = draft.senderEmail.trim();
    }
    if (!draft.body.trim() || (!state.isAuthenticated && (!fields.sender_name || !fields.sender_email))) {
      draft.feedback = !draft.body.trim() ? "Message body is required." : "Name and email are required.";
      draft.tone = "error";
      render();
      return;
    }
    const result = await sendDraft(draft, `/api/owners/${encodeURIComponent(owner)}/messages`, fields, "Message sent.");
    if (result && state.isContactOpen && contactDraft() === draft) {
      state.isContactOpen = false;
      draft.feedback = "";
      render();
    }
  }

  async function handleSendDirectMessage(key) {
    const computed = getComputed();
    const handle = normalizeHandle(computed.selectedMessageHandle);
    if (state.view !== "messages" || !computed.canSendDirectMessage || !isValidHandle(handle)) return;
    const draft = draftFor("message", state.selectedMessageThreadId);
    if (draft.key !== key || state.selectedMessageThreadId !== messageThreadIdFromHandle(handle)) return;
    const actor = state.currentUserId;
    const message = await sendDraft(draft, `/api/owners/${encodeURIComponent(handle)}/messages`, {}, "Message sent.");
    if (!message || actor !== state.currentUserId || drafts.get(key) !== draft) return;
    if (!state.messages.some((item) => item.id === message.id)) state.messages.unshift(message);
    render();
    if (state.isMessagesLoading) await refreshMessages();
  }

  async function handleSubmitNewIssue() {
    if (state.isNewIssueSubmitting || !state.isNewIssueOpen) return;
    if (!state.isAuthenticated) {
      state.newIssueFeedback = "Please log in to create a request.";
      render();
      return;
    }
    const project = state.projects.find((item) => state.selectedProjectSlug
      ? item.slug === state.selectedProjectSlug
      : String(item.id) === state.newIssueProjectId);
    if (!project) {
      showFieldError("newIssueProjectId", "Choose a project.");
      return;
    }
    const title = state.newIssueTitle.trim();
    if (!title) {
      showFieldError("newIssueTitle", "Enter a title.");
      return;
    }
    state.fieldError = "";
    state.isNewIssueSubmitting = true;
    state.newIssueFeedback = "Creating...";
    render();
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(project.owner_handle)}/${encodeURIComponent(project.slug)}/issues`, {
        method: "POST",
        headers: privateWriteHeaders(),
        body: JSON.stringify({
          issue_type: state.newIssueType,
          title,
          description: state.newIssueDescription.trim(),
          priority: Number(state.newIssuePriority),
        }),
      });
      const data = await jsonOrEmpty(response);
      if (!state.isNewIssueOpen || state.view !== "issues" || project.owner_handle !== state.ownerHandle) return;
      if (!response.ok) {
        state.newIssueFeedback = detailFromPayload(data, "Request creation failed.");
        return;
      }
      state.newIssueTitle = "";
      state.newIssueDescription = "";
      state.newIssueType = "feature";
      state.newIssuePriority = "2";
      state.isNewIssueOpen = false;
      state.newIssueFeedback = "";
      state.typeFilter = "";
      state.statusFilter = "active";
      state.priorityFilter = "";
      state.searchQuery = "";
      await Promise.all([refreshIssues(), refreshProjects()]);
      if (state.view !== "issues" || state.isIssueDetailOpen || state.isNewIssueOpen) return;
      const list = root.querySelector('[data-list="requests"]');
      if (list) list.scrollTop = 0;
      openIssueDetailAndHistory(data.id, data);
      setStatus("Request created.");
    } catch {
      state.newIssueFeedback = "Creation unconfirmed. Check the board before trying again.";
    } finally {
      state.isNewIssueSubmitting = false;
      render();
    }
  }

  async function handleUpgradePlan() {
    state.upgradePlanFeedback = "";
    state.isUpgradePlanSubmitting = true;
    render();
    try {
      await ensureCsrfCookie();
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({ plan_id: PROJECT_UPGRADE_PLAN.id }),
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        state.upgradePlanFeedback = detailFromPayload(payload, "Could not create checkout session.");
        return;
      }
      const checkoutUrl = typeof payload.checkout_url === "string" ? payload.checkout_url : "";
      if (!checkoutUrl) {
        state.upgradePlanFeedback = "Checkout URL is unavailable.";
        return;
      }
      window.location.assign(checkoutUrl);
    } catch {
      state.upgradePlanFeedback = "Checkout request failed. Please try again.";
    } finally {
      state.isUpgradePlanSubmitting = false;
      render();
    }
  }

  async function changeToken(action, id) {
    if (!tokenContext || !state.tokenStatusReady || state.isApiTokensLoading || state.isAgentRefreshSubmitting) return;
    const token = state.apiTokens.find((item) => item.id === Number(id));
    const revoke = action === "revoke";
    if (action === "connect" ? state.apiTokens.length : !token) return;
    if (!revoke && state.view !== "settingsConnectAgent") return;
    const access = state.tokenWriteAccess ? "read and write" : "read-only";
    if (token) {
      const message = revoke
        ? `Revoke ${token.name} (${token.token_prefix}…)? Integrations using it will stop working.`
        : `Replace ${token.token_prefix}… with a ${access} token? The old token will stop working immediately.`;
      if (!window.confirm(message)) return;
    }
    const request = ++tokenRequest;
    state.isAgentRefreshSubmitting = true;
    state.latestCreatedTokenValue = "";
    state.apiTokenFeedback = "";
    render();
    try {
      const url = revoke
        ? `/api/auth/tokens/${token.id}?expected_prefix=${encodeURIComponent(token.token_prefix)}`
        : `/api/auth/agent-token/${action}`;
      const response = await fetch(url, {
        method: revoke ? "DELETE" : "POST",
        headers: privateWriteHeaders(),
        body: revoke ? undefined : JSON.stringify({ can_write: state.tokenWriteAccess, expected_prefix: token?.token_prefix }),
      });
      const data = revoke && response.ok ? null : await jsonOrEmpty(response);
      if (request !== tokenRequest) return;
      if (!response.ok) {
        state.tokenStatusReady = false;
        state.apiTokenFeedback = detailFromPayload(data, "Could not update the token. Reload its status.");
        state.apiTokenFeedbackTone = "error";
        return;
      }
      if (revoke) {
        state.apiTokens = state.apiTokens.filter((item) => item.id !== token.id);
        state.tokenWriteAccess = false;
        state.apiTokenFeedback = "Token revoked.";
        state.apiTokenFeedbackTone = "success";
      } else {
        if (!data.token || !data.id) throw new Error();
        state.apiTokens = [tokenMetadata(data)];
        state.tokenWriteAccess = Boolean(data.can_write);
        state.latestCreatedTokenValue = data.token;
      }
    } catch {
      if (request !== tokenRequest) return;
      state.tokenStatusReady = false;
      state.apiTokenFeedback = "Change unconfirmed. Reload token status before trying again.";
      state.apiTokenFeedbackTone = "error";
    } finally {
      if (request === tokenRequest) {
        state.isAgentRefreshSubmitting = false;
        render();
      }
    }
  }

  async function copyValueAndNotify(value, successText) {
    const copied = await copyToClipboard(value);
    if (!copied) {
      state.apiTokenFeedback = "Copy failed. Please copy manually.";
      state.apiTokenFeedbackTone = "error";
      render();
      return;
    }
    state.apiTokenFeedback = successText;
    state.apiTokenFeedbackTone = "success";
    render();
  }

  async function handleSubmitNewProject() {
    if (state.isNewProjectSubmitting) return;
    const computed = getComputed();
    if (!state.isAuthenticated) {
      openAuth("signIn");
      return;
    }
    if (!computed.isOwnerViewer) {
      state.newProjectFeedback = "Only the owner can create projects.";
      render();
      return;
    }
    const name = state.projectNameDraft.trim();
    if (!name) {
      showFieldError("projectNameDraft", "Enter a project name.");
      return;
    }
    state.fieldError = "";
    state.isNewProjectSubmitting = true;
    state.newProjectFeedback = "Creating...";
    render();
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({ name, tagline: state.projectTaglineDraft.trim(), url: state.projectUrlDraft.trim() }),
      });
      const data = await jsonOrEmpty(response);
      if (!response.ok) {
        state.newProjectFeedback = detailFromPayload(data, "Project creation failed.");
        return;
      }
      state.projectNameDraft = "";
      state.projectTaglineDraft = "";
      state.projectUrlDraft = "";
      state.newProjectFeedback = "Project created.";
      state.projects = [...state.projects, data];
      state.selectedProjectSlug = data.slug;
      const nextUrl = boardUrl(data.slug);
      if (window.location.pathname !== nextUrl) {
        window.history.pushState({ slug: data.slug }, "", nextUrl);
      }
      state.view = "issues";
      clearProjectContent();
      state.hasRequests = false;
      state.requestsStatus = "ready";
      state.projectsStatus = "ready";
      state.boardCopyStatus = "";
      state.statusFilter = "active";
      state.searchQuery = state.priorityFilter = state.typeFilter = "";
    } catch {
      state.newProjectFeedback = "Creation unconfirmed. Check your projects before trying again.";
    } finally {
      state.isNewProjectSubmitting = false;
      render();
      if (state.view === "issues" && document.activeElement === document.body) {
        root.querySelector('[data-action="copy-board-link"]')?.focus();
      }
    }
  }

  async function handleSaveProjectSettings() {
    const computed = getComputed();
    const project = computed.selectedProject;
    if (!project) {
      setStatus("Select a project first.", true);
      render();
      return;
    }
    if (!computed.isOwnerViewer) {
      setStatus("Only the project owner can update settings.", true);
      render();
      return;
    }
    state.isProjectSaving = true;
    state.projectFeedback = "Saving...";
    state.projectFeedbackTone = "";
    render();
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({
          name: state.projectNameDraft,
          tagline: state.projectTaglineDraft,
          url: state.projectUrlDraft,
        }),
      });
      const data = await jsonOrEmpty(response);
      if (!response.ok) {
        state.projectFeedback = detailFromPayload(data, "Project update failed.");
        state.projectFeedbackTone = "error";
        return;
      }
      const previousSlug = project.slug;
      state.projects = state.projects.map((item) => (item.id === data.id ? data : item));
      if (previousSlug !== data.slug) {
        state.selectedProjectSlug = data.slug;
        const nextUrl = state.view === "projectSettings"
          ? projectSettingsUrl(state.ownerHandle, data.slug, window.location.hash.slice(1))
          : boardUrl(data.slug);
        if (window.location.pathname !== nextUrl) {
          window.history.replaceState({ slug: data.slug }, "", nextUrl);
        }
      }
      state.projectFeedback = "Project updated.";
      state.projectFeedbackTone = "success";
      setStatus("Project updated.");
    } finally {
      state.isProjectSaving = false;
      render();
    }
  }

  async function handleDeleteProject() {
    const computed = getComputed();
    const project = computed.selectedProject;
    if (!project || !computed.isOwnerViewer || state.deleteSlugConfirm.trim() !== project.slug) {
      return;
    }
    state.isProjectDeleting = true;
    render();
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
        headers: { "X-CSRFToken": csrfTokenFromCookie() },
      });
      if (!response.ok) {
        setStatus("Project delete failed.", true);
        return;
      }
      const deletedSlug = project.slug;
      state.projects = state.projects.filter((item) => item.id !== project.id);
      if (state.selectedProjectSlug === deletedSlug) {
        state.selectedProjectSlug = "";
        const url = boardUrl("");
        if (window.location.pathname !== url) {
          window.history.replaceState({ slug: "" }, "", url);
        }
      }
      state.deleteSlugConfirm = "";
      state.isDeleteModalOpen = false;
      state.view = "issues";
      setStatus("Project deleted.");
    } finally {
      state.isProjectDeleting = false;
      render();
    }
  }

  async function handleProjectArchive(project, archived) {
    if (!project || !state.isAuthenticated || state.projectArchivePendingId !== null) {
      return;
    }
    if (archived && !getComputed().isOwnerViewer) {
      return;
    }
    state.projectArchivePendingId = project.id;
    state.projectFeedback = "";
    state.archivedProjectsFeedback = "";
    render();
    try {
      const response = await fetch(`/api/projects/${project.id}/${archived ? "archive" : "restore"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({ expected_revision: project.revision }),
      });
      const data = await jsonOrEmpty(response);
      if (!response.ok) {
        if (response.status === 409) {
          if (archived) await refreshProjects();
          else await refreshArchivedProjects();
        }
        throw new Error(detailFromPayload(data, `Project ${archived ? "archive" : "restore"} failed.`));
      }
      for (const key of ["projects", "interactedProjects", "messageSidebarProjects", "agentPromptProjects"]) {
        state[key] = state[key].filter((item) => item.id !== project.id);
      }
      if (archived) {
        clearProjectContent();
        state.isDeleteModalOpen = false;
        state.selectedProjectSlug = "";
        state.ownerHandle = state.currentUserHandle;
        state.view = "issues";
        state.isRouteNotFound = false;
        window.history.replaceState({ slug: "" }, "", boardUrl(""));
        await runRouteLoads();
        setStatus("Project archived.");
      } else {
        state.archivedProjects = state.archivedProjects.filter((item) => item.id !== project.id);
        state.archivedProjectsFeedback = `${project.name} restored.`;
        state.archivedProjectsFeedbackTone = "success";
        await refreshAgentPromptProjects();
        if (!state.ownerHandle || normalizeHandle(state.ownerHandle) === normalizeHandle(state.currentUserHandle)) {
          state.projects = [...state.agentPromptProjects];
        }
      }
    } catch (error) {
      const message = error.message || "Project update failed. Please try again.";
      if (archived) {
        state.projectFeedback = message;
        state.projectFeedbackTone = "error";
      } else {
        state.archivedProjectsFeedback = message;
        state.archivedProjectsFeedbackTone = "error";
      }
    } finally {
      state.projectArchivePendingId = null;
      render();
      if (!archived) {
        document.getElementById("archive-feedback")?.focus({ preventScroll: true });
      } else {
        root.querySelector('[data-action="archive-project"]')?.focus({ preventScroll: true });
      }
    }
  }

  async function handleSaveProjectSpec() {
    const project = getComputed().selectedProject;
    if (!project || !getComputed().isOwnerViewer) {
      return;
    }
    state.isProjectSpecSaving = true;
    state.projectSpecFeedback = "";
    state.projectSpecFeedbackTone = "";
    render();
    try {
      const response = await fetch(`/api/projects/${project.id}/spec`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({
          content: state.projectSpecDraft,
          auto_decline_enabled: Boolean(state.projectSpecAutoDecline),
          expected_revision: Number(state.projectSpec?.revision || 0),
        }),
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        state.projectSpecFeedback = detailFromPayload(payload, "Product scope could not be published.");
        state.projectSpecFeedbackTone = "error";
        return;
      }
      state.projectSpec = payload;
      state.projectSpecDraft = String(payload.content || "");
      state.projectSpecAutoDecline = Boolean(payload.auto_decline_enabled);
      state.projectSpecFeedback = `Revision ${payload.revision} published.`;
      state.projectSpecFeedbackTone = "success";
      state.projects = state.projects.map((item) => item.id === project.id ? { ...item, has_spec: true, spec_revision: payload.revision } : item);
    } catch {
      state.projectSpecFeedback = "Product scope could not be published.";
      state.projectSpecFeedbackTone = "error";
    } finally {
      state.isProjectSpecSaving = false;
      render();
    }
  }

  async function handleDeleteProjectSpec() {
    const project = getComputed().selectedProject;
    if (!project || !state.projectSpec || !getComputed().isOwnerViewer) {
      return;
    }
    if (!window.confirm("Delete the public Product scope? Auto-decline will be disabled and pending proposals will be invalidated.")) {
      return;
    }
    state.isProjectSpecDeleting = true;
    render();
    try {
      const response = await fetch(`/api/projects/${project.id}/spec`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({ confirm_project_id: project.id, expected_revision: state.projectSpec.revision }),
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        state.projectSpecFeedback = detailFromPayload(payload, "Product scope could not be deleted.");
        state.projectSpecFeedbackTone = "error";
        return;
      }
      state.projectSpec = null;
      state.projectSpecDraft = PROJECT_SPEC_TEMPLATE;
      state.projectSpecAutoDecline = false;
      state.specProposals = [];
      state.projectSpecFeedback = "Product scope deleted.";
      state.projectSpecFeedbackTone = "success";
      state.projects = state.projects.map((item) => item.id === project.id ? { ...item, has_spec: false, spec_revision: 0 } : item);
    } catch {
      state.projectSpecFeedback = "Product scope could not be deleted.";
      state.projectSpecFeedbackTone = "error";
    } finally {
      state.isProjectSpecDeleting = false;
      render();
    }
  }

  async function handleRetryScopeAssessment() {
    const issue = getComputed().selectedIssue;
    if (!issue || !getComputed().isOwnerViewer) {
      return;
    }
    state.isScopeAssessmentActionRunning = true;
    render();
    try {
      const response = await fetch(`/api/issues/${issue.id}/scope-assessment/retry`, {
        method: "POST",
        headers: { "X-CSRFToken": csrfTokenFromCookie() },
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        setStatus(detailFromPayload(payload, "Scope assessment could not be retried."), true);
        return;
      }
      if (state.selectedIssueId !== issue.id) return;
      state.scopeAssessment = payload;
      await Promise.all([refreshIssues({ cursors: state.pageCursors }), refreshIssueDetail(issue.id)]);
    } catch {
      setStatus("Scope assessment could not be retried.", true);
    } finally {
      state.isScopeAssessmentActionRunning = false;
      render();
    }
  }

  async function handleProposeSpecUpdate() {
    const issue = getComputed().selectedIssue;
    if (!issue || !getComputed().isOwnerViewer) {
      return;
    }
    state.isScopeAssessmentActionRunning = true;
    render();
    try {
      const response = await fetch(`/api/issues/${issue.id}/spec-change-proposals`, {
        method: "POST",
        headers: { "X-CSRFToken": csrfTokenFromCookie() },
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        setStatus(detailFromPayload(payload, "Scope proposal could not be generated."), true);
        return;
      }
      state.specProposals = [payload, ...state.specProposals.filter((item) => item.id !== payload.id)];
      setStatus("Private scope proposal generated.");
    } catch {
      setStatus("Scope proposal could not be generated.", true);
    } finally {
      state.isScopeAssessmentActionRunning = false;
      render();
    }
  }

  async function handleResolveSpecProposal(proposalId, decision) {
    const proposal = state.specProposals.find((item) => item.id === Number(proposalId));
    if (!proposal || !state.projectSpec || !getComputed().isOwnerViewer) {
      return;
    }
    state.isScopeAssessmentActionRunning = true;
    render();
    try {
      const response = await fetch(`/api/spec-change-proposals/${proposal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({ decision, expected_revision: state.projectSpec.revision }),
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        setStatus(detailFromPayload(payload, "Scope proposal could not be resolved."), true);
        return;
      }
      state.specProposals = state.specProposals.filter((item) => item.id !== proposal.id);
      if (decision === "accept") {
        await refreshProjectSpec();
        setStatus("Scope update published from this request.");
      } else {
        setStatus("Scope proposal rejected privately.");
      }
    } catch {
      setStatus("Scope proposal could not be resolved.", true);
    } finally {
      state.isScopeAssessmentActionRunning = false;
      render();
    }
  }

  async function selectPlan(planId) {
    if (!state.isAuthenticated) {
      state.planAfterAuth = planId === "pro_30" ? planId : "";
      state.isPricingOpen = false;
      openAuth("signUp");
      return;
    }
    if (planId === "free") {
      window.location.assign(currentUserWorkspaceUrl());
      return;
    }
    state.pricingFeedback = "";
    state.isPricingSubmitting = true;
    render();
    try {
      await ensureCsrfCookie();
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfTokenFromCookie() },
        body: JSON.stringify({ plan_id: planId }),
      });
      const payload = await jsonOrEmpty(response);
      if (!response.ok) {
        state.pricingFeedback = detailFromPayload(payload, "Plan selection failed.");
        return;
      }
      if (payload.checkout_url) {
        window.location.assign(payload.checkout_url);
        return;
      }
      if (state.isAuthenticated && state.currentUserHandle) {
        window.location.assign(`/${state.currentUserHandle}/`);
        return;
      }
      openAuth("signUp");
    } catch {
      state.pricingFeedback = "Plan selection failed. Please try again.";
    } finally {
      state.isPricingSubmitting = false;
      render();
    }
  }

  function handleInput(event) {
    const target = event.target;
    const bind = target?.dataset?.bind;
    if (target?.dataset?.draft) {
      const draft = drafts.get(target.dataset.draft);
      if (!draft || draft.sending) return;
      const field = target.dataset.field || "body";
      if (!["body", "senderName", "senderEmail"].includes(field)) return;
      draft[field] = target.value;
      draft.feedback = "";
      draft.tone = "";
      const composer = target.closest?.(".reply-composer, dialog");
      const send = composer?.querySelector('[data-action="post-comment"], [data-action="send-direct-message"]');
      if (send) send.disabled = !draft.body.trim();
      composer?.querySelector("[data-draft-feedback]")?.remove();
      return;
    }
    if (!bind || !(bind in state)) {
      return;
    }
    if (event.type === "change" && target.value === state[bind] && target.type !== "checkbox") return;
    state[bind] = target.type === "checkbox" ? target.checked : target.value;
    if (bind === "commentEditDraft") {
      const save = root.querySelector('[data-action="save-comment-edit"]');
      if (save) save.disabled = !target.value.trim();
      return;
    }
    if (bind === "searchQuery") {
      cancelIssueSearch();
      if (event.isComposing) return;
      searchTimer = window.setTimeout(() => {
        if (state.isIssueDetailOpen) closeIssueDetailAndHistory();
        refreshIssues();
      }, 250);
      return;
    }
    if (state.fieldError === bind && String(target.value).trim()) {
      state.fieldError = "";
      if (bind === "projectNameDraft") state.newProjectFeedback = "";
      else if (bind === "issueTitleDraft") state.issueEditFeedback = "";
      else state.newIssueFeedback = "";
      target.removeAttribute?.("aria-invalid");
      target.removeAttribute?.("aria-describedby");
      root.querySelector(`#${bind}-error`)?.remove?.();
    }
    if (["newIssueTitle", "newIssueDescription", "newIssueProjectId", "newIssueType", "newIssuePriority",
         "projectNameDraft", "projectUrlDraft", "projectTaglineDraft", "issueTitleDraft", "issueDescriptionDraft"].includes(bind)) return;
    if (["signInIdentity", "signUpEmail", "signUpHandle"].includes(bind)) {
      state.authFeedback = "";
      target.form?.querySelector('[role="status"]')?.remove();
      return;
    }
    if (["typeFilter", "statusFilter", "priorityFilter", "requestSort"].includes(bind)) {
      if (state.isIssueDetailOpen) closeIssueDetailAndHistory();
      refreshIssues();
      return;
    }
    render();
  }

  root.addEventListener("input", handleInput);
  root.addEventListener("change", (event) => {
    const actionTarget = event.target.closest("[data-patch-issue]");
    if (actionTarget) {
      const field = actionTarget.dataset.field;
      const value = field === "priority" ? Number(actionTarget.value) : actionTarget.value;
      if (field === "status" && value === "declined") {
        const publicReason = window.prompt("Give a short public reason for declining this request:", "");
        if (!publicReason?.trim()) {
          render();
          return;
        }
        handleIssuePatch({ status: value, public_reason: publicReason.trim() });
      } else {
        handleIssuePatch({ [field]: value });
      }
      return;
    }
    handleInput(event);
  });

  root.addEventListener("submit", (event) => {
    const form = event.target.closest("form[data-form]");
    if (!form) {
      return;
    }
    event.preventDefault();
    if (form.dataset.form === "new-project") {
      handleSubmitNewProject();
    } else if (form.dataset.form === "new-request") {
      handleSubmitNewIssue();
    } else if (form.dataset.form === "edit-request") {
      if (!state.isIssueUpdating) handleAction("save-issue-edit");
    } else if (form.dataset.form === "sign-in") {
      sendAuthLink();
    } else if (form.dataset.form === "sign-up") {
      sendAuthLink(true);
    }
  });

  root.addEventListener("click", (event) => {
    const actionElement = event.target.closest("[data-action]");
    if (!actionElement) {
      return;
    }
    const action = actionElement.dataset.action;
    if (actionElement.matches("a[href]") && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      return;
    }
    if (action !== "modal-backdrop") {
      event.preventDefault();
    } else if (event.target !== actionElement) {
      return;
    }
    handleAction(action, actionElement);
  });

  root.addEventListener("cancel", (event) => {
    if (!event.target.matches("dialog[data-modal]")) return;
    event.preventDefault();
    closeModal(event.target.dataset.modal);
  }, true);

  root.addEventListener("keydown", (event) => {
    const dialog = event.target.closest("dialog");
    if (dialog && event.key === "Tab") {
      const stops = [...dialog.querySelectorAll("button:enabled, input:enabled, select:enabled, textarea:enabled, a[href], [tabindex]")].filter(
        (element) => element.tabIndex >= 0 && element.getClientRects().length,
      );
      const first = stops[0];
      const last = stops.at(-1);
      if (event.target === (event.shiftKey ? first : last) || event.target === dialog) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
      return;
    }
    if (event.key === "Escape" && state.isProfileMenuOpen && !dialog) {
      state.isProfileMenuOpen = false;
      render();
      root.querySelector('[data-action="toggle-profile"]')?.focus();
      return;
    }
    const disclosure = event.target.closest("details[open][data-panel]");
    if (event.key === "Escape" && disclosure) {
      disclosure.open = false;
      disclosure.querySelector("summary").focus();
      return;
    }
    const embedTab = event.target.closest('[data-action="select-embed-widget-code-tab"]');
    if (embedTab && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const tabs = embedTab.closest('[role="tablist"]').querySelectorAll('[role="tab"]');
      const index = event.key === "Home" ? 0 : event.key === "End" ? 1 : Number(embedTab === tabs[0]);
      tabs[index].click();
      return;
    }
    const tab = event.target.closest('[data-action="select-project-settings-tab"]');
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End", " "].includes(event.key)) {
      return;
    }
    event.preventDefault();
    if (event.key === " ") {
      selectProjectSettingsTab(tab.dataset.tab);
      return;
    }
    const currentIndex = PROJECT_SETTINGS_TABS.findIndex((item) => item.value === tab.dataset.tab);
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? PROJECT_SETTINGS_TABS.length - 1
        : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + PROJECT_SETTINGS_TABS.length) % PROJECT_SETTINGS_TABS.length;
    selectProjectSettingsTab(PROJECT_SETTINGS_TABS[nextIndex].value);
  });

  document.addEventListener("mousedown", (event) => {
    if (!state.isProfileMenuOpen) {
      return;
    }
    if (!event.target.closest("[data-profile-menu]")) {
      state.isProfileMenuOpen = false;
      render();
    }
  });

  async function handleRouteChange() {
    const route = parseRoute();
    if (route.isProjectSettingsRoute && state.view === "projectSettings" &&
        route.ownerHandle === state.ownerHandle && route.projectSlug === state.selectedProjectSlug) {
      const nextTab = projectSettingsTabFromHash();
      if (nextTab !== state.projectSettingsTab) {
        selectProjectSettingsTab(nextTab, { updateHistory: false, focus: false });
      }
      return;
    }
    applyRouteToState();
    render();
    // The current tab still has this exact page when returning from a detail.
    if (pendingListRestore?.kind === "requests" && state.view === "issues" &&
        state.requestsStatus === "ready" && state.loadedPageUrl === requestPageUrl(state.pageCursors.at(-1))) {
      restoreList("requests");
      return;
    }
    try {
      await runRouteLoads();
    } catch {
      setStatus("Workspace could not be loaded.", true);
      render();
    }
  }

  window.addEventListener("popstate", handleRouteChange);
  window.addEventListener("hashchange", () => {
    if (parseRoute().isProjectSettingsRoute) {
      handleRouteChange();
    }
  });

  function handleAction(action, element) {
    const computed = getComputed();
    switch (action) {
      case "open-auth":
        openAuth(element.dataset.mode || "signIn");
        break;
      case "resend-link":
        sendAuthLink();
        break;
      case "close-auth":
        closeAuth();
        break;
      case "modal-backdrop":
        closeModal(element.dataset.modal);
        break;
      case "open-pricing":
        state.selectedPlanId = "free";
        state.pricingFeedback = "";
        state.isPricingOpen = true;
        render();
        break;
      case "close-pricing":
        state.isPricingOpen = false;
        state.pricingFeedback = "";
        render();
        break;
      case "select-plan":
        state.selectedPlanId = element.dataset.plan || "free";
        state.pricingFeedback = "";
        render();
        break;
      case "submit-pricing":
        selectPlan(state.selectedPlanId);
        break;
      case "landing-create-board":
      case "landing-first-board":
        if (state.isAuthenticated && state.currentUserHandle) {
          window.location.assign(action === "landing-first-board" ? `/${state.currentUserHandle}/projects/new/` : `/${state.currentUserHandle}/`);
        } else {
          openAuth("signUp");
        }
        break;
      case "toggle-profile":
        state.isProfileMenuOpen = !state.isProfileMenuOpen;
        render();
        break;
      case "close-profile":
        state.isProfileMenuOpen = false;
        render();
        break;
      case "logout":
        handleLogout();
        break;
      case "profile-new-project":
        state.isProfileMenuOpen = false;
        openProjectFormForHandle(computed.workspaceOwnerHandle);
        break;
      case "open-project-form":
        openProjectFormForHandle(computed.sidebarProjectsOwnerHandle || state.ownerHandle || state.currentUserHandle);
        break;
      case "toggle-project-section":
        state.projectSidebarSectionsOpen[element.dataset.section || "owned"] =
          state.projectSidebarSectionsOpen[element.dataset.section || "owned"] === false;
        render();
        break;
      case "navigate-project":
        navigateProjectAndHistory(element.dataset.owner || state.ownerHandle, element.dataset.slug || "");
        break;
      case "open-project-settings": {
        const nextUrl = projectSettingsUrl(element.dataset.owner || state.ownerHandle, element.dataset.slug || state.selectedProjectSlug, element.dataset.tab);
        if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
          window.history.pushState({ view: "projectSettings" }, "", nextUrl);
        }
        state.isNewIssueOpen = false;
        handleRouteChange();
        break;
      }
      case "select-project-settings-tab":
        selectProjectSettingsTab(element.dataset.tab);
        break;
      case "open-product-spec":
        if (!state.selectedProjectSlug) {
          break;
        }
        state.view = "productSpec";
        state.selectedIssueId = null;
        state.isIssueDetailOpen = false;
        window.history.pushState({ slug: state.selectedProjectSlug, view: "productSpec" }, "", projectSpecUrl());
        render();
        refreshProjectSpec();
        break;
      case "back-to-project-board":
        setProjectSlugAndHistory(state.selectedProjectSlug);
        break;
      case "select-issue":
        openIssueDetailAndHistory(element.dataset.id);
        break;
      case "back-to-request-list":
        closeIssueDetailAndHistory({ useBrowserBack: true });
        break;
      case "open-new-issue":
        if (!state.isAuthenticated) {
          openAuth("signIn");
          return;
        } else {
          closeIssueDetailAndHistory();
          state.newIssueProjectId = state.projects.length === 1 ? String(state.projects[0].id) : "";
          state.newIssueFeedback = "";
          state.fieldError = "";
          state.isNewIssueOpen = true;
        }
        render();
        root.querySelector("#request-project:invalid, #request-title")?.focus();
        break;
      case "close-new-issue":
        state.fieldError = "";
        state.isNewIssueOpen = false;
        state.isIssueDetailOpen = false;
        render();
        root.querySelector('[data-action="open-new-issue"]')?.focus();
        break;
      case "copy-board-link": {
        const path = boardUrl(element.dataset.slug);
        copyToClipboard(new URL(path, window.location.origin).href).then((copied) => {
          if (state.view !== "issues" || !state.projects.some((item) => item.slug === element.dataset.slug)) return;
          state.boardCopyStatus = copied ? "Board link copied." : "Copy the board address above.";
          render();
        });
        break;
      }
      case "next-page":
        if (state.nextCursor && state.requestsStatus !== "loading") {
          refreshIssues({ cursors: [...state.pageCursors, state.nextCursor], moveFocus: true });
        }
        break;
      case "previous-page":
        if (state.pageCursors.length > 1 && state.requestsStatus !== "loading") {
          refreshIssues({ cursors: state.pageCursors.slice(0, -1), moveFocus: true });
        }
        break;
      case "retry-page":
        refreshIssues({ cursors: state.failedPage || state.pageCursors, moveFocus: true });
        break;
      case "retry-detail":
        refreshIssueDetail(state.selectedIssueId);
        break;
      case "retry-board":
        handleRouteChange();
        break;
      case "clear-filters":
      case "reset-filters":
        state.typeFilter = "";
        state.statusFilter = action === "clear-filters" ? "" : "active";
        if (action === "reset-filters") state.requestSort = "recent";
        state.priorityFilter = "";
        state.searchQuery = "";
        closeIssueDetailAndHistory();
        refreshIssues();
        break;
      case "upvote":
        handleUpvote();
        break;
      case "edit-issue":
        if (computed.selectedIssue) {
          state.issueTitleDraft = computed.selectedIssue.title || "";
          state.issueDescriptionDraft = computed.selectedIssue.description || "";
          state.issueEditFeedback = "";
          state.fieldError = "";
          state.isIssueEditOpen = true;
          render();
          root.querySelector("#issueTitleDraft")?.focus();
        }
        break;
      case "cancel-issue-edit":
        state.issueTitleDraft = computed.selectedIssue?.title || "";
        state.issueDescriptionDraft = computed.selectedIssue?.description || "";
        state.issueEditFeedback = "";
        state.isIssueEditOpen = false;
        state.fieldError = "";
        render();
        root.querySelector('[data-action="edit-issue"]')?.focus();
        break;
      case "save-issue-edit":
        if (!state.issueTitleDraft.trim()) {
          showFieldError("issueTitleDraft", "Enter a title.");
          return;
        }
        handleIssuePatch({ title: state.issueTitleDraft.trim(), description: state.issueDescriptionDraft.trim() }).then((updated) => {
          if (!state.isIssueEditOpen || state.selectedIssueId !== computed.selectedIssue?.id) return;
          if (updated) {
            state.isIssueEditOpen = false;
            render();
            root.querySelector('[data-action="edit-issue"]')?.focus({ preventScroll: true });
          } else {
            state.issueEditFeedback = "Request could not be updated.";
            render();
          }
        });
        break;
      case "post-comment":
        handlePostComment(element.dataset.draft);
        break;
      case "edit-comment": {
        const comment = state.comments.find((item) => item.id === Number(element.dataset.id));
        if (comment) {
          state.editingCommentId = comment.id;
          state.commentEditDraft = comment.body || "";
          state.commentEditFeedback = "";
          render();
        }
        break;
      }
      case "cancel-comment-edit":
        state.editingCommentId = null;
        state.commentEditDraft = "";
        state.commentEditFeedback = "";
        render();
        break;
      case "save-comment-edit":
        handleSaveCommentEdit(Number(element.dataset.id));
        break;
      case "open-sidebar-contact":
        if (computed.isSidebarOwnerViewer) {
          openProjectFormForHandle(computed.sidebarProjectsOwnerHandle);
        } else if (computed.sidebarProjectsOwnerHandle) {
          openMessagesForContactHandle(computed.sidebarProjectsOwnerHandle);
        } else {
          state.isContactOpen = true;
          render();
        }
        break;
      case "close-contact":
        state.isContactOpen = false;
        render();
        break;
      case "submit-contact":
        handleSubmitContact(element.dataset.draft);
        break;
      case "back-to-messages":
        if (window.history.state?.fromMessages) window.history.back();
        else setMessagesThreadAndHistory("", true);
        break;
      case "select-message-thread":
        setMessagesThreadAndHistory(element.dataset.thread || "");
        break;
      case "refresh-messages":
        refreshMessages();
        break;
      case "send-direct-message":
        handleSendDirectMessage(element.dataset.draft);
        break;
      case "settings-nav":
        setSettingsSectionAndHistory(element.dataset.section || "general");
        break;
      case "copy-base-url":
        copyValueAndNotify(computed.apiBaseUrl, "Base URL copied.");
        break;
      case "copy-agent-token":
        if (state.latestCreatedTokenValue) copyValueAndNotify(state.latestCreatedTokenValue, "Token copied.");
        break;
      case "dismiss-agent-token":
        state.latestCreatedTokenValue = "";
        state.apiTokenFeedback = "";
        render();
        break;
      case "reload-tokens":
        refreshApiTokens();
        break;
      case "create-agent-token":
        changeToken("connect");
        break;
      case "refresh-agent-token":
        changeToken("refresh", element.dataset.id);
        break;
      case "revoke-token":
        changeToken("revoke", element.dataset.id);
        break;
      case "select-agent-prompt-preset":
        state.agentPromptPreset = normalizeAgentPromptPreset(element.dataset.preset);
        if (isProjectAgentPromptPreset(state.agentPromptPreset) && !state.agentPromptProjectSlug && computed.agentPromptProjects.length) {
          state.agentPromptProjectSlug = computed.agentPromptProjects[0].slug;
        }
        state.agentPromptCopyFeedback = "";
        state.agentPromptCopyFeedbackTone = "";
        render();
        break;
      case "copy-agent-prompt":
        handleCopyAgentPromptFromSettings();
        break;
      case "copy-project-agent-prompt":
        if (computed.isOwnerViewer) {
          handleCopyProjectAgentPrompt(computed.selectedProject);
        }
        break;
      case "copy-issue-url":
        if (computed.selectedIssue) {
          handleCopyIssueUrl(computed.selectedIssue);
        }
        break;
      case "copy-issue-agent-prompt":
        if (computed.selectedIssue && computed.selectedProject) {
          handleCopyIssueAgentPrompt(computed.selectedIssue, computed.selectedProject);
        }
        break;
      case "select-embed-widget-code-tab":
        state.embedWidgetCodeTab = element.dataset.tab === "agent" ? "agent" : "script";
        state.embedWidgetCopyFeedback = "";
        if (embedWidgetCopyFeedbackTimeoutId !== null) {
          window.clearTimeout(embedWidgetCopyFeedbackTimeoutId);
          embedWidgetCopyFeedbackTimeoutId = null;
        }
        render();
        root.querySelector('[data-action="select-embed-widget-code-tab"][aria-selected="true"]')?.focus({ preventScroll: true });
        break;
      case "copy-embed-widget":
        if (computed.selectedProject && computed.isOwnerViewer) {
          copyToClipboard(embedWidgetCodeValue(computed.selectedProject)).then((copied) => {
            state.embedWidgetCopyFeedback = copied ? "Copied" : "Copy failed";
            element.textContent = state.embedWidgetCopyFeedback;
            if (embedWidgetCopyFeedbackTimeoutId !== null) {
              window.clearTimeout(embedWidgetCopyFeedbackTimeoutId);
            }
            embedWidgetCopyFeedbackTimeoutId = window.setTimeout(() => {
              state.embedWidgetCopyFeedback = "";
              const copyButton = root.querySelector('[data-action="copy-embed-widget"]');
              if (copyButton) {
                copyButton.textContent = embedWidgetCopyLabel();
              }
              embedWidgetCopyFeedbackTimeoutId = null;
            }, 1600);
          });
        }
        break;
      case "close-new-project":
        state.fieldError = "";
        state.isNewProjectSubmitting = false;
        state.newProjectFeedback = "";
        state.view = "issues";
        if (window.location.pathname !== boardUrl("")) {
          window.history.pushState({ slug: "" }, "", boardUrl(""));
        }
        handleRouteChange().then(() => {
          if (state.view !== "issues" || document.activeElement !== document.body) return;
          const actions = root.querySelectorAll('[data-action="open-project-form"]');
          [...actions].find((item) => item.getClientRects().length)?.focus();
        });
        break;
      case "save-project":
        handleSaveProjectSettings();
        break;
      case "save-project-spec":
        handleSaveProjectSpec();
        break;
      case "delete-project-spec":
        handleDeleteProjectSpec();
        break;
      case "retry-scope-assessment":
        handleRetryScopeAssessment();
        break;
      case "propose-spec-update":
        handleProposeSpecUpdate();
        break;
      case "resolve-spec-proposal":
        handleResolveSpecProposal(Number(element.dataset.id), element.dataset.decision || "reject");
        break;
      case "open-delete-modal":
        state.isDeleteModalOpen = true;
        render();
        break;
      case "archive-project":
        handleProjectArchive(computed.selectedProject, true);
        break;
      case "restore-project":
        handleProjectArchive(state.archivedProjects.find((project) => project.id === Number(element.dataset.id)), false);
        break;
      case "close-delete-modal":
        state.isDeleteModalOpen = false;
        render();
        break;
      case "confirm-delete-project":
        handleDeleteProject();
        break;
      case "close-upgrade":
        state.isUpgradePlanOpen = false;
        state.upgradePlanFeedback = "";
        render();
        break;
      case "upgrade-plan":
        handleUpgradePlan();
        break;
      default:
        break;
    }
  }

  function closeModal(modalName) {
    if (modalName === "auth") {
      closeAuth();
      return;
    }
    if (modalName === "pricing") {
      state.isPricingOpen = false;
    }
    if (modalName === "contact") {
      state.isContactOpen = false;
    }
    if (modalName === "upgrade") {
      state.isUpgradePlanOpen = false;
      state.upgradePlanFeedback = "";
    }
    if (modalName === "delete") {
      state.isDeleteModalOpen = false;
    }
    render();
  }

  async function runRouteLoads() {
    if (isLandingRoute()) {
      render();
      return;
    }
    const route = parseRoute();
    if (route.kind === "notFound") {
      state.isRouteNotFound = true;
      render();
      return;
    }
    if (route.kind === "board") {
      const before = window.location.pathname;
      const interactions = refreshInteractedProjects();
      await refreshProjects();
      if (window.location.pathname !== before || state.isRouteNotFound || state.projectsStatus === "failed") return;
      if (state.view === "issues") {
        if (!state.projects.length) {
          state.hasRequests = false;
          state.requestsStatus = "ready";
          render();
          return;
        }
        await Promise.all([
          refreshIssues({ cursors: state.pageCursors }),
          route.issueId ? refreshIssueDetail(route.issueId) : null,
          interactions,
        ]);
      } else if (!state.isRouteNotFound && state.view === "productSpec") {
        await refreshProjectSpec();
      } else if (!state.isRouteNotFound && state.view === "projectSettings") {
        await Promise.all([refreshProjectSpec(), refreshSpecProposals()]);
      }
      return;
    }
    if (route.kind === "messages") {
      if (state.isAuthenticated) {
        await refreshMessages();
      }
      await refreshMessageSidebarProjects();
      return;
    }
    if (route.kind === "settings" && state.view === "settingsGeneral") {
      await refreshArchivedProjects();
      return;
    }
    if (route.kind === "settings" && (state.view === "settingsApi" || state.view === "settingsConnectAgent")) {
      await refreshApiTokens();
      if (state.view === "settingsConnectAgent") {
        await refreshAgentPromptProjects();
      }
    }
  }

  window.addEventListener("pagehide", () => {
    tokenRequest++;
    state.latestCreatedTokenValue = "";
    drafts.clear();
    if (state.view === "settingsConnectAgent") render();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });

  async function init() {
    removeLegacyAgentSecrets();
    applyRouteToState();
    state.authMode = initialAuthModeFromRoute();
    render();
    try {
      await refreshSession();
    } catch {
      state.isAuthenticated = false;
      state.currentUserId = null;
      state.currentUserHandle = "";
      state.currentUserAvatarUrl = "";
    }
    if (state.isAuthenticated && isLandingRoute()) {
      state.authMode = null;
      if (new URLSearchParams(window.location.search).get("plan") === "pro_30") {
        state.selectedPlanId = "pro_30";
        state.isPricingOpen = true;
        window.history.replaceState(null, "", "/");
      }
    }
    render();
    await runRouteLoads();
  }

  init();
})();
