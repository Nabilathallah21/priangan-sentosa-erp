"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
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

const emptySubscribe = () => () => {};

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
  const { resolvedTheme } = useTheme();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isDark = isMounted && resolvedTheme === "dark";

  const gridColor = isDark ? "#334155" : "#E5E7EB";
  const tickColor = isDark ? "#94A3B8" : "#6B7280";
  const cursorFill = isDark ? "rgba(51, 65, 85, 0.35)" : "#F3F4F6";
  const tooltipBg = isDark ? "#0F172A" : "#FFFFFF";
  const tooltipBorder = isDark ? "#334155" : "#E5E7EB";
  const tooltipText = isDark ? "#F1F5F9" : "#1F2937";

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
    <Card className="border-[#E5E7EB] bg-white shadow-none dark:border-[#334155] dark:bg-[#1E293B]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-[#1F2937] dark:text-[#F1F5F9]">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 16, left: valueType === "currency" ? 8 : 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fontSize: 12, fill: tickColor }}
              tickLine={false}
              axisLine={{ stroke: gridColor }}
            />
            <YAxis
              width={valueType === "currency" ? 110 : 52}
              tick={{ fontSize: 12, fill: tickColor }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(val: number) =>
                valueType === "currency"
                  ? formatRupiah(val)
                  : Math.round(val).toLocaleString("id-ID")
              }
            />
            <Tooltip
              cursor={{ fill: cursorFill }}
              contentStyle={{
                borderRadius: "8px",
                backgroundColor: tooltipBg,
                border: `1px solid ${tooltipBorder}`,
                color: tooltipText,
                fontSize: "13px",
              }}
              labelStyle={{ color: tooltipText, fontWeight: 600 }}
              itemStyle={{ color: tooltipText }}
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