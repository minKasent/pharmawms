import Link from "next/link";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";
import { formatCompactCurrency, formatCurrency, formatDate, formatInteger } from "@/lib/format";

import { getInventoryKpis } from "./data";

type StatProps = { label: string; value: string; title?: string; detail?: ReactNode; href?: string };

function Stat({ label, value, title, detail, href }: StatProps) {
  const body = (
    <>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-base sm:text-xl font-semibold tracking-tight text-slate-900 tabular-nums" title={title}>
        {value}
      </p>
      {detail ? <p className="mt-1 text-xs text-slate-500">{detail}</p> : null}
    </>
  );
  const className = "block min-w-0 bg-white p-3 sm:p-4";
  return href ? (
    <Link href={href} className={cn(className, "transition-colors hover:bg-slate-50")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export async function KpiCards() {
  const kpis = await getInventoryKpis();
  return (
    <section aria-label={`Chỉ số kho ngày ${formatDate(kpis.asOf)}`} className="grid gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 grid-cols-2 xl:grid-cols-4">
      <Stat
        label="Giá trị tồn khả dụng"
        value={formatCompactCurrency(kpis.usableStockValue)}
        title={formatCurrency(kpis.usableStockValue)}
        detail={`${formatInteger(kpis.productsInStock)} mặt hàng còn tồn`}
        href="/stock"
      />
      <Stat
        label="Sắp hết hạn"
        value={formatCompactCurrency(kpis.nearExpiryValue)}
        title={`${formatCurrency(kpis.nearExpiryValue)} · Cảnh báo trong 90 ngày, không chặn xuất`}
        detail={`${formatInteger(kpis.nearExpiryBatches)} lô cần theo dõi`}
        href="/batches?expiringWithinDays=90"
      />
      <Stat
        label="Hết hạn, tạm khóa"
        value={formatCompactCurrency(kpis.expiredValue + kpis.onHoldValue)}
        title={`Hết hạn ${formatCurrency(kpis.expiredValue)} · Tạm khóa ${formatCurrency(kpis.onHoldValue)}`}
        detail={`Hết hạn ${formatCompactCurrency(kpis.expiredValue)} · Tạm khóa ${formatCompactCurrency(kpis.onHoldValue)}`}
      />
      <Stat
        label="Chứng từ hôm nay"
        value={`${formatInteger(kpis.receiptsToday)} nhập · ${formatInteger(kpis.issuesToday)} xuất`}
        detail={`Số liệu đến ngày ${formatDate(kpis.asOf)}`}
      />
    </section>
  );
}

export function KpiCardsSkeleton() {
  return (
    <div role="status" aria-label="Đang tải chỉ số kho" className="grid gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-28 rounded-xl" />
      ))}
    </div>
  );
}
