import { env } from "./env";

export interface ProblemDetailError {
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  errors?: Record<string, string>;
  approvalStatus?: string;
  retryable?: boolean;
}

export class ApiError extends Error {
  readonly status: number;
  readonly detail?: string;
  readonly code?: string;
  readonly fieldErrors?: Record<string, string>;
  readonly approvalStatus?: string;
  readonly retryable?: boolean;

  constructor(message: string, status: number, problem?: ProblemDetailError) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = problem?.detail;
    this.code = problem?.code;
    this.fieldErrors = problem?.errors;
    this.approvalStatus = problem?.approvalStatus;
    this.retryable = problem?.retryable;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  accessToken?: string,
): Promise<T> {
  const baseUrl = env.VITE_API_BASE_URL.replace(/\/$/, "");
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (init?.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let problem: ProblemDetailError | undefined;
    try {
      problem = (await response.json()) as ProblemDetailError;
    } catch {
      problem = undefined;
    }
    throw new ApiError(
      problem?.title ?? `Request failed with status ${response.status}`,
      response.status,
      problem,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
