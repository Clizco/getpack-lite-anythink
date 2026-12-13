import { listShipments, createShipment } from "@/lib/server/anythink";
import { errorResponse, readJson } from "@/lib/server/errors";
import { requireOperator } from "@/lib/server/auth";
import { querySchema, shipmentInput } from "@/lib/shipments";
export async function GET(request: Request) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    return Response.json(await listShipments(querySchema.parse(params)));
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(request: Request) {
  try {
    await requireOperator(request);
    return Response.json(await createShipment(shipmentInput.parse(await readJson(request))), {
      status: 201,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
