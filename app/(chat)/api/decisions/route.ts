import { auth } from "@/app/(auth)/auth";
import { getDecisionByCaseId } from "@/features/decisions/api";
import { ChatSDKError } from "@/lib/errors";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const caseId = searchParams.get("caseId");

  if (!caseId) {
    return new ChatSDKError("bad_request:api", "Missing caseId").toResponse();
  }

  const session = await auth();

  if (!session?.user) {
    return new ChatSDKError("unauthorized:chat").toResponse();
  }

  try {
    const decision = await getDecisionByCaseId(caseId);
    return Response.json(decision);
  } catch (error) {
    console.error("Failed to get decision:", error);
    return new ChatSDKError(
      "bad_request:database",
      "Failed to get decision"
    ).toResponse();
  }
}
