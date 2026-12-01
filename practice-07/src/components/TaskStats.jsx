export default function TaskStats({ stats }) {
  return <section aria-label="Статистика">
    <p>Всего: {stats.total} · В работе: {stats.active} · Выполнено: {stats.completed}</p>
  </section>;
}
