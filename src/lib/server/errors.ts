import { ZodError } from "zod";
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function errorResponse(error: unknown) {
  if (error instanceof ZodError)
    return Response.json(
      {
        error: "Please check the submitted values.",
        code: "VALIDATION_ERROR",
        fields: error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  if (error instanceof AppError)
    return Response.json({ error: error.message, code: error.code }, { status: error.status });
  if (error instanceof Error && error.message === "CONFIGURATION_REQUIRED")
    return Response.json(
      {
        error: "Anythink is not configured. Complete the server environment setup.",
        code: "CONFIGURATION_REQUIRED",
      },
      { status: 503 },
    );
  return Response.json(
    { error: "We could not complete this request. Please try again.", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
