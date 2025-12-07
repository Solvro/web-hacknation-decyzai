import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { createCase, getCases } from "@/features/cases/queries";
import { ChatSDKError } from "@/lib/errors";

import { createCaseSchema, getCasesQuerySchema } from "./schema";

/**
 * GET /api/cases - List all cases with optional filters
 */
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const { searchParams } = new URL(request.url);
    const queryParams = Object.fromEntries(searchParams.entries());

    const parseResult = getCasesQuerySchema.safeParse(queryParams);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid query parameters",
          details: parseResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { limit, offset, ...filters } = parseResult.data;

    const cases = await getCases(
      { ...filters, createdById: session.user.id },
      { limit, offset }
    );

    return NextResponse.json({ cases, count: cases.length });
  } catch (error) {
    console.error("GET /api/cases error:", error);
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
 * POST /api/cases - Create a new case
 */
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const json = await request.json();
    console.log("POST /api/cases body:", json);
    const parseResult = createCaseSchema.safeParse(json);

    if (!parseResult.success) {
      console.log("Validation errors:", parseResult.error.issues);
      return NextResponse.json(
        { error: "Invalid request body", details: parseResult.error.issues },
        { status: 400 }
      );
    }

    const newCase = await createCase({
      ...parseResult.data,
      createdById: session.user.id,
    });

    return NextResponse.json(newCase, { status: 201 });
  } catch (error) {
    console.error("POST /api/cases error:", error);
    console.error(
      "Error details:",
      error instanceof Error ? error.message : error
    );
    console.error(
      "Error stack:",
      error instanceof Error ? error.stack : "No stack"
    );

    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }
    return NextResponse.json(
      { error: "Failed to create case" },
      { status: 500 }
    );
  }
}
