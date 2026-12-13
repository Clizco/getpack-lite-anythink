import { z } from "zod";
import { getShipment, updateShipment } from "@/lib/server/anythink";
import { errorResponse, readJson } from "@/lib/server/errors";
import { requireOperator } from "@/lib/server/auth";
import { shipmentInput, statusInput, type ShipmentInput } from "@/lib/shipments";

type Context = { params: Promise<{ id: string }> };

const parseId = (id: string) => z.coerce.number().int().positive().safe().parse(id);

export async function GET(_: Request, context: Context) {
  try {
    return Response.json(await getShipment(parseId((await context.params).id)));
  } catch (e) {
    return errorResponse(e);
  }
}

async function update(
  request: Request,
  context: Context,
  schema: z.ZodType<Partial<ShipmentInput>>,
) {
  try {
    await requireOperator(request);
    const id = parseId((await context.params).id);
    return Response.json(await updateShipment(id, schema.parse(await readJson(request))));
  } catch (e) {
    return errorResponse(e);
  }
}

export const PUT = (request: Request, context: Context) => update(request, context, shipmentInput);
export const PATCH = (request: Request, context: Context) => update(request, context, statusInput);
