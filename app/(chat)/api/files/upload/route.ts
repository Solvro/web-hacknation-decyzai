import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { NextResponse } from "next/server";
import postgres from "postgres";
import { z } from "zod";

import { auth } from "@/app/(auth)/auth";
import { administrativeCase } from "@/features/cases/db";
import { caseDocument } from "@/features/documents/db";
import { env } from "@/lib/env";
import { pdfProcessingQueue } from "@/lib/queue/boss";

const s3Client = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
  },
  forcePathStyle: true, // Required for MinIO
});

const client = postgres(env.POSTGRES_URL);
const db = drizzle(client);

const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= 50 * 1024 * 1024, {
      message: "File size should be less than 50MB",
    })
    .refine((file) => file.type === "application/pdf", {
      message: "File type should be PDF",
    }),
  caseId: z.string().uuid().nullable().optional(),
});

// TODO: Remove this constant and the getOrCreateDefaultCase function once proper case selection is implemented in the UI
const DEFAULT_CASE_NUMBER = "DEFAULT-UPLOAD-CASE";

/**
 * Gets or creates a default case for file uploads when no caseId is provided.
 * TODO: Remove this function once the UI supports case selection for uploads.
 */
async function getOrCreateDefaultCase(userId: string): Promise<string> {
  // Try to find existing default case
  const [existingCase] = await db
    .select()
    .from(administrativeCase)
    .where(eq(administrativeCase.caseNumber, DEFAULT_CASE_NUMBER));

  if (existingCase) {
    return existingCase.id;
  }

  // Create a new default case
  const [newCase] = await db
    .insert(administrativeCase)
    .values({
      caseNumber: DEFAULT_CASE_NUMBER,
      title: "Domyślna sprawa dla przesyłanych dokumentów",
      description:
        "Automatycznie utworzona sprawa dla dokumentów przesłanych bez przypisania do konkretnej sprawy",
      type: "inne",
      status: "nowa",
      priority: "normalny",
      createdById: userId,
      receivedAt: new Date(),
    })
    .returning();

  return newCase.id;
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.body === null) {
    return new Response("Request body is empty", { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as Blob;
    const caseId = formData.get("caseId") as string;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const validated = FileSchema.safeParse({ file, caseId });

    if (!validated.success) {
      const errorMessage = validated.error.errors
        .map((error) => error.message)
        .join(", ");

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    // Get filename from formData since Blob doesn't have name property
    const originalFilename = (formData.get("file") as File).name;
    const fileBuffer = await file.arrayBuffer();

    // Generate unique filename
    const timestamp = Date.now();
    const filename = `${timestamp}-${originalFilename}`;

    // Get or create a default case if caseId is not provided
    // TODO: Remove this fallback once proper case selection is implemented in the UI
    const resolvedCaseId =
      caseId || (await getOrCreateDefaultCase(session.user.id));

    try {
      await s3Client.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: filename,
          Body: Buffer.from(fileBuffer),
          ContentType: "application/pdf",
        })
      );

      const publicUrl = `${env.S3_PUBLIC_URL}/${env.S3_BUCKET}/${filename}`;

      const [documentRecord] = await db
        .insert(caseDocument)
        .values({
          caseId: resolvedCaseId,
          title: originalFilename,
          type: "inne",
          status: "wersja_robocza",
          fileUrl: publicUrl,
          fileName: filename,
          processingStatus: "pending",
        })
        .returning();

      // Queue PDF for processing
      await pdfProcessingQueue.send({
        documentId: documentRecord.id,
        fileUrl: publicUrl,
        fileName: filename,
      });

      return NextResponse.json({
        url: publicUrl,
        pathname: filename,
        contentType: "application/pdf",
        documentId: documentRecord.id,
        processingStatus: "pending",
      });
    } catch (_error) {
      console.error("Upload failed:", _error);
      return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }
  } catch (_error) {
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 }
    );
  }
}
