"use client"

import * as React from "react"
import * as RechartsPrimitive from "recharts"

import { cn } from "@/lib/utils"

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    color?: string
  }
>

const ChartContext = React.createContext<{ config: ChartConfig } | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)

  if (!context) {
    throw new Error("Chart components must be used inside <ChartContainer />")
  }

  return context
}

function ChartContainer({
  className,
  children,
  config,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ReactElement
}) {
  const chartId = React.useId().replace(/:/g, "")

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn("h-[240px] min-h-[240px] w-full min-w-0", className)}
        {...props}
      >
        <style>{`
          [data-chart="${chartId}"] {
            ${Object.entries(config)
              .map(([key, value]) =>
                value.color ? `--color-${key}: ${value.color};` : ""
              )
              .join("\n")}
          }
        `}</style>
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

const ChartTooltip = RechartsPrimitive.Tooltip

function ChartTooltipContent({
  active,
  payload,
  label,
  hideLabel = false,
}: RechartsPrimitive.TooltipContentProps<number, string> & {
  hideLabel?: boolean
}) {
  const { config } = useChart()

  if (!active || !payload?.length) return null

  return (
    <div className="rounded-lg border border-[#e3d0c0] bg-white px-3 py-2 text-xs shadow-sm">
      {!hideLabel ? <div className="mb-1 font-medium text-[#3e0703]">{label}</div> : null}
      <div className="space-y-1">
        {payload.map((item) => {
          const key = String(item.dataKey)
          const entry = config[key]

          return (
            <div key={key} className="flex items-center justify-between gap-3">
              <span className="text-[#7b1209]">{entry?.label ?? key}</span>
              <span className="font-semibold text-[#3e0703]">{item.value}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export { ChartContainer, ChartTooltip, ChartTooltipContent }
