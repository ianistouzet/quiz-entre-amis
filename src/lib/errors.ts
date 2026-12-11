/** An error that is safe to show the caller, with an HTTP status and a stable code. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message = code,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError(404, `${what}_not_found`);
export const forbidden = () => new AppError(403, "forbidden");
export const badRequest = (code = "bad_request") => new AppError(400, code);
export const conflict = (code: string) => new AppError(409, code);

/** Postgres unique-violation code, used to detect PIN collisions. */
export const UNIQUE_VIOLATION = "23505";
