import { getSummary } from "@/lib/server/anythink";
import { errorResponse } from "@/lib/server/errors";
export async function GET() {
  try {
    return Response.json(await getSummary());
  } catch (e) {
    return errorResponse(e);
  }
}
