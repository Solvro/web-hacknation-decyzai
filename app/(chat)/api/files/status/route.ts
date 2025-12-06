import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { caseDocument } from "@/features/documents/db";
import { db } from "@/lib/db/drizzle";

export async function GET(request: Request) {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const documentId = searchParams.get("documentId");

  if (!documentId) {
    return NextResponse.json(
      { error: "documentId is required" },
      { status: 400 }
    );
  }

  try {
    const [document] = await db
      .select({
        id: caseDocument.id,
        processingStatus: caseDocument.processingStatus,
        processingError: caseDocument.processingError,
      })
      .from(caseDocument)
      .where(eq(caseDocument.id, documentId));

    if (!document) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      documentId: document.id,
      processingStatus: document.processingStatus,
      processingError: document.processingError,
    });
  } catch (error) {
    console.error("Failed to get document status:", error);
    return NextResponse.json(
      { error: "Failed to get document status" },
      { status: 500 }
    );
  }
}
