import type { ReactNode } from "react";
import { DemoBar, Shell } from "@/ui/Shell";

export default function DemoShellLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <DemoBar />
      <Shell>{children}</Shell>
    </>
  );
}
