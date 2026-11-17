export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

// Создаёт URL относительно baseUrl и добавляет непустые параметры query.
// Значения кодируются средствами URL и URLSearchParams, а не вручную.
export function buildUrl(baseUrl, path, query = {}) {
  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть абсолютным URL.");
  }
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new TypeError("baseUrl должен использовать http или https.");
  }
  if (base.search || base.hash) {
    throw new TypeError("baseUrl не должен содержать query или hash.");
  }

  if (typeof path !== "string" || path.length === 0) {
    throw new TypeError("path должен быть непустой строкой.");
  }

  const basePath = base.pathname.replace(/\/+$/, "");
  const relPath = path.replace(/^\/+/, "");
  base.pathname = `${basePath}/${relPath}`;

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    base.searchParams.set(key, String(value));
  }

  return base.toString();
}

// fetchFn передаётся явно, чтобы модуль можно было проверить без реальной сети.
// Возвращаемый объект: { requestJson(path, { query, signal, timeoutMs } = {}) }.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 2000,
} = {}) {
  if (typeof baseUrl !== "string" || baseUrl.length === 0) {
    throw new TypeError("baseUrl обязателен.");
  }
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new TypeError("baseUrl должен быть http(s).");
    }
    if (parsed.search || parsed.hash) {
      throw new TypeError("baseUrl не должен содержать query или hash.");
    }
  } catch (error) {
    if (error instanceof TypeError) throw error;
    throw new TypeError("baseUrl должен быть абсолютным URL.");
  }
  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs должен быть положительным целым.");
  }

  async function requestJson(path, { query, signal, timeoutMs: override } = {}) {
    const url = buildUrl(baseUrl, path, query);
    const effectiveTimeout = override ?? timeoutMs;

    const timeoutSignal = AbortSignal.timeout(effectiveTimeout);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    let response;
    try {
      response = await fetchFn(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: combinedSignal,
      });
    } catch (cause) {
      if (signal?.aborted) {
        throw new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
      }
      if (timeoutSignal.aborted) {
        throw new ApiError("Превышено время ожидания ответа.", {
          kind: "timeout",
          url,
          cause,
        });
      }
      throw new ApiError("Сетевая ошибка: ответ не получен.", {
        kind: "network",
        url,
        cause,
      });
    }

    if (!(response instanceof Response)) {
      throw new ApiError("fetch вернул не Response.", {
        kind: "invalid-response",
        url,
      });
    }

    if (!response.ok) {
      let code = null;
      let details = null;
      let message = `HTTP ${response.status}`;
      try {
        const payload = await response.json();
        if (payload?.error && typeof payload.error === "object") {
          code = payload.error.code ?? null;
          details = payload.error.details ?? null;
          if (typeof payload.error.message === "string") {
            message = payload.error.message;
          }
        }
      } catch {
        // Тело не JSON — сохраняем статус и стандартное сообщение.
      }
      throw new ApiError(message, {
        kind: "http",
        status: response.status,
        code,
        details,
        url,
      });
    }

    if (response.status === 204) return null;

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError("Ожидался ответ в формате JSON.", {
        kind: "invalid-response",
        url,
      });
    }

    try {
      return await response.json();
    } catch (cause) {
      throw new ApiError("Не удалось разобрать JSON.", {
        kind: "invalid-response",
        url,
        cause,
      });
    }
  }

  return { requestJson };
}
