import { briefSchema } from "@/lib/schemas";
import { generateKit } from "@/lib/ai/generate";
import { failure, rateLimit, readBody } from "@/lib/api";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    rateLimit(request);
    const brief = briefSchema.parse(await readBody(request));
    return Response.json({ success: true, data: await generateKit(brief) });
  } catch (error) {
    return failure(error);
  }
}
