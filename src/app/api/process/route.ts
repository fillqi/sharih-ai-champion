import { after, NextRequest, NextResponse } from "next/server";
import { processChapter } from "@/lib/agents/pipeline";
import { logger } from "@/lib/utils/logger";
import { chaptersStore } from "@/lib/store";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const { chapterId } = await req.json();
    if (!chapterId) {
      return NextResponse.json({ error: "Missing chapterId" }, { status: 400 });
    }
    if (!chaptersStore.has(chapterId)) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }

    after(async () => {
      try {
        await processChapter(chapterId);
      } catch (err) {
        logger.error("ProcessAPI", `Background processing failed for ${chapterId}`, err);
      }
    });

    return NextResponse.json({ success: true, message: "Processing started" }, { status: 202 });

  } catch (error: unknown) {
    logger.error("ProcessAPI", "Failed to start pipeline", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
