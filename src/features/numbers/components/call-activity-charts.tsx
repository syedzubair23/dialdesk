"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { Numbers } from "../queries";

const chartConfig = { count: { label: "Calls", color: "var(--chart-1)" } } satisfies ChartConfig;
const dayFormat = new Intl.DateTimeFormat("en-GB", { month: "short", day: "numeric", timeZone: "UTC" });
const formatDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));

export function CallActivityCharts({ recentCalls, outcomesToday }: Pick<Numbers, "recentCalls" | "outcomesToday">) {
  const hasOutcomes = outcomesToday.some(({ count }) => count > 0);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Daily call volume</CardTitle>
          <CardDescription>Last 7 days, team time zone</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="aspect-auto h-52 w-full">
            <BarChart accessibilityLayer data={recentCalls}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickFormatter={formatDay} tickLine={false} axisLine={false} minTickGap={8} />
              <YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(label) => typeof label === "string" ? formatDay(label) : label} />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={4} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Call outcomes today</CardTitle>
          <CardDescription>Since midnight, team time zone</CardDescription>
        </CardHeader>
        <CardContent>
          {hasOutcomes ? (
            <ChartContainer config={chartConfig} className="aspect-auto h-52 w-full">
              <BarChart accessibilityLayer data={outcomesToday} layout="vertical">
                <CartesianGrid horizontal={false} />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis dataKey="label" type="category" width={92} interval={0} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="var(--color-count)" radius={4} isAnimationActive={false} />
              </BarChart>
            </ChartContainer>
          ) : (
            <p className="text-sm text-muted-foreground">No call outcomes recorded today.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
