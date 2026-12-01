import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

export default function TaskForm({ categories, initialTask, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => ({
    title: initialTask?.title ?? '',
    priority: initialTask?.priority ?? 'medium',
    categoryId: String(initialTask?.categoryId ?? ''),
  }));
  const [errors, setErrors] = useState({});
  const change = (key, value) => setDraft(current => ({ ...current, [key]: value }));
  const error = key => errors[key] && <span id={`error-${key}`} className="error" role="alert">{errors[key]}</span>;
  const field = key => ({
    value: draft[key],
    onChange: event => change(key, event.target.value),
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `error-${key}` : undefined,
  });

  function submit(event) {
    event.preventDefault();
    const { valid, value, errors: nextErrors } = validateTaskDraft(draft, categories);
    setErrors(nextErrors);
    if (valid) onSave(value);
  }

  return <section aria-label="Форма задачи">
    <h2>{initialTask ? 'Редактирование задачи' : 'Новая задача'}</h2>
    <form noValidate onSubmit={submit}>
      <label>Название <input id="task-title" required autoFocus={Boolean(initialTask)} {...field('title')} /> {error('title')}</label>
      <label>Приоритет <select {...field('priority')}>
        <option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option>
      </select> {error('priority')}</label>
      <label>Категория <select required {...field('categoryId')}>
        <option value="">Выберите категорию</option>
        {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select> {error('categoryId')}</label>
      <button type="submit">{initialTask ? 'Сохранить' : 'Добавить'}</button>
      {initialTask && <button type="button" onClick={onCancel}>Отмена</button>}
    </form>
  </section>;
}
