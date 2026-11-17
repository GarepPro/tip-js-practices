import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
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

function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function normalizeFilters(filters) {
  // Не передали аргумент вовсе или передали undefined — фильтров нет.
  if (filters === undefined) return {};
  // null, массив, примитивы — неверный тип, а не «пустые фильтры».
  if (filters === null || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("filters должен быть объектом.");
  }

  const result = {};
  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}.`);
    }
    if (key === "completed") {
      if (typeof value !== "boolean") {
        throw new TypeError("completed должен быть boolean.");
      }
      result.completed = value;
    } else if (key === "priority") {
      if (!ALLOWED_PRIORITIES.has(value)) {
        throw new TypeError("priority должен быть low/medium/high.");
      }
      result.priority = value;
    } else if (key === "categoryId") {
      if (!isPositiveSafeInteger(value)) {
        throw new TypeError("categoryId должен быть положительным целым.");
      }
      result.categoryId = value;
    } else if (key === "q") {
      if (typeof value !== "string") {
        throw new TypeError("q должен быть строкой.");
      }
      const trimmed = value.trim();
      if (trimmed.length > 100) {
        throw new TypeError("q не должен быть длиннее 100 символов.");
      }
      result.q = trimmed;
    }
  }
  return result;
}

function assertUniqueIds(items, what) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.id)) {
      throw invalidResponse(`Повторяющийся id ${item.id} в ${what}.`);
    }
    seen.add(item.id);
  }
}

// client — объект, созданный createApiClient.
// Контракт результата:
// getTasks(filters) -> Promise<{ tasks, meta }>
// getTaskById(id) -> Promise<task>
// getCategories() -> Promise<category[]>
// loadInitialData(filters) -> Promise<{ tasks, categories, meta }>
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("client.requestJson обязателен.");
  }

  async function getTasks(filters = {}) {
    const query = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", { query });

    if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
      throw invalidResponse("Ожидался объект с полем data (массив).");
    }
    if (!payload.meta || typeof payload.meta !== "object") {
      throw invalidResponse("Ожидался объект meta.");
    }
    for (const item of payload.data) {
      if (!isTask(item)) {
        throw invalidResponse("Задача не соответствует схеме.");
      }
    }
    assertUniqueIds(payload.data, "задачах");
    if (payload.meta.total !== payload.data.length) {
      throw invalidResponse("meta.total не совпадает с длиной data.");
    }
    return { tasks: payload.data, meta: payload.meta };
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id должен быть положительным целым.");
    }
    const payload = await client.requestJson(`/tasks/${id}`);
    if (!payload || typeof payload !== "object" || !isTask(payload.data)) {
      throw invalidResponse("Задача не соответствует схеме.");
    }
    return payload.data;
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
      throw invalidResponse("Ожидался массив категорий.");
    }
    for (const item of payload.data) {
      if (!isCategory(item)) {
        throw invalidResponse("Категория не соответствует схеме.");
      }
    }
    assertUniqueIds(payload.data, "категориях");
    return payload.data;
  }

  async function loadInitialData(filters = {}) {
    // Оба запроса запускаются ДО await — поэтому идут параллельно.
    const tasksPromise = getTasks(filters);
    const categoriesPromise = getCategories();
    const [tasksResult, categories] = await Promise.all([
      tasksPromise,
      categoriesPromise,
    ]);
    return {
      tasks: tasksResult.tasks,
      categories,
      meta: tasksResult.meta,
    };
  }

  return { getTasks, getTaskById, getCategories, loadInitialData };
}