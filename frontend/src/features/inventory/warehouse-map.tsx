"use client";

import { useMutation } from "@tanstack/react-query";
import Plus from "lucide-react/dist/esm/icons/plus";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { EmptyRow, TBody, THead, Table, Td, Th } from "@/components/ui/table";
import { errorMessage } from "@/lib/api/api-error";
import { apiCommand } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { formatInteger, normalizeText } from "@/lib/format";

import { BatchTraceabilityDialog } from "./batch-traceability-dialog";
import { BatchStatusBadge, ExpiryCell } from "./expiry-badge";
import { EXPIRY_WARNING_DAYS, type StorageCondition } from "./labels";
import type { Batch, Warehouse } from "./schemas";

type ShelfBatchItem = {
  batch: Batch;
  quantityOnShelf: number;
};

type ShelfStats = {
  totalOnHand: number;
  batchCount: number;
  hasExpiredOrHold: boolean;
  hasNearExpiry: boolean;
  batchesOnShelf: ShelfBatchItem[];
};

type ZoneMeta = {
  tempBadge: string;
  tempDetail: string;
  headerBg: string;
  badgeStyle: string;
  borderAccent: string;
};

const ZONE_META: Record<StorageCondition, ZoneMeta> = {
  NORMAL: {
    tempBadge: "15°C – 30°C • Độ ẩm ≤ 75%",
    tempDetail: "Kho thường — Bảo quản khô thoáng, tránh ánh sáng trực tiếp",
    headerBg: "bg-emerald-50/70 border-emerald-200/80",
    badgeStyle: "bg-emerald-100 text-emerald-900 ring-emerald-300",
    borderAccent: "border-emerald-200/90",
  },
  COOL: {
    tempBadge: "8°C – 15°C • Kho mát",
    tempDetail: "Kho mát điều hòa giám sát nhiệt kế tự ghi 24/7",
    headerBg: "bg-sky-50/70 border-sky-200/80",
    badgeStyle: "bg-sky-100 text-sky-900 ring-sky-300",
    borderAccent: "border-sky-200/90",
  },
  COLD: {
    tempBadge: "2°C – 8°C • Dây chuyền lạnh Cold-Chain 24/7",
    tempDetail: "Kho lạnh vắc-xin & sinh phẩm y tế — Cảnh báo tự động khi lệch ngưỡng",
    headerBg: "bg-indigo-50/70 border-indigo-200/80",
    badgeStyle: "bg-indigo-100 text-indigo-900 ring-indigo-300",
    borderAccent: "border-indigo-200/90",
  },
};

const locationCodeSchema = z
  .string()
  .trim()
  .min(1, "Nhập mã vị trí kệ")
  .max(30, "Mã kệ tối đa 30 ký tự")
  .regex(/^[A-Za-z0-9._-]+$/, "Mã kệ chỉ gồm chữ, số, dấu chấm, gạch ngang và gạch dưới");

type SelectedShelf = {
  warehouseName: string;
  zoneId: number;
  zoneCode: string;
  zoneName: string;
  storageCondition: StorageCondition;
  locationId: number;
  locationCode: string;
  active: boolean;
};

type Props = {
  warehouses: Warehouse[];
  batches: Batch[];
  canManage: boolean;
};

export function WarehouseMap({ warehouses, batches, canManage }: Props) {
  const router = useRouter();

  // Build map of locationId -> ShelfStats
  const statsByLocation = new Map<number, ShelfStats>();
  for (const batch of batches) {
    if (batch.onHand <= 0) continue;
    for (const balance of batch.balances) {
      if (balance.onHand <= 0) continue;
      const existing = statsByLocation.get(balance.locationId) ?? {
        totalOnHand: 0,
        batchCount: 0,
        hasExpiredOrHold: false,
        hasNearExpiry: false,
        batchesOnShelf: [],
      };
      existing.totalOnHand += balance.onHand;
      existing.batchCount += 1;
      if (
        batch.status === "EXPIRED" ||
        batch.status === "ON_HOLD" ||
        batch.status === "QUARANTINE" ||
        batch.daysToExpiry <= 0
      ) {
        existing.hasExpiredOrHold = true;
      } else if (batch.daysToExpiry <= EXPIRY_WARNING_DAYS) {
        existing.hasNearExpiry = true;
      }
      existing.batchesOnShelf.push({ batch, quantityOnShelf: balance.onHand });
      statsByLocation.set(balance.locationId, existing);
    }
  }

  // Sort batches on each shelf by FEFO (expiryDate ascending)
  for (const stats of statsByLocation.values()) {
    stats.batchesOnShelf.sort((a, b) => a.batch.daysToExpiry - b.batch.daysToExpiry);
  }

  // Find default selected shelf (first occupied shelf, or first location)
  const allShelves: SelectedShelf[] = [];
  for (const wh of warehouses) {
    for (const zone of wh.zones) {
      for (const loc of zone.locations) {
        allShelves.push({
          warehouseName: wh.name,
          zoneId: zone.id,
          zoneCode: zone.code,
          zoneName: zone.name,
          storageCondition: zone.storageCondition,
          locationId: loc.id,
          locationCode: loc.code,
          active: loc.active,
        });
      }
    }
  }

  const firstOccupied = allShelves.find((s) => (statsByLocation.get(s.locationId)?.totalOnHand ?? 0) > 0) ?? allShelves[0] ?? null;
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(firstOccupied?.locationId ?? null);
  const [traceBatch, setTraceBatch] = useState<{ id: number; lotNumber: string } | null>(null);
  const [addLocationZone, setAddLocationZone] = useState<{ id: number; code: string; name: string } | null>(null);
  const [newLocationCode, setNewLocationCode] = useState("");
  const [addValidationError, setAddValidationError] = useState<string>();

  const [search, setSearch] = useState("");
  const query = normalizeText(search.trim());
  const matchesBatch = ({ batch }: ShelfBatchItem) =>
    normalizeText([batch.productName, batch.sku, batch.lotNumber].join(" ")).includes(query);
  const matching = allShelves.filter((shelf) =>
    !query || normalizeText(shelf.locationCode).includes(query) ||
    statsByLocation.get(shelf.locationId)?.batchesOnShelf.some(matchesBatch)
  );
  const matches = new Set(matching.map((shelf) => shelf.locationId));
  const selectedShelf = matching.find((s) => s.locationId === selectedLocationId) ?? matching[0];
  const selectedStats = selectedShelf ? statsByLocation.get(selectedShelf.locationId) : undefined;

  const shelfItems = selectedStats?.batchesOnShelf ?? [];
  const visibleItems = query && selectedShelf && !normalizeText(selectedShelf.locationCode).includes(query)
    ? shelfItems.filter(matchesBatch)
    : shelfItems;

  const toggleActivation = useMutation({
    mutationFn: ({ locationId, active }: { locationId: number; active: boolean }) =>
      apiCommand(`/locations/${locationId}/activation`, { method: "POST", body: { active } }),
    onSuccess: () => {
      router.refresh();
    },
  });

  const createLocation = useMutation({
    mutationFn: ({ zoneId, code }: { zoneId: number; code: string }) =>
      apiCommand(`/zones/${zoneId}/locations`, { method: "POST", body: { code } }),
    onSuccess: () => {
      setAddLocationZone(null);
      setNewLocationCode("");
      setAddValidationError(undefined);
      router.refresh();
    },
  });

  function onAddLocationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!addLocationZone) return;
    const parsed = locationCodeSchema.safeParse(newLocationCode);
    if (!parsed.success) {
      setAddValidationError(parsed.error.issues[0]?.message);
      return;
    }
    setAddValidationError(undefined);
    createLocation.mutate({ zoneId: addLocationZone.id, code: parsed.data });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 basis-full sm:max-w-lg">
          <label htmlFor="shelf-search" className="mb-1 block text-sm font-medium">Tìm vị trí</label>
          <Input id="shelf-search" type="search" value={search} placeholder="Tên thuốc, mã thuốc, số lô hoặc mã kệ…"
            onChange={(event) => {
              setSearch(event.target.value);
              toggleActivation.reset();
            }}
          />
        </div>
        <p role="status" className="py-2 text-sm text-slate-600">
          {matching.length ? `${matching.length} kệ` : "Không tìm thấy kệ phù hợp."}
        </p>
      </div>
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <span className="font-semibold text-slate-800">Trạng thái kệ</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Đang sử dụng
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-amber-500" aria-hidden="true" />
            Có lô cận hạn (≤ 90 ngày)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-500" aria-hidden="true" />
            Có lô hết hạn / tạm khóa / biệt trữ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-300" aria-hidden="true" />
            Kệ trống / Ngưng dùng
          </span>
        </div>
      </div>

      {/* 2. 2D Zone Blueprint Grid + Interactive Shelf Inspector */}
      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,48%)]">
        <div className="space-y-4">
          {warehouses.map((warehouse) =>
            warehouse.zones.map((zone) => {
              const meta = ZONE_META[zone.storageCondition];
              const locations = zone.locations.filter((loc) => matches.has(loc.id));
              if (query && !locations.length) return null;

              return (
                <section
                  key={zone.id}
                  className={cn("overflow-hidden rounded-lg border bg-white", meta.borderAccent)}
                >
                  <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4", meta.headerBg)}>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-bold tracking-wider text-slate-600 uppercase">
                          Khu {zone.code}
                        </span>
                        <h2 className="text-base font-semibold text-slate-900">{zone.name}</h2>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
                            meta.badgeStyle,
                          )}
                        >
                          {meta.tempBadge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {meta.tempDetail}
                      </p>
                    </div>
                    {canManage ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setAddLocationZone({ id: zone.id, code: zone.code, name: zone.name });
                          setNewLocationCode(`${zone.code}-`);
                          setAddValidationError(undefined);
                          createLocation.reset();
                        }}
                      >
                        <Plus aria-hidden="true" className="size-4" />
                        Thêm vị trí kệ
                      </Button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-3">
                    {locations.map((loc) => {
                      const stats = statsByLocation.get(loc.id);
                      const onHand = stats?.totalOnHand ?? 0;
                      const batchCount = stats?.batchCount ?? 0;
                      const isSelected = selectedShelf?.locationId === loc.id;

                      const dotColor = !loc.active
                        ? "bg-slate-300"
                        : stats?.hasExpiredOrHold
                          ? "bg-red-500"
                          : stats?.hasNearExpiry
                            ? "bg-amber-500"
                            : onHand > 0
                              ? "bg-emerald-500"
                              : "bg-slate-300";


                      return (
                        <button
                          key={loc.id}
                          aria-pressed={isSelected}
                          aria-controls="shelf-details"
                          type="button"
                          onClick={() => {
                            toggleActivation.reset();
                            setSelectedLocationId(loc.id);
                            if (window.matchMedia("(width < 80rem)").matches) {
                              document.getElementById("shelf-details")?.focus();
                            }
                          }}
                          className={cn(
                            "group flex min-w-0 flex-col justify-between rounded-md border p-3 text-left transition-colors",
                            !loc.active && "bg-slate-50 opacity-65",
                            isSelected
                              ? "border-brand-600 bg-brand-50/40 ring-2 ring-brand-500/40"
                              : "border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50/70",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-slate-900">{loc.code}</span>
                            <span className={cn("size-2.5 shrink-0 rounded-full", dotColor)} aria-hidden="true" />
                          </div>

                          <div className="mt-3 space-y-1.5">
                            {!loc.active ? (
                              <p className="text-xs font-medium text-slate-400">Ngưng sử dụng</p>
                            ) : onHand > 0 ? (
                              <p className="text-xs font-medium text-slate-700 tabular-nums">
                                {formatInteger(batchCount)} lô
                              </p>
                            ) : (
                              <p className="text-xs text-slate-400">Kệ trống</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            }),
          )}
        </div>

        {/* 3. Interactive Shelf Inspector Panel */}
        <aside id="shelf-details" tabIndex={-1} className="min-w-0 scroll-mt-16 xl:sticky xl:top-20 xl:self-start" aria-label="Chi tiết vị trí kệ đang chọn">
          <Card>
            {selectedShelf ? (
              <>
                <div className="border-b border-slate-100 px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold tracking-wider text-brand-700 uppercase">
                        Chi tiết kệ
                      </span>
                      <h3 className="mt-0.5 font-mono text-xl font-bold text-slate-900">{selectedShelf.locationCode}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {selectedShelf.zoneName} ({ZONE_META[selectedShelf.storageCondition].tempBadge})
                      </p>
                    </div>
                    <Badge tone={selectedShelf.active ? "success" : "neutral"}>
                      {selectedShelf.active ? "Đang hoạt động" : "Ngưng dùng"}
                    </Badge>
                  </div>

                  {canManage ? (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <span className="text-xs text-slate-500">Trạng thái vận hành kệ:</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={toggleActivation.isPending}
                        onClick={() =>
                          toggleActivation.mutate({
                            locationId: selectedShelf.locationId,
                            active: !selectedShelf.active,
                          })
                        }
                      >
                        {toggleActivation.isPending
                          ? "Đang cập nhật…"
                          : selectedShelf.active
                            ? "Tạm ngưng kệ"
                            : "Kích hoạt lại kệ"}
                      </Button>
                    </div>
                  ) : null}
                  {toggleActivation.error ? (
                    <div className="mt-2">
                      <Alert tone="danger">{errorMessage(toggleActivation.error)}</Alert>
                    </div>
                  ) : null}
                </div>

                {visibleItems.length < shelfItems.length && (
                  <button type="button" onClick={() => { setSelectedLocationId(selectedShelf.locationId); setSearch(""); }}
                    className="px-4 py-2 text-sm text-brand-800 underline">
                    Xem cả {shelfItems.length} lô trên kệ
                  </button>
                )}
                <div className="max-h-[30rem] overflow-y-auto [&_td]:px-2 [&_th]:px-2">
                  <Table caption={`Các lô thuốc đang lưu tại kệ ${selectedShelf.locationCode}`}>
                    <THead>
                      <tr>
                        <Th>Thuốc / Số lô</Th>
                        <Th>Hạn dùng</Th>
                        <Th numeric>Tồn kệ</Th>
                        <Th className="text-right">Truy vết</Th>
                      </tr>
                    </THead>
                    <TBody>
                      {visibleItems.length === 0 ? (
                        <EmptyRow colSpan={4}>Kệ này đang trống.</EmptyRow>
                      ) : (
                        visibleItems.map(({ batch, quantityOnShelf }) => (
                          <tr key={batch.id} className="hover:bg-slate-50">
                            <Td>
                              <Link
                                href={`/products/${batch.productId}`}
                                className="font-medium text-brand-800 hover:underline"
                              >
                                {batch.productName}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span className="font-mono">{batch.sku} · {batch.lotNumber}</span>
                                <BatchStatusBadge status={batch.status} />
                              </div>
                            </Td>
                            <Td>
                              <ExpiryCell expiryDate={batch.expiryDate} daysToExpiry={batch.daysToExpiry} />
                            </Td>
                            <Td numeric>
                              <span className="font-semibold text-slate-900">{formatInteger(quantityOnShelf)}</span>{" "}
                              <span className="text-xs text-slate-500">{batch.baseUnit}</span>
                            </Td>
                            <Td className="text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setTraceBatch({ id: batch.id, lotNumber: batch.lotNumber })}
                              >
                                Truy vết lô
                              </Button>
                            </Td>
                          </tr>
                        ))
                      )}
                    </TBody>
                  </Table>
                </div>
              </>
            ) : (
              <CardBody>
                <p className="text-sm text-slate-500">{query ? "Thử tìm bằng mã thuốc hoặc số lô khác." : "Chọn một kệ để xem các lô đang lưu."}</p>
              </CardBody>
            )}
          </Card>
        </aside>
      </div>

      {/* Add Shelf Location Dialog */}
      <Dialog
        open={addLocationZone !== null}
        onClose={() => {
          setAddLocationZone(null);
          setAddValidationError(undefined);
          createLocation.reset();
        }}
        title={addLocationZone ? `Thêm vị trí kệ vào ${addLocationZone.name}` : "Thêm vị trí kệ"}
        description="Mã kệ chỉ gồm chữ, số, gạch ngang và gạch dưới (ví dụ: A-01-09)."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setAddLocationZone(null);
                setAddValidationError(undefined);
                createLocation.reset();
              }}
            >
              Hủy
            </Button>
            <Button type="submit" form="add-location-form" disabled={createLocation.isPending}>
              {createLocation.isPending ? "Đang tạo…" : "Tạo vị trí kệ"}
            </Button>
          </>
        }
      >
        <form id="add-location-form" onSubmit={onAddLocationSubmit} noValidate className="space-y-3">
          <Field id="new-location-code" label="Mã vị trí kệ" error={addValidationError}>
            <Input
              id="new-location-code"
              value={newLocationCode}
              maxLength={30}
              placeholder="VD: A-01-09"
              onChange={(event) => setNewLocationCode(event.target.value)}
            />
          </Field>
          {createLocation.error ? <Alert tone="danger">{errorMessage(createLocation.error)}</Alert> : null}
        </form>
      </Dialog>

      {/* Batch Traceability Dialog triggered from Shelf Inspector */}
      <BatchTraceabilityDialog
        batchId={traceBatch?.id ?? null}
        lotNumber={traceBatch?.lotNumber}
        onClose={() => setTraceBatch(null)}
      />
    </div>
  );
}
