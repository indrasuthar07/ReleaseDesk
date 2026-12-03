import { Workspace } from "@/components/workspace";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <Workspace
      demoEnabled={process.env.DEMO_MODE_ENABLED !== "false"}
      liveConfigured={Boolean(
        process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_MODEL?.trim(),
      )}
    />
  );
}
