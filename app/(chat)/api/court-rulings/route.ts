import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { courtRuling } from "@/features/court-rulings/db";
import { courtRulingEmbeddingQueue } from "@/features/court-rulings/queue/queue";
import { db } from "@/lib/db/drizzle";

const courtRulingSchema = z.object({
  signature: z.string(),
  type: z.string(),
  rulingDate: z.string().nullable(),
  status: z.string().nullable(),
  filingDate: z.string().nullable(),
  court: z.string().nullable(),
  judges: z.array(z.string()),
  symbolDescription: z.string().nullable(),
  appealedBody: z.string().nullable(),
  resultContent: z.string().nullable(),
  verdict: z.string().nullable(),
  justification: z.string().nullable(),
  sourceUrl: z.string().nullable(),
});

const bulkUploadSchema = z.object({
  rulings: z.array(courtRulingSchema),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { rulings } = bulkUploadSchema.parse(body);

    if (rulings.length === 0) {
      return NextResponse.json(
        { error: "No rulings provided" },
        { status: 400 }
      );
    }

    // Prepare data for insertion
    const insertData = rulings.map((ruling) => ({
      signature: ruling.signature,
      type: ruling.type,
      rulingDate: ruling.rulingDate ? new Date(ruling.rulingDate) : null,
      status: ruling.status || null,
      filingDate: ruling.filingDate ? new Date(ruling.filingDate) : null,
      court: ruling.court || null,
      judges: ruling.judges || [],
      symbolDescription: ruling.symbolDescription || null,
      appealedBody: ruling.appealedBody || null,
      resultContent: ruling.resultContent || null,
      verdict: ruling.verdict || null,
      justification: ruling.justification || null,
      sourceUrl: ruling.sourceUrl || null,
    }));

    // Insert into database
    const inserted = await db
      .insert(courtRuling)
      .values(insertData)
      .returning({ id: courtRuling.id });

    // Enqueue for embedding processing
    const enqueuedIds: string[] = [];
    const failedIds: string[] = [];

    for (const { id } of inserted) {
      try {
        await courtRulingEmbeddingQueue.send({ rulingId: id });
        enqueuedIds.push(id);
      } catch (error) {
        console.error(`Failed to enqueue ruling ${id}:`, error);
        failedIds.push(id);
      }
    }

    return NextResponse.json({
      success: true,
      inserted: inserted.length,
      enqueued: enqueuedIds.length,
      failed: failedIds.length,
      ids: inserted.map((r) => r.id),
    });
  } catch (error) {
    console.error("Error uploading court rulings:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid data format", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Failed to upload court rulings" },
      { status: 500 }
    );
  }
}
