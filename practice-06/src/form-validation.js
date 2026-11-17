const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

export function validateTaskDraft(draft, categories) {
  const errors = {};
  let title = "";
  let priority = "";
  let categoryId = null;

  if (!draft || typeof draft !== "object") {
    errors.title = "Данные формы отсутствуют.";
    return { valid: false, value: { title, priority, categoryId }, errors };
  }

  if (typeof draft.title !== "string") {
    errors.title = "Название обязательно.";
  } else {
    title = draft.title.trim();
    if (title.length < 1 || title.length > 100) {
      errors.title = "Название должно содержать от 1 до 100 символов.";
    }
  }

  if (!ALLOWED_PRIORITIES.has(draft.priority)) {
    errors.priority = "Выберите корректный приоритет.";
  } else {
    priority = draft.priority;
  }

  const rawCategory = typeof draft.categoryId === "string"
    ? Number(draft.categoryId)
    : draft.categoryId;
  if (!Number.isSafeInteger(rawCategory) || rawCategory <= 0) {
    errors.categoryId = "Выберите категорию.";
  } else if (!Array.isArray(categories)
             || !categories.some((category) => category?.id === rawCategory)) {
    errors.categoryId = "Категория не найдена.";
  } else {
    categoryId = rawCategory;
  }

  const valid = Object.keys(errors).length === 0;
  return { valid, value: { title, priority, categoryId }, errors };
}