import { z } from "zod";
import { getShipment, updateShipment } from "@/lib/server/anythink";
import { errorResponse } from "@/lib/server/errors";
import { requireOperator } from "@/lib/server/auth";
import { shipmentInput } from "@/lib/shipments";
type Context = { params: Promise<{ id: string }> };
const parseId = (id: string) => z.coerce.number().int().positive().safe().parse(id);
export async function GET(_: Request, context: Context) {
  try {
    return Response.json(await getShipment(parseId((await context.params).id)));
  } catch (e) {
    return errorResponse(e);
  }
}
export async function PUT(request: Request, context: Context) {
  try {
    await requireOperator(request);
    return Response.json(
      await updateShipment(
        parseId((await context.params).id),
        shipmentInput.parse(await request.json()),
      ),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
