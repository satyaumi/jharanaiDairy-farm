import React, { useState, useMemo } from "react";
import {
  Milk,
  Wheat,
  Package,
  HeartPulse,
  Plus,
  Search,
  ChevronRight,
  Award,
  Edit3,
  Bell,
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
  const calfCount = useMemo(
    () => animals.filter((a) => a.type === "Calf").length,
    [animals]
  );
  const pregnantCount = useMemo(
    () => animals.filter((a) => a.type === "Pregnant").length,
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

  // Direct Cow Lookup by unique Cow Number
  const matchedCow = useMemo(() => {
    if (!searchTag.trim()) return null;
    const q = searchTag.trim().toLowerCase();
    return (
      animals.find(
        (a) =>
          (a.tag || "").toLowerCase() === q ||
          (a.name || "").toLowerCase() === q ||
          a.id.toLowerCase() === q
      ) || null
    );
  }, [animals, searchTag]);

  const recentWorkerMilk = useMemo(() => recentMilk.slice(0, 4), [recentMilk]);

  const lowStockCount = useMemo(
    () => stockItems.filter((s) => s.percent <= 25).length,
    [stockItems]
  );

  const quickLinks = [
    { id: "animals", label: "Herd", icon: CowIcon, isCustom: true, bg: "bg-[#FCE0C9]", text: "text-[#E99A20]" },
    { id: "milking", label: "Milk", icon: Milk, bg: "bg-[#FFF0D7]", text: "text-[#D49A22]" },
    { id: "feeding", label: "Feeding", icon: Wheat, bg: "bg-[#FBE8CC]", text: "text-[#D88B27]" },
    { id: "health", label: "Health", icon: HeartPulse, bg: "bg-[#FBE5EB]", text: "text-[#D85C78]" },
    { id: "stock", label: "Stock", icon: Package, bg: "bg-[#E5E2FA]", text: "text-[#8173C8]" },
    { id: "performance", label: "Performance", icon: Award, bg: "bg-[#E6F1FA]", text: "text-[#4389BB]" },
  ];

  const userInitials = useMemo(() => {
    const name = user?.name || "Worker";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }, [user?.name]);

  return (
    <div className="space-y-5 pb-12 max-w-full overflow-hidden">
      {/* 1. Warm Golden-Orange Header & Welcome Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F2A928] via-[#E99A20] to-[#C77C12] p-4 sm:p-6 text-white shadow-[0_14px_34px_-16px_rgba(199,124,18,0.55)]">
        <div className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -left-10 -bottom-14 size-44 rounded-full bg-[#FFF0D7]/20 blur-2xl" />

        {/* Compact Top Bar */}
        <div className="relative flex items-center justify-between gap-3 pb-3.5 border-b border-white/20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-[#E99A20] shadow-sm">
              <CowIcon className="size-7" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-lg sm:text-xl font-bold tracking-tight text-white">
                  {user?.farmName || "Jharanai Farm"}
                </h1>
                <span className="rounded-full bg-white/20 border border-white/30 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                  {user?.role || "WORKER"}
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-[#FFF7EF]/90">
                ଝରଣାଇ ଡାଏରୀ ଫାର୍ମ · Daily Operations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateModule("alerts")}
              className="grid size-9 place-items-center rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors"
              aria-label="Farm Alerts"
            >
              <Bell className="size-4.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule("settings")}
              className="flex items-center gap-2 rounded-full bg-white/20 hover:bg-white/30 pl-1.5 pr-3 py-1 text-xs font-semibold text-white transition-colors"
              aria-label="User Profile"
            >
              <span className="grid size-7 place-items-center rounded-full bg-white text-[#C77C12] text-[11px] font-bold">
                {userInitials}
              </span>
              <span className="hidden sm:inline max-w-[120px] truncate">
                {user?.name || "Worker"}
              </span>
            </button>
          </div>
        </div>

        {/* Welcome Message */}
        <div className="relative pt-3.5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
              Welcome back, {user?.name || "Worker"}!
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#FFF7EF]/95 font-medium">
              Let&apos;s take care of the farm today.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold text-white">
            <UserCheck className="size-3.5" />
            <span>{totalCows} Active Herd</span>
          </div>
        </div>

        {/* Clean Rounded Search Bar */}
        <div className="relative pt-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#738087]" />
              <Input
                type="text"
                placeholder="Search Cow Number (e.g. J-68, C-2026)..."
                value={searchTag}
                onChange={(e) => setSearchTag(e.target.value)}
                className="h-11 rounded-2xl bg-white text-[#18343B] placeholder:text-[#738087] pl-10 pr-4 text-xs sm:text-sm font-medium shadow-sm border border-[#ECE7E0] focus-visible:ring-2 focus-visible:ring-[#FFF0D7]"
              />
            </div>
            {matchedCow && (
              <Button
                size="sm"
                onClick={() => onSelectAnimal(matchedCow)}
                className="h-11 rounded-xl bg-[#18343B] hover:bg-[#18343B]/90 text-white font-semibold text-xs px-4 shadow-sm active:scale-95"
              >
                View Cow #{matchedCow.tag}
              </Button>
            )}
          </div>

          {/* Direct Cow Lookup Match Card */}
          {matchedCow && (
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-white p-3.5 text-[#18343B] shadow-md border border-[#ECE7E0]">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-[#FCE0C9] text-[#E99A20]">
                  <CowIcon className="size-6" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-[#18343B]">
                      Cow #{matchedCow.tag}{" "}
                      {matchedCow.name && matchedCow.name !== matchedCow.tag
                        ? `(${matchedCow.name})`
                        : ""}
                    </p>
                    <span className="rounded-full bg-[#E6F3EB] text-[#21875D] px-2 py-0.5 text-[10px] font-semibold">
                      {matchedCow.status || "Healthy"}
                    </span>
                  </div>
                  <p className="text-xs text-[#738087]">
                    Breed: {matchedCow.breed} · Group: {matchedCow.type} · Stall:{" "}
                    {matchedCow.pen || "General"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onEditAnimal && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEditAnimal(matchedCow)}
                    className="h-9 rounded-xl px-3 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#FFF0D7]"
                  >
                    <Edit3 className="size-3.5 mr-1" />
                    Edit
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => onOpenQuickAdd("record-milk")}
                  className="h-9 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-semibold px-3"
                >
                  <Milk className="size-3.5 mr-1" />
                  Record Milk
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onSelectAnimal(matchedCow)}
                  className="h-9 rounded-xl px-3 text-xs font-semibold text-[#C77C12] hover:bg-[#FFF0D7]"
                >
                  Full Profile
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Quick Links Icon-Based Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[#18343B]">Quick Links</h2>
          <span className="text-xs font-medium text-[#738087]">
            Jump to module
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateModule(item.id)}
                className="group flex flex-col items-center justify-center gap-2 rounded-[18px] border border-[#ECE7E0] bg-white p-3 shadow-xs transition-all hover:border-[#F2A928] hover:shadow-md active:scale-95"
              >
                <span
                  className={`grid size-11 place-items-center rounded-full ${item.bg} ${item.text} transition-transform group-hover:scale-105`}
                >
                  {item.isCustom ? (
                    <CowIcon className="size-6" />
                  ) : (
                    <Icon className="size-5" />
                  )}
                </span>
                <span className="text-xs font-semibold text-[#18343B]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Farm Statistics (Clean Warm Pastel Cards) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[#18343B]">
            Farm Statistics
          </h2>
          <span className="text-xs font-medium text-[#738087]">
            Live herd overview
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* Total Cows */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("animals")}
            className="rounded-[18px] border border-[#ECE7E0] bg-[#FCE0C9]/55 p-3.5 shadow-xs transition-all hover:border-[#E99A20] hover:shadow-sm cursor-pointer active:scale-95"
          >
            <p className="text-[11px] font-semibold text-[#738087]">Total Cows</p>
            <p className="mt-1 text-2xl sm:text-[26px] font-bold text-[#18343B]">
              {totalCows}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#C77C12]">
              Active herd
            </p>
          </div>

          {/* Lactating Cows */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("milking")}
            className="rounded-[18px] border border-[#ECE7E0] bg-[#FFF0D7]/75 p-3.5 shadow-xs transition-all hover:border-[#D49A22] hover:shadow-sm cursor-pointer active:scale-95"
          >
            <p className="text-[11px] font-semibold text-[#738087]">Lactating</p>
            <p className="mt-1 text-2xl sm:text-[26px] font-bold text-[#C77C12]">
              {lactatingCount}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#738087]">
              In daily milking
            </p>
          </div>

          {/* Calves */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("animals")}
            className="rounded-[18px] border border-[#ECE7E0] bg-[#E6F1FA]/80 p-3.5 shadow-xs transition-all hover:border-[#4389BB] hover:shadow-sm cursor-pointer active:scale-95"
          >
            <p className="text-[11px] font-semibold text-[#738087]">Calves</p>
            <p className="mt-1 text-2xl sm:text-[26px] font-bold text-[#4389BB]">
              {calfCount}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#738087]">
              Young stock
            </p>
          </div>

          {/* Pregnant */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("animals")}
            className="rounded-[18px] border border-[#ECE7E0] bg-[#E5E2FA]/75 p-3.5 shadow-xs transition-all hover:border-[#8173C8] hover:shadow-sm cursor-pointer active:scale-95"
          >
            <p className="text-[11px] font-semibold text-[#738087]">Pregnant</p>
            <p className="mt-1 text-2xl sm:text-[26px] font-bold text-[#8173C8]">
              {pregnantCount}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#738087]">
              Calving ahead
            </p>
          </div>

          {/* Attention Needed */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("health")}
            className="rounded-[18px] border border-[#ECE7E0] bg-[#FBE5EB]/75 p-3.5 shadow-xs transition-all hover:border-[#D85C78] hover:shadow-sm cursor-pointer active:scale-95"
          >
            <p className="text-[11px] font-semibold text-[#738087]">Attention</p>
            <p
              className={`mt-1 text-2xl sm:text-[26px] font-bold ${
                sickCount > 0 ? "text-[#D94B55]" : "text-[#18343B]"
              }`}
            >
              {sickCount}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#D85C78]">
              {sickCount > 0 ? "Needs care" : "All healthy"}
            </p>
          </div>

          {/* Today's Milk Production */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onNavigateModule("milking")}
            className="rounded-[18px] border border-[#ECE7E0] bg-[#E6F3EB]/80 p-3.5 shadow-xs transition-all hover:border-[#21875D] hover:shadow-sm cursor-pointer active:scale-95"
          >
            <p className="text-[11px] font-semibold text-[#738087]">Today&apos;s Milk</p>
            <p className="mt-1 text-2xl sm:text-[26px] font-bold text-[#21875D]">
              {todayTotalMilk > 0 ? `${todayTotalMilk.toFixed(1)}L` : "0.0L"}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#21875D]">
              Harvest logged
            </p>
          </div>
        </div>
      </div>

      {/* 4. Fast Daily Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onOpenQuickAdd("record-milk")}
          className="group flex items-center gap-3.5 rounded-[18px] border border-[#ECE7E0] bg-white p-3.5 text-left shadow-xs transition-all hover:border-[#D49A22] hover:bg-[#FFF0D7]/40 active:scale-[0.98]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22]">
            <Milk className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#18343B]">Record Milk</p>
            <p className="text-xs text-[#738087] truncate">
              Log morning/evening yield
            </p>
          </div>
          <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
        </button>

        <button
          type="button"
          onClick={() => onOpenQuickAdd("add-animal")}
          className="group flex items-center gap-3.5 rounded-[18px] border border-[#ECE7E0] bg-white p-3.5 text-left shadow-xs transition-all hover:border-[#E99A20] hover:bg-[#FCE0C9]/40 active:scale-[0.98]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#FCE0C9] text-[#E99A20]">
            <CowIcon className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#18343B]">Add Cow</p>
            <p className="text-xs text-[#738087] truncate">
              Fast 1-minute herd entry
            </p>
          </div>
          <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
        </button>

        <button
          type="button"
          onClick={() => onOpenQuickAdd("health")}
          className="group flex items-center gap-3.5 rounded-[18px] border border-[#ECE7E0] bg-white p-3.5 text-left shadow-xs transition-all hover:border-[#D85C78] hover:bg-[#FBE5EB]/40 active:scale-[0.98]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#FBE5EB] text-[#D85C78]">
            <HeartPulse className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#18343B]">Log Health</p>
            <p className="text-xs text-[#738087] truncate">
              Symptoms, meds & vaccines
            </p>
          </div>
          <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* 5. Daily Operations Workstations (Clickable Module Cards) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[#18343B]">
            Daily Operations Summary
          </h2>
          <span className="text-xs font-medium text-[#C77C12]">
            Tap any card to open
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {/* Herd Records */}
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
            className="group flex flex-col justify-between rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#E99A20] active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-full bg-[#FCE0C9] text-[#E99A20] transition-transform group-hover:scale-105">
                  <CowIcon className="size-6" />
                </span>
                <span className="rounded-full bg-[#FCE0C9] px-2.5 py-0.5 text-[11px] font-semibold text-[#C77C12]">
                  {totalCows} Registered
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#18343B] group-hover:text-[#C77C12] transition-colors">
                  ଗୋପାଳନ · Herd Records
                </h3>
                <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-1 text-xs text-[#738087] leading-relaxed">
                Register cows, update pen location, lactation cycle, weight, and herd status.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#ECE7E0]">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("add-animal");
                }}
                className="flex-1 h-10 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-semibold"
              >
                <Plus className="size-3.5 mr-1" /> Add Cow
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("animals");
                }}
                className="h-10 rounded-xl px-3 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#FFF0D7]"
              >
                Open List <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Milk Harvest */}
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
            className="group flex flex-col justify-between rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#D49A22] active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22] transition-transform group-hover:scale-105">
                  <Milk className="size-5" />
                </span>
                <span className="rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[11px] font-semibold text-[#C77C12]">
                  {todayTotalMilk.toFixed(1)} L Today
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#18343B] group-hover:text-[#C77C12] transition-colors">
                  ଦୁଗ୍ଧ ସଂଗ୍ରହ · Milk Harvest
                </h3>
                <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-1 text-xs text-[#738087] leading-relaxed">
                Log morning and evening milk yields for individual cows or stall rounds.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#ECE7E0]">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("record-milk");
                }}
                className="flex-1 h-10 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-semibold"
              >
                <Plus className="size-3.5 mr-1" /> Record Milk
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("milking");
                }}
                className="h-10 rounded-xl px-3 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#FFF0D7]"
              >
                Logs <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Feed & Rations */}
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
            className="group flex flex-col justify-between rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#D88B27] active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-full bg-[#FBE8CC] text-[#D88B27] transition-transform group-hover:scale-105">
                  <Wheat className="size-5" />
                </span>
                <span className="rounded-full bg-[#FBE8CC] px-2.5 py-0.5 text-[11px] font-semibold text-[#C77C12]">
                  Daily Rations
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#18343B] group-hover:text-[#D88B27] transition-colors">
                  ଖାଦ୍ୟ ବଣ୍ଟନ · Feed & Rations
                </h3>
                <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-1 text-xs text-[#738087] leading-relaxed">
                Record green fodder, dry straw, and concentrate feeding rounds with auto stock deduction.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#ECE7E0]">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("feeding");
                }}
                className="flex-1 h-10 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-semibold"
              >
                <Plus className="size-3.5 mr-1" /> Save Feed
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("feeding");
                }}
                className="h-10 rounded-xl px-3 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#FFF0D7]"
              >
                Details <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Stock & Supply */}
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
            className="group flex flex-col justify-between rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#8173C8] active:scale-[0.985] select-none"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-full bg-[#E5E2FA] text-[#8173C8] transition-transform group-hover:scale-105">
                  <Package className="size-5" />
                </span>
                <span className="rounded-full bg-[#E5E2FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#8173C8]">
                  {lowStockCount > 0 ? `${lowStockCount} Low` : `${stockItems.length} Items`}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#18343B] group-hover:text-[#8173C8] transition-colors">
                  ଷ୍ଟକ୍ ଓ ଆମଦାନୀ · Stock & Supply
                </h3>
                <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-1 text-xs text-[#738087] leading-relaxed">
                Check warehouse feed levels, incoming deliveries, and restock alerts.
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#ECE7E0]">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("stock");
                }}
                className="flex-1 h-10 rounded-xl bg-[#8173C8] hover:bg-[#6b5cb5] text-white text-xs font-semibold"
              >
                <Plus className="size-3.5 mr-1" /> Log Supply
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("stock");
                }}
                className="h-10 rounded-xl px-3 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#E5E2FA]/40"
              >
                Stock View <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>

          {/* Animal Health & Care */}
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
            className="group flex flex-col justify-between rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs transition-all cursor-pointer hover:shadow-md hover:border-[#D85C78] active:scale-[0.985] select-none sm:col-span-2 lg:col-span-2"
          >
            <div>
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-full bg-[#FBE5EB] text-[#D85C78] transition-transform group-hover:scale-105">
                  <HeartPulse className="size-5" />
                </span>
                <span className="rounded-full bg-[#FBE5EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#D85C78]">
                  Clinical Care
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#18343B] group-hover:text-[#D85C78] transition-colors">
                  ପଶୁ ଚିକିତ୍ସା · Animal Health & Care
                </h3>
                <ChevronRight className="size-4 text-[#738087] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-1 text-xs text-[#738087] leading-relaxed">
                Enter sick-cow symptoms, treatment rounds, vaccinations, pregnancy checkups, and calving dates.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[#ECE7E0]">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("health");
                }}
                className="h-10 rounded-xl bg-[#D85C78] hover:bg-[#bf4964] text-white text-xs font-semibold px-3.5"
              >
                <Plus className="size-3.5 mr-1" /> Log Sickness
              </Button>
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd("vaccination");
                }}
                className="h-10 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-semibold px-3.5"
              >
                <Plus className="size-3.5 mr-1" /> Log Vaccination
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateModule("health");
                }}
                className="h-10 rounded-xl px-3 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#FBE5EB]/40"
              >
                Health Records <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Recent Milking Logs */}
      <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-[#ECE7E0] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#18343B]">
              Recent Milking Logs (ଆଜିର ରେକର୍ଡ଼)
            </h3>
            <p className="text-[11px] text-[#738087]">
              Latest milking submissions recorded on the farm
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onNavigateModule("milking")}
            className="text-xs font-semibold text-[#C77C12] hover:text-[#E99A20] hover:bg-[#FFF0D7]"
          >
            All Logs <ChevronRight className="size-3.5 ml-0.5" />
          </Button>
        </div>

        {recentWorkerMilk.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#738087] font-medium">
            No milking records logged yet today. Use &quot;Record Milk&quot; above to log a session.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recentWorkerMilk.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-2xl border border-[#ECE7E0] bg-[#FAF7F2]/60 p-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22]">
                    <Milk className="size-4" />
                  </span>
                  <div>
                    <p className="font-bold text-[#18343B]">
                      Cow #{r.tag || r.animalName || "Cow"}
                    </p>
                    <p className="text-[11px] text-[#738087]">
                      {r.session} shift · {r.quality || "Normal quality"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-[#21875D]">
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
