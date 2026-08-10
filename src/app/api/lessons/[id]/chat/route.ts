import { NextRequest, NextResponse } from "next/server";
import { lessonsStore, chatHistoryStore, persistStore } from "@/lib/store";
import { tutorChatAgent } from "@/lib/agents/tutor-chat";
import { ChatMessage } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { message } = await req.json();
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const { id } = await params;
    const lesson = lessonsStore.get(id);
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    const history = chatHistoryStore.get(id) || [];
    
    // Append new user message to history
    const newMessage: ChatMessage = { role: "user", content: message, timestamp: Date.now() };
    const updatedHistory = [...history, newMessage];
    
    chatHistoryStore.set(id, updatedHistory);
    await persistStore();

    const stream = await tutorChatAgent(lesson, history, message);

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "private, no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
