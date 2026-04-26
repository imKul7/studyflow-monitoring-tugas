/* ================================
   STUDYFLOW - APP LOGIC
   ================================ */

const STORAGE_KEY = "studyflow_tasks_v1";
const HISTORY_KEY = "studyflow_history_v1";

let tasks = [];
let histories = [];
let editingTaskId = null;
let currentCalendarDate = new Date();

const elements = {
    
  todayDate: document.getElementById("todayDate"),
  
  themeToggle: document.getElementById("themeToggle"),

calendarMonthTitle: document.getElementById("calendarMonthTitle"),
calendarGrid: document.getElementById("calendarGrid"),
prevMonthBtn: document.getElementById("prevMonthBtn"),
nextMonthBtn: document.getElementById("nextMonthBtn"),

  nearestDeadline: document.getElementById("nearestDeadline"),
  nearestCourse: document.getElementById("nearestCourse"),

  statTotal: document.getElementById("statTotal"),
  statActive: document.getElementById("statActive"),
  statDone: document.getElementById("statDone"),
  statUrgent: document.getElementById("statUrgent"),

  completionRate: document.getElementById("completionRate"),
  progressCircle: document.querySelector(".progress-circle"),
  highPriorityCount: document.getElementById("highPriorityCount"),
  todayTaskCount: document.getElementById("todayTaskCount"),
  overdueCount: document.getElementById("overdueCount"),

  taskForm: document.getElementById("taskForm"),
  taskId: document.getElementById("taskId"),
  taskName: document.getElementById("taskName"),
  courseName: document.getElementById("courseName"),
  deadlineDate: document.getElementById("deadlineDate"),
  priorityLevel: document.getElementById("priorityLevel"),
  progressValue: document.getElementById("progressValue"),
  taskNote: document.getElementById("taskNote"),

  submitButton: document.getElementById("submitButton"),
  cancelEditButton: document.getElementById("cancelEditButton"),

  searchInput: document.getElementById("searchInput"),
  statusFilter: document.getElementById("statusFilter"),
  priorityFilter: document.getElementById("priorityFilter"),
  sortFilter: document.getElementById("sortFilter"),

  taskList: document.getElementById("taskList"),
  emptyState: document.getElementById("emptyState"),
  
  historyList: document.getElementById("historyList"),
emptyHistory: document.getElementById("emptyHistory"),
clearHistoryBtn: document.getElementById("clearHistoryBtn"),

  toast: document.getElementById("toast"),
  toastMessage: document.getElementById("toastMessage")
};

document.addEventListener("DOMContentLoaded", init);

function init() {
  tasks = loadTasks();
  histories = loadHistory();

  setTodayDate();
  loadTheme();
  attachEvents();
  renderApp();
  sendDeadlineReminder();
}

function attachEvents() {
  elements.taskForm.addEventListener("submit", handleSubmitTask);
  elements.cancelEditButton.addEventListener("click", resetForm);

  elements.searchInput.addEventListener("input", renderTaskList);
  elements.statusFilter.addEventListener("change", renderTaskList);
  elements.priorityFilter.addEventListener("change", renderTaskList);
  elements.sortFilter.addEventListener("change", renderTaskList);

  elements.taskList.addEventListener("click", handleTaskAction);
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.clearHistoryBtn.addEventListener("click", clearHistory);

elements.prevMonthBtn.addEventListener("click", () => {
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
  renderCalendar();
});

elements.nextMonthBtn.addEventListener("click", () => {
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
  renderCalendar();
});
}

/* ================================
   FORM HANDLER
   ================================ */

function handleSubmitTask(event) {
  event.preventDefault();

  const taskData = getFormData();

  if (!taskData) {
    showToast("Lengkapi data tugas terlebih dahulu.");
    return;
  }

  if (editingTaskId) {
    const oldTask = tasks.find((task) => task.id === editingTaskId);
    tasks = tasks.map((task) => {
      if (task.id === editingTaskId) {
        return {
          ...task,
          ...taskData,
          updatedAt: new Date().toISOString()
        };
      }

      return task;
    });

    showToast("Tugas berhasil diperbarui.");
  } else {
    const newTask = {
      id: createId(),
      ...taskData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    addHistory(
  "edit",
  "Tugas diperbarui",
  `${oldTask ? oldTask.name : taskData.name} berhasil diperbarui.`
);

    tasks.unshift(newTask);

addHistory(
  "add",
  "Tugas ditambahkan",
  `${newTask.name} dari mata kuliah ${newTask.course} berhasil ditambahkan.`
);

requestNotificationAccess();
showToast("Tugas berhasil ditambahkan.");
  }

  saveTasks();
  resetForm();
  renderApp();
}

function getFormData() {
  const name = elements.taskName.value.trim();
  const course = elements.courseName.value.trim();
  const deadline = elements.deadlineDate.value;
  const priority = elements.priorityLevel.value;
  const progress = Number(elements.progressValue.value);
  const note = elements.taskNote.value.trim();

  if (!name || !course || !deadline || !priority) {
    return null;
  }

  return {
    name,
    course,
    deadline,
    priority,
    progress,
    note,
    status: progress === 100 ? "Selesai" : "Belum Selesai"
  };
}

function resetForm() {
  editingTaskId = null;

  elements.taskForm.reset();
  elements.taskId.value = "";
  elements.submitButton.textContent = "Simpan Tugas";
  elements.cancelEditButton.classList.add("hidden");
}

/* ================================
   TASK ACTION
   ================================ */

function handleTaskAction(event) {
  const button = event.target.closest("button");

  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "toggle") {
    toggleTaskStatus(id);
  }

  if (action === "edit") {
    startEditTask(id);
  }

  if (action === "delete") {
    deleteTask(id);
  }
}

function toggleTaskStatus(id) {
  const selectedTask = tasks.find((task) => task.id === id);

  tasks = tasks.map((task) => {
    if (task.id !== id) return task;

    const done = isTaskDone(task);

    return {
      ...task,
      status: done ? "Belum Selesai" : "Selesai",
      progress: done ? 75 : 100,
      updatedAt: new Date().toISOString()
    };
  });

  if (selectedTask) {
    const oldStatus = isTaskDone(selectedTask) ? "Selesai" : "Belum Selesai";
    const newStatus = oldStatus === "Selesai" ? "Belum Selesai" : "Selesai";

    addHistory(
      "status",
      "Status tugas diubah",
      `${selectedTask.name} diubah dari ${oldStatus} menjadi ${newStatus}.`
    );
  }

  saveTasks();
  renderApp();
  showToast("Status tugas berhasil diubah.");
}

function startEditTask(id) {
  const task = tasks.find((item) => item.id === id);

  if (!task) return;

  editingTaskId = id;

  elements.taskId.value = task.id;
  elements.taskName.value = task.name;
  elements.courseName.value = task.course;
  elements.deadlineDate.value = task.deadline;
  elements.priorityLevel.value = task.priority;
  elements.progressValue.value = String(task.progress);
  elements.taskNote.value = task.note;

  elements.submitButton.textContent = "Update Tugas";
  elements.cancelEditButton.classList.remove("hidden");

  document.getElementById("form-section").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  showToast("Mode edit tugas aktif.");
}

function deleteTask(id) {
  const selectedTask = tasks.find((task) => task.id === id);

  const confirmDelete = confirm("Yakin ingin menghapus tugas ini?");

  if (!confirmDelete) return;

  tasks = tasks.filter((task) => task.id !== id);

  if (selectedTask) {
    addHistory(
      "delete",
      "Tugas dihapus",
      `${selectedTask.name} dari mata kuliah ${selectedTask.course} telah dihapus.`
    );
  }

  saveTasks();
  renderApp();
  showToast("Tugas berhasil dihapus.");
}

/* ================================
   RENDER APP
   ================================ */

function renderApp() {
  renderDashboard();
  renderNearestDeadline();
  renderCalendar();
  renderHistory();
  renderTaskList();
}

function renderDashboard() {
  const total = tasks.length;
  const done = tasks.filter((task) => isTaskDone(task)).length;
  const active = total - done;

  const urgent = tasks.filter((task) => {
    const daysLeft = getDaysLeft(task.deadline);
    return !isTaskDone(task) && daysLeft >= 0 && daysLeft <= 3;
  }).length;

  const highPriority = tasks.filter((task) => {
    return !isTaskDone(task) && task.priority === "Tinggi";
  }).length;

  const todayTasks = tasks.filter((task) => {
    return !isTaskDone(task) && getDaysLeft(task.deadline) === 0;
  }).length;

  const overdue = tasks.filter((task) => {
    return !isTaskDone(task) && getDaysLeft(task.deadline) < 0;
  }).length;

  const completion = total === 0 ? 0 : Math.round((done / total) * 100);

  elements.statTotal.textContent = total;
  elements.statActive.textContent = active;
  elements.statDone.textContent = done;
  elements.statUrgent.textContent = urgent;

  elements.highPriorityCount.textContent = highPriority;
  elements.todayTaskCount.textContent = todayTasks;
  elements.overdueCount.textContent = overdue;

  elements.completionRate.textContent = `${completion}%`;
  elements.progressCircle.style.setProperty("--progress", `${completion}%`);
}

function renderNearestDeadline() {
  const activeTasks = tasks
    .filter((task) => !isTaskDone(task))
    .sort((a, b) => parseDate(a.deadline) - parseDate(b.deadline));

  if (tasks.length === 0) {
    elements.nearestDeadline.textContent = "Belum ada tugas";
    elements.nearestCourse.textContent = "Tambahkan tugas pertamamu";
    return;
  }

  if (activeTasks.length === 0) {
    elements.nearestDeadline.textContent = "Semua tugas selesai";
    elements.nearestCourse.textContent = "Kerja bagus, pertahankan ritmemu";
    return;
  }

  const nearest = activeTasks[0];
  const daysLeft = getDaysLeft(nearest.deadline);
  const deadlineInfo = getDeadlineInfo(daysLeft, false);

  elements.nearestDeadline.textContent = nearest.name;
  elements.nearestCourse.textContent = `${nearest.course} • ${formatDate(nearest.deadline)} • ${deadlineInfo.text}`;
}

function renderTaskList() {
  const filteredTasks = getFilteredTasks();

  if (filteredTasks.length === 0) {
    elements.taskList.innerHTML = "";
    showEmptyState();
    return;
  }

  elements.emptyState.classList.add("hidden");

  elements.taskList.innerHTML = filteredTasks
    .map((task) => createTaskCard(task))
    .join("");
}

function renderCalendar() {
  const year = currentCalendarDate.getFullYear();
  const month = currentCalendarDate.getMonth();

  elements.calendarMonthTitle.textContent = currentCalendarDate.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric"
  });

  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  const startDay = firstDayOfMonth.getDay();
  const totalDays = lastDayOfMonth.getDate();

  const previousMonthLastDate = new Date(year, month, 0).getDate();

  const calendarCells = [];

  for (let i = startDay - 1; i >= 0; i--) {
    const dayNumber = previousMonthLastDate - i;
    calendarCells.push(createCalendarDay(dayNumber, true, null));
  }

  for (let day = 1; day <= totalDays; day++) {
    const dateString = toDateInputValue(new Date(year, month, day));
    calendarCells.push(createCalendarDay(day, false, dateString));
  }

  while (calendarCells.length % 7 !== 0) {
    const nextDay = calendarCells.length - (startDay + totalDays) + 1;
    calendarCells.push(createCalendarDay(nextDay, true, null));
  }

  elements.calendarGrid.innerHTML = calendarCells.join("");
}

function createCalendarDay(dayNumber, muted, dateString) {
  const todayString = toDateInputValue(new Date());
  const isToday = dateString === todayString;

  const tasksOnDate = dateString
    ? tasks.filter((task) => task.deadline === dateString)
    : [];

  const taskItems = tasksOnDate
    .map((task) => {
      const priorityKey = getPriorityKey(task.priority);
      const doneClass = isTaskDone(task) ? "done" : "";

      return `
        <span class="calendar-task ${priorityKey} ${doneClass}">
          ${escapeHTML(task.name)}
        </span>
      `;
    })
    .join("");

  return `
    <div class="calendar-day ${muted ? "muted" : ""} ${isToday ? "today" : ""}">
      <div class="calendar-date">
        <strong>${dayNumber}</strong>
        ${isToday ? "<small>Hari ini</small>" : ""}
      </div>

      ${taskItems}
    </div>
  `;
}

function loadTheme() {
  const savedTheme = localStorage.getItem("studyflow_theme");

  if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    elements.themeToggle.textContent = "Mode Terang";
  } else {
    document.body.classList.remove("dark-mode");
    elements.themeToggle.textContent = "Mode Gelap";
  }
}

function toggleTheme() {
  const isDarkMode = document.body.classList.toggle("dark-mode");

  if (isDarkMode) {
    localStorage.setItem("studyflow_theme", "dark");
    elements.themeToggle.textContent = "Mode Terang";
    showToast("Mode gelap diaktifkan.");
  } else {
    localStorage.setItem("studyflow_theme", "light");
    elements.themeToggle.textContent = "Mode Gelap";
    showToast("Mode terang diaktifkan.");
  }
}

function createTaskCard(task) {
  const done = isTaskDone(task);
  const daysLeft = getDaysLeft(task.deadline);
  const deadlineInfo = getDeadlineInfo(daysLeft, done);
  const priorityKey = getPriorityKey(task.priority);

  return `
    <article class="task-card priority-${priorityKey} ${done ? "done" : ""}">
      <div class="task-top">
        <div class="task-title-group">
          <h4 class="task-title">${escapeHTML(task.name)}</h4>
          <p class="task-course">${escapeHTML(task.course)}</p>
        </div>

        <div class="task-badges">
          <span class="badge badge-priority-${priorityKey}">
            ${escapeHTML(task.priority)}
          </span>
          <span class="badge ${done ? "badge-status-done" : "badge-status-active"}">
            ${done ? "Selesai" : "Belum Selesai"}
          </span>
        </div>
      </div>

      <div class="task-meta">
        <span class="meta-item">
          Deadline: ${formatDate(task.deadline)}
        </span>
        <span class="meta-item ${deadlineInfo.className}">
          ${deadlineInfo.text}
        </span>
      </div>

      ${
        task.note
          ? `<p class="task-note">${escapeHTML(task.note)}</p>`
          : ""
      }

      <div class="progress-wrapper">
        <div class="progress-label">
          <span>Progress</span>
          <span>${task.progress}%</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${task.progress}%"></div>
        </div>
      </div>

      <div class="task-actions">
        <button class="action-btn btn-done" data-action="toggle" data-id="${task.id}">
          ${done ? "Buka Lagi" : "Tandai Selesai"}
        </button>

        <button class="action-btn btn-edit" data-action="edit" data-id="${task.id}">
          Edit
        </button>

        <button class="action-btn btn-delete" data-action="delete" data-id="${task.id}">
          Hapus
        </button>
      </div>
    </article>
  `;
}

function showEmptyState() {
  const title = elements.emptyState.querySelector("h4");
  const description = elements.emptyState.querySelector("p");

  if (tasks.length === 0) {
    title.textContent = "Belum ada tugas";
    description.textContent =
      "Tambahkan tugas pertamamu agar dashboard mulai menampilkan data.";
  } else {
    title.textContent = "Tugas tidak ditemukan";
    description.textContent =
      "Coba ubah kata pencarian, filter status, atau filter prioritas.";
  }

  elements.emptyState.classList.remove("hidden");
}

/* ================================
   FILTER AND SORT
   ================================ */

function getFilteredTasks() {
  const searchKeyword = elements.searchInput.value.toLowerCase().trim();
  const statusFilter = elements.statusFilter.value;
  const priorityFilter = elements.priorityFilter.value;
  const sortFilter = elements.sortFilter.value;

  let result = [...tasks];

  if (searchKeyword) {
    result = result.filter((task) => {
      const text = `${task.name} ${task.course} ${task.note}`.toLowerCase();
      return text.includes(searchKeyword);
    });
  }

  if (statusFilter !== "Semua") {
    result = result.filter((task) => {
      const status = isTaskDone(task) ? "Selesai" : "Belum Selesai";
      return status === statusFilter;
    });
  }

  if (priorityFilter !== "Semua") {
    result = result.filter((task) => task.priority === priorityFilter);
  }

  if (sortFilter === "deadline") {
    result.sort((a, b) => parseDate(a.deadline) - parseDate(b.deadline));
  }

  if (sortFilter === "priority") {
    const priorityOrder = {
      Tinggi: 1,
      Sedang: 2,
      Rendah: 3
    };

    result.sort((a, b) => {
      return (
        priorityOrder[a.priority] - priorityOrder[b.priority] ||
        parseDate(a.deadline) - parseDate(b.deadline)
      );
    });
  }

  if (sortFilter === "progress") {
    result.sort((a, b) => b.progress - a.progress);
  }

  return result;
}

/* ================================
   DATE AND REMINDER
   ================================ */

function setTodayDate() {
  const today = new Date();

  elements.todayDate.textContent = today.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function parseDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function normalizeDate(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDaysLeft(deadline) {
  const today = normalizeDate(new Date());
  const deadlineDate = parseDate(deadline);
  const difference = deadlineDate - today;

  return Math.ceil(difference / (1000 * 60 * 60 * 24));
}

function formatDate(dateString) {
  return parseDate(dateString).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function getDeadlineInfo(daysLeft, done) {
  if (done) {
    return {
      text: "Tugas selesai",
      className: ""
    };
  }

  if (daysLeft < 0) {
    return {
      text: `Lewat ${Math.abs(daysLeft)} hari`,
      className: "danger"
    };
  }

  if (daysLeft === 0) {
    return {
      text: "Deadline hari ini",
      className: "danger"
    };
  }

  if (daysLeft === 1) {
    return {
      text: "Deadline besok",
      className: "warning"
    };
  }

  if (daysLeft <= 3) {
    return {
      text: `${daysLeft} hari lagi`,
      className: "warning"
    };
  }

  return {
    text: `${daysLeft} hari lagi`,
    className: ""
  };
}

function requestNotificationAccess() {
  if (!("Notification" in window)) return;

  if (Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function sendDeadlineReminder() {
  const todayKey = toDateInputValue(new Date());
  const reminderKey = `studyflow_reminder_${todayKey}`;

  if (sessionStorage.getItem(reminderKey)) return;

  const urgentTasks = tasks.filter((task) => {
    const daysLeft = getDaysLeft(task.deadline);
    return !isTaskDone(task) && daysLeft >= 0 && daysLeft <= 1;
  });

  if (urgentTasks.length === 0) return;

  const message =
    urgentTasks.length === 1
      ? `Reminder: ${urgentTasks[0].name} mendekati deadline.`
      : `Reminder: ${urgentTasks.length} tugas mendekati deadline.`;

  showToast(message);

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("StudyFlow Reminder", {
      body: message
    });
  }

  sessionStorage.setItem(reminderKey, "shown");
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/* ================================
   HISTORY
   ================================ */

function addHistory(type, title, description) {
  const newHistory = {
    id: createId(),
    type,
    title,
    description,
    createdAt: new Date().toISOString()
  };

  histories.unshift(newHistory);

  if (histories.length > 30) {
    histories = histories.slice(0, 30);
  }

  saveHistory();
}

function renderHistory() {
  if (!histories || histories.length === 0) {
    elements.historyList.innerHTML = "";
    elements.emptyHistory.classList.remove("hidden");
    return;
  }

  elements.emptyHistory.classList.add("hidden");

  elements.historyList.innerHTML = histories
    .map((history) => {
      return `
        <div class="history-item">
          <div class="history-icon ${history.type}">
            ${getHistoryIcon(history.type)}
          </div>

          <div class="history-content">
            <h4>${escapeHTML(history.title)}</h4>
            <p>${escapeHTML(history.description)}</p>
            <small>${formatDateTime(history.createdAt)}</small>
          </div>
        </div>
      `;
    })
    .join("");
}

function clearHistory() {
  const confirmClear = confirm("Yakin ingin membersihkan semua riwayat?");

  if (!confirmClear) return;

  histories = [];
  saveHistory();
  renderHistory();
  showToast("Riwayat berhasil dibersihkan.");
}

function getHistoryIcon(type) {
  if (type === "add") return "+";
  if (type === "edit") return "E";
  if (type === "status") return "S";
  if (type === "delete") return "H";
  return "R";
}

function formatDateTime(dateString) {
  return new Date(dateString).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

/* ================================
   STORAGE
   ================================ */

function loadTasks() {
  try {
    const storedTasks = localStorage.getItem(STORAGE_KEY);
    return storedTasks ? JSON.parse(storedTasks) : [];
  } catch (error) {
    console.error("Gagal membaca data dari localStorage:", error);
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function loadHistory() {
  try {
    const storedHistory = localStorage.getItem(HISTORY_KEY);
    return storedHistory ? JSON.parse(storedHistory) : [];
  } catch (error) {
    console.error("Gagal membaca data riwayat:", error);
    return [];
  }
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(histories));
}

/* ================================
   UTILITIES
   ================================ */

function isTaskDone(task) {
  return task.status === "Selesai" || Number(task.progress) === 100;
}

function getPriorityKey(priority) {
  if (priority === "Tinggi") return "high";
  if (priority === "Sedang") return "medium";
  return "low";
}

function createId() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  elements.toastMessage.textContent = message;
  elements.toast.classList.remove("hidden");

  setTimeout(() => {
    elements.toast.classList.add("hidden");
  }, 2600);
}