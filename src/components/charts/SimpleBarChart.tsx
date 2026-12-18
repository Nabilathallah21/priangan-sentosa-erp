"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRupiah } from "@/lib/utils";

interface SimpleBarChartProps {
  title: string;
  data: Record<string, string | number>[];
  xKey: string;
  yKey: string;
  barColor?: string;
  valueType?: "number" | "currency";
  valueLabel?: string;
  unit?: string;
}

export function SimpleBarChart({
  title,
  data,
  xKey,
  yKey,
  barColor = "#526D9B",
  valueType = "number",
  valueLabel,
  unit,
}: SimpleBarChartProps) {
  const formatValue = (raw: unknown): string => {
    const num = Number(Array.isArray(raw) ? raw[0] : (raw ?? 0));
    if (Number.isNaN(num)) return String(raw ?? "");
    if (valueType === "currency") {
      return formatRupiah(num);
    }
    const formatted = Math.round(num).toLocaleString("id-ID");
    return unit ? `${formatted} ${unit}` : formatted;
  };

  return (
    <Card className="border-[#E5E7EB] bg-white shadow-none">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-[#1F2937]">{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 16, left: valueType === "currency" ? 8 : 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fontSize: 12, fill: "#6B7280" }}
              tickLine={false}
              axisLine={{ stroke: "#E5E7EB" }}
            />
            <YAxis
              width={valueType === "currency" ? 110 : 52}
              tick={{ fontSize: 12, fill: "#6B7280" }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(val: number) =>
                valueType === "currency"
                  ? formatRupiah(val)
                  : Math.round(val).toLocaleString("id-ID")
              }
            />
            <Tooltip
              cursor={{ fill: "#F3F4F6" }}
              contentStyle={{
                borderRadius: "8px",
                border: "1px solid #E5E7EB",
                fontSize: "13px",
              }}
              formatter={(value, name) => [
                formatValue(value),
                valueLabel ?? String(name ?? yKey),
              ]}
            />
            <Bar dataKey={yKey} fill={barColor} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}