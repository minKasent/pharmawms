import type { Metadata } from "next";
import { Suspense } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/features/auth/current-user";
import { can } from "@/features/auth/user";
import { getInventoryKpis } from "@/features/dashboard/data";
import { AtRiskBatchesCard, ExpiryHeatmapCard } from "@/features/dashboard/expiry-heatmap";
import { ForecastSummaryCard } from "@/features/dashboard/forecast-summary";
import { IssueTrendChartLazy } from "@/features/dashboard/issue-trend-chart-lazy";
import { KpiCards, KpiCardsSkeleton } from "@/features/dashboard/kpi-cards";

export const metadata: Metadata = { title: "Tổng quan" };

async function IssueTrendCard({ className }: { className?: string }) {
  const kpis = await getInventoryKpis();
  return (
    <Card className={className}>
      <CardHeader title="Giá trị xuất kho 30 ngày" />
      <CardBody>
        <IssueTrendChartLazy points={kpis.issueTrend} />
      </CardBody>
    </Card>
  );
}

async function TrendAndForecastRow() {
  const user = await getCurrentUser();
  const showForecast = can(user, "FORECAST_READ");
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className={showForecast ? "xl:col-span-2" : "xl:col-span-3"}>
        <Suspense fallback={<LoadingCard label="Đang tải biểu đồ xuất kho" rows={4} />}>
          <IssueTrendCard className={showForecast ? "xl:col-span-2" : "xl:col-span-3"} />
        </Suspense>
      </div>
      {showForecast ? (
        <Suspense fallback={<LoadingCard label="Đang tải tóm tắt dự báo" rows={4} />}>
          <ForecastSummaryCard />
        </Suspense>
      ) : null}
    </div>
  );
}

async function StockActions() {
  const user = await getCurrentUser();
  return (
    <>
      {can(user, "USER_MANAGE") && <ButtonLink href="/users">Quản lý người dùng</ButtonLink>}
      {can(user, "PURCHASE_ORDER_MANAGE") && <ButtonLink href="/suggestions">Xem đề xuất nhập</ButtonLink>}
      {can(user, "STOCK_RECEIVE") && <ButtonLink href="/receipts/new" variant="secondary">Tạo phiếu nhập</ButtonLink>}
      {can(user, "STOCK_ISSUE") && <ButtonLink href="/issues/new">Tạo phiếu xuất</ButtonLink>}
    </>
  );
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Tổng quan kho" actions={<Suspense><StockActions /></Suspense>} />
      <Suspense fallback={<KpiCardsSkeleton />}>
        <KpiCards />
      </Suspense>
      <Suspense fallback={<LoadingCard label="Đang tải danh sách lô rủi ro" />}>
        <AtRiskBatchesCard />
      </Suspense>
      <Suspense fallback={<LoadingCard label="Đang tải biểu đồ xuất kho" rows={4} />}>
        <TrendAndForecastRow />
      </Suspense>
      <details>
        <summary className="py-2 text-sm font-medium text-brand-800">Hạn dùng theo nhóm thuốc</summary>
        <Suspense fallback={<LoadingCard label="Đang tải bản đồ nhiệt hạn dùng" rows={8} />}>
          <ExpiryHeatmapCard />
        </Suspense>
      </details>
    </>
  );
}
