import React, { useState, useEffect, useCallback } from "react";
import {
  Award,
  LayoutGrid,
  List,
  Loader2,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Animal, MilkRecord, PerformanceCowRow, PerformanceOverview } from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { formatDateDisplay } from "@/lib/age-calculator";

interface CowPerformanceGroupsViewProps {
  animals: Animal[];
  recentMilk?: MilkRecord[];
  onSelectAnimal: (animal: Animal) => void;
  onRecordMilk?: ((animal: Animal) => void) | undefined;
}

const FILTERS: { id: string; label: string }[] = [
  { id: "ALL", label: "All Animals" },
  { id: "TOP", label: "Top Performance" },
  { id: "LOW", label: "Low Performance" },
  { id: "A", label: "Group A" },
  { id: "B", label: "Group B" },
  { id: "C", label: "Group C" },
  { id: "D", label: "Group D" },
  { id: "E", label: "Group E" },
  { id: "F", label: "Group F" },
  { id: "DRY", label: "Dry Animals" },
  { id: "PREGNANT", label: "Pregnant Animals" },
];

export function CowPerformanceGroupsView({
  animals,
  onSelectAnimal,
}: CowPerformanceGroupsViewProps) {
  const [viewMode, setViewMode] = useState<"list" | "cards">("list");
  const [period, setPeriod] = useState<"TODAY" | "7D" | "30D">("7D");
  const [filter, setFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [overview, setOverview] = useState<PerformanceOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await farmService.getPerformanceOverview({ period, filter, search });
      setOverview(res);
    } finally {
      setLoading(false);
    }
  }, [period, filter, search]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  const handleRowClick = (row: PerformanceCowRow) => {
    const found =
      animals.find((a) => a.id === row.animalId || a.tag === row.cowNumber) ||
      ({
        id: row.animalId,
        tag: row.cowNumber,
        name: `Cow-${row.cowNumber}`,
        breed: row.breed,
        type: (row.animalType as any) || "Lactating",
        status: (row.healthStatus as any) || "Healthy",
        age: "Unknown",
        weight: 0,
        yield: row.avgDailyMilk,
      } as Animal);
    onSelectAnimal(found);
  };

  const rows = overview?.rows || [];

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="farm-glass rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
            <Award className="size-5 text-[#E99A20]" />
            Cow Performance &amp; Manual Group Overview
          </h2>
          <p className="text-xs text-muted-foreground">
            {overview
              ? `Comparison period: ${formatDateDisplay(overview.fromDate)} → ${formatDateDisplay(overview.toDate)} · Groups are manually assigned (dry, calf & sick animals excluded from rankings)`
              : "Verified database milk averages with manual A–F group classifications"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Period Selector */}
          <div className="flex rounded-xl border border-[#ECE7E0] bg-white p-0.5">
            {(["TODAY", "7D", "30D"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                  period === p ? "bg-[#E99A20] text-white" : "text-[#738087] hover:text-[#18343B]"
                }`}
              >
                {p === "TODAY" ? "Today" : p}
              </button>
            ))}
          </div>

          {/* List (Default) vs Card View Toggle */}
          <div className="flex rounded-xl border border-[#ECE7E0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                viewMode === "list" ? "bg-[#18343B] text-white" : "text-[#738087]"
              }`}
            >
              <List className="size-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                viewMode === "cards" ? "bg-[#18343B] text-white" : "text-[#738087]"
              }`}
            >
              <LayoutGrid className="size-3.5" />
              Cards
            </button>
          </div>
        </div>
      </div>

      {/* Search & Performance Filters */}
      <div className="farm-glass rounded-2xl p-3 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by Cow Number or Breed..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 pl-9 rounded-xl bg-white text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition-all ${
                filter === f.id
                  ? "bg-[#E99A20] text-white border-[#E99A20]"
                  : "bg-white text-foreground border-[#ECE7E0] hover:bg-[#FFF7EF]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-[#E99A20]" />
          Loading verified cow performance...
        </div>
      ) : rows.length === 0 ? (
        <div className="farm-glass rounded-2xl py-12 text-center text-xs text-muted-foreground">
          No animals match the selected performance filter.
        </div>
      ) : viewMode === "list" ? (
        <div className="farm-glass rounded-2xl border border-border/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/70 bg-[#FFF7EF]/80 text-[10px] font-extrabold uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Cow Number</th>
                  <th className="px-4 py-3">Breed</th>
                  <th className="px-4 py-3">Milk Production</th>
                  <th className="px-4 py-3">Current Group</th>
                  <th className="px-4 py-3">Previous Group</th>
                  <th className="px-4 py-3">Pregnancy Status</th>
                  <th className="px-4 py-3">Health Status</th>
                  <th className="px-4 py-3">Last Review</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 bg-white/80">
                {rows.map((r) => (
                  <tr
                    key={r.animalId}
                    onClick={() => handleRowClick(r)}
                    className="cursor-pointer hover:bg-[#FFF7EF]/60 transition-colors"
                  >
                    <td className="px-4 py-3 font-extrabold text-foreground">#{r.cowNumber}</td>
                    <td className="px-4 py-3 text-muted-foreground">{r.breed}</td>
                    <td className="px-4 py-3 font-black text-foreground">
                      {Number(r.avgDailyMilk || 0).toFixed(1)} L/day
                    </td>
                    <td className="px-4 py-3">
                      {r.currentGroup ? (
                        <span className="rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#C77C12]">
                          Group {r.currentGroup}
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {r.previousGroup ? `Group ${r.previousGroup}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-[11px]">
                      {(r.pregnancyStatus || "NOT_INSEMINATED").replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.healthStatus === "Sick" || r.healthStatus === "Needs check"
                            ? "bg-rose-500/15 text-rose-700"
                            : "bg-emerald-500/15 text-emerald-700"
                        }`}
                      >
                        {r.healthStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-muted-foreground">
                      {r.lastReviewDate ? formatDateDisplay(r.lastReviewDate) : "Never"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRowClick(r);
                        }}
                        className="h-7 rounded-lg text-[11px] font-bold"
                      >
                        View Profile
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {rows.map((r) => (
            <div
              key={r.animalId}
              onClick={() => handleRowClick(r)}
              className="cursor-pointer rounded-2xl border border-[#ECE7E0] bg-white p-4 space-y-2 hover:border-[#E99A20] transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-extrabold text-foreground">Cow #{r.cowNumber}</p>
                  <p className="text-[11px] text-muted-foreground">{r.breed}</p>
                </div>
                <span className="rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#C77C12]">
                  {r.currentGroup ? `Group ${r.currentGroup}` : "Unassigned"}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-border/50">
                <span className="text-muted-foreground">Avg Daily Yield:</span>
                <span className="font-black text-foreground">{Number(r.avgDailyMilk || 0).toFixed(1)} L/d</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
