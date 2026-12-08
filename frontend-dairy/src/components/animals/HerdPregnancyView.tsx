import React, { useState, useEffect, useMemo } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  Baby,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Animal, HerdPregnancySummary, PregnantCowRow } from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { formatDateDisplay } from "@/lib/age-calculator";

interface HerdPregnancyViewProps {
  animals: Animal[];
  onSelectAnimalPregnancy: (animal: Animal) => void;
}

type PregFilter =
  | "ALL"
  | "PREGNANCY_CONFIRMED"
  | "AWAITING_CONFIRMATION"
  | "AI_PENDING"
  | "DUE_WITHIN_30"
  | "OVERDUE"
  | "RECENTLY_CALVED";

export function HerdPregnancyView({
  animals,
  onSelectAnimalPregnancy,
}: HerdPregnancyViewProps) {
  const [summary, setSummary] = useState<HerdPregnancySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<PregFilter>("ALL");
  const [search, setSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    farmService
      .getHerdPregnancySummary(filter, search)
      .then((res) => {
        if (active) setSummary(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter, search]);

  const sortedRows = useMemo(() => {
    const rows = [...(summary?.cows || [])];
    rows.sort((a, b) => {
      const da = a.expectedDeliveryDate || (sortAsc ? "9999-12-31" : "0000-01-01");
      const db = b.expectedDeliveryDate || (sortAsc ? "9999-12-31" : "0000-01-01");
      return sortAsc ? da.localeCompare(db) : db.localeCompare(da);
    });
    return rows;
  }, [summary?.cows, sortAsc]);

  const handleRowClick = (row: PregnantCowRow) => {
    const found =
      animals.find((a) => a.id === row.animalId || a.tag === row.cowNumber) ||
      ({
        id: row.animalId,
        tag: row.cowNumber,
        name: `Cow-${row.cowNumber}`,
        breed: row.breed,
        age: row.age,
        type: "Pregnant",
        status: "Healthy",
        weight: 0,
        yield: 0,
        pen: row.pen,
      } as Animal);
    onSelectAnimalPregnancy(found);
  };

  const CARDS: { id: PregFilter; label: string; count: number; tone: string }[] = [
    {
      id: "PREGNANCY_CONFIRMED",
      label: "Confirmed Pregnant",
      count: summary?.confirmedPregnant ?? 0,
      tone: "text-emerald-700 border-emerald-500/30 bg-emerald-500/5",
    },
    {
      id: "AWAITING_CONFIRMATION",
      label: "AI Success · Awaiting Conf.",
      count: summary?.aiSuccessfulAwaitingConfirmation ?? 0,
      tone: "text-orange-700 border-orange-500/30 bg-orange-500/5",
    },
    {
      id: "AI_PENDING",
      label: "AI Pending",
      count: summary?.aiPending ?? 0,
      tone: "text-amber-700 border-amber-500/30 bg-amber-500/5",
    },
    {
      id: "DUE_WITHIN_30",
      label: "Due Within 30 Days",
      count: summary?.dueWithin30Days ?? 0,
      tone: "text-sky-700 border-sky-500/30 bg-sky-500/5",
    },
    {
      id: "OVERDUE",
      label: "Overdue",
      count: summary?.overdue ?? 0,
      tone: "text-rose-700 border-rose-500/30 bg-rose-500/5",
    },
    {
      id: "RECENTLY_CALVED",
      label: "Recently Calved",
      count: summary?.recentlyCalved ?? 0,
      tone: "text-slate-700 border-slate-400/30 bg-slate-500/5",
    },
  ];

  return (
    <div className="space-y-4">
      {/* 6 Pregnancy Summary Cards (Live PostgreSQL Counts) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {CARDS.map((card) => {
          const selected = filter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setFilter(selected ? "ALL" : card.id)}
              className={`rounded-2xl border p-3 text-left transition-all ${
                selected
                  ? `${card.tone} ring-2 ring-[#E99A20]/40`
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-bold uppercase text-muted-foreground leading-tight">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-black text-foreground">{card.count}</p>
            </button>
          );
        })}
      </div>

      {/* Search & Expected Delivery Sort */}
      <div className="farm-glass rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5 sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by Cow Number (e.g. D-34X, H-15)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 pl-9 rounded-xl bg-white text-xs"
          />
        </div>
        <div className="flex items-center gap-2">
          {filter !== "ALL" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilter("ALL")}
              className="h-9 rounded-xl text-xs font-bold"
            >
              Show All Breeding
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortAsc((p) => !p)}
            className="h-9 rounded-xl text-xs font-bold gap-1.5"
          >
            <ArrowUpDown className="size-3.5 text-[#E99A20]" />
            Expected Delivery ({sortAsc ? "Soonest First" : "Latest First"})
          </Button>
        </div>
      </div>

      {/* Pregnancy Table */}
      <div className="farm-glass rounded-2xl border border-border/70 overflow-hidden">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-[#E99A20]" />
            Loading herd pregnancy records...
          </div>
        ) : sortedRows.length === 0 ? (
          <div className="py-12 text-center space-y-1">
            <Baby className="mx-auto size-7 text-muted-foreground/50" />
            <p className="text-xs font-bold text-foreground">No matching pregnancy records</p>
            <p className="text-[11px] text-muted-foreground">
              Select an animal in Herd Directory to record AI attempts or pregnancy confirmation.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/70 bg-[#FFF7EF]/80 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Cow #</th>
                  <th className="px-4 py-3">Breed & Age</th>
                  <th className="px-4 py-3">Last Successful AI</th>
                  <th className="px-4 py-3">Confirmation Status</th>
                  <th className="px-4 py-3">Expected Delivery</th>
                  <th className="px-4 py-3">Gestation / Remaining</th>
                  <th className="px-4 py-3">Pen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 bg-white/70">
                {sortedRows.map((row) => (
                  <tr
                    key={row.animalId}
                    onClick={() => handleRowClick(row)}
                    className="cursor-pointer hover:bg-[#FFF7EF] transition-colors"
                  >
                    <td className="px-4 py-3 font-extrabold text-foreground">
                      #{row.cowNumber}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="font-semibold text-foreground">{row.breed}</span> · {row.age}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-foreground">
                        {row.lastSuccessfulAiDate ? formatDateDisplay(row.lastSuccessfulAiDate) : "—"}
                      </span>
                      {row.bullUsed && (
                        <span className="block text-[10px] text-muted-foreground">
                          Bull: {row.bullUsed}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          row.pregnancyStatus === "PREGNANCY_CONFIRMED"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : row.pregnancyStatus === "AI_SUCCESSFUL_AWAITING_CONFIRMATION"
                            ? "bg-orange-500/15 text-orange-700"
                            : row.pregnancyStatus === "AI_PERFORMED_AWAITING_RESULT"
                            ? "bg-amber-500/15 text-amber-800"
                            : "bg-slate-500/15 text-slate-700"
                        }`}
                      >
                        {row.confirmationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-foreground">
                      {row.expectedDeliveryDate ? (
                        <>
                          {formatDateDisplay(row.expectedDeliveryDate)}
                          {row.pregnancyStatus !== "PREGNANCY_CONFIRMED" && (
                            <span className="block text-[10px] font-normal text-muted-foreground">
                              Preliminary
                            </span>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.pregnancyStatus === "PREGNANCY_CONFIRMED" && row.gestationDays !== undefined ? (
                        <div>
                          <span className="font-bold text-foreground">{row.gestationDays}d</span>
                          {row.remainingDays !== undefined && (
                            <span
                              className={`block text-[10px] font-bold ${
                                row.remainingDays < 0 ? "text-rose-600" : "text-emerald-700"
                              }`}
                            >
                              {row.remainingDays < 0
                                ? `${Math.abs(row.remainingDays)}d overdue`
                                : `${row.remainingDays}d left`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{row.pen || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
