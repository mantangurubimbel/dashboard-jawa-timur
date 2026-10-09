"use client";

import { formatCurrency, formatNumber } from "@/lib/format";
import { AgentPerformance } from "@/lib/types";
import type { AgentProductRevenueRow } from "@/lib/analytics-data";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

type SortKey = "agent" | "branch" | "revenue" | "newTxn" | "secondary" | "productivity";
type SortDirection = "asc" | "desc";

export function AgentPerformanceTable({
  data,
  productRevenue = [],
  productivityWeekdays,
  showRevenuePerNewTxn = false,
}: {
  data: AgentPerformance[];
  productRevenue?: AgentProductRevenueRow[];
  productivityWeekdays?: number;
  showRevenuePerNewTxn?: boolean;
}) {
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({ key: "revenue", direction: "desc" });
  const [hoveredAgent, setHoveredAgent] = useState<AgentPerformance | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sortedRows = useMemo(() => {
    const direction = sort.direction === "asc" ? 1 : -1;
    return data.slice().sort((left, right) => {
      let comparison = 0;
      if (sort.key === "agent") comparison = left.agent.localeCompare(right.agent);
      else if (sort.key === "branch") comparison = left.branch.localeCompare(right.branch);
      else if (sort.key === "revenue") comparison = left.revenueNonBulkBuying - right.revenueNonBulkBuying;
      else if (sort.key === "newTxn") comparison = left.newTxnNonBulkBuying - right.newTxnNonBulkBuying;
      else if (sort.key === "secondary") {
        comparison = showRevenuePerNewTxn
          ? (left.newTxnNonBulkBuying ? left.revenueNewTxnNonBulkBuying / left.newTxnNonBulkBuying : 0) -
            (right.newTxnNonBulkBuying ? right.revenueNewTxnNonBulkBuying / right.newTxnNonBulkBuying : 0)
          : left.transactionsNonBulkBuying - right.transactionsNonBulkBuying;
      } else {
        comparison = productivityWeekdays === undefined
          ? left.schools - right.schools
          : left.newTxnNonBulkBuying - right.newTxnNonBulkBuying;
      }
      return comparison * direction || left.agent.localeCompare(right.agent) || left.branch.localeCompare(right.branch);
    });
  }, [data, productivityWeekdays, showRevenuePerNewTxn, sort]);

  const setSortKey = (key: SortKey) => {
    setSort((current) => current.key === key
      ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
      : { key, direction: key === "agent" || key === "branch" ? "asc" : "desc" });
    setHoveredAgent(null);
  };

  const updateTooltipPosition = useCallback(() => {
    const header = document.querySelector<HTMLElement>("[data-agent-branch-header]");
    if (!header) return;
    const rect = header.getBoundingClientRect();
    setTooltipPosition({ top: Math.round(rect.bottom), left: Math.round(rect.left) });
  }, []);

  useEffect(() => {
    if (!hoveredAgent) return;
    const handleViewportChange = () => updateTooltipPosition();
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [hoveredAgent, updateTooltipPosition]);

  const cancelHide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  };
  const scheduleHide = () => {
    cancelHide();
    hideTimer.current = setTimeout(() => setHoveredAgent(null), 300);
  };
  const productMap = new Map(
    productRevenue.map((row) => [`${row.agent}::${row.branch}`, row.products]),
  );
  const hoveredProducts = hoveredAgent
    ? productMap.get(`${hoveredAgent.agent}::${hoveredAgent.branch}`) ?? []
    : [];

  return (
    <section className="flex max-h-[calc(100vh-18rem)] min-h-[360px] flex-col overflow-hidden rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-slate-950">Agent Performance</h2>
        <p className="mt-1 text-sm text-slate-500">Revenue and productivity by agent</p>
      </div>
      <div className="mt-4 min-h-0 flex-1 overflow-auto rounded-md border border-slate-200">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-500">
            <tr>
              <th className="sticky top-0 z-10 bg-slate-100 px-3 py-2 font-semibold">Rank</th>
              {([
                ["Agent", "agent"],
                ["Branch", "branch"],
                ["Non-Bulk Revenue", "revenue"],
                ["New Non-Bulk Txn", "newTxn"],
                [showRevenuePerNewTxn ? "AOV New Txn" : "Txn Non Bulk", "secondary"],
                [productivityWeekdays === undefined ? "Schools" : "Productivity", "productivity"],
              ] as [string, SortKey][]).map(([label, key], index) => {
                const active = sort.key === key;
                return (
                  <th key={label} data-agent-branch-header={label === "Branch" ? true : undefined} className={`sticky top-0 z-10 bg-slate-100 px-3 py-2 font-semibold ${index >= 2 ? "text-right" : ""}`}>
                    <button type="button" onClick={() => setSortKey(key)} className={`inline-flex items-center gap-1 ${index >= 2 ? "justify-end" : ""} hover:text-slate-950`}>
                      {label}
                      {active ? (sort.direction === "asc" ? <ArrowUp className="h-3.5 w-3.5" aria-label="Sorted ascending" /> : <ArrowDown className="h-3.5 w-3.5" aria-label="Sorted descending" />) : <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden />}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedRows.map((row, index) => (
              <tr key={`${row.agent}-${row.branch}-${index}`} className="transition-colors hover:bg-slate-50">
              <td className="px-3 py-2 font-semibold text-slate-500">{index + 1}</td>
                <td className="px-3 py-2 font-medium text-slate-800">
                  <span
                    className="cursor-default"
                    onMouseEnter={() => {
                      cancelHide();
                      setHoveredAgent(row);
                      updateTooltipPosition();
                    }}
                    onMouseLeave={scheduleHide}
                  >
                    {row.agent}
                  </span>
                </td>
                <td className="px-3 py-2 text-slate-600">{row.branch}</td>
                <td className="px-3 py-2 text-right font-semibold text-teal-700">{formatCurrency(row.revenueNonBulkBuying)}</td>
                <td className="px-3 py-2 text-right text-slate-700">{formatNumber(row.newTxnNonBulkBuying)}</td>
                <td className="px-3 py-2 text-right text-slate-500">
                  {showRevenuePerNewTxn
                    ? row.newTxnNonBulkBuying > 0
                      ? formatCurrency(row.revenueNewTxnNonBulkBuying / row.newTxnNonBulkBuying)
                      : "-"
                    : formatNumber(row.transactionsNonBulkBuying)}
                </td>
                <td className="px-3 py-2 text-right text-slate-500">
                  {productivityWeekdays === undefined
                    ? formatNumber(row.schools)
                    : productivityWeekdays > 0
                      ? (row.newTxnNonBulkBuying / productivityWeekdays).toFixed(2)
                      : "-"}
                </td>
              </tr>
            ))}
            {!sortedRows.length ? <tr><td colSpan={7} className="px-3 py-10 text-center text-slate-500">No agent data matches this filter.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <div className="border-t border-slate-200 pt-3 text-xs text-slate-500">
        <span>{formatNumber(sortedRows.length)} agents displayed</span>
      </div>
      {hoveredAgent ? createPortal(
        <div
          data-agent-product-tooltip
          className="pointer-events-auto fixed z-[100] w-72 max-w-[calc(100vw-1rem)] overflow-auto rounded-md border border-slate-200 bg-white px-4 py-3 text-sm shadow-xl"
          style={{ top: tooltipPosition.top, left: tooltipPosition.left, maxHeight: `calc(100vh - ${tooltipPosition.top + 8}px)` }}
          onMouseEnter={cancelHide}
          onMouseLeave={scheduleHide}
        >
          <p className="font-semibold text-slate-950">{hoveredAgent.agent}</p>
          <p className="mt-0.5 text-xs text-slate-500">Detail revenue per product</p>
          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
            {hoveredProducts.length ? hoveredProducts.map((product) => (
              <div key={product.product} className="flex items-center justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-slate-600">{product.product}</span>
                <span className="shrink-0 whitespace-nowrap text-right font-semibold text-slate-800">{formatCurrency(product.revenue)}</span>
              </div>
            )) : <p className="text-xs text-slate-500">No non-bulk buying revenue.</p>}
          </div>
        </div>,
        document.body,
      ) : null}
    </section>
  );
}
