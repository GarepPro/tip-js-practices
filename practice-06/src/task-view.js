const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

export function createTaskElement(task, category) {
  if (!task || typeof task !== "object") {
    throw new TypeError("task обязателен.");
  }
  const item = document.createElement("li");
  item.className = "task-card";
  if (task.completed) item.classList.add("is-completed");
  item.dataset.taskId = String(task.id);

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;
  item.append(title);

  const meta = document.createElement("div");
  meta.className = "task-meta";

  const status = document.createElement("span");
  status.className = "task-status";
  status.textContent = task.completed ? "Выполнена" : "В работе";
  meta.append(status);

  const priority = document.createElement("span");
  priority.textContent = `Приоритет: ${PRIORITY_LABELS[task.priority] ?? task.priority}`;
  meta.append(priority);

  const categoryLabel = document.createElement("span");
  categoryLabel.className = "task-category";
  categoryLabel.textContent = category?.name ?? "Без категории";
  meta.append(categoryLabel);

  item.append(meta);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const buttons = [
    { action: "toggle", label: task.completed ? "Вернуть в работу" : "Завершить" },
    { action: "edit", label: "Изменить" },
    { action: "delete", label: "Удалить" },
  ];
  for (const { action, label } of buttons) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    const span = document.createElement("span");
    span.className = "action-label";
    span.textContent = label;
    button.append(span);
    actions.append(button);
  }
  item.append(actions);

  return item;
}

export function renderTaskList(list, tasks, categories) {
  if (!list) throw new TypeError("list обязателен.");
  const map = new Map(
    (Array.isArray(categories) ? categories : []).map((c) => [c.id, c]),
  );
  const nodes = (Array.isArray(tasks) ? tasks : [])
    .map((task) => createTaskElement(task, map.get(task.categoryId)));
  list.replaceChildren(...nodes);
}