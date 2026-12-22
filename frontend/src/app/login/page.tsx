import type { Metadata } from "next";
import { Suspense } from "react";

import { BrandMark } from "@/components/ui/brand-logo";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-5 flex flex-wrap items-center gap-x-2">
          <BrandMark className="size-9" />
          <p className="text-2xl font-bold tracking-tight">
            Pharma<span className="text-brand-700">WMS</span>
          </p>
          <p className="mt-1 w-full text-sm text-slate-600">Hệ thống quản lý kho thuốc</p>
        </div>
        <section aria-labelledby="login-heading" className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <h1 id="login-heading" className="text-lg font-semibold text-slate-900">
            Đăng nhập
          </h1>
          <Suspense fallback={null}>
            {searchParams.then(({ next }) => (
              <LoginForm returnTo={typeof next === "string" ? next : undefined} />
            ))}
          </Suspense>
        </section>
      </div>
    </main>
  );
}
