import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import type { ReactNode } from "react";
import { DemoProvider } from "@/ui/demo/DemoProvider";
import "@/ui/ui.css";

const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: "DICES check-in (demo)",
  robots: { index: false, follow: false },
};

// The demo: the new design with made-up data held in the browser. It never reads or writes the real database.
export default function DemoLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={figtree.variable}>
      <body>
        <DemoProvider>
          <div className="ui">{children}</div>
        </DemoProvider>
      </body>
    </html>
  );
}
