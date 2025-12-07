import { cookies } from "next/headers";
import Script from "next/script";
import { Suspense } from "react";
import { auth } from "@/app/(auth)/auth";
import { DataStreamProvider } from "@/components/data-stream-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { CaseDetailSidebar } from "@/features/cases/components/case-detail-sidebar";
import { CaseTopBar } from "@/features/cases/components/case-top-bar";

export default function CaseDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Script
        src="https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js"
        strategy="beforeInteractive"
      />
      <DataStreamProvider>
        <Suspense fallback={<div className="flex h-dvh" />}>
          <CaseDetailSidebarWrapper>{children}</CaseDetailSidebarWrapper>
        </Suspense>
      </DataStreamProvider>
    </>
  );
}

async function CaseDetailSidebarWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, cookieStore] = await Promise.all([auth(), cookies()]);
  const isCollapsed = cookieStore.get("sidebar_state")?.value !== "true";

  return (
    <SidebarProvider defaultOpen={!isCollapsed}>
      <CaseDetailSidebar user={session?.user} />
      <SidebarInset className="h-svh overflow-hidden">
        <CaseTopBar />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
