/* Workly vanilla frontend — HTML, CSS and JavaScript only.
   Backend remains separate. API routes below match the project's Spring controllers. */
const API_BASE_URL = "http://localhost:5054";
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { token: localStorage.getItem("jwt") || "", user: null, projects: [], issues: [], selectedProject: null, selectedIssue: null, page: "overview", issueFilters: {} };
const modal = $("#modal");
let authMode = "signup";
 
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
}
function initials(value = "U") { return String(value).trim().split(/\s+/).slice(0,2).map(x => x[0] || "").join("").toUpperCase() || "U"; }
function toast(message, type = "success") {
  const node = document.createElement("div"); node.className = `toast ${type}`; node.textContent = message;
  $("#toast-region").append(node); setTimeout(() => node.remove(), 4200);
}
function setFormMessage(message, type = "error") {
  const el = $("#auth-message"); if (!el) return;
  el.textContent = message; el.className = `form-message show ${type}`;
}
function friendlyError(message) {
  if (/failed to fetch|networkerror|load failed/i.test(message)) return "Could not connect. Confirm Spring Boot is running at http://localhost:5054 and the browser allows this frontend origin.";
  if (/bad credentials|invalid username|password/i.test(message)) return "Email or password is incorrect.";
  if (/already used|already exists/i.test(message)) return "An account with this email already exists. Try signing in.";
  return message || "Something went wrong. Please try again.";
}
async function api(path, options = {}) {
  const headers = { ...(options.body instanceof FormData ? {} : options.body ? {"Content-Type":"application/json"} : {}), ...(options.headers || {}) };
  if (state.token && options.auth !== false) headers.Authorization = `Bearer ${state.token}`;
  const { auth: _auth, ...fetchOptions } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, { ...fetchOptions, headers });
  const raw = await response.text(); let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw ? { message: raw } : null; }
  if (!response.ok) {
    const msg = data?.message || data?.error || data?.detail || `Request failed (${response.status})`;
    throw new Error(msg);
  }
  return data;
}
function setAuthMode(mode) {
  authMode = mode; const signup = mode === "signup";
  $("#name-field").classList.toggle("hidden", !signup); $("#fullName").required = signup;
  $("#password").autocomplete = signup ? "new-password" : "current-password";
  $("#signup-tab").classList.toggle("active", signup); $("#signin-tab").classList.toggle("active", !signup);
  $("#auth-eyebrow").textContent = signup ? "GET STARTED" : "WELCOME BACK";
  $("#auth-title").textContent = signup ? "Create your account" : "Sign in to your account";
  $("#auth-subtitle").textContent = signup ? "Start organizing your work in one place." : "Pick up where you and your team left off.";
  $("#auth-submit-label").textContent = signup ? "Create account" : "Sign in";
  $("#auth-message").className = "form-message"; $("#auth-message").textContent = "";
}
async function handleAuth(event) {
  event.preventDefault();
  const email = $("#email").value.trim(), password = $("#password").value, fullName = $("#fullName").value.trim();
  if (authMode === "signup" && !fullName) return setFormMessage("Please enter your full name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setFormMessage("Enter a valid email address.");
  if (password.length < 8) return setFormMessage("Password must contain at least 8 characters.");
  const button = $("#auth-submit"); button.disabled = true;
  try {
    const result = await api(authMode === "signup" ? "/auth/signup" : "/auth/signin", {
      method:"POST", auth:false, body:JSON.stringify(authMode === "signup" ?{fullName,email,password,role:"USER"} : {email,password})
    });
    if (!result?.jwt) throw new Error(result?.message || "The server did not return a JWT token.");
    state.token = result.jwt; localStorage.setItem("jwt", state.token);
    await startApp();
  } catch (error) { setFormMessage(friendlyError(error.message)); }
  finally { button.disabled = false; }
}
function showAuth() {
  $("#app").innerHTML = `
    <section class="auth-shell">
      <div class="auth-visual"><div class="brand"><span class="brand-icon">W</span><span>workly</span></div>
        <div class="visual-copy"><span class="eyebrow">YOUR TEAM, IN SYNC</span><h1>Good work<br><em>moves together.</em></h1><p>Bring projects, people, and progress into one clear workspace.</p>
          <div class="visual-stats"><div><strong>01</strong><span>Plan together</span></div><div><strong>02</strong><span>Build momentum</span></div><div><strong>03</strong><span>Ship great work</span></div></div></div>
        <div class="visual-orb orb-one"></div><div class="visual-orb orb-two"></div><p class="visual-foot">A calmer way to manage the work that matters.</p>
      </div>
      <div class="auth-panel"><div class="auth-mobile-brand brand"><span class="brand-icon">W</span><span>workly</span></div><div class="auth-card">
        <span class="eyebrow" id="auth-eyebrow">GET STARTED</span><h2 id="auth-title">Create your account</h2><p class="muted" id="auth-subtitle">Start organizing your work in one place.</p>
        <div class="auth-tabs" role="tablist"><button class="auth-tab active" id="signup-tab" type="button">Create account</button><button class="auth-tab" id="signin-tab" type="button">Sign in</button></div>
        <form id="auth-form"><label class="field" id="name-field"><span>Full name</span><input id="fullName" autocomplete="name" placeholder="Your full name" required></label>
          <label class="field"><span>Email address</span><input id="email" type="email" autocomplete="email" placeholder="you@company.com" required></label>
          <label class="field"><span>Password</span><input id="password" type="password" autocomplete="new-password" placeholder="At least 8 characters" required></label>
          <button class="btn btn-primary btn-wide" id="auth-submit" type="submit"><span id="auth-submit-label">Create account</span><span>→</span></button><p class="form-message" id="auth-message"></p></form>
        <button class="text-button forgot-link" id="forgot-open" type="button">Forgot your password?</button><p class="auth-legal">A focused space for your team's best work.</p>
      </div></div>
    </section>`;
  $("#signup-tab").addEventListener("click", () => setAuthMode("signup"));
  $("#signin-tab").addEventListener("click", () => setAuthMode("signin"));
  $("#auth-form").addEventListener("submit", handleAuth);
  $("#forgot-open").addEventListener("click", openForgotPassword);
  setAuthMode("signup");
}
function openForgotPassword() {
  openModal("ACCOUNT HELP", "Reset password", `
    <p class="muted">We'll ask your backend to send a password-reset email.</p>
    <form id="forgot-form"><label class="field"><span>Email address</span><input name="email" type="email" required placeholder="you@company.com"></label>
    <div class="modal-actions"><button class="btn btn-primary" type="submit">Send reset email</button></div></form>
    <p class="helper-text">If you already have a reset token, use the reset form below.</p>
    <form id="reset-form"><label class="field"><span>Reset token</span><input name="token" required></label><label class="field"><span>New password</span><input name="password" type="password" minlength="8" required></label><div class="modal-actions"><button class="btn btn-secondary" type="submit">Set new password</button></div></form>`);
  $("#forgot-form").addEventListener("submit", async e => {
    e.preventDefault(); const email = new FormData(e.currentTarget).get("email");
    try { await api(`/reset-password/reset?email=${encodeURIComponent(email)}`, {method:"POST",auth:false}); toast("Password reset email requested."); modal.close();}
    catch (err) { toast(friendlyError(err.message), "error"); }
  });
  $("#reset-form").addEventListener("submit", async e => {
    e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget));
    try { await api("/reset-password", {method:"POST",auth:false,body:JSON.stringify(data)}); toast("Password updated. Please sign in."); modal.close(); }
    catch (err) { toast(friendlyError(err.message), "error"); }
  });
}
function shell() {
  $("#app").innerHTML = `
    <div class="app-layout">
      <aside class="sidebar" id="sidebar">
        <div class="brand"><span class="brand-icon">W</span><span>workly</span></div>
        <div><p class="nav-caption">WORKSPACE</p><nav class="nav-list">
          <button class="nav-item active" data-page="overview"><span class="nav-icon">◉</span>Overview</button>
          <button class="nav-item" data-page="projects"><span class="nav-icon">▦</span>Projects</button>
          <button class="nav-item" data-page="issues"><span class="nav-icon">⚒</span>Tasks & issues</button>
          <button class="nav-item" data-page="chat"><span class="nav-icon">◌</span>Project chat</button>
        </nav></div>
        <div><p class="nav-caption">YOUR ACCOUNT</p><nav class="nav-list">
          <button class="nav-item" data-page="profile"><span class="nav-icon">♙</span>Profile</button>
          <button class="nav-item" data-page="billing"><span class="nav-icon">◇</span>Subscription</button>
        </nav></div>
        <div class="sidebar-bottom"><div class="notice">Keep your team aligned. One project at a time.</div><div class="user-mini"><div class="avatar" id="side-avatar">U</div><div><strong id="side-name">Loading…</strong><small id="side-email"></small></div><button class="icon-button" id="side-logout" title="Sign out">→</button></div></div>
      </aside>
      <section class="main-area"><header class="topbar"><div class="top-actions"><button class="btn btn-quiet mobile-menu" id="mobile-menu">☰</button><div class="breadcrumb">Workspace <span> / </span> <strong id="breadcrumb-current">Overview</strong></div></div>
        <div class="top-actions"><input class="top-search" id="global-search" placeholder="Search projects or issues…"><button class="btn btn-primary" id="top-create">+ New project</button><div class="avatar" id="top-avatar">U</div></div></header>
        <div class="content" id="page-content"><p class="loading">Loading your workspace…</p></div>
      </section>
    </div>`;
  $$(".nav-item").forEach(btn => btn.addEventListener("click", () => navigate(btn.dataset.page)));
  $("#side-logout").addEventListener("click", logout);
  $("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $("#top-create").addEventListener("click", () => openProjectForm());
  $("#global-search").addEventListener("keydown", e => { if (e.key === "Enter") searchEverything(e.currentTarget.value.trim()); });
}
async function startApp() {
  try {
    state.user = await api("/api/users/profile");
    shell(); updateUserDisplay(); await refreshCoreData(); navigate(state.page || "overview");
  } catch (error) {
    state.token = ""; localStorage.removeItem("jwt");
    showAuth(); setFormMessage("Your session could not be verified. Please sign in again.");
  }
}
function updateUserDisplay() {
  const name = state.user?.fullName || state.user?.email || "Workspace user";
  $("#side-name").textContent = name; $("#side-email").textContent = state.user?.email || "";
  $("#side-avatar").textContent = initials(name); $("#top-avatar").textContent = initials(name);
}
async function refreshCoreData() {
  const [projects, issues] = await Promise.allSettled([api("/api/projects"), api("/api/issues/search")]);
  state.projects = projects.status === "fulfilled" && Array.isArray(projects.value) ? projects.value : [];
  state.issues = issues.status === "fulfilled" && Array.isArray(issues.value) ? issues.value : [];
}
function navigate(page) {
  state.page = page; state.selectedProject = page === "project-detail" ? state.selectedProject : null;
  $$(".nav-item").forEach(btn=> btn.classList.toggle("active", btn.dataset.page === page || (page === "project-detail" && btn.dataset.page === "projects")));
  const names = {overview:"Overview",projects:"Projects",issues:"Tasks & issues",chat:"Project chat",profile:"Profile",billing:"Subscription","project-detail":"Project details"};
  $("#breadcrumb-current").textContent = names[page] || "Workspace";
  $("#sidebar").classList.remove("open");
  const renderer = {overview:renderOverview,projects:renderProjects,issues:renderIssues,chat:renderChat,profile:renderProfile,billing:renderBilling,"project-detail":renderProjectDetail};
  (renderer[page] || renderOverview)();
}
function pageHead(eyebrow,title,subtitle,actions="") {
  return `<div class="page-head"><div><span class="eyebrow dark">${escapeHtml(eyebrow)}</span><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div><div class="page-actions">${actions}</div></div>`;
}
function projectCard(project,index=0) {
  const colors=["","orange","green","blue"]; const team=Array.isArray(project.team)?project.team:[];
  const issueCount=Array.isArray(project.issues)?project.issues.length:state.issues.filter(i=>String(i.projectID||i.project?.id)===String(project.id)).length;
  return `<article class="project-card" data-project-id="${project.id}">
    <div class="project-card-top"><div class="project-symbol ${colors[index%4]}">${escapeHtml(initials(project.name||"P"))}</div><span class="tag">${escapeHtml(project.category||"General")}</span></div>
    <h3>${escapeHtml(project.name||"Untitled project")}</h3><p>${escapeHtml(project.description||"No description has been added yet.")}</p>
    <div class="card-foot"><span>⚒ ${issueCount} issue${issueCount===1?"":"s"} · ${team.length} member${team.length===1?"":"s"}</span><div class="mini-avatars">${team.slice(0,3).map(u=>`<span class="avatar" title="${escapeHtml(u.fullName||u.email||"Member")}">${escapeHtml(initials(u.fullName||u.email))}</span>`).join("")}</div></div>
  </article>`;
}
function emptyState(icon,title,desc,buttonText="",action="") {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(desc)}</p>${buttonText?`<button class="btn btn-primary" data-action="${action}">${escapeHtml(buttonText)}</button>`:""}</div>`;
}
function bindProjectCards() { $$(".project-card").forEach(card => card.addEventListener("click", () => openProject(card.dataset.projectId))); }
function bindActions() {
  $$("[data-action]").forEach(el => el.addEventListener("click", () => {
    const a=el.dataset.action;
    if(a==="new-project") openProjectForm();
    if(a==="new-issue") openIssueForm(state.selectedProject?.id || null);
    if(a==="reload") { refreshCoreData().then(()=>navigate(state.page)); }
    if(a==="back-projects") navigate("projects");
  }));
}
function renderOverview() {
  const open=state.issues.filter(i=>!isDone(i.status)).length, done=state.issues.filter(i=>isDone(i.status)).length;
  $("#page-content").innerHTML = `${pageHead("YOUR WORKSPACE","Good work starts here.",`Welcome back, ${state.user?.fullName?.split(" ")[0]||"there"}. Here's what your team is working on.`,`<button class="btn btn-secondary" data-action="new-issue">+ New issue</button><button class="btn btn-primary" data-action="new-project">+ Create project</button>`)}
    <div class="stats-grid">
      <article class="stat-card"><div class="stat-top">Total projects <span class="stat-icon">▦</span></div><div class="stat-number">${state.projects.length}</div><div class="stat-note">Projects in your workspace</div></article>
      <article class="stat-card"><div class="stat-top">Total issues <span class="stat-icon">⚒</span></div><div class="stat-number">${state.issues.length}</div><div class="stat-note">Tasks across available projects</div></article>
      <article class="stat-card"><div class="stat-top">In progress <span class="stat-icon">◷</span></div><div class="stat-number">${state.issues.filter(i=>/progress/i.test(i.status||"")).length}</div><div class="stat-note">Work currently moving forward</div></article>
      <articleclass="stat-card"><div class="stat-top">Completed <span class="stat-icon">✓</span></div><div class="stat-number">${done}</div><div class="stat-note">${state.issues.length?Math.round(done/state.issues.length*100):0}% of loaded issues</div></article>
    </div>
    <div class="section-bar"><div><h2 class="section-title">Recent projects</h2><p class="section-subtitle">Pick up where your team left off.</p></div><button class="text-button" data-page-link="projects">View all projects →</button></div>
    ${state.projects.length?`<div class="project-grid">${state.projects.slice(0,6).map(projectCard).join("")}</div>`:emptyState("▦","Your workspace is ready","Create your first project to bring tasks and teammates together.","Create a project","new-project")}
    <div class="surface-card" style="margin-top:24px"><div class="section-bar"><div><h2 class="section-title">Recent issues</h2><p class="section-subtitle">Tasks that need your team's attention.</p></div><button class="text-button" data-page-link="issues">View all issues →</button></div>${renderIssueList(state.issues.slice(0,5),false)}</div>`;
  bindProjectCards(); bindActions();
  $$("[data-page-link]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.pageLink)));
}
function renderProjects(displayProjects = state.projects) {
  $("#page-content").innerHTML = `${pageHead("WORKSPACE","Projects","Create projects, organize your team, and keep every deliverable moving.",`<button class="btn btn-primary" data-action="new-project">+ New project</button>`)}
    <div class="toolbar"><input class="input-compact" id="project-search" placeholder="Search projects by name…"><select class="select-compact" id="project-category"><option value="">All categories</option><option>Engineering</option><option>Design</option><option>Marketing</option><option>Product</option><option>Operations</option></select><button class="btn btn-quiet" id="project-search-btn">Search</button><button class="btn btn-quiet" data-action="reload">↻ Refresh</button></div>
    <div id="project-results">${displayProjects.length?`<div class="project-grid">${displayProjects.map(projectCard).join("")}</div>`:emptyState("▦","No projects found","Try another search or category, or create a new project.","Create project","new-project")}</div>`;
  bindProjectCards(); bindActions();
  const doSearch=async()=>{const keyword=$("#project-search").value.trim(),category=$("#project-category").value;try{let results;if(keyword){results=await api(`/api/projects/search?keyword=${encodeURIComponent(keyword)}`);}else{await refreshCoreData();results=state.projects;}if(category)results=results.filter(p=>String(p.category||"").toLowerCase()===category.toLowerCase());renderProjects(results);}catch(e){toast(friendlyError(e.message),"error");}};
  $("#project-search-btn").addEventListener("click",doSearch); $("#project-search").addEventListener("keydown",e=>{if(e.key==="Enter")doSearch();});
}
function openProjectForm(project=null) {
  openModal("PROJECT SETTINGS",project?"Edit project":"Create a project",`
    <form id="project-form">
      <label class="field"><span>Project name</span><input name="name" required maxlength="100" value="${escapeHtml(project?.name||"")}" placeholder="e.g. Website redesign"></label>
      <label class="field"><span>Description</span><textarea name="description" placeholder="What is this project about?">${escapeHtml(project?.description||"")}</textarea></label>
      <div class="form-grid"><label class="field"><span>Category</span><input name="category" value="${escapeHtml(project?.category||"Engineering")}" placeholder="Engineering"></label><label class="field"><span>Tags (comma-separated)</span><input name="tags" value="${escapeHtml((project?.tags||[]).join(", "))}" placeholder="web, sprint, priority"></label></div>
      <div class="modal-actions"><button type="button" class="btn btn-quiet" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${project?"Save changes":"Create project"}</button></div>
    </form>`);
  $("#project-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const payload={name:f.get("name").trim(),description:f.get("description").trim(),category:f.get("category").trim(),tags:String(f.get("tags")||"").split(",").map(x=>x.trim()).filter(Boolean)};
    try{const saved=await api(project?`/api/projects/${project.id}`:"/api/projects",{method:project?"PUT":"POST",body:JSON.stringify(payload)});modal.close();toast(project?"Project updated":"Project created");await refreshCoreData();if(project){await openProject(saved?.id||project.id);}else{navigate("projects");}}
    catch(err){toast(friendlyError(err.message),"error");}
  });
  bindModalClose();
}
async function openProject(id) {
  try { state.selectedProject=await api(`/api/projects/${id}`); state.selectedProjectId=id; navigate("project-detail"); }
  catch(err){toast(friendlyError(err.message),"error");}
}
async function renderProjectDetail() {
  const p=state.selectedProject; if(!p){navigate("projects");return;}
  let issues=[];try{issues=await api(`/api/issues/project/${p.id}`);}catch(e){issues=state.issues.filter(i=>String(i.projectID||i.project?.id)===String(p.id));}
  state.selectedProject.issues=issues;
  $("#page-content").innerHTML = `${pageHead("PROJECT DETAILS",p.name||"Project",p.description||"Manage project work, members, and discussion.",`<button class="btn btn-quiet" data-action="back-projects">← Projects</button><button class="btn btn-secondary" id="edit-project">Edit</button><button class="btn btn-primary" id="detail-new-issue">+ Add issue</button>`)}
    <div class="detail-layout"><div><div class="surface-card"><span class="tag">${escapeHtml(p.category||"General")}</span><h2 class="detail-title">${escapeHtml(p.name||"Untitled project")}</h2><p class="detail-description">${escapeHtml(p.description||"No description has been added.")}</p>
      <div class="detail-metrics"><div class="metric-box"><strong>${issues.length}</strong><span>Total issues</span></div><div class="metric-box"><strong>${issues.filter(i=>isDone(i.status)).length}</strong><span>Completed</span></div><div class="metric-box"><strong>${(p.team||[]).length}</strong><span>Team members</span></div></div>
      <div class="section-bar"><div><h3 class="section-title">Issues & tasks</h3><p class="section-subtitle">Select an issue to view its comments and details.</p></div></div>${renderIssueList(issues,true)}
    </div><div class="surface-card"><div class="section-bar"><div><h3 class="section-title">Invite a teammate</h3><p class="section-subtitle">Send a project invitation by email.</p></div></div><form id="invite-form"><label class="field"><span>Teammate email</span><input name="email" type="email" required placeholder="teammate@company.com"></label><button class="btn btn-primary" type="submit">Send invitation</button></form><p class="helper-text" style="margin-top:12px">Invitation delivery depends on the email settings configured on your backend.</p></div>
    <div class="surface-card"><h3 class="section-title">Add existing user</h3><p class="section-subtitle">Add a registered user by their numeric user ID.</p><form id="add-member-form" class="message-form"><input name="userId" type="number" min="1" placeholder="User ID" required><button class="btn btn-secondary" type="submit">Add member</button></form></div></div>
    <aside><div class="surface-card"><div class="section-bar"><div><h3 class="section-title">Project team</h3><p class="section-subtitle">${(p.team||[]).length} member(s)</p></div></div>${(p.team||[]).length?(p.team||[]).map(u=>`<div class="user-mini"><div class="avatar">${escapeHtml(initials(u.fullName||u.email))}</div><div><strong>${escapeHtml(u.fullName||"Team member")}</strong><small>${escapeHtml(u.email||"")}</small></div></div>`).join(""):emptyState("♙","No team members listed","Project members will appear here when returned by the API.")}</div>
    <div class="surface-card"><h3 class="section-title">Project actions</h3><p class="section-subtitle">Manage this project's settings.</p><div class="project-detail-actions" style="margin-top:15px"><button class="btn btn-quiet"id="project-chat">Open chat</button><button class="btn btn-danger" id="delete-project">Delete project</button></div></div></aside></div>`;
  bindActions(); $("#edit-project").addEventListener("click",()=>openProjectForm(p)); $("#detail-new-issue").addEventListener("click",()=>openIssueForm(p.id));
  $("#invite-form").addEventListener("submit",async e=>{e.preventDefault();const email=new FormData(e.currentTarget).get("email");try{await api("/api/projects/invite",{method:"POST",body:JSON.stringify({email,projectId:p.id})});toast("Invitation request sent.");e.currentTarget.reset();}catch(err){toast(friendlyError(err.message),"error");}});
  $("#add-member-form").addEventListener("submit",async e=>{e.preventDefault();const userId=new FormData(e.currentTarget).get("userId");try{await api(`/api/projects/${userId}/add-to-project/${p.id}`,{method:"POST"});toast("User added to project.");await openProject(p.id);}catch(err){toast(friendlyError(err.message),"error");}});
  $("#delete-project").addEventListener("click",async()=>{if(!confirm(`Delete "${p.name}"? This action cannot be undone.`))return;try{await api(`/api/projects/${p.id}`,{method:"DELETE"});toast("Project deleted.");state.selectedProject=null;await refreshCoreData();navigate("projects");}catch(err){toast(friendlyError(err.message),"error");}});
  $("#project-chat").addEventListener("click",()=>{state.chatProjectId=p.id;navigate("chat");});
}
function isDone(status=""){return /done|complete|resolved|closed/i.test(status);}
function statusClass(status=""){if(isDone(status))return "done";if(/progress|review/i.test(status))return "progress";return "open";}
function priorityClass(priority=""){return /high|urgent/i.test(priority)?"high":/medium/i.test(priority)?"medium":"low";}
function renderIssueList(issues, clickable=true) {
  if(!issues.length)return emptyState("⚒","No issues yet","Create an issue to break the project into manageable tasks.",clickable?"Add issue":"",clickable?"new-issue":"");
  return `<div class="issue-list">${issues.map(i=>`<article class="issue-row ${isDone(i.status)?"is-done":""}" data-issue-id="${i.id}" data-project-id="${i.projectID||i.project?.id||""}">
    <span class="issue-check">${isDone(i.status)?"✓":""}</span><div class="issue-info"><strong>${escapeHtml(i.title||"Untitled issue")}</strong><small>${escapeHtml(i.project?.name||"Project task")} · ${i.dueDate?`Due ${escapeHtml(i.dueDate)}`:"No due date"}</small></div>
    <div class="issue-meta"><span class="status-pill ${statusClass(i.status)}">${escapeHtml(i.status||"OPEN")}</span><span class="priority-pill ${priorityClass(i.priority)}">${escapeHtml(i.priority||"LOW")}</span></div>
  </article>`).join("")}</div>`;
}
function bindIssueRows() { $$(".issue-row[data-issue-id]").forEach(row=>row.addEventListener("click",()=>openIssue(row.dataset.issueId,row.dataset.projectId))); bindActions(); }
function renderIssues() {
  const filtered=state.issues.filter(i=>{const f=state.issueFilters;return (!f.keyword||String(i.title||"").toLowerCase().includes(f.keyword.toLowerCase()))&&(!f.status||String(i.status||"").toLowerCase()===f.status.toLowerCase())&&(!f.priority||String(i.priority||"").toLowerCase()===f.priority.toLowerCase());});
  $("#page-content").innerHTML = `${pageHead("TEAM WORK","Tasks & issues","Track status, priority, assignees, due dates, and discussion.",`<button class="btn btn-primary" data-action="new-issue">+ New issue</button>`)}
    <div class="surface-card"><div class="toolbar"><input class="input-compact" id="issue-keyword" placeholder="Search issue titles…" value="${escapeHtml(state.issueFilters.keyword||"")}"><select class="select-compact" id="issue-status"><option value="">All statuses</option>${["OPEN","IN_PROGRESS","DONE","CLOSED"].map(x=>`<option ${state.issueFilters.status===x?"selected":""}>${x}</option>`).join("")}</select><select class="select-compact" id="issue-priority"><option value="">All priorities</option>${["LOW","MEDIUM","HIGH"].map(x=>`<option ${state.issueFilters.priority===x?"selected":""}>${x}</option>`).join("")}</select><button class="btn btn-quiet"id="apply-issue-filter">Filter</button><button class="btn btn-quiet" id="refresh-issues">↻ Refresh</button></div>
    <div id="issues-result">${renderIssueList(filtered,true)}</div></div>`;
  $("#apply-issue-filter").addEventListener("click",async()=>{state.issueFilters={keyword:$("#issue-keyword").value.trim(),status:$("#issue-status").value,priority:$("#issue-priority").value};try{const params=new URLSearchParams();if(state.issueFilters.keyword)params.set("title",state.issueFilters.keyword);if(state.issueFilters.status)params.set("status",state.issueFilters.status);if(state.issueFilters.priority)params.set("priority",state.issueFilters.priority);state.issues=await api(`/api/issues/search?${params.toString()}`);}catch(e){toast(friendlyError(e.message),"error");}renderIssues();});
  $("#refresh-issues").addEventListener("click",async()=>{try{state.issues=await api("/api/issues/search");renderIssues();}catch(e){toast(friendlyError(e.message),"error");}});
  bindIssueRows();
}
function openIssueForm(projectId=null,issue=null) {
  const projectOptions=state.projects.map(p=>`<option value="${p.id}" ${(String(projectId||issue?.projectID||issue?.project?.id)===String(p.id))?"selected":""}>${escapeHtml(p.name)}</option>`).join("");
  openModal("TASK MANAGEMENT",issue?"Edit issue":"Create an issue",`
    <form id="issue-form"><label class="field"><span>Issue title</span><input name="title" required value="${escapeHtml(issue?.title||"")}" placeholder="What needs to be done?"></label>
      <label class="field"><span>Description</span><textarea name="description" placeholder="Add useful details…">${escapeHtml(issue?.description||"")}</textarea></label>
      <label class="field"><span>Project</span><select name="projectID" required><option value="">Select a project</option>${projectOptions}</select></label>
      <div class="form-grid"><label class="field"><span>Status</span><select name="status">${["OPEN","IN_PROGRESS","DONE","CLOSED"].map(x=>`<option ${String(issue?.status||"OPEN")===x?"selected":""}>${x}</option>`).join("")}</select></label>
      <label class="field"><span>Priority</span><select name="priority">${["LOW","MEDIUM","HIGH"].map(x=>`<option ${String(issue?.priority||"LOW")===x?"selected":""}>${x}</option>`).join("")}</select></label></div>
      <label class="field"><span>Due date</span><input name="dueDate" type="date" value="${escapeHtml(issue?.dueDate||"")}"></label>
      <div class="modal-actions"><button class="btn btn-quiet" type="button" data-close-modal>Cancel</button><button class="btn btn-primary" type="submit">${issue?"Save issue":"Create issue"}</button></div></form>`);
  $("#issue-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const payload={title:f.get("title").trim(),description:f.get("description").trim(),projectId:Number(f.get("projectID")),status:f.get("status"),priority:f.get("priority"),dueDate:f.get("dueDate")||null,userId:state.user?.id ? Number(state.user.id) : null};
    try{await api(issue?`/api/issues/${issue.id}`:"/api/issues",{method:issue?"PUT":"POST",body:JSON.stringify(payload)});modal.close();toast(issue?"Issue updated":"Issue created");await refreshCoreData();if(state.selectedProject)await openProject(state.selectedProject.id);else navigate(state.page==="overview"?"overview":"issues");}
    catch(err){toast(friendlyError(err.message),"error");}
  });bindModalClose();
}
async function openIssue(id, projectId="") {
  try {
    state.selectedIssue=await api(`/api/issues/${id}`);
    if(!projectId)projectId=state.selectedIssue.projectID||state.selectedIssue.project?.id;
    let comments=[];try{comments=await api(`/api/comments/${id}`);}catch(e){}
    openModal("ISSUE DETAILS",state.selectedIssue.title||"Issue",issueDetailHtml(state.selectedIssue,comments));
    bindIssueDetail(state.selectedIssue,comments);
  } catch(err) { toast(friendlyError(err.message),"error"); }
}
function issueDetailHtml(issue,comments) {
  return `<div><div class="issue-meta"><span class="status-pill${statusClass(issue.status)}">${escapeHtml(issue.status||"OPEN")}</span><span class="priority-pill ${priorityClass(issue.priority)}">${escapeHtml(issue.priority||"LOW")}</span></div>
    <p class="detail-description" style="margin:14px 0 20px">${escapeHtml(issue.description||"No description added.")}</p>
    <div class="form-grid"><div><span class="small-label">DUE DATE</span><p style="font-size:12px;margin-top:7px">${escapeHtml(issue.dueDate||"Not set")}</p></div><div><span class="small-label">ASSIGNEE</span><p style="font-size:12px;margin-top:7px">${escapeHtml(issue.assignee?.fullName||issue.assignee?.email||"Unassigned")}</p></div></div>
    <div class="inline-actions" style="margin:15px 0"><button class="btn btn-secondary" id="edit-issue">Edit issue</button><button class="btn btn-quiet" id="toggle-done">${isDone(issue.status)?"Reopen issue":"Mark complete"}</button><button class="btn btn-danger" id="delete-issue">Delete</button></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:20px 0"><h3 class="section-title">Comments</h3><div class="comment-list" style="margin:14px 0">${comments.length?comments.map(c=>`<div class="comment-item"><strong>${escapeHtml(c.user?.fullName||c.user?.email||"Team member")}</strong><small> · ${escapeHtml(c.createdDateTime||"")}</small><p>${escapeHtml(c.content||"")}</p></div>`).join(""):`<p class="helper-text">No comments yet. Start the conversation.</p>`}</div>
    <form id="comment-form"><label class="field"><span>Add a comment</span><textarea name="content" required placeholder="Share an update or ask a question…"></textarea></label><div class="modal-actions"><button class="btn btn-primary" type="submit">Post comment</button></div></form></div>`;
}
function bindIssueDetail(issue) {
  $("#edit-issue").addEventListener("click",()=>{modal.close();openIssueForm(issue.projectID||issue.project?.id,issue);});
  $("#toggle-done").addEventListener("click",async()=>{const status=isDone(issue.status)?"OPEN":"DONE";try{await api(`/api/issues/${issue.id}/status/${encodeURIComponent(status)}`,{method:"PUT"});toast(`Issue marked ${status.toLowerCase()}.`);modal.close();await refreshCoreData();navigate(state.page);}catch(e){toast(friendlyError(e.message),"error");}});
  $("#delete-issue").addEventListener("click",async()=>{if(!confirm("Delete this issue?"))return;try{await api(`/api/issues/${issue.id}`,{method:"DELETE"});toast("Issue deleted.");modal.close();await refreshCoreData();navigate(state.page);}catch(e){toast(friendlyError(e.message),"error");}});
  $("#comment-form").addEventListener("submit",async e=>{e.preventDefault();const content=new FormData(e.currentTarget).get("content");try{await api("/api/comments",{method:"POST",body:JSON.stringify({issueId:issue.id,content})});toast("Comment posted.");await openIssue(issue.id);}catch(err){toast(friendlyError(err.message),"error");}});
}
async function renderChat() {
  const projectId=state.chatProjectId||state.selectedProject?.id||state.projects[0]?.id;
  $("#page-content").innerHTML=`${pageHead("TEAM CONVERSATION","Project chat","Messages are loaded from your project's chat history.",`<select class="select-compact" id="chat-project-select">${state.projects.map(p=>`<option value="${p.id}" ${String(p.id)===String(projectId)?"selected":""}>${escapeHtml(p.name)}</option>`).join("")}</select>`)}
    <div class="surface-card chat-box" style="display:flex;flex-direction:column;min-height:460px;gap:18px"><div class="message-list" id="messages" style="flex:1;min-height:230px;overflow-y:auto;display:flex;flex-direction:column;gap:12px"><p class="loading">Loading messages…</p></div><form class="message-form" id="message-form" style="display:flex;align-items:center;gap:10px;width:100%;margin-top:auto"><input name="content" required placeholder="Write a message…" style="flex:1;min-width:0"><button class="btn btn-primary" type="submit" style="flex-shrink:0;white-space:nowrap">Send →</button></form></div>
    <p class="helper-text" style="margin-top:12px">This screen uses the project's REST message endpoints. Your backend also exposes aWebSocket endpoint at <code>/ws</code>; this page does not alter its configuration.</p>`;
  if(!projectId){$("#messages").innerHTML=emptyState("◌","No project selected","Create a project before starting a project conversation.");$("#message-form").classList.add("hidden");return;}
  state.chatProjectId=projectId;
  $("#chat-project-select").addEventListener("change",()=>{state.chatProjectId=$("#chat-project-select").value;renderChat();});
  await loadMessages(projectId);
  $("#message-form").addEventListener("submit",async e=>{e.preventDefault();const content=new FormData(e.currentTarget).get("content");try{await api("/api/messages/send",{method:"POST",body:JSON.stringify({senderId:state.user.id,projectId:Number(state.chatProjectId),content})});e.currentTarget.reset();await loadMessages(state.chatProjectId);}catch(err){toast(friendlyError(err.message),"error");}});
}
async function loadMessages(projectId) {
  try{const messages=await api(`/api/messages/chat/${projectId}`);$("#messages").innerHTML=messages.length?messages.map(m=>`<div class="message-item ${String(m.sender?.id)===String(state.user?.id)?"mine":""}"><strong>${escapeHtml(m.sender?.fullName||m.sender?.email||"Team member")}</strong><small> · ${escapeHtml(m.createdAt||"")}</small><p>${escapeHtml(m.content||"")}</p></div>`).join(""):emptyState("◌","No messages yet","Send the first message to your project team.");$("#messages").scrollTop=$("#messages").scrollHeight;}
  catch(e){$("#messages").innerHTML=emptyState("◌","Messages unavailable","This project may not have a chat yet, or the chat endpoint returned an error.");}
}
function renderProfile() {
  const name=state.user?.fullName||"Workspace user";
  $("#page-content").innerHTML=`${pageHead("YOUR ACCOUNT","Profile","Your account details and current workspace identity.")}
    <div class="profile-grid"><div class="surface-card"><div class="profile-hero"><div class="avatar">${escapeHtml(initials(name))}</div><div><h3>${escapeHtml(name)}</h3><p>${escapeHtml(state.user?.email||"")}</p></div></div><hr style="border:0;border-top:1px solid var(--line);margin:22px 0">
      <div class="form-grid"><div><span class="small-label">USER ID</span><p style="font-size:12px;margin-top:7px">${escapeHtml(state.user?.id??"—")}</p></div><div><span class="small-label">ROLE</span><p style="font-size:12px;margin-top:7px">${escapeHtml(state.user?.role||"User")}</p></div><div><span class="small-label">PROJECT COUNT</span><p style="font-size:12px;margin-top:7px">${escapeHtml(state.user?.projectSize??state.projects.length)}</p></div></div><button class="btn btn-danger" id="profile-logout" style="margin-top:12px">Sign out</button></div>
      <div class="surface-card"><h3 class="section-title">Account security</h3><p class="section-subtitle">Use password reset if you need to regain access.</p><div class="notice">Your authentication token is stored in this browser's local storage and is sent as a Bearer token to protected API endpoints.</div><button class="btn btn-secondary" id="profile-reset">Reset password</button></div></div>`;
  $("#profile-logout").addEventListener("click",logout);$("#profile-reset").addEventListener("click",openForgotPassword);
}
async function renderBilling() {
  let sub=null;try{sub=await api("/api/subscriptions/user");}catch(e){}
  $("#page-content").innerHTML=`${pageHead("PLANS & BILLING","Subscription","Review your current plan or choose a new subscription.")}
    <div class="profile-grid"><div class="surface-card"><span class="eyebrow dark">CURRENT SUBSCRIPTION</span><h2 class="detail-title">${escapeHtml(sub?.planType||"Free / not available")}</h2><p class="detail-description">Status: <strong>${sub?.valid?"Valid":"Not confirmed"}</strong></p><p class="detail-description">Start: ${escapeHtml(sub?.subscriptionStartDate||"—")}<br>End: ${escapeHtml(sub?.subscriptionEndDate||"—")}</p><button class="btn btn-quiet" id="refresh-subscription">Refresh subscription</button></div>
    <div class="plan-card"><span class="eyebrow">WORKLY PRO</span><h2 class="section-title">More room for big ideas.</h2><divclass="plan-price">₹799 <span style="font-size:12px;color:var(--muted);font-weight:500">/ month</span></div><ul><li>Organize project work and issues</li><li>Bring your team into one workspace</li><li>Annual plan has a backend-calculated discount</li></ul><div class="inline-actions"><button class="btn btn-primary" id="pay-monthly">Choose monthly</button><button class="btn btn-secondary" id="pay-annual">Choose annual</button></div><p class="helper-text" style="margin-top:13px">Payment links are created by your existing Razorpay backend integration.</p></div></div>`;
  $("#refresh-subscription").addEventListener("click",()=>renderBilling());
  async function pay(plan){try{const result=await api(`/api/payments/${plan}`,{method:"POST"});const paymentUrl=result?.payment_link_url||result?.paymentLinkUrl||result?.url;if(paymentUrl)location.href=paymentUrl;else toast("Payment link was created, but the response did not include a payment URL.","error");}catch(e){toast(friendlyError(e.message),"error");}}
  $("#pay-monthly").addEventListener("click",()=>pay("MONTHLY"));$("#pay-annual").addEventListener("click",()=>pay("ANNUALLY"));
}
async function searchEverything(keyword) {
  if(!keyword){navigate("projects");return;}
  try{state.projects=await api(`/api/projects/search?keyword=${encodeURIComponent(keyword)}`);}catch(e){}
  try{state.issues=await api(`/api/issues/search?title=${encodeURIComponent(keyword)}`);}catch(e){}
  state.issueFilters={keyword};navigate("issues");
}
function openModal(eyebrow,title,content) { $("#modal-eyebrow").textContent=eyebrow;$("#modal-title").textContent=title;$("#modal-content").innerHTML=content;modal.showModal(); }
function bindModalClose() { $$("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>modal.close())); }
function logout() { state.token="";state.user=null;localStorage.removeItem("jwt");showAuth();setFormMessage("You have signed out.","success"); }
if(state.token) startApp(); else showAuth();