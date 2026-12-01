import { ApiError } from './errors.js';

export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

export function parseFilters(searchParams) {
  const filters = { completed: null, priority: null, categoryId: null, q: '' };
  const seen = new Set();

  function invalid(key) {
    throw new ApiError(400, 'INVALID_QUERY', `Некорректный параметр: ${key}.`, { parameter: key });
  }

  for (const [key, value] of searchParams) {
    if (!Object.hasOwn(filters, key) || seen.has(key)) invalid(key);
    seen.add(key);

    switch (key) {
      case 'completed':
        if (value !== 'true' && value !== 'false') invalid(key);
        filters.completed = value === 'true';
        break;
      case 'priority':
        if (!['low', 'medium', 'high'].includes(value)) invalid(key);
        filters.priority = value;
        break;
      case 'categoryId':
        filters.categoryId = parsePositiveId(value);
        if (filters.categoryId === null) invalid(key);
        break;
      case 'q':
        filters.q = value.trim();
        if (filters.q.length > 100) invalid(key);
        break;
    }
  }
  return filters;
}

export function validateTaskDraft(draft, categories) {
  const title = typeof draft?.title === 'string' ? draft.title.trim() : '';
  const { priority, categoryId } = draft ?? {};
  const errors = {};
  if (!title || title.length > 100) errors.title = 'Укажите название длиной от 1 до 100 символов.';
  if (!['low', 'medium', 'high'].includes(priority)) errors.priority = 'Укажите допустимый приоритет.';
  if (!categories.some(category => category.id === categoryId)) errors.categoryId = 'Укажите существующую категорию.';
  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'INVALID_TASK', 'Некорректные поля задачи.', errors);
  }
  return { title, priority, categoryId };
}
