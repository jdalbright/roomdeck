import {
  jsonResponse,
  readJsonObject,
  roomErrorResponse,
} from "@/lib/rooms/http.server";
import { getRoomService } from "@/lib/rooms/runtime.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJsonObject(request, ["displayName"]);
    const created = await getRoomService().createRoom({
      displayName: body.displayName as string,
    });
    return jsonResponse(created, 201);
  } catch (error) {
    return roomErrorResponse(error);
  }
}
