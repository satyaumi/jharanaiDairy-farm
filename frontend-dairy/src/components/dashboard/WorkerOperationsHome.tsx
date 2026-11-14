import React, { useState, useMemo } from "react";
import {
  Milk,
  Wheat,
  Package,
  HeartPulse,
  Plus,
  Search,
  ChevronRight,
  ShieldAlert,
  Calendar,
  CheckCircle2,
  Clock,
  Award,
  Edit3,
  Stethoscope,
  TrendingUp,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { CowIcon } from "@/components/common/CowBrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Animal, MilkRecord, StockItem } from "@/types/farm";
import { useAuth } from "@/context/AuthContext";

interface WorkerOperationsHomeProps {
  animals: Animal[];
  recentMilk: MilkRecord[];
  stockItems: StockItem[];
  onNavigateModule: (page: string) => void;
  onOpenQuickAdd: (actionKey?: string) => void;
  onSelectAnimal: (animal: Animal) => void;
  onEditAnimal?: (animal: Animal) => void;
}

export function WorkerOperationsHome({
  animals,
  recentMilk,
  stockItems,
  onNavigateModule,
  onOpenQuickAdd,
  onSelectAnimal,
  onEditAnimal,
}: WorkerOperationsHomeProps) {
  const { user } = useAuth();
  const [searchTag, setSearchTag] = useState("");

  // Operational metrics from real backend data
  const totalCows = animals.length;
  const lactatingCount = useMemo(
    () => animals.filter((a) => a.type === "Lactating").length,
    [animals]
  );
  const sickCount = useMemo(
    () =>
      animals.filter(
        (a) => a.status === "Sick" || a.status === "Needs check"
      ).length,
    [animals]
  );
  const todayTotalMilk = useMemo(
    () => animals.reduce((sum, a) => sum + (a.yield || 0), 0),
    [animals]
  );

  // Time-aware greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  }, []);

  // Direct Cow Lookup by unique Cow Number
  const matchedCow = useMemo(() => {
    if (!searchTag.trim()) return null;
    const q = searchTag.trim().toLowerCase();
    return (
      animals.find(
        (a) => (a.tag || "").toLowerCase() === q || a.id.toLowerCase() === q
      ) || null
    );
  }, [animals, searchTag]);

  const recentWorkerMilk = useMemo(() => recentMilk.slice(0, 4), [recentMilk]);

  return (
    <div className="space-y-4 pb-12 max-w-full overflow-hidden">
      {/* 1. Worker Header & Welcome Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#075D49] via-[#07865E] to-[#13858C] p-4 text-white shadow-lg sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -left-12 -bottom-12 size-48 rounded-full bg-black/10 blur-2xl" />

        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3 sm:pb-4 border-b border-white/15">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-white/20 text-white backdrop-blur-md shadow-sm ring-1 ring-white/30">
              <CowIcon className="size-7 fill-white" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-white sm:text-2xl">
                  Jharanai Farm
                </h1>
                <span className="rounded-full bg-emerald-400/25 border border-emerald-300/40 px-2 py-0.5 text-[10px] font-extrabold text-emerald-100 uppercase tracking-wider">
                  Worker
                </span>
              </div>
              <p className="text-[11px] font-semibold text-emerald-100/90 sm:text-xs">
                ଝରଣା ଡାଏରୀ ଫାର୍ମ · Daily Farm Operations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
              <UserCheck className="size-3.5" />
              <span>{user?.fullName || "Worker On Duty"}</span>
            </span>
          </div>
        </div>

        {/* Welcome Section */}
        <div className="relative pt-3 sm:pt-4">
          <h2 className="text-lg sm:text-xl font-black text-white">
            {greeting}, {user?.fullName || "Worker"}!
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-emerald-100/90 font-medium">
            Let's manage today's farm operations.
          </p>
        </div>

        {/* Quick Cow Number Search Bar */}
        <div className="relative pt-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search unique Cow Number (e.g. C-2026, Ganga) for fast record..."
                value={searchTag}
                onChange={(e) => setSearchTag(e.target.value)}
                className="h-11 rounded-2xl bg-white text-slate-900 placeholder:text-slate-400 pl-10 pr-4 text-xs sm:text-sm font-semibold shadow-inner border-0 focus-visible:ring-2 focus-visible:ring-emerald-400"
              />
            </div>
            {matchedCow && (
              <Button
                size="sm"
                onClick={() => onSelectAnimal(matchedCow)}
                className="h-11 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs px-4 shadow-md active:scale-95"
              >
                View Cow #{matchedCow.tag} Details
              </Button>
            )}
          </div>

          {/* Direct Cow Lookup Match Card */}
          {matchedCow && (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-white/95 p-3.5 text-slate-900 shadow-lg border border-white animate-fade-in">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-800 font-black">
                  <CowIcon className="size-6 text-emerald-700" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-black text-slate-900">
                      Cow #{matchedCow.tag} {matchedCow.name && matchedCow.name !== matchedCow.tag ? `(${matchedCow.name})` : ""}
                    </p>
                    <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-extrabold">
                      {matchedCow.status || "Healthy"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Breed: {matchedCow.breed} · Group: {matchedCow.type} · Stall: {matchedCow.pen || "General"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {onEditAnimal && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditAnimal(matchedCow)}
                    className="h-8 rounded-xl px-2.5 text-xs font-bold border-slate-300 text-slate-700 hover:bg-slate-100"
                  >
                    <Edit3 className="size-3 mr-1" />
                    Edit Cow
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => onOpenQuickAdd("record-milk")}
                  className="h-8 rounded-xl bg-[#1687C9] hover:bg-[#126fa6] text-white text-xs font-bold px-3 shadow-xs"
                >
                  <Milk className="size-3 mr-1" />
                  Record Milk
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onSelectAnimal(matchedCow)}
                  className="h-8 rounded-xl px-2.5 text-xs font-bold text-[#07865E] hover:bg-emerald-50"
                >
                  Full Profile
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Quick Actions First (Sample 2: Three Distinct Quick Action Cards) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            Quick Actions
          </h2>
          <span className="text-[11px] font-bold text-[#07865E] dark:text-emerald-400">
            Fast 1-minute daily logging
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {/* Action 1: Record Milk */}
          <button
            type="button"
            onClick={() => onOpenQuickAdd("record-milk")}
            className="group flex items-center gap-3.5 rounded-2xl border border-sky-500/30 bg-gradient-to-r from-[#EAF5F9] via-white to-sky-50/50 p-3.5 text-left shadow-xs transition-all hover:shadow-md hover:border-[#1687C9] active:scale-[0.98] dark:from-sky-950/30 dark:via-card dark:to-card"
          >
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#1687C9] text-white shadow-md shadow-sky-500/25 transition-transform group-hover:scale-105">
              <Milk className="size-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-black text-slate-900 dark:text-foreground group-hover:text-[#1687C9] transition-colors">
                  Record Milk
                </p>
                <ChevronRight className="size-4 text-sky-600 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-muted-foreground line-clamp-1">
                Log shift harvest & individual yields
              </p>
            </div>
          </button>

          {/* Action 2: Add Cow */}
          <button
            type="button"
            onClick={() => onOpenQuickAdd("add-animal")}
            className="group flex items-center gap-3.5 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#E4F5EF] via-white to-emerald-50/50 p-3.5 text-left shadow-xs transition-all hover:shadow-md hover:border-[#07865E] active:scale-[0.98] dark:from-emerald-950/30 dark:via-card dark:to-card"
          >
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#07865E] text-white shadow-md shadow-emerald-600/25 transition-transform group-hover:scale-105">
              <CowIcon className="size-7 fill-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-black text-slate-900 dark:text-foreground group-hover:text-[#07865E] transition-colors">
                  Add Cow
                </p>
                <ChevronRight className="size-4 text-emerald-600 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-muted-foreground line-clamp-1">
                Register new cow or calf to herd
              </p>
            </div>
          </button>

          {/* Action 3: Log Health */}
          <button
            type="button"
            onClick={() => onOpenQuickAdd("health")}
            className="group flex items-center gap-3.5 rounded-2xl border border-rose-500/30 bg-gradient-to-r from-[#FCE9ED] via-white to-rose-50/50 p-3.5 text-left shadow-xs transition-all hover:shadow-md hover:border-[#D94B68] active:scale-[0.98] dark:from-rose-950/30 dark:via-card dark:to-card"
          >
            <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#D94B68] text-white shadow-md shadow-rose-500/25 transition-transform group-hover:scale-105">
              <HeartPulse className="size-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-black text-slate-900 dark:text-foreground group-hover:text-[#D94B68] transition-colors">
                  Log Health
                </p>
                <ChevronRight className="size-4 text-rose-600 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-muted-foreground line-clamp-1">
                Record sickness, symptoms or vaccines
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* 3. Today's Farm Summary (Sample 1: Useful Operational Metrics) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            Today's Farm Summary
          </h2>
          <span className="text-[11px] text-muted-foreground">
            Live herd counts
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {/* Metric 1: Total Cows */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("animals")}
            className="rounded-2xl border border-[#DCE9E5] bg-white dark:bg-card p-3 sm:p-3.5 shadow-xs transition-all hover:border-[#07865E] hover:shadow-md cursor-pointer active:scale-95"
          >
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#64777D]">
              Total Cows
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-black text-[#18343B] dark:text-foreground">
              {totalCows}
            </p>
            <p className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
              Registered in Herd
            </p>
          </div>

          {/* Metric 2: Lactating Cows */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("milking")}
            className="rounded-2xl border border-sky-200 bg-white dark:bg-card p-3 sm:p-3.5 shadow-xs transition-all hover:border-[#1687C9] hover:shadow-md cursor-pointer active:scale-95"
          >
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#64777D]">
              Lactating
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-black text-[#1687C9]">
              {lactatingCount}
            </p>
            <p className="mt-0.5 text-[10px] text-sky-700 dark:text-sky-400 font-semibold">
              In Daily Milking
            </p>
          </div>

          {/* Metric 3: Sick / Attention */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("health")}
            className="rounded-2xl border border-rose-200 bg-white dark:bg-card p-3 sm:p-3.5 shadow-xs transition-all hover:border-[#D94B68] hover:shadow-md cursor-pointer active:scale-95"
          >
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#64777D]">
              Sick / Check
            </p>
            <p className={`mt-1 text-2xl sm:text-3xl font-black ${sickCount > 0 ? "text-[#D94B68]" : "text-slate-800 dark:text-foreground"}`}>
              {sickCount}
            </p>
            <p className={`mt-0.5 text-[10px] font-semibold ${sickCount > 0 ? "text-rose-700 dark:text-rose-400 font-bold" : "text-muted-foreground"}`}>
              {sickCount > 0 ? "Requires Clinical Care" : "All Cows Healthy"}
            </p>
          </div>

          {/* Metric 4: Today's Milk Harvest */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("milking")}
            className="rounded-2xl border border-emerald-200 bg-white dark:bg-card p-3 sm:p-3.5 shadow-xs transition-all hover:border-[#07865E] hover:shadow-md cursor-pointer active:scale-95"
          >
            <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#64777D]">
              Today's Milk
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-black text-[#07865E] dark:text-emerald-400">
              {todayTotalMilk > 0 ? `${todayTotalMilk.toFixed(1)} L` : "0.0 L"}
            </p>
            <p className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
              Total Yield Harvested
            </p>
          </div>
        </div>
      </div>

      {/* 4. Main Operational Modules (Card Grid: All Clickable with Nested Buttons) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            Assigned Operational Workstations
          </h2>
          <span className="text-[11px] font-bold text-[#07865E] dark:text-emerald-400">
            Select module to log data
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Card 1: Herd Records */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("animals")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateModule("animals");
              }
            }}
            aria-label="Open Herd Records Module"
            className="group flex flex-col justify-between rounded-3xl border border-[#07865E]/30 bg-card p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#07865E]/60 hover:bg-[#E4F5EF]/30 dark:hover:bg-emerald-950/20 active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#E4F5EF] text-[#07865E] transition-transform group-hover:scale-105">
                  <CowIcon className="size-7 text-[#07865E]" />
                </span>
                <span className="rounded-full bg-[#E4F5EF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#07865E]">
                  {animals.length} Cows Registered
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-black text-foreground group-hover:text-[#07865E] transition-colors">
                  ଗୋପାଳନ · Herd Records
                </h3>
                <ChevronRight className="size-4 text-muted-foreground opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Add new cows, search by Cow Number, update weight, pen location, lactation cycle, and health status.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border/50">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("add-animal");
                }}
                className="flex-1 h-9 rounded-xl bg-[#07865E] hover:bg-[#066B4D] text-white text-xs font-extrabold active:scale-95"
              >
                <Plus className="size-3.5 mr-1 stroke-[2.5]" /> Add Cow
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("animals");
                }}
                className="h-9 rounded-xl px-3 text-xs font-bold border-border/80 hover:bg-muted active:scale-95"
              >
                Open List <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Card 2: Milk Harvest */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("milking")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateModule("milking");
              }
            }}
            aria-label="Open Milk Harvest Module"
            className="group flex flex-col justify-between rounded-3xl border border-[#1687C9]/30 bg-card p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#1687C9]/60 hover:bg-[#EAF5F9]/30 dark:hover:bg-sky-950/20 active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#EAF5F9] text-[#1687C9] transition-transform group-hover:scale-105">
                  <Milk className="size-6 text-[#1687C9]" />
                </span>
                <span className="rounded-full bg-[#EAF5F9] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1687C9]">
                  Shift Harvest
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-black text-foreground group-hover:text-[#1687C9] transition-colors">
                  ଦୁଗ୍ଧ ସଂଗ୍ରହ · Milk Harvest
                </h3>
                <ChevronRight className="size-4 text-muted-foreground opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Log morning and evening milk yields for individual cows or use fast bulk group entry for stall rounds.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border/50">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("record-milk");
                }}
                className="flex-1 h-9 rounded-xl bg-[#1687C9] hover:bg-[#126fa6] text-white text-xs font-extrabold active:scale-95"
              >
                <Plus className="size-3.5 mr-1 stroke-[2.5]" /> Record Milk
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("milking");
                }}
                className="h-9 rounded-xl px-3 text-xs font-bold border-border/80 hover:bg-muted active:scale-95"
              >
                Milking Logs <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Card 3: Feed & Rations */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("feeding")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateModule("feeding");
              }
            }}
            aria-label="Open Feed and Rations Module"
            className="group flex flex-col justify-between rounded-3xl border border-[#D88A17]/30 bg-card p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#D88A17]/60 hover:bg-[#F8EBD5]/30 dark:hover:bg-amber-950/20 active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#F8EBD5] text-[#D88A17] transition-transform group-hover:scale-105">
                  <Wheat className="size-6 text-[#D88A17]" />
                </span>
                <span className="rounded-full bg-[#F8EBD5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#D88A17]">
                  Daily Rations
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-black text-foreground group-hover:text-[#D88A17] transition-colors">
                  ଖାଦ୍ୟ ବଣ୍ଟନ · Feed & Rations
                </h3>
                <ChevronRight className="size-4 text-muted-foreground opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Record green fodder, dry straw, and concentrate feeding rounds. Deducts automatically from warehouse stock.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border/50">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("feeding");
                }}
                className="flex-1 h-9 rounded-xl bg-[#D88A17] hover:bg-[#b57313] text-white text-xs font-extrabold active:scale-95"
              >
                <Plus className="size-3.5 mr-1 stroke-[2.5]" /> Save Feed Round
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("feeding");
                }}
                className="h-9 rounded-xl px-3 text-xs font-bold border-border/80 hover:bg-muted active:scale-95"
              >
                Feed Details <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Card 4: Stock & Feed Supply */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("stock")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateModule("stock");
              }
            }}
            aria-label="Open Stock and Supply Module"
            className="group flex flex-col justify-between rounded-3xl border border-[#13858C]/30 bg-card p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#13858C]/60 hover:bg-[#E2F3F1]/30 dark:hover:bg-cyan-950/20 active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#E2F3F1] text-[#13858C] transition-transform group-hover:scale-105">
                  <Package className="size-6 text-[#13858C]" />
                </span>
                <span className="rounded-full bg-[#E2F3F1] px-2.5 py-0.5 text-[11px] font-extrabold text-[#13858C]">
                  Warehouse
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-black text-foreground group-hover:text-[#13858C] transition-colors">
                  ଷ୍ଟକ୍ ଓ ଆମଦାନୀ · Stock & Supply
                </h3>
                <ChevronRight className="size-4 text-muted-foreground opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Check available feed bags in warehouse, enter incoming harvest deliveries, and record stock replenishment.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border/50">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("stock");
                }}
                className="flex-1 h-9 rounded-xl bg-[#13858C] hover:bg-[#0f686d] text-white text-xs font-extrabold active:scale-95"
              >
                <Plus className="size-3.5 mr-1 stroke-[2.5]" /> Log Supply
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("stock");
                }}
                className="h-9 rounded-xl px-3 text-xs font-bold border-border/80 hover:bg-muted active:scale-95"
              >
                Stock View <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Card 5: Health & Veterinary Log */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("health")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onNavigateModule("health");
              }
            }}
            aria-label="Open Animal Health and Care Module"
            className="group flex flex-col justify-between rounded-3xl border border-[#D94B68]/30 bg-card p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#D94B68]/60 hover:bg-[#FCE9ED]/30 dark:hover:bg-rose-950/20 active:scale-[0.985] select-none sm:col-span-2 lg:col-span-2"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-[#FCE9ED] text-[#D94B68] transition-transform group-hover:scale-105">
                  <HeartPulse className="size-6 text-[#D94B68]" />
                </span>
                <span className="rounded-full bg-[#FCE9ED] px-2.5 py-0.5 text-[11px] font-extrabold text-[#D94B68]">
                  Clinical Care
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-black text-foreground group-hover:text-[#D94B68] transition-colors">
                  ପଶୁ ଚିକିତ୍ସା · Animal Health & Care
                </h3>
                <ChevronRight className="size-4 text-muted-foreground opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                Enter sick-cow symptoms, treatment rounds, vaccinations given, pregnancy checkups, and calving dates for individual animals.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-border/50">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("health");
                }}
                className="h-9 rounded-xl bg-[#D94B68] hover:bg-[#b83b54] text-white text-xs font-extrabold px-3.5 active:scale-95"
              >
                <Plus className="size-3.5 mr-1 stroke-[2.5]" /> Log Sickness / Symptoms
              </Button>
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("vaccination");
                }}
                className="h-9 rounded-xl bg-[#13858C] hover:bg-[#0f686d] text-white text-xs font-extrabold px-3.5 active:scale-95"
              >
                <Plus className="size-3.5 mr-1 stroke-[2.5]" /> Log Vaccination
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("health");
                }}
                className="h-9 rounded-xl px-3 text-xs font-bold border-border/80 hover:bg-muted active:scale-95"
              >
                Health Records <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Recent Operational Logs (Latest Milking Activity) */}
      <div className="rounded-3xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <div>
            <h3 className="text-sm font-black text-foreground">
              Recent Milking Logs (ଆଜିର ରେକର୍ଡ଼)
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Latest milking submissions recorded on the farm
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onNavigateModule("milking")}
            className="text-xs font-bold text-[#07865E] hover:text-[#066B4D] dark:text-emerald-400"
          >
            All Milking Logs <ChevronRight className="size-3.5 ml-0.5" />
          </Button>
        </div>

        {recentWorkerMilk.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground font-semibold">
            No milking records logged yet today. Use the "Record Milk" button above to log a session.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recentWorkerMilk.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-2xl border border-border/70 bg-background/50 p-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-xl bg-sky-500/15 text-sky-700 font-bold">
                    <Milk className="size-4" />
                  </span>
                  <div>
                    <p className="font-extrabold text-foreground">
                      Cow #{r.tag || r.animalName || "Cow"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {r.session} shift · {r.quality || "Normal quality"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-black text-[#07865E] dark:text-emerald-400">
                    {r.litres.toFixed(1)} L
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
