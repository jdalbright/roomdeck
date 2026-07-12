import {
  jsonResponse,
  readBearerToken,
  roomErrorResponse,
} from "@/lib/rooms/http.server";
import {
  getLiveKitTokenIssuer,
  getRoomService,
} from "@/lib/rooms/runtime.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LiveKitTokenRouteContext = {
  params: Promise<{ code: string }>;
};

export async function POST(
  request: Request,
  context: LiveKitTokenRouteContext,
): Promise<Response> {
  try {
    const { code } = await context.params;
    const authorization = await getRoomService().authorizeParticipantSession(
      code,
      readBearerToken(request),
    );
    const issued = await getLiveKitTokenIssuer().issue(authorization);
    return jsonResponse(issued);
  } catch (error) {
    return roomErrorResponse(error);
  }
}
