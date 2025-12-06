import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { getCaseById, linkCaseToChat } from "@/features/cases/queries";
import { getChatByCaseId, getChatById } from "@/lib/db/queries";
import { ChatSDKError } from "@/lib/errors";

import { linkChatSchema } from "../../schema";

type RouteParams = {
  params: Promise<{ id: string }>;
};

/**
 * POST /api/cases/[id]/chat - Link or unlink a chat to a case
 *
 * This endpoint allows:
 * - Linking an existing chat to a case (chatId: "uuid")
 * - Unlinking a chat from a case (chatId: null)
 */
export async function POST(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const { id } = await params;
    const json = await request.json();
    const parseResult = linkChatSchema.safeParse(json);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parseResult.error.issues },
        { status: 400 }
      );
    }

    const { chatId } = parseResult.data;

    // Verify case exists
    const caseRecord = await getCaseById(id);
    if (!caseRecord) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    // If linking to a chat, verify chat exists and belongs to the user
    if (chatId) {
      const chatRecord = await getChatById({ id: chatId });

      if (!chatRecord) {
        return NextResponse.json({ error: "Chat not found" }, { status: 404 });
      }

      if (chatRecord.userId !== session.user.id) {
        return NextResponse.json(
          { error: "Cannot link to a chat that belongs to another user" },
          { status: 403 }
        );
      }
    }

    const updatedCase = await linkCaseToChat(id, chatId);

    return NextResponse.json({
      case: updatedCase,
      message: chatId
        ? "Chat linked to case successfully"
        : "Chat unlinked from case successfully",
    });
  } catch (error) {
    console.error("POST /api/cases/[id]/chat error:", error);
    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/cases/[id]/chat - Get the chat linked to a case
 */
export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const { id } = await params;

    const caseRecord = await getCaseById(id);
    if (!caseRecord) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    // Query the chat table to find chats linked to this case
    const chatRecord = await getChatByCaseId(id);

    if (!chatRecord) {
      return NextResponse.json(
        { chat: null, message: "No chat linked to this case" },
        { status: 200 }
      );
    }

    return NextResponse.json({ chat: chatRecord });
  } catch (error) {
    console.error("GET /api/cases/[id]/chat error:", error);
    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
