const priorityLabels = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  return <li className="task">
    <div>
      <strong>{task.title}</strong>
      <div>{task.completed ? 'Выполнена' : 'В работе'} · {priorityLabels[task.priority]} · {categoryName}</div>
    </div>
    <div className="actions">
      <button type="button" onClick={() => onToggle(task.id)}>{task.completed ? 'Возобновить' : 'Завершить'}</button>
      <button type="button" onClick={() => onEdit(task.id)}>Редактировать</button>
      <button type="button" onClick={() => onDelete(task.id)}>Удалить</button>
    </div>
  </li>;
}
