import { NextFunction, Request, Response } from "express";

// Uniform error shape mandated by 08-API-Endpoints.md:
// { "error": { "code": "...", "message_ar": "..." } }
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public messageAr: string
  ) {
    super(code);
  }
}

export function notFound(messageAr = "العنصر غير موجود") {
  return new ApiError(404, "NOT_FOUND", messageAr);
}

export function unauthorized(messageAr = "لازم تسجل دخول أولًا") {
  return new ApiError(401, "UNAUTHORIZED", messageAr);
}

export function badRequest(messageAr: string) {
  return new ApiError(400, "BAD_REQUEST", messageAr);
}

export function conflict(messageAr: string) {
  return new ApiError(409, "CONFLICT", messageAr);
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message_ar: err.messageAr } });
    return;
  }
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message_ar: "حصل خطأ غير متوقع، حاول تاني بعد شوية." },
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}
