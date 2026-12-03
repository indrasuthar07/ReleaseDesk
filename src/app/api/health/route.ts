export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(
    {
      success: true,
      data: {
        status: "ok",
        liveConfigured: Boolean(
          process.env.GEMINI_API_KEY?.trim() &&
          process.env.GEMINI_MODEL?.trim(),
        ),
        demoEnabled: process.env.DEMO_MODE_ENABLED !== "false",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
