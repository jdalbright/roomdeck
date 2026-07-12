import {
  jsonResponse,
  readBearerToken,
  readHostCredential,
  roomErrorResponse,
} from "@/lib/rooms/http.server";
import { getRoomService } from "@/lib/rooms/runtime.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RoomRouteContext = {
  params: Promise<{ code: string }>;
};

export async function GET(
  request: Request,
  context: RoomRouteContext,
): Promise<Response> {
  try {
    const { code } = await context.params;
    const room = await getRoomService().readRoom(code, readBearerToken(request));
    return jsonResponse({ room });
  } catch (error) {
    return roomErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: RoomRouteContext,
): Promise<Response> {
  try {
    const { code } = await context.params;
    await getRoomService().closeRoom(code, readHostCredential(request));
    return jsonResponse({ closed: true });
  } catch (error) {
    return roomErrorResponse(error);
  }
}
