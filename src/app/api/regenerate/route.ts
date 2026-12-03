import { regenerateSchema } from "@/lib/schemas";
import { generateKit } from "@/lib/ai/generate";
import { failure, rateLimit, readBody } from "@/lib/api";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    rateLimit(request);
    const { brief, kit, section, refinement } = regenerateSchema.parse(
      await readBody(request),
    );
    const generated = await generateKit(brief, { kit, section, refinement });
    return Response.json({
      success: true,
      data: { section, value: generated[section] },
    });
  } catch (error) {
    return failure(error);
  }
}
