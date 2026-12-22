import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TBody, THead, Table, Td, Th } from "@/components/ui/table";
import { formatCurrency, formatInteger } from "@/lib/format";

type PolicyRow = {
  code: "P0" | "P1" | "P2" | "P3";
  name: string;
  fillRateText: string;
  stockoutDays: number;
  expiredWasteValue: number;
  avgInventoryCapital: number;
};

const POLICIES: readonly PolicyRow[] = [
  {
    code: "P0",
    name: "Min/Max cố định 14–42 ngày",
    fillRateText: "96,11%",
    stockoutDays: 387,
    expiredWasteValue: 860_339_950,
    avgInventoryCapital: 659_707_781,
  },
  {
    code: "P1",
    name: "(R, s, S) + Moving Average 28/91 ngày",
    fillRateText: "98,04%",
    stockoutDays: 173,
    expiredWasteValue: 269_926_120,
    avgInventoryCapital: 481_872_503,
  },
  {
    code: "P2",
    name: "(R, s, S) + LightGBM",
    fillRateText: "98,63%",
    stockoutDays: 109,
    expiredWasteValue: 113_511_900,
    avgInventoryCapital: 471_734_424,
  },
  {
    code: "P3",
    name: "(R, s, S) + LightGBM và hạn dùng",
    fillRateText: "99,66%",
    stockoutDays: 43,
    expiredWasteValue: 1_601_450,
    avgInventoryCapital: 398_095_427,
  },
];

export function PolicyBenchmarkCard() {
  return (
    <Card>
      <CardHeader title="So sánh chính sách tồn kho" description="Dữ liệu mô phỏng cho 56 mặt hàng trong 180 ngày. Các chính sách khác nhau cả về điều kiện nhận lô và mua khuyến mại." />
      <Table>
        <THead>
          <tr>
            <Th>Chính sách</Th>
            <Th numeric>Đáp ứng</Th>
            <Th numeric>Ngày thiếu theo mặt hàng</Th>
            <Th numeric>Giá trị loại khỏi tồn</Th>
            <Th numeric>Tồn bình quân</Th>
          </tr>
        </THead>
        <TBody>
          {POLICIES.map((policy) => (
            <tr key={policy.code}>
              <Td>{policy.code} · {policy.name}</Td>
              <Td numeric>{policy.fillRateText}</Td>
              <Td numeric>{formatInteger(policy.stockoutDays)}</Td>
              <Td numeric>{formatCurrency(policy.expiredWasteValue)}</Td>
              <Td numeric>{formatCurrency(policy.avgInventoryCapital)}</Td>
            </tr>
          ))}
        </TBody>
      </Table>
      <CardBody className="text-sm text-slate-600">
        Kịch bản cũ loại lô còn dưới 90 ngày khỏi tồn có thể xuất. Giá trị này không phải chi phí tiêu hủy thực tế.
      </CardBody>
    </Card>
  );
}
