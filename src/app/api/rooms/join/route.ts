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
    const body = await readJsonObject(request, ["code", "displayName"]);
    const joined = await getRoomService().joinRoom({
      code: body.code as string,
      displayName: body.displayName as string,
    });
    return jsonResponse(joined, 201);
  } catch (error) {
    return roomErrorResponse(error);
  }
}
