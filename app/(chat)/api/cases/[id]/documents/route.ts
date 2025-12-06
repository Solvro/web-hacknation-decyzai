import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { caseDocument } from "@/features/documents/db";
import { db } from "@/lib/db/drizzle";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;

        const documents = await db
            .select()
            .from(caseDocument)
            .where(eq(caseDocument.caseId, id))
            .orderBy(caseDocument.createdAt);

        return NextResponse.json(documents);
    } catch (error) {
        console.error("Error fetching case documents:", error);
        return NextResponse.json(
            { error: "Failed to fetch documents" },
            { status: 500 },
        );
    }
}
