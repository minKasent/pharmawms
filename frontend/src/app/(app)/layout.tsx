import Menu from "lucide-react/dist/esm/icons/menu";
import Link from "next/link";
import { Suspense } from "react";

import { BrandMark } from "@/components/ui/brand-logo";
import { AppBreadcrumbs } from "@/features/shell/breadcrumbs";
import { QueryProvider } from "@/features/shell/query-provider";
import { NavSkeleton, SessionNav } from "@/features/shell/session-nav";
import { UserMenu, UserMenuSkeleton } from "@/features/shell/user-menu";

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-5 text-slate-950">
      <BrandMark className="size-8" />
      <div className="min-w-0 leading-tight">
        <span className="block text-lg font-bold tracking-tight">
          Pharma<span className="text-brand-700">WMS</span>
        </span>
        <span className="block text-xs text-slate-600">
          Quản lý kho thuốc
        </span>
      </div>
    </Link>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3">Đến nội dung chính</a>
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-5 overflow-y-auto border-r border-slate-200 bg-white py-4 lg:flex">
        <Brand />
        <nav aria-label="Điều hướng chính" className="px-2">
          <Suspense fallback={<NavSkeleton />}>
            <SessionNav />
          </Suspense>
        </nav>
      </aside>

      <QueryProvider>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
            <details className="group relative lg:hidden">
              <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
                <Menu aria-hidden="true" className="size-5" />
                <span className="sr-only">Mở menu</span>
              </summary>
              <nav
                aria-label="Điều hướng chính"
                className="absolute top-12 left-0 max-h-[calc(100dvh-5rem)] w-64 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
              >
                <Suspense fallback={<NavSkeleton />}>
                  <SessionNav />
                </Suspense>
              </nav>
            </details>
            <Suspense fallback={<p className="text-sm font-medium text-slate-500 max-lg:hidden">Kho Dược — Khoa Dược bệnh viện</p>}>
              <AppBreadcrumbs />
            </Suspense>
            <Suspense fallback={<UserMenuSkeleton />}>
              <UserMenu />
            </Suspense>
          </header>

          <main id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-5 sm:px-6">{children}</main>
        </div>
      </QueryProvider>
    </div>
  );
}
