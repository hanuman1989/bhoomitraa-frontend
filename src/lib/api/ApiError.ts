import type { ApiValidationErrors } from "@/types/api";

/** A consistent error shape for Laravel API responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly errors: ApiValidationErrors;
  /**
   * The `data` of a 4xx response body, when it has one: state a failed request
   * still returns (e.g. a soil test upload deleted after its reading). Never
   * passed to the client by handleActionError; a caller that needs it reads it.
   */
  readonly data?: unknown;

  constructor(
    message: string,
    status = 500,
    errors: ApiValidationErrors = {},
    data?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}
