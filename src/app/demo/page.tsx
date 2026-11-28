import type { Metadata } from "next";

import { DemoWorkspace } from "@/components/demo/demo-workspace";

export const metadata: Metadata = {
  title: "Live Demo | ClientFlow",
  description:
    "Explore ClientFlow with interactive sample clients, projects, tasks and revenue metrics.",
};

/** 公开交互式 Demo 页面（Phase 6），无需登录即可安全体验。 */
export default function DemoPage() {
  return <DemoWorkspace />;
}
