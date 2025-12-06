import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";
import { chat } from "@/lib/db/schema";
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

    const chats = await db
      .select({
        id: chat.id,
        title: chat.title,
        createdAt: chat.createdAt,
      })
      .from(chat)
      .where(
        and(
          eq(chat.userId, session.user.id),
          eq(chat.caseId, id)
        )
      )
      .orderBy(desc(chat.createdAt));

    return NextResponse.json(chats);
  } catch (error) {
    console.error("Error fetching case chats:", error);
    return NextResponse.json(
      { error: "Failed to fetch chats" },
      { status: 500 },
    );
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: caseId } = await params;

    // Create chat with placeholder title - it will be updated on first message
    const [newChat] = await db
      .insert(chat)
      .values({
        userId: session.user.id,
        caseId,
        title: "Nowy czat",
        createdAt: new Date(),
        visibility: "private",
      })
      .returning();

    return NextResponse.json(newChat);
  } catch (error) {
    console.error("Error creating chat:", error);
    return NextResponse.json(
      { error: "Failed to create chat" },
      { status: 500 },
    );
  }
}
