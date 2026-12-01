const emptyFilters = { q: '', completed: '', priority: '', categoryId: '' };

export default function TaskFilters({ filters, categories, onChange }) {
  const change = (key, value) => onChange({ ...filters, [key]: value });
  return <section aria-label="Фильтры">
    <div className="actions" role="group" aria-label="Статус">
      {[['', 'Все'], ['false', 'В работе'], ['true', 'Завершенные']].map(([value, label]) =>
        <button key={value} type="button" aria-pressed={filters.completed === value}
          onClick={() => change('completed', value)}>{label}</button>)}
    </div>
    <div className="filter-fields">
      <label>Поиск <input type="search" maxLength={100} value={filters.q}
        onChange={event => change('q', event.target.value)} /></label>
      <label>Приоритет <select value={filters.priority} onChange={event => change('priority', event.target.value)}>
        <option value="">Любой</option><option value="low">Низкий</option>
        <option value="medium">Средний</option><option value="high">Высокий</option>
      </select></label>
      <label>Категория <select value={filters.categoryId} onChange={event => change('categoryId', event.target.value)}>
        <option value="">Любая</option>
        {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select></label>
      <button type="button" onClick={() => onChange({ ...emptyFilters })}>Сбросить фильтры</button>
    </div>
  </section>;
}
