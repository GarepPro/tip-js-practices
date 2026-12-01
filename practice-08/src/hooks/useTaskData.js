import { useEffect, useRef, useState } from 'react';

export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState({ tasks: [], categories: [], meta: { total: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const mutation = useRef(null);
  const { q, completed, priority, categoryId } = filters;
  const isLoading = status === 'loading';

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setStatus('loading');
    setError(null);

    async function load() {
      try {
        const next = await api.loadInitialData({ q, completed, priority, categoryId }, { signal });
        if (signal.aborted) return;
        setSnapshot(next);
        setStatus('ready');
      } catch (cause) {
        if (signal.aborted) return;
        setError(cause);
        setStatus('error');
      }
    }
    load();
    return () => controller.abort();
  }, [api, q, completed, priority, categoryId, revision]);

  useEffect(() => () => {
    mutation.current?.abort();
    mutation.current = null;
  }, []);

  function refresh() {
    setRevision(current => current + 1);
  }

  async function mutate(write) {
    if (mutation.current) return false;
    const controller = new AbortController();
    const { signal } = controller;
    mutation.current = controller;
    setPending(true);
    setMutationError(null);

    try {
      await write({ signal });
      if (signal.aborted) return false;
      refresh();
      return true;
    } catch (cause) {
      if (!signal.aborted) setMutationError(cause);
      return false;
    } finally {
      if (mutation.current === controller) {
        mutation.current = null;
        setPending(false);
      }
    }
  }

  return {
    snapshot, status, isLoading, error, mutationError, pending, refresh,
    saveTask: (id, value) => mutate(options => id === null
      ? api.createTask(value, options) : api.updateTask(id, value, options)),
    toggleTask: task => mutate(options => api.setTaskCompleted(task.id, !task.completed, options)),
    deleteTask: id => mutate(options => api.deleteTask(id, options)),
    resetData: () => mutate(options => api.resetDemoData(options)),
  };
}
