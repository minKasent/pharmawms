"use client";

import { useActionState, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, describedBy } from "@/components/ui/field";

import { type LoginState, login } from "./actions";

const initialState: LoginState = { username: "" };

const DEMO_ACCOUNTS = [
  { username: "duocsi", role: "Dược sĩ phụ trách", desc: "Duyệt, khóa lô, dự báo" },
  { username: "thukho", role: "Thủ kho", desc: "Nhập, xuất và kiểm kê" },
  { username: "muahang", role: "Mua hàng", desc: "Đơn mua và nhà cung cấp" },
  { username: "admin", role: "Quản trị", desc: "Người dùng & phân quyền" },
] as const;

export function LoginForm({ returnTo }: { returnTo?: string }) {
  const [state, formAction, isPending] = useActionState(login, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const usernameError = state.fieldErrors?.username;
  const passwordError = state.fieldErrors?.password;

  function quickLogin(username: string) {
    const form = formRef.current;
    if (!form || isPending) return;
    const userField = form.elements.namedItem("username") as HTMLInputElement | null;
    const passField = form.elements.namedItem("password") as HTMLInputElement | null;
    if (userField && passField) {
      userField.value = username;
      passField.value = "Demo@123";
      form.requestSubmit();
    }
  }

  return (
    <form ref={formRef} action={formAction} className="mt-6 space-y-4" noValidate>
      {state.formError ? <Alert tone="danger">{state.formError}</Alert> : null}
      {returnTo ? <input type="hidden" name="next" value={returnTo} /> : null}
      <Field id="username" label="Tên đăng nhập" error={usernameError}>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={state.username}
          aria-invalid={usernameError ? true : undefined}
          aria-describedby={describedBy("username", usernameError)}
        />
      </Field>
      <Field id="password" label="Mật khẩu" error={passwordError}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={describedBy("password", passwordError)}
        />
      </Field>
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>

      <div className="border-t border-slate-200 pt-4">
        <p className="mb-2.5 text-xs font-medium text-slate-500">
          Dùng thử theo vai trò
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              disabled={isPending}
              onClick={() => quickLogin(acc.username)}
              className="flex flex-col rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-left transition hover:border-brand-600 hover:bg-brand-50/50 disabled:opacity-50"
            >
              <span className="flex items-center justify-between gap-1 text-xs font-semibold text-slate-900">
                <span>{acc.role}</span>
              </span>
              <span className="mt-0.5 text-xs text-slate-500">{acc.desc}</span>
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
