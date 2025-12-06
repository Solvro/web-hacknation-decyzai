import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { caseDocument } from "@/features/documents/db";
import { db } from "@/lib/db/drizzle";
import { env } from "@/lib/env";

const s3Client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    credentials: {
        accessKeyId: env.S3_ACCESS_KEY,
        secretAccessKey: env.S3_SECRET_KEY,
    },
    forcePathStyle: true,
});

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;

        // Get document info first
        const [document] = await db
            .select()
            .from(caseDocument)
            .where(eq(caseDocument.id, id))
            .limit(1);

        if (!document) {
            return NextResponse.json(
                { error: "Document not found" },
                { status: 404 },
            );
        }

        // Delete from S3 if fileUrl exists
        if (document.fileUrl && document.fileName) {
            try {
                await s3Client.send(
                    new DeleteObjectCommand({
                        Bucket: env.S3_BUCKET,
                        Key: document.fileName,
                    }),
                );
            } catch (error) {
                console.error("Error deleting file from S3:", error);
                // Continue with DB deletion even if S3 deletion fails
            }
        }

        // Delete from database
        await db.delete(caseDocument).where(eq(caseDocument.id, id));

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting document:", error);
        return NextResponse.json(
            { error: "Failed to delete document" },
            { status: 500 },
        );
    }
}
