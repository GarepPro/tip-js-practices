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

const ALLOWED_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

export function buildUrl(baseUrl, path, query = {}) {
  if (typeof baseUrl !== "string" || baseUrl.length === 0) {
    throw new TypeError("baseUrl должен быть непустой строкой.");
  }
  const url = new URL(
    `${baseUrl.replace(/\/$/, "")}/${String(path).replace(/^\//, "")}`,
  );
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.href;
}

export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  if (typeof baseUrl !== "string" || baseUrl.length === 0) {
    throw new TypeError("baseUrl обязателен.");
  }
  const parsed = new URL(baseUrl);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new TypeError("baseUrl должен использовать http или https.");
  }
  if (parsed.search || parsed.hash) {
    throw new TypeError("baseUrl не должен содержать query или hash.");
  }
  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs должен быть положительным числом.");
  }
  const root = baseUrl.replace(/\/$/, "");

  return {
    async requestJson(path, {
      method = "GET",
      query,
      body,
      signal,
      timeoutMs: requestTimeout = timeoutMs,
    } = {}) {
      const normalized = String(method).toUpperCase();
      if (!ALLOWED_METHODS.has(normalized)) {
        throw new TypeError(`Метод ${method} не поддерживается.`);
      }
      if (normalized === "GET" && body !== undefined) {
        throw new TypeError("GET-запрос не может содержать тело.");
      }

      const headers = { Accept: "application/json" };
      let payload;
      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        payload = JSON.stringify(body);
      }

      const url = buildUrl(root, path, query);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort(new DOMException("Timeout", "TimeoutError"));
      }, requestTimeout);

      const onExternalAbort = () => controller.abort(signal.reason);
      if (signal) {
        if (signal.aborted) controller.abort(signal.reason);
        else signal.addEventListener("abort", onExternalAbort, { once: true });
      }

      let response;
      try {
        response = await fetchFn(url, {
          method: normalized,
          headers,
          body: payload,
          signal: controller.signal,
        });
      } catch (cause) {
        clearTimeout(timer);
        if (signal) signal.removeEventListener("abort", onExternalAbort);
        if (timedOut) {
          throw new ApiError("Превышено время ожидания.", { kind: "timeout", url });
        }
        if (controller.signal.aborted || (signal && signal.aborted)) {
          throw new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
        }
        throw new ApiError("Сетевая ошибка.", { kind: "network", url, cause });
      }
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onExternalAbort);

      if (!response.ok) {
        let code = null;
        let details = null;
        let message = `Сервер вернул статус ${response.status}.`;
        try {
          const data = await response.json();
          if (data && data.error) {
            code = data.error.code ?? null;
            details = data.error.details ?? null;
            message = data.error.message ?? message;
          }
        } catch {
          /* тело ошибки может быть не JSON */
        }
        throw new ApiError(message, {
          kind: "http", status: response.status, code, details, url,
        });
      }

      if (response.status === 204) return null;

      const contentType = response.headers.get("content-type") ?? "";
      if (!/^application\/json\b/i.test(contentType)) {
        throw new ApiError("Ожидался JSON, получен другой формат.", {
          kind: "invalid-response", status: response.status, url,
        });
      }
      try {
        return await response.json();
      } catch (cause) {
        throw new ApiError("Не удалось разобрать JSON.", {
          kind: "invalid-response", status: response.status, url, cause,
        });
      }
    },
  };
}