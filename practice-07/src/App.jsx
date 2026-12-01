import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import { addTask, getTaskStats, removeTask, selectTasks, toggleTask, updateTask } from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [formVersion, setFormVersion] = useState(0);
  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = tasks.find(task => task.id === editingId) ?? null;

  function closeForm() {
    setEditingId(null);
    setFormVersion(version => version + 1);
  }

  function save(value) {
    setTasks(current => {
      if (editingId !== null) return updateTask(current, editingId, value);
      const id = Math.max(0, ...current.map(task => task.id)) + 1;
      return addTask(current, value, id);
    });
    closeForm();
  }

  function remove(id) {
    const task = tasks.find(task => task.id === id);
    if (!task || !window.confirm(`Удалить «${task.title}»?`)) return;
    setTasks(current => removeTask(current, id));
    if (id === editingId) closeForm();
  }

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7. После обновления страницы восстанавливается исходный набор задач.</p>
      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskList tasks={visibleTasks} categories={categories} onEdit={setEditingId}
        onToggle={id => setTasks(current => toggleTask(current, id))} onDelete={remove} />
      <TaskForm key={`${editingId ?? 'new'}-${formVersion}`} categories={categories}
        initialTask={editingTask} onSave={save} onCancel={closeForm} />
    </main>
  );
}
