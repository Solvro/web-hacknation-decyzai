import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/app/(auth)/auth";
import { caseDocument } from "@/features/documents/db";
import { pdfProcessingQueue } from "@/features/documents/queue/queue";
import { db } from "@/lib/db/drizzle";
import { env } from "@/lib/env";

const s3Client = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
  },
  forcePathStyle: true, // Required for MinIO
});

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




export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const caseId = formData.get("caseId") as string;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if(!caseId) {
      return NextResponse.json({ error: "No caseId" }, { status: 400 });
    }

    const validated = FileSchema.safeParse({ file, caseId });

    if (!validated.success) {
      const errorMessage = validated.error.errors
        .map((error) => error.message)
        .join(", ");

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    // Get filename and buffer from File
    const originalFilename = file.name;
    const fileBuffer = await file.arrayBuffer();

    // Generate unique filename
    const timestamp = Date.now();
    const filename = `${timestamp}-${originalFilename}`;

    // Get or create a default case if caseId is not provided
    const resolvedCaseId = caseId 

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
  } catch (error) {
    console.error("Failed to process request:", error);
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 }
    );
  }
}
