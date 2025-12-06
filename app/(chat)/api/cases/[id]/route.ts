import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { deleteCase, getCaseById, updateCase } from "@/features/cases/queries";
import { ChatSDKError } from "@/lib/errors";

import { updateCaseSchema } from "../schema";

type RouteParams = {
  params: Promise<{ id: string }>;
};

/**
 * GET /api/cases/[id] - Get a single case by ID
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

    return NextResponse.json(caseRecord);
  } catch (error) {
    console.error("GET /api/cases/[id] error:", error);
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
 * PATCH /api/cases/[id] - Update a case
 */
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const { id } = await params;
    const json = await request.json();
    const parseResult = updateCaseSchema.safeParse(json);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parseResult.error.issues },
        { status: 400 }
      );
    }

    const updatedCase = await updateCase(id, parseResult.data);

    return NextResponse.json(updatedCase);
  } catch (error) {
    console.error("PATCH /api/cases/[id] error:", error);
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
 * DELETE /api/cases/[id] - Delete a case
 */
export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const { id } = await params;
    const deletedCase = await deleteCase(id);

    return NextResponse.json(deletedCase);
  } catch (error) {
    console.error("DELETE /api/cases/[id] error:", error);
    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
