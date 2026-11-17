import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

const REQUIRED_API = [
  "loadInitialData", "getTasks", "createTask", "updateTask",
  "setTaskCompleted", "deleteTask", "resetDemoData",
];
const REQUIRED_VIEW = [
  "setListState", "setTasks", "setCategories", "setTotal",
  "setFormTask", "showFormErrors", "setMutationPending", "notify",
];

export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  if (!api || typeof api !== "object") throw new TypeError("api обязателен.");
  for (const name of REQUIRED_API) {
    if (typeof api[name] !== "function") {
      throw new TypeError(`api.${name} должен быть функцией.`);
    }
  }
  if (!view || typeof view !== "object") throw new TypeError("view обязателен.");
  for (const name of REQUIRED_VIEW) {
    if (typeof view[name] !== "function") {
      throw new TypeError(`view.${name} должен быть функцией.`);
    }
  }

  let tasks = [];
  let categories = [];
  let categoriesLoaded = false;
  let filters = {};
  let editingId = null;
  let activeController = null;
  let mutationController = null;
  let loadSequence = 0;

  function isAbort(error) {
    return error instanceof ApiError && error.kind === "aborted";
  }

  async function load({ initial = false } = {}) {
    if (activeController) activeController.abort();
    activeController = new AbortController();
    const signal = activeController.signal;
    const sequence = ++loadSequence;

    view.setListState("loading");
    try {
      let result;
      if (initial && !categoriesLoaded) {
        result = await api.loadInitialData(filters, { signal });
        categories = result.categories;
        categoriesLoaded = true;
        view.setCategories(categories);
      } else {
        result = await api.getTasks(filters, { signal });
      }
      if (sequence !== loadSequence) return;
      tasks = result.tasks;
      view.setTasks(tasks, categories);
      view.setTotal(result.meta?.total ?? tasks.length);
      view.setListState(tasks.length > 0 ? "ready" : "empty");
    } catch (error) {
      if (isAbort(error) || sequence !== loadSequence) return;
      view.setListState("error", messageForError(error));
    } finally {
      if (sequence === loadSequence) activeController = null;
    }
  }

  async function runMutation(action, successMessage) {
    if (mutationController) mutationController.abort();
    mutationController = new AbortController();
    const signal = mutationController.signal;
    view.setMutationPending(true);
    try {
      await action(signal);
      view.notify(successMessage, "success");
      await load({ initial: false });
      return true;
    } catch (error) {
      if (!isAbort(error)) view.notify(messageForError(error), "error");
      return false;
    } finally {
      view.setMutationPending(false);
      if (mutationController?.signal === signal) mutationController = null;
    }
  }

  return {
    async start(initialFilters = {}) {
      filters = { ...initialFilters };
      await load({ initial: true });
    },

    async applyFilters(nextFilters = {}) {
      filters = { ...nextFilters };
      await load({ initial: !categoriesLoaded });
    },

    refresh() {
      return load({ initial: !categoriesLoaded });
    },

    async submit(draft) {
      const result = validateDraft(draft, categories);
      view.showFormErrors(result.errors);
      if (!result.valid) return false;

      const payload = {
        title: result.value.title,
        priority: result.value.priority,
        categoryId: result.value.categoryId,
      };
      const isEdit = editingId != null;
      const id = editingId;

      const ok = await runMutation(async (signal) => {
        if (isEdit) await api.updateTask(id, payload, { signal });
        else await api.createTask(payload, { signal });
      }, isEdit ? "Изменения сохранены." : "Задача создана.");

      if (ok) {
        editingId = null;
        view.setFormTask(null);
        view.showFormErrors({});
      }
      return ok;
    },

    beginEdit(id) {
      const task = tasks.find((t) => t.id === id);
      if (!task) {
        view.notify("Задача не найдена в текущей выборке.", "error");
        return;
      }
      editingId = id;
      view.setFormTask(task);
    },

    cancelEdit() {
      editingId = null;
      view.setFormTask(null);
      view.showFormErrors({});
    },

    async toggleTask(id) {
      const task = tasks.find((t) => t.id === id);
      if (!task) return false;
      return runMutation(
        (signal) => api.setTaskCompleted(id, !task.completed, { signal }),
        "Статус обновлён.",
      );
    },

    async deleteTask(id) {
      const ok = await runMutation(
        (signal) => api.deleteTask(id, { signal }),
        "Задача удалена.",
      );
      if (ok && editingId === id) {
        editingId = null;
        view.setFormTask(null);
      }
      return ok;
    },

    async resetData() {
      return runMutation(
        (signal) => api.resetDemoData({ signal }),
        "Данные восстановлены.",
      );
    },

    destroy() {
      if (mutationController) mutationController.abort();
      if (activeController) activeController.abort();
      mutationController = null;
      activeController = null;
    },
  };
}