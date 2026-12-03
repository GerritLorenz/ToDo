"use strict";

const STORAGE_KEY = "little-nudge-state";
const MAX_TIMEOUT_MS = 2147483647;
const DEFAULT_RANGE = { minimum: 15, maximum: 45 };
const PAGE_TITLE = "Little Nudge — Todo Suggestions";
const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#2d694d"/><path d="M9 18c5-1 8-4 12-9 2 7-1 14-8 14-3 0-5-2-4-5Z" fill="#fffefa"/><path d="M9 24c3-4 6-7 11-11" fill="none" stroke="#2d694d" stroke-width="1.5"/></svg>`;
const UNREAD_FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#2d694d"/><path d="M9 18c5-1 8-4 12-9 2 7-1 14-8 14-3 0-5-2-4-5Z" fill="#fffefa"/><path d="M9 24c3-4 6-7 11-11" fill="none" stroke="#2d694d" stroke-width="1.5"/><circle cx="25" cy="7" r="6" fill="#d94b45" stroke="#fffefa" stroke-width="2"/></svg>`;

const elements = {
  addForm: document.querySelector("#add-form"),
  newTodo: document.querySelector("#new-todo"),
  todoList: document.querySelector("#todo-list"),
  todoCount: document.querySelector("#todo-count"),
  emptyList: document.querySelector("#empty-list"),
  suggestButton: document.querySelector("#suggest-button"),
  suggestionOutput: document.querySelector("#suggestion-output"),
  timerForm: document.querySelector("#timer-form"),
  notificationButton: document.querySelector("#notification-button"),
  favicon: document.querySelector("#favicon"),
  minimumMinutes: document.querySelector("#minimum-minutes"),
  maximumMinutes: document.querySelector("#maximum-minutes"),
  timerStatus: document.querySelector("#timer-status"),
  appStatus: document.querySelector("#app-status")
};

let state = loadState();
let editingId = null;
let suggestionTimer = null;
let suggestionDeadline = null;
let unreadSuggestion = false;

elements.minimumMinutes.value = state.range.minimum;
elements.maximumMinutes.value = state.range.maximum;

function isValidRange(range) {
  return Number.isSafeInteger(range.minimum)
    && Number.isSafeInteger(range.maximum)
    && range.minimum >= 1
    && range.maximum >= range.minimum;
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      return { todos: [], range: { ...DEFAULT_RANGE }, notificationsEnabled: false };
    }

    const parsed = JSON.parse(stored);
    if (!parsed || !Array.isArray(parsed.todos) || !isValidRange(parsed.range)) {
      throw new Error("Saved data has an unexpected format.");
    }

    const todos = parsed.todos.filter((todo) =>
      todo
      && typeof todo.id === "string"
      && typeof todo.title === "string"
      && typeof todo.completed === "boolean"
    );
    if (todos.length !== parsed.todos.length) {
      throw new Error("Saved todo data is incomplete.");
    }

    return {
      todos,
      range: parsed.range,
      notificationsEnabled: parsed.notificationsEnabled === true
    };
  } catch (error) {
    elements.appStatus.textContent = `Could not load saved data: ${error.message} A fresh list is ready.`;
    return { todos: [], range: { ...DEFAULT_RANGE }, notificationsEnabled: false };
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    elements.appStatus.textContent = "";
    return true;
  } catch (error) {
    elements.appStatus.textContent = `Your change is only in this tab because browser storage failed: ${error.message}`;
    return false;
  }
}

function renderTodos() {
  elements.todoList.replaceChildren();
  const activeCount = state.todos.filter((todo) => !todo.completed).length;
  elements.todoCount.textContent = `(${activeCount} active)`;
  elements.emptyList.hidden = state.todos.length > 0;

  for (const todo of state.todos) {
    const item = document.createElement("li");
    item.className = `todo-item${todo.completed ? " is-complete" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.className = "todo-checkbox";
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.setAttribute("aria-label", `Mark "${todo.title}" ${todo.completed ? "active" : "complete"}`);
    checkbox.dataset.action = "toggle";
    checkbox.dataset.id = todo.id;
    item.append(checkbox);

    if (editingId === todo.id) {
      const form = document.createElement("form");
      form.className = "edit-form";
      form.dataset.action = "edit";
      form.dataset.id = todo.id;

      const input = document.createElement("input");
      input.className = "edit-input";
      input.name = "title";
      input.type = "text";
      input.maxLength = 240;
      input.required = true;
      input.value = todo.title;
      input.setAttribute("aria-label", "Edit todo");
      form.append(input);

      const actions = document.createElement("span");
      actions.className = "edit-actions";
      actions.append(
        createButton("Save", "save", todo.id, "text-button"),
        createButton("Cancel", "cancel", todo.id, "text-button")
      );
      form.append(actions);
      item.append(form);
    } else {
      const title = document.createElement("span");
      title.className = "todo-title";
      title.textContent = todo.title;
      item.append(title);

      const actions = document.createElement("span");
      actions.className = "todo-actions";
      actions.append(
        createButton("Edit", "edit", todo.id, "text-button"),
        createButton("Delete", "delete", todo.id, "text-button delete")
      );
      item.append(actions);
    }

    elements.todoList.append(item);
  }

  if (editingId !== null) {
    const input = elements.todoList.querySelector(".edit-input");
    if (input) {
      input.focus();
      input.select();
    }
  }
}

function createButton(label, action, id, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function showSuggestion() {
  const activeTodos = state.todos.filter((todo) => !todo.completed);
  if (activeTodos.length === 0) {
    elements.suggestionOutput.textContent = "Add an active todo and it can be your next nudge.";
    return null;
  }

  const selection = activeTodos[Math.floor(Math.random() * activeTodos.length)];
  elements.suggestionOutput.textContent = selection.title;
  return selection.title;
}

function nextIntervalMs() {
  const { minimum, maximum } = state.range;
  const minutes = minimum + Math.floor(Math.random() * (maximum - minimum + 1));
  return minutes * 60 * 1000;
}

function scheduleSuggestion() {
  window.clearTimeout(suggestionTimer);
  suggestionTimer = null;
  if (unreadSuggestion) {
    elements.timerStatus.textContent = "Timer paused until you return to read the new suggestion.";
    return;
  }

  suggestionDeadline = Date.now() + nextIntervalMs();

  function waitUntilDeadline() {
    const remaining = suggestionDeadline - Date.now();
    if (remaining <= 0) {
      suggestionTimer = null;
      makeAutomaticSuggestion();
      return;
    }

    suggestionTimer = window.setTimeout(
      waitUntilDeadline,
      Math.min(remaining, MAX_TIMEOUT_MS)
    );
  }

  waitUntilDeadline();
  elements.timerStatus.textContent =
    `Next nudge in a random ${state.range.minimum}–${state.range.maximum} minute interval.`;
}

function updateTabIndicator(unread) {
  unreadSuggestion = unread;
  document.title = unread ? `● ${PAGE_TITLE}` : PAGE_TITLE;
  elements.favicon.href = `data:image/svg+xml,${encodeURIComponent(unread ? UNREAD_FAVICON : FAVICON)}`;
}

function pauseForUnreadSuggestion(title) {
  updateTabIndicator(true);
  window.clearTimeout(suggestionTimer);
  suggestionTimer = null;
  elements.timerStatus.textContent = "Timer paused until you return to read the new suggestion.";
  sendBrowserNotification(title);
}

function makeAutomaticSuggestion() {
  if (unreadSuggestion) {
    return;
  }

  const title = showSuggestion();
  if (!title) {
    scheduleSuggestion();
    return;
  }

  if (document.visibilityState === "hidden") {
    pauseForUnreadSuggestion(title);
    return;
  }

  scheduleSuggestion();
}

function readUnreadSuggestion() {
  if (!unreadSuggestion || document.visibilityState !== "visible") {
    return;
  }

  updateTabIndicator(false);
  scheduleSuggestion();
}

function renderNotificationButton() {
  elements.notificationButton.textContent = state.notificationsEnabled
    ? "Disable notifications"
    : "Enable notifications";
  elements.notificationButton.setAttribute("aria-pressed", String(state.notificationsEnabled));
}

function sendBrowserNotification(title) {
  if (!state.notificationsEnabled || typeof window.Notification === "undefined") {
    return;
  }

  if (window.Notification.permission !== "granted") {
    elements.appStatus.textContent = "Browser notification permission is no longer available. Check this site's notification settings.";
    return;
  }

  try {
    const notification = new window.Notification("A little nudge", { body: title });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (error) {
    elements.appStatus.textContent = `Could not show browser notification: ${error.message}`;
  }
}

elements.addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = elements.newTodo.value.trim();
  if (!title) {
    elements.newTodo.focus();
    return;
  }

  state.todos.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title,
    completed: false
  });
  saveState();
  renderTodos();
  elements.addForm.reset();
  elements.newTodo.focus();
});

elements.suggestButton.addEventListener("click", showSuggestion);

elements.notificationButton.addEventListener("click", async () => {
  if (state.notificationsEnabled) {
    state.notificationsEnabled = false;
    saveState();
    renderNotificationButton();
    return;
  }

  if (typeof window.Notification === "undefined") {
    elements.appStatus.textContent = "This browser does not support desktop notifications.";
    return;
  }

  try {
    const permission = window.Notification.permission === "granted"
      ? "granted"
      : await window.Notification.requestPermission();
    if (permission !== "granted") {
      elements.appStatus.textContent = "Notifications were not allowed. You can enable them later in this site's browser settings.";
      return;
    }

    state.notificationsEnabled = true;
    if (saveState()) {
      elements.appStatus.textContent = "Browser notifications enabled.";
    }
    renderNotificationButton();
  } catch (error) {
    elements.appStatus.textContent = `Could not enable browser notifications: ${error.message}`;
  }
});

elements.timerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const range = {
    minimum: Number(elements.minimumMinutes.value),
    maximum: Number(elements.maximumMinutes.value)
  };

  if (!isValidRange(range)) {
    elements.appStatus.textContent = "Enter whole minutes of at least 1, with the maximum equal to or greater than the minimum.";
    return;
  }

  state.range = range;
  saveState();
  scheduleSuggestion();
});

document.addEventListener("visibilitychange", readUnreadSuggestion);
window.addEventListener("focus", readUnreadSuggestion);

elements.todoList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const todo = state.todos.find((item) => item.id === button.dataset.id);
  if (!todo) {
    return;
  }

  switch (button.dataset.action) {
    case "edit":
      editingId = todo.id;
      renderTodos();
      break;
    case "delete":
      state.todos = state.todos.filter((item) => item.id !== todo.id);
      editingId = editingId === todo.id ? null : editingId;
      saveState();
      renderTodos();
      break;
    case "cancel":
      editingId = null;
      renderTodos();
      break;
    case "save": {
      const form = button.closest("form");
      const title = new FormData(form).get("title").trim();
      if (!title) {
        form.elements.title.focus();
        return;
      }
      todo.title = title;
      editingId = null;
      saveState();
      renderTodos();
      break;
    }
  }
});

elements.todoList.addEventListener("change", (event) => {
  const checkbox = event.target.closest('input[data-action="toggle"]');
  if (!checkbox) {
    return;
  }

  const todo = state.todos.find((item) => item.id === checkbox.dataset.id);
  if (todo) {
    todo.completed = checkbox.checked;
    saveState();
    renderTodos();
  }
});

elements.todoList.addEventListener("submit", (event) => {
  if (event.target.matches('form[data-action="edit"]')) {
    event.preventDefault();
    const form = event.target;
    const todo = state.todos.find((item) => item.id === form.dataset.id);
    const title = new FormData(form).get("title").trim();
    if (todo && title) {
      todo.title = title;
      editingId = null;
      saveState();
      renderTodos();
    }
  }
});

renderTodos();
renderNotificationButton();
updateTabIndicator(false);
scheduleSuggestion();
