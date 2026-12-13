import { z } from "zod";
import { checkOrigin, clearSession, isOperator, safeEqual, setSession } from "@/lib/server/auth";
import { getEnv } from "@/lib/server/env";
import { AppError, errorResponse, readJson } from "@/lib/server/errors";
export async function GET() {
  try {
    return Response.json({
      operator: await isOperator(),
      readOnly: getEnv().APP_READ_ONLY === "true",
    });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const env = getEnv();
    if (env.APP_READ_ONLY === "true")
      throw new AppError(403, "READ_ONLY", "This deployment is read-only.");
    const { password } = z
      .object({ password: z.string().min(1).max(512) })
      .parse(await readJson(request));
    if (!safeEqual(password, env.OPERATOR_PASSWORD!)) {
      await new Promise((r) => setTimeout(r, 800));
      throw new AppError(401, "INVALID_CREDENTIALS", "Incorrect operator password.");
    }
    await setSession();
    return Response.json({ operator: true });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function DELETE(request: Request) {
  try {
    checkOrigin(request);
    await clearSession();
    return Response.json({ operator: false });
  } catch (e) {
    return errorResponse(e);
  }
}
