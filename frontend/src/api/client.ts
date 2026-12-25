import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/** The server answered and said no. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

/** No answer from the application, so we do not know what happened. */
export class NetworkError extends Error {
  constructor() {
    super("No response from the server. Check your connection and try again.");
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

async function send(url: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "same-origin", ...init });
  } catch {
    throw new NetworkError();
  }
  // A gateway error means Nginx got no answer from Django.
  if ([502, 503, 504].includes(response.status)) throw new NetworkError();
  return response;
}

// Read before every unsafe request: Django changes the token at login.
async function csrfToken(): Promise<string> {
  let token = readCookie("csrftoken");
  if (!token) {
    await send("/api/auth/csrf/", {});
    token = readCookie("csrftoken");
  }
  return token ?? "";
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

export async function api<T>(path: string, { method = "GET", body }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (method !== "GET") headers["X-CSRFToken"] = await csrfToken();
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await send(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.code ?? "SERVER_ERROR",
      data?.detail ?? "Something went wrong on the server. Please try again.",
      data?.fields,
    );
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

/** Put the server's field errors under the matching form inputs. */
export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  names: Path<T>[],
): boolean {
  if (!(error instanceof ApiError)) return false;
  let applied = false;
  for (const name of names) {
    const messages = error.fields[name];
    if (messages) {
      setError(name, { message: messages.join(" ") }, { shouldFocus: !applied });
      applied = true;
    }
  }
  return applied;
}
