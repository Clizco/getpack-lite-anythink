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
/** Reads a JSON body, so that malformed input is the caller's 400 and not our 500. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "INVALID_JSON", "The request body must be valid JSON.");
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
  console.error("Unhandled API error", error);
  return Response.json(
    { error: "We could not complete this request. Please try again.", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
