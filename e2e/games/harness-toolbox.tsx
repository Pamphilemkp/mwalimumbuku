"use client";

/** Test-only page: mounts the real toolbox screen. Copied in by run.mjs. */
import ToolboxPage from "@/src/screens/dashboard/ToolboxPage";

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl p-3">
      <ToolboxPage />
    </div>
  );
}
