import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function assertId(id) {
  if (!isPositiveSafeInteger(id)) {
    throw new TypeError("id должен быть положительным целым числом.");
  }
}

function normalizeFilters(filters = {}) {
  if (filters === null || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("filters должен быть объектом.");
  }
  const result = {};
  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) throw new TypeError(`Неизвестный фильтр: ${key}.`);
    if (key === "completed") {
      if (typeof value !== "boolean") throw new TypeError("completed должен быть boolean.");
      result.completed = value;
    } else if (key === "priority") {
      if (!ALLOWED_PRIORITIES.has(value)) throw new TypeError("Неверный priority.");
      result.priority = value;
    } else if (key === "categoryId") {
      if (!isPositiveSafeInteger(value)) throw new TypeError("Неверный categoryId.");
      result.categoryId = value;
    } else if (key === "q") {
      if (typeof value !== "string") throw new TypeError("q должен быть строкой.");
      const trimmed = value.trim();
      if (trimmed.length > 100) throw new TypeError("q длиннее 100 символов.");
      if (trimmed.length > 0) result.q = trimmed;
    }
  }
  return result;
}

function expectTask(payload) {
  if (!payload || !isTask(payload.data)) throw invalidResponse("Ожидался объект задачи.");
  return payload.data;
}

function expectTaskList(payload) {
  if (!payload || !Array.isArray(payload.data)) throw invalidResponse("Ожидался массив задач.");
  for (const item of payload.data) {
    if (!isTask(item)) throw invalidResponse("Элемент списка не соответствует схеме.");
  }
  const total = payload.meta?.total ?? payload.data.length;
  return { tasks: payload.data, meta: { total, filters: payload.meta?.filters ?? {} } };
}

function expectCategories(payload) {
  if (!payload || !Array.isArray(payload.data)) throw invalidResponse("Ожидался массив категорий.");
  for (const item of payload.data) {
    if (!isCategory(item)) throw invalidResponse("Категория не соответствует схеме.");
  }
  return payload.data;
}

export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("client.requestJson обязателен.");
  }

  return {
    async getTasks(filters = {}, { signal } = {}) {
      const query = normalizeFilters(filters);
      const payload = await client.requestJson("/tasks", { query, signal });
      return expectTaskList(payload);
    },

    async getTaskById(id, { signal } = {}) {
      assertId(id);
      return expectTask(await client.requestJson(`/tasks/${id}`, { signal }));
    },

    async getCategories({ signal } = {}) {
      return expectCategories(await client.requestJson("/categories", { signal }));
    },

    async loadInitialData(filters = {}, { signal } = {}) {
      const [taskResult, categories] = await Promise.all([
        this.getTasks(filters, { signal }),
        this.getCategories({ signal }),
      ]);
      return { tasks: taskResult.tasks, meta: taskResult.meta, categories };
    },

    async createTask(draft, { signal } = {}) {
      if (!draft || typeof draft !== "object") throw new TypeError("draft обязателен.");
      return expectTask(await client.requestJson("/tasks", {
        method: "POST", body: draft, signal,
      }));
    },

    async updateTask(id, changes, { signal } = {}) {
      assertId(id);
      if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
        throw new TypeError("changes должны быть объектом.");
      }
      return expectTask(await client.requestJson(`/tasks/${id}`, {
        method: "PATCH", body: changes, signal,
      }));
    },

    async setTaskCompleted(id, completed, { signal } = {}) {
      assertId(id);
      if (typeof completed !== "boolean") throw new TypeError("completed должен быть boolean.");
      return expectTask(await client.requestJson(`/tasks/${id}`, {
        method: "PATCH", body: { completed }, signal,
      }));
    },

    async deleteTask(id, { signal } = {}) {
      assertId(id);
      const result = await client.requestJson(`/tasks/${id}`, {
        method: "DELETE", signal,
      });
      if (result !== null) {
        throw invalidResponse("DELETE должен возвращать пустое тело (204).");
      }
      return null;
    },

    async resetDemoData({ signal } = {}) {
      const payload = await client.requestJson("/debug/reset", { method: "POST", signal });
      if (!payload || payload.data?.reset !== true) {
        throw invalidResponse("Ответ reset не подтверждает сброс.");
      }
      return payload.data;
    },
  };
}