const state = {
  tasks: [],
  pendingTasks: [],
  members: [],
  users: [],
  editingTaskId: null,
  view: "kanban",
  filter: "all",
  mobileMenuOpen: false,
  role: localStorage.getItem("dashboardRole") || "member",
  userName: localStorage.getItem("dashboardUserName") || "",
  currentMemberId: null,
  notifications: [],
  modalTaskTemp: { attachments: [], comments: [] },
  search: "",
};

const els = {
  board: document.getElementById("board"),
  listBody: document.getElementById("listBody"),
  listEmpty: document.getElementById("listEmpty"),
  teamListMini: document.getElementById("teamListMini"),
  teamListFull: document.getElementById("teamListFull"),
  assignCheckboxes: document.getElementById("assignCheckboxes"),
  taskModal: document.getElementById("taskModal"),
  taskForm: document.getElementById("taskForm"),
  taskModalTitle: document.getElementById("taskModalTitle"),
  taskTitle: document.getElementById("taskTitle"),
  taskDescription: document.getElementById("taskDescription"),
  taskStatus: document.getElementById("taskStatus"),
  taskPriority: document.getElementById("taskPriority"),
  taskDue: document.getElementById("taskDue"),
  taskFollowUp: document.getElementById("taskFollowUp"),
  taskFileInput: document.getElementById("taskFileInput"),
  attachmentsList: document.getElementById("attachmentsList"),
  commentsPanel: document.getElementById("commentsPanel"),
  commentText: document.getElementById("commentText"),
  addCommentBtn: document.getElementById("addCommentBtn"),
  commentCount: document.getElementById("commentCount"),
  commentList: document.getElementById("commentList"),
  taskDeleteBtn: document.getElementById("taskDeleteBtn"),
  taskSubmitBtn: document.getElementById("taskSubmitBtn"),
  btnNewTask: document.getElementById("btnNewTask"),
  btnNewTaskBottom: document.getElementById("btnNewTaskBottom"),
  btnThemeToggle: document.getElementById("btnThemeToggle"),
  btnNotifications: document.getElementById("btnNotifications"),
  btnExport: document.getElementById("btnExport"),
  notificationCount: document.getElementById("notificationCount"),
  notificationsPopover: document.getElementById("notificationsPopover"),
  notificationList: document.getElementById("notificationList"),
  notificationsEmpty: document.getElementById("notificationsEmpty"),
  clearNotificationsBtn: document.getElementById("clearNotificationsBtn"),
  btnLogout: document.getElementById("btnLogout"),
  btnLogoutSidebar: document.getElementById("btnLogoutSidebar"),
  searchInput: document.getElementById("searchInput"),
  loginModal: document.getElementById("loginModal"),
  loginForm: document.getElementById("loginForm"),
  loginUsername: document.getElementById("loginUsername"),
  loginPassword: document.getElementById("loginPassword"),
  loginSubmitBtn: document.getElementById("loginSubmitBtn"),
  signupToggleBtn: document.getElementById("signupToggleBtn"),
  toastContainer: document.getElementById("toastContainer"),
  addMemberForm: document.getElementById("addMemberForm"),
  newMemberName: document.getElementById("newMemberName"),
  quickAddMember: document.getElementById("quickAddMember"),
  memberModal: document.getElementById("memberModal"),
  memberQuickForm: document.getElementById("memberQuickForm"),
  quickMemberName: document.getElementById("quickMemberName"),
  pageTitle: document.getElementById("pageTitle"),
  pageSub: document.getElementById("pageSub"),
  navApprovals: document.getElementById("navApprovals"),
  badgeListCount: document.getElementById("badgeListCount"),
  badgeHighCount: document.getElementById("badgeHighCount"),
  badgePendingCount: document.getElementById("badgePendingCount"),
  approvalsList: document.getElementById("approvalsList"),
  approvalsEmpty: document.getElementById("approvalsEmpty"),
  views: {
    kanban: document.getElementById("viewKanban"),
    list: document.getElementById("viewList"),
    team: document.getElementById("viewTeam"),
    approvals: document.getElementById("viewApprovals"),
  },
  mobileMenuBtn: document.getElementById("mobileMenuBtn"),
  sidebar: document.getElementById("sidebar"),
  sidebarScrim: document.getElementById("sidebarScrim"),
  mainActions: document.querySelector(".main-actions"),
};

const STATUS_META = { todo: "To do", progress: "In progress", done: "Done" };

const priorityLabel = (priority) => (priority === "high" ? "High" : "Normal");
const isAdmin = () => state.role === "admin";

function createId() {
  return Math.random().toString(36).slice(2, 10);
}

// Toast notification system
function showToast(message, type = "info", duration = 3000) {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  
  // Trigger animation after adding to DOM
  setTimeout(() => {
    // Animation plays automatically from CSS
    setTimeout(() => {
      // After duration, start exit animation
      toast.classList.add("toast--show");
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }, 10);
}

// Authentication helpers
async function login(username, password, isSignup = false) {
  try {
    const endpoint = isSignup ? "/api/signup" : "/api/login";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Auth failed");
    localStorage.setItem("authToken", data.token);
    localStorage.setItem("authUser", JSON.stringify(data.user));
    state.userName = data.user.username;
    state.role = data.user.role || "member"; // Use role from server
    els.loginModal.close();
    renderAll();
    showToast(`Welcome, ${username}! You are a ${state.role}`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

function logout() {
  localStorage.removeItem("authToken");
  localStorage.removeItem("authUser");
  state.userName = "";
  state.role = "member";
  els.loginModal.showModal();
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || "Request failed");
  }
  if (res.status === 204) return null;
  return res.json();
}

function filteredTasks() {
  const visibleTasks = isAdmin()
    ? state.tasks
    : state.tasks.filter((t) => state.currentMemberId && t.assignees.includes(state.currentMemberId));
  let filtered = visibleTasks;
  if (state.filter === "high") filtered = filtered.filter((t) => t.priority === "high");
  if (state.filter === "dueSoon") {
    const now = new Date();
    const in7 = new Date();
    in7.setDate(now.getDate() + 7);
    filtered = filtered.filter((t) => t.due && new Date(t.due) <= in7);
  }
  if (state.filter === "mine") {
    filtered = filtered.filter((t) => state.currentMemberId && Array.isArray(t.assignees) && t.assignees.includes(state.currentMemberId));
  }
  if (state.filter === "attachments") {
    filtered = filtered.filter((t) => Array.isArray(t.attachments) && t.attachments.length > 0);
  }
  if (state.search) {
    filtered = filtered.filter((t) => t.title.toLowerCase().includes(state.search.toLowerCase()));
  }
  return filtered;
}

function renderRoleBar() {
  let bar = document.getElementById("roleBar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "roleBar";
    bar.style.display = "flex";
    bar.style.gap = "8px";
    bar.style.alignItems = "center";
    bar.style.marginRight = "8px";
    bar.innerHTML = `
      <input id="userNameInput" type="text" placeholder="Your name" style="height:38px;padding:0 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);min-width:120px;" />
      <select id="roleSelect" style="height:38px;padding:0 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);">
        <option value="member">Member</option>
        <option value="admin">Admin</option>
      </select>
    `;
    els.mainActions.prepend(bar);
    bar.querySelector("#roleSelect").addEventListener("change", (e) => {
      state.role = e.target.value;
      localStorage.setItem("dashboardRole", state.role);
      if (state.role !== "admin" && state.view === "approvals") state.view = "kanban";
      renderAll();
    });
    bar.querySelector("#userNameInput").addEventListener("change", (e) => {
      state.userName = e.target.value.trim() || "Member";
      localStorage.setItem("dashboardUserName", state.userName);
      syncCurrentMemberId();
      renderAll();
    });
  }
  const roleSelect = bar.querySelector("#roleSelect");
  if (state.userName === "owner") {
    state.role = "admin";
    localStorage.setItem("dashboardRole", "admin");
    roleSelect.value = "admin";
    roleSelect.disabled = true;
    roleSelect.title = "Owner is always admin";
  } else {
    roleSelect.disabled = false;
    roleSelect.title = "";
    roleSelect.value = state.role;
  }
  bar.querySelector("#userNameInput").value = state.userName;
  bar.querySelector("#userNameInput").disabled = true;
}

function renderBoard() {
  const tasks = filteredTasks();
  const columns = ["todo", "progress", "done"];
  els.board.innerHTML = columns
    .map((status) => {
      const inCol = tasks.filter((t) => t.status === status);
      return `
      <article class="column column--${status}" data-status="${status}">
        <header class="column-head"><span>${STATUS_META[status]}</span><span class="count">${inCol.length}</span></header>
        <div class="column-body" data-droppable="${status}">
          ${inCol
            .map(
              (task) => `
              <article class="task-card ${task.priority === "high" ? "task-card--high" : ""}" data-task-id="${task.id}" draggable="true">
                <div class="task-card-header">
                  <h3 class="task-card-title">${task.title}</h3>
                  <button class="status-cycle-btn ${!isAdmin() ? 'disabled' : ''}" data-task-id="${task.id}" data-status="${task.status}" title="Click to advance status">
                    ${STATUS_META[task.status]}
                  </button>
                </div>
                <div class="task-card-meta">
                  <span class="tag">${priorityLabel(task.priority)}</span>
                  ${task.due ? `<span class="tag tag-due">Due ${task.due}</span>` : ""}
                  ${Array.isArray(task.attachments) && task.attachments.length ? `<span class="tag tag-attachment">${task.attachments.length} attachment${task.attachments.length === 1 ? "" : "s"}</span>` : ""}
                  ${Array.isArray(task.comments) && task.comments.length ? `<span class="tag tag-comment">${task.comments.length} comment${task.comments.length === 1 ? "" : "s"}</span>` : ""}
                </div>
              </article>`
            )
            .join("")}
        </div>
      </article>`;
    })
    .join("");

  els.board.querySelectorAll(".task-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      // Don't open modal if clicking status button
      if (e.target.closest(".status-cycle-btn")) return;
      openTaskModal(card.dataset.taskId);
    });
  });

  // Status cycle button handlers
  els.board.querySelectorAll(".status-cycle-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const taskId = btn.dataset.taskId;
      const currentStatus = btn.dataset.status;
      const statusCycle = ["todo", "progress", "done"];
      const currentIdx = statusCycle.indexOf(currentStatus);
      const newStatus = statusCycle[(currentIdx + 1) % statusCycle.length];
      
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !isAdmin()) return;
      
      task.status = newStatus;
      btn.dataset.status = newStatus;
      btn.textContent = STATUS_META[newStatus];
      
      // Update server
      await api(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ status: newStatus }) });
      renderAll();
      showToast(`Task moved to ${STATUS_META[newStatus]}`, "success");
    });
  });

  // Initialize Sortable.js for drag-and-drop between columns
  els.board.querySelectorAll("[data-droppable]").forEach((zone) => {
    Sortable.create(zone, {
      group: "tasks",
      animation: 200,
      ghostClass: "sortable-ghost",
      dragClass: "sortable-drag",
      forceFallback: false,
      onEnd: async (evt) => {
        if (!isAdmin()) return;
        const taskId = evt.item.dataset.taskId;
        const newStatus = evt.to.dataset.droppable;
        const task = state.tasks.find((t) => t.id === taskId);
        
        if (task && task.status !== newStatus) {
          task.status = newStatus;
          await api(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify({ status: newStatus }) });
          renderAll();
          showToast(`Task moved to ${STATUS_META[newStatus]}!`, "success");
        }
      }
    });
  });
}

function renderList() {
  const tasks = filteredTasks();
  els.listBody.innerHTML = tasks
    .map(
      (task) => `
      <tr data-task-id="${task.id}">
        <td><strong>${task.title}</strong></td>
        <td>${STATUS_META[task.status]}</td>
        <td>${priorityLabel(task.priority)}</td>
        <td>${task.due || "—"}</td>
        <td>${task.followUp || "—"}</td>
        <td>${task.assignees.length || 0}</td>
        <td>${STATUS_META[task.status]}</td>
      </tr>`
    )
    .join("");
  els.listEmpty.hidden = tasks.length !== 0;
  els.listBody.querySelectorAll("tr").forEach((row) => {
    row.addEventListener("click", () => openTaskModal(row.dataset.taskId));
  });
}

function renderMembers() {
  // Mini member list (in sidebar)
  els.teamListMini.innerHTML = state.members
    .map((m) => `<li><span class="avatar">${m.name.slice(0, 1).toUpperCase()}</span><span class="name">${m.name}</span><span class="dot ${m.role === 'admin' ? 'dot--admin' : ''}"></span></li>`)
    .join("");

  // Full user list (Team section)
  els.teamListFull.innerHTML = state.users.length === 0 
    ? `<p style="padding:16px;text-align:center;color:var(--text-muted);">No team members yet</p>`
    : state.users
      .map(
        (user) => `
        <li class="team-user-item">
          <span class="avatar">${user.username.slice(0, 1).toUpperCase()}</span>
          <div class="team-user-info">
            <strong>${user.username}</strong>
            <span style="display:block;font-size:12px;color:var(--text-muted);margin-top:4px;">${user.role}</span>
          </div>
          ${isAdmin() ? `
          <select class="team-role-select" data-user-id="${user.id}" data-username="${user.username}" style="min-width:120px;">
            <option value="member" ${user.role === 'member' ? 'selected' : ''}>Member</option>
            <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
          </select>
          ` : ''}
        </li>`
      )
      .join("");

  // Add role change handlers (admin only)
  if (isAdmin()) {
    els.teamListFull.querySelectorAll(".team-role-select").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const userId = sel.dataset.userId;
        const username = sel.dataset.username;
        const newRole = sel.value;
        
        try {
          await api(`/api/users/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role: newRole }) });
          await refreshState();
          showToast(`${username} is now a ${newRole}!`, "success");
        } catch (err) {
          showToast(err.message || "Could not update role", "error");
          await refreshState();
        }
      });
    });
  }

  // Task assignment checkboxes (from old members for backward compatibility)
  els.assignCheckboxes.innerHTML = state.members
    .map((m) => `<label><input type="checkbox" value="${m.id}" /><span>${m.name}</span></label>`)
    .join("");
}

function renderApprovals() {
  if (!isAdmin()) {
    els.approvalsList.innerHTML = "";
    els.approvalsEmpty.hidden = false;
    return;
  }
  els.approvalsList.innerHTML = state.pendingTasks
    .map(
      (p) => `
      <article class="approval-card">
        <h3>${p.title}</h3>
        <div class="approval-meta">Requested by <strong>${p.requester || "Member"}</strong></div>
        <p class="approval-desc">${p.description || "No description."}</p>
        <div class="approval-actions">
          <button class="btn-approve" data-approve-id="${p.id}">Approve</button>
          <button class="btn-reject" data-reject-id="${p.id}">Reject</button>
        </div>
      </article>`
    )
    .join("");
  els.approvalsEmpty.hidden = state.pendingTasks.length > 0;

  els.approvalsList.querySelectorAll("[data-approve-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/tasks/approve/${btn.dataset.approveId}`, { method: "POST" });
        showToast("Task approved and added to board!", "success");
        await refreshState();
      } catch (err) {
        showToast("Could not approve task", "error");
      }
    });
  });
  els.approvalsList.querySelectorAll("[data-reject-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await api(`/api/tasks/reject/${btn.dataset.rejectId}`, { method: "DELETE" });
        showToast("Task request rejected", "info");
        await refreshState();
      } catch (err) {
        showToast("Could not reject task", "error");
      }
    });
  });
}

function renderHeader() {
  const copy = {
    kanban: ["Kanban", "Shared board across your team."],
    list: ["List", "Browse tasks in a compact table view."],
    team: ["Team", "Add people and assign them to tasks."],
    approvals: ["Task approval", "Review submitted task requests from members."],
  };
  const [title, sub] = copy[state.view];
  els.pageTitle.textContent = title;
  els.pageSub.textContent = sub;
}

function renderViews() {
  if (!isAdmin() && state.view === "approvals") state.view = "kanban";
  Object.entries(els.views).forEach(([k, viewEl]) => {
    viewEl.hidden = k !== state.view;
  });
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.setAttribute("data-active", String(btn.dataset.view === state.view));
  });
}

function renderFilters() {
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.setAttribute("data-active", String(btn.dataset.filter === state.filter));
  });
}

function renderBadges() {
  const visibleTasks = filteredTasks();
  els.badgeListCount.textContent = String(visibleTasks.length);
  els.badgeHighCount.textContent = String(visibleTasks.filter((t) => t.priority === "high").length);
  els.badgePendingCount.textContent = String(state.pendingTasks.length);
  els.navApprovals.hidden = !isAdmin();
}

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / 1024 ** index).toFixed(1)} ${units[index]}`;
}

function getMemberName(id) {
  return state.members.find((m) => m.id === id)?.name || "Unassigned";
}

function renderAttachments() {
  const attachments = state.modalTaskTemp.attachments || [];
  if (!attachments.length) {
    els.attachmentsList.innerHTML = "<p class=\"empty-hint\">No attachments added.</p>";
    return;
  }
  els.attachmentsList.innerHTML = attachments
    .map(
      (file) => `
        <div class="attachment-item" data-attachment-id="${file.id}">
          <div>
            <strong>${file.name}</strong>
            <span>${formatBytes(file.size)}</span>
          </div>
          <button type="button" class="btn btn-ghost btn-inline btn-remove-attachment" data-attachment-id="${file.id}">Remove</button>
        </div>`
    )
    .join("");
  els.attachmentsList.querySelectorAll(".btn-remove-attachment").forEach((button) => {
    button.addEventListener("click", () => {
      removeAttachment(button.dataset.attachmentId);
    });
  });
}

function removeAttachment(id) {
  state.modalTaskTemp.attachments = state.modalTaskTemp.attachments.filter((item) => item.id !== id);
  renderAttachments();
}

function renderComments() {
  const comments = state.modalTaskTemp.comments || [];
  els.commentCount.textContent = String(comments.length);
  if (!comments.length) {
    els.commentList.innerHTML = "<p class=\"empty-hint\">No comments yet.</p>";
    return;
  }
  els.commentList.innerHTML = comments
    .map(
      (comment) => `
        <article class="comment-item">
          <div>
            <strong>${comment.author || "Guest"}</strong>
            <span>${new Date(comment.createdAt).toLocaleString()}</span>
          </div>
          <p>${comment.text}</p>
        </article>`
    )
    .join("");
}

function addComment() {
  const text = els.commentText.value.trim();
  if (!text) return;
  const comment = {
    id: createId(),
    author: state.userName || "Guest",
    text,
    createdAt: new Date().toISOString(),
  };
  state.modalTaskTemp.comments = [...(state.modalTaskTemp.comments || []), comment];
  els.commentText.value = "";
  renderComments();
}

function addNotification(message) {
  if (!message || state.notifications.some((note) => note.message === message)) return;
  state.notifications.unshift({
    id: createId(),
    message,
    createdAt: new Date().toISOString(),
  });
  if (state.notifications.length > 10) state.notifications.length = 10;
  renderNotifications();
}

function renderNotifications() {
  els.notificationCount.textContent = String(state.notifications.length);
  if (!state.notifications.length) {
    els.notificationList.innerHTML = "";
    els.notificationsEmpty.hidden = false;
    return;
  }
  els.notificationsEmpty.hidden = true;
  els.notificationList.innerHTML = state.notifications
    .map(
      (notification) => `
        <li class="notification-item">
          <span>${notification.message}</span>
          <small>${new Date(notification.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
        </li>`
    )
    .join("");
}

function toggleNotificationsPopover() {
  els.notificationsPopover.hidden = !els.notificationsPopover.hidden;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function generateNotifications(previousTasks = [], nextTasks = []) {
  const previousById = new Map(previousTasks.map((task) => [task.id, task]));
  nextTasks.forEach((task) => {
    const previous = previousById.get(task.id);
    if (previous && previous.status !== task.status) {
      addNotification(`Task "${task.title}" moved to ${STATUS_META[task.status]}.`);
    }
    if (state.currentMemberId && task.assignees.includes(state.currentMemberId) && task.due) {
      const now = new Date();
      const dueDate = new Date(task.due);
      const isSoon = dueDate >= now && dueDate <= addDays(now, 2);
      const wasSoon = previous && previous.due && new Date(previous.due) >= now && new Date(previous.due) <= addDays(now, 2);
      if (isSoon && !wasSoon) {
        addNotification(`Task "${task.title}" is due soon on ${task.due}.`);
      }
    }
  });
}

function exportTasks() {
  const tasks = filteredTasks();
  if (!tasks.length) {
    showToast("No tasks available to export.", "info");
    return;
  }

  const headers = ["Title", "Status", "Priority", "Due", "Follow-up", "Assigned", "Attachments", "Comments"];
  const rows = tasks.map((task) => [
    task.title,
    STATUS_META[task.status],
    priorityLabel(task.priority),
    task.due || "",
    task.followUp || "",
    task.assignees.map(getMemberName).join("; "),
    (Array.isArray(task.attachments) ? task.attachments.map((item) => item.name).join("; ") : ""),
    (Array.isArray(task.comments) ? task.comments.map((comment) => `${comment.author}: ${comment.text}`).join(" | ") : ""),
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((value) => `"${String(value || "").replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "tasks-export.csv";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  showToast("Task export downloaded.", "success");
}

function renderAll() {
  renderRoleBar();
  renderBoard();
  renderList();
  renderMembers();
  renderApprovals();
  renderHeader();
  renderViews();
  renderFilters();
  renderBadges();
  renderNotifications();
  els.taskSubmitBtn.textContent = isAdmin() ? "Save" : "Send request";
}

function openTaskModal(taskId = null) {
  if (!isAdmin() && taskId) return;
  state.editingTaskId = taskId;
  const task = taskId ? state.tasks.find((t) => t.id === taskId) : null;
  els.taskModalTitle.textContent = task ? "Edit task" : "New task";
  els.taskDeleteBtn.hidden = !task || !isAdmin();
  els.taskTitle.value = task?.title || "";
  els.taskDescription.value = task?.description || "";
  els.taskStatus.value = task?.status || "todo";
  els.taskPriority.value = task?.priority || "normal";
  els.taskDue.value = task?.due || "";
  els.taskFollowUp.value = task?.followUp || "";
  state.modalTaskTemp = {
    attachments: task?.attachments ? [...task.attachments] : [],
    comments: task?.comments ? [...task.comments] : [],
  };
  els.assignCheckboxes.querySelectorAll("input[type='checkbox']").forEach((box) => {
    box.checked = Boolean(Array.isArray(task?.assignees) && task.assignees.includes(box.value));
  });
  els.taskFileInput.value = "";
  els.commentText.value = "";
  renderAttachments();
  renderComments();
  els.taskModal.showModal();
}

function closeTaskModal() {
  els.taskModal.close();
  state.editingTaskId = null;
}

function syncCurrentMemberId() {
  const normalized = state.userName.trim().toLowerCase();
  const match = state.members.find((m) => m.name.trim().toLowerCase() === normalized);
  state.currentMemberId = match?.id || null;
}

async function refreshState() {
  const previousTasks = state.tasks ? [...state.tasks] : [];
  const payload = await api("/api/state");
  state.tasks = payload.tasks || [];
  state.members = payload.members || [];
  state.pendingTasks = payload.pendingTasks || [];
  
  // Fetch users for team display
  try {
    const usersPayload = await api("/api/users");
    state.users = usersPayload.users || [];
  } catch (err) {
    state.users = [];
  }
  
  syncCurrentMemberId();
  generateNotifications(previousTasks, state.tasks);
  renderAll();
}

function initEvents() {
  // Check for existing auth token
  const authToken = localStorage.getItem("authToken");
  const authUser = localStorage.getItem("authUser");
  
  if (authToken && authUser) {
    const user = JSON.parse(authUser);
    state.userName = user.username;
    state.role = user.role || "member"; // Use role from stored user data
  } else {
    // Show login modal if not authenticated
    state.userName = "";
    state.role = "admin"; // Default to admin for demo purposes, but can be set to "member" if desired
    els.loginModal.showModal();
  }
  
  // Login form submission
  if (els.loginForm) {
    els.loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = els.loginUsername.value.trim();
      const password = els.loginPassword.value.trim();
      const isSignup = els.loginSubmitBtn.textContent === "Sign up";
      
      if (!username || !password) {
        showToast("Username and password required", "error");
        return;
      }
      
      await login(username, password, isSignup);
    });
  }
  
  // Toggle between login and signup
  if (els.signupToggleBtn) {
    els.signupToggleBtn.addEventListener("click", () => {
      const isSignup = els.loginSubmitBtn.textContent === "Log in";
      els.loginSubmitBtn.textContent = isSignup ? "Sign up" : "Log in";
      els.signupToggleBtn.textContent = isSignup ? "Already have account? Log in" : "Don't have account? Sign up";
    });
  }
  
  // Logout handler (if logout button exists)
  const logoutBtn = document.querySelector("[data-logout]");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
  }

  // Keep current role, don't override with "admin"
  localStorage.setItem("dashboardUserName", state.userName);
  localStorage.setItem("dashboardRole", state.role);

  els.btnNewTask.addEventListener("click", () => openTaskModal());
  els.btnNewTaskBottom.addEventListener("click", () => openTaskModal());
  els.taskForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const assignees = [...els.assignCheckboxes.querySelectorAll("input:checked")].map((n) => n.value);
    const payload = {
      title: els.taskTitle.value.trim(),
      description: els.taskDescription.value.trim(),
      status: els.taskStatus.value,
      priority: els.taskPriority.value,
      due: els.taskDue.value,
      followUp: els.taskFollowUp.value,
      assignees,
      attachments: state.modalTaskTemp.attachments || [],
      comments: state.modalTaskTemp.comments || [],
    };
    if (!payload.title) return;

    try {
      if (state.editingTaskId && isAdmin()) {
        await api(`/api/tasks/${state.editingTaskId}`, { method: "PATCH", body: JSON.stringify(payload) });
        showToast("Task updated successfully!", "success");
      } else if (isAdmin()) {
        await api("/api/tasks", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Task created!", "success");
      } else {
        await api("/api/tasks/request", {
          method: "POST",
          body: JSON.stringify({ ...payload, requester: state.userName || "Member" }),
        });
        showToast("Task request sent to admin for approval!", "info");
      }
      closeTaskModal();
      await refreshState();
    } catch (err) {
      showToast(err.message || "Could not save task.", "error");
    }
  });

  els.taskDeleteBtn.addEventListener("click", async () => {
    if (!state.editingTaskId || !isAdmin()) return;
    try {
      await api(`/api/tasks/${state.editingTaskId}`, { method: "DELETE" });
      showToast("Task deleted!", "success");
      closeTaskModal();
      await refreshState();
    } catch (err) {
      showToast("Could not delete task", "error");
    }
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => btn.addEventListener("click", closeTaskModal));
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      renderAll();
    });
  });
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      renderAll();
    });
  });

  els.addMemberForm.addEventListener("submit", async (e) => {
    if (!isAdmin()) return;
    e.preventDefault();
    const name = els.newMemberName.value.trim();
    if (!name) return;
    try {
      await api("/api/members", { method: "POST", body: JSON.stringify({ name }) });
      showToast(`Added ${name} to team!`, "success");
    } catch (err) {
      showToast(err.message || "Could not add member.", "error");
      return;
    }
    els.newMemberName.value = "";
    await refreshState();
  });

  els.quickAddMember.addEventListener("click", () => {
    if (!isAdmin()) return;
    els.memberModal.showModal();
    els.quickMemberName.value = "";
    els.quickMemberName.focus();
  });
  els.memberQuickForm.addEventListener("submit", async (e) => {
    if (!isAdmin()) return;
    e.preventDefault();
    const name = els.quickMemberName.value.trim();
    if (!name) return;
    try {
      await api("/api/members", { method: "POST", body: JSON.stringify({ name }) });
      showToast(`Added ${name} to team!`, "success");
      els.memberModal.close();
      await refreshState();
    } catch (err) {
      showToast(err.message || "Could not add member.", "error");
    }
  });
  document.querySelectorAll("[data-close-member]").forEach((btn) => {
    btn.addEventListener("click", () => els.memberModal.close());
  });

  els.btnThemeToggle.addEventListener("click", () => {
    const html = document.documentElement;
    html.dataset.theme = html.dataset.theme === "light" ? "dark" : "light";
  });

  els.btnNotifications.addEventListener("click", () => {
    toggleNotificationsPopover();
  });

  els.clearNotificationsBtn.addEventListener("click", () => {
    state.notifications = [];
    renderNotifications();
  });

  els.btnExport.addEventListener("click", () => {
    exportTasks();
  });

  els.taskFileInput.addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []);
    const newAttachments = files.map((file) => ({
      id: createId(),
      name: file.name,
      type: file.type,
      size: file.size,
      uploadedAt: new Date().toISOString(),
    }));
    state.modalTaskTemp.attachments = [...(state.modalTaskTemp.attachments || []), ...newAttachments];
    renderAttachments();
    els.taskFileInput.value = "";
  });

  els.addCommentBtn.addEventListener("click", () => addComment());
  els.commentText.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addComment();
    }
  });

  els.btnLogout.addEventListener("click", () => {
    logout();
  });

  els.btnLogoutSidebar.addEventListener("click", () => {
    logout();
  });

  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value.trim();
    renderAll();
  });

  els.mobileMenuBtn.addEventListener("click", () => {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    els.sidebar.classList.toggle("is-open", state.mobileMenuOpen);
    els.sidebarScrim.hidden = !state.mobileMenuOpen;
  });
  els.sidebarScrim.addEventListener("click", () => {
    state.mobileMenuOpen = false;
    els.sidebar.classList.remove("is-open");
    els.sidebarScrim.hidden = true;
  });

  document.addEventListener("click", (event) => {
    if (!els.notificationsPopover.contains(event.target) && !els.btnNotifications.contains(event.target)) {
      els.notificationsPopover.hidden = true;
    }
  });

  setInterval(refreshState, 5000);
}

initEvents();
await refreshState();
