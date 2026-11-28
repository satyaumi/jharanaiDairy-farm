import React from "react";
import {
  TrendingUp,
  HeartPulse,
  Package,
  Milk,
  Tractor,
  Wheat,
  Plus,
  AlertTriangle,
  Menu,
  ChevronRight,
  Grid,
  Calendar,
  Layers,
  Loader2,
  Award,
  BarChart3,
  Factory,
} from "lucide-react";
import { CowIcon } from "@/components/common/CowBrandLogo";
import { Button } from "@/components/ui/button";
import type { Animal, FarmAlert, MilkRecord, StockItem } from "@/types/farm";
import { useAuth } from "@/context/AuthContext";

interface FarmDashboardProps {
  animals: Animal[];
  alerts: FarmAlert[];
  recentMilk: MilkRecord[];
  stockItems: StockItem[];
  isLoading?: boolean;
  onNavigateModule: (moduleId: string) => void;
  onOpenQuickAdd: (actionKey?: string) => void;
  onSelectAnimal: (animal: Animal) => void;
  onOpenModulesDrawer?: () => void;
}

export function FarmDashboard({
  animals,
  alerts,
  recentMilk,
  stockItems,
  isLoading,
  onNavigateModule,
  onOpenQuickAdd,
  onSelectAnimal,
  onOpenModulesDrawer,
}: FarmDashboardProps) {
  const { user, isOwner, isWorker } = useAuth();

  // Metrics
  const lactatingCount = animals.filter((a) => a.type === "Lactating").length;
  const pregnantCount = animals.filter((a) => a.type === "Pregnant").length;
  const sickAnimals = animals.filter(
    (a) => a.status === "Sick" || a.status === "Needs check"
  );
  const urgentAlerts = alerts.filter((a) => a.level === "Urgent");

  // Today's total milk from animals
  const todayTotalMilk = animals.reduce((sum, a) => sum + (a.yield || 0), 0);

  // Feed stock status
  const feedStockPercent =
    stockItems.length > 0
      ? Math.round(
          stockItems.reduce((acc, s) => acc + s.percent, 0) / stockItems.length
        )
      : 0;

  // Role-tailored Primary Four Modules
  const PRIMARY_FOUR_MODULES = React.useMemo(() => {
    if (isOwner) {
      return [
        {
          id: "performance",
          name: "ଗୋ-ପ୍ରଦର୍ଶନ (Cow Performance)",
          icon: Award,
          badge: "Grades A–F",
          subtitle: "Herd classification & high-yielding animals",
        },
        {
          id: "analytics",
          name: "ବିଶ୍ଳେଷଣ (Farm Analytics)",
          icon: BarChart3,
          badge: "KPI Trends",
          subtitle: "Yield trends, revenue analysis & herd health",
        },
        {
          id: "stock",
          name: "ଷ୍ଟକ୍ ସଂଚୟ (Stock Reserves)",
          icon: Package,
          badge: "Reserves OK",
          subtitle: "Feed expenditure & available inventory summary",
        },
        {
          id: "production",
          name: "ପ୍ରକ୍ରିୟାକରଣ (Processing Facilities)",
          icon: Factory,
          badge: "Active Tank",
          subtitle: "Bulk milk chilling & storage facilities",
        },
      ];
    }

    if (isWorker) {
      return [
        {
          id: "milking",
          name: "ଦୁଗ୍ଧ ସଂଗ୍ରହ (Milk Harvest)",
          icon: Milk,
          badge: todayTotalMilk > 0 ? `${todayTotalMilk.toFixed(1)} L Today` : "0.0 L",
          subtitle: "Shift collection & individual cow yield",
        },
        {
          id: "feeding",
          name: "ଖାଦ୍ୟ (Feed & Rations)",
          icon: Wheat,
          badge: "Rations",
          subtitle: "Record feeding rounds & check available stock",
        },
        {
          id: "stock",
          name: "ଷ୍ଟକ୍ (Stock Inventory)",
          icon: Package,
          badge: "Available",
          subtitle: "Check feed balances & record incoming supply",
        },
        {
          id: "performance",
          name: "ଗୋ-ଲୁକଅପ୍ (Cow Lookup)",
          icon: Award,
          badge: "Grades A–F",
          subtitle: "Cow performance groups & individual records",
        },
      ];
    }

    // Manager / Admin: Comprehensive operations
    return [
      {
        id: "feeding",
        name: "ଖାଦ୍ୟ (Feeding)",
        icon: Wheat,
        badge: "Active",
        subtitle: "Bilingual rations & automatic stock deduction",
      },
      {
        id: "milking",
        name: "ଦୁଗ୍ଧ (Milk)",
        icon: Milk,
        badge: todayTotalMilk > 0 ? `${todayTotalMilk.toFixed(1)} L Today` : "0.0 L",
        subtitle: "Shift collection, fast group entry & yields",
      },
      {
        id: "stock",
        name: "ଷ୍ଟକ୍ (Stock)",
        icon: Package,
        badge: "Ledger",
        subtitle: "Opening + Added − Consumed strict ledger & medicines",
      },
      {
        id: "animals",
        name: "ଗୋପାଳନ (Animals)",
        icon: CowIcon,
        isCustomIcon: true,
        badge: `${animals.length} Cows`,
        subtitle: "Tag-first herd registry, groups & status",
      },
    ];
  }, [isOwner, isWorker, todayTotalMilk, animals.length]);

  return (
    <div className="space-y-4 pb-12 max-w-full overflow-hidden">
      {/* 1. WARM GOLDEN-ORANGE TOP HEADER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F2A928] via-[#E99A20] to-[#C77C12] p-4 text-white shadow-[0_14px_34px_-16px_rgba(199,124,18,0.55)] sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute -left-12 -bottom-12 size-48 rounded-full bg-[#FFF0D7]/20 blur-2xl" />

        {/* Top Header Row with Hamburger & Page Title */}
        <div className="relative flex items-center justify-between pb-3 sm:pb-4">
          <div className="flex items-center gap-3">
            {onOpenModulesDrawer ? (
              <button
                type="button"
                onClick={onOpenModulesDrawer}
                className="grid size-9 place-items-center rounded-xl bg-white/20 text-white backdrop-blur-md transition-all hover:bg-white/30 active:scale-95"
                aria-label="Farm Menu"
              >
                <Menu className="size-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateModule("animals")}
                className="grid size-9 place-items-center rounded-xl bg-white text-[#E99A20] shadow-xs"
                aria-label="Farm Overview"
              >
                <CowIcon className="size-5" />
              </button>
            )}
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-2xl">
                {isOwner
                  ? "Executive Farm Overview"
                  : isWorker
                  ? "Daily Farm Operations"
                  : "Operations Dashboard"}
              </h1>
              <p className="text-[11px] font-medium text-[#FFF7EF]/90 sm:text-xs">
                {user?.name ? `Welcome back, ${user.name} · ` : ""}
                {isOwner
                  ? "Jharanai Farm · Business Performance & KPIs"
                  : isWorker
                  ? "Jharanai Farm · Assigned Daily Work & Livestock Care"
                  : "Jharanai Farm · Live Dairy & Herd Management"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isLoading && (
              <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-semibold backdrop-blur-sm animate-pulse">
                <Loader2 className="size-3 animate-spin" />
                <span>Syncing data...</span>
              </div>
            )}
            {isOwner ? (
              <Button
                size="sm"
                onClick={() => onNavigateModule("analytics")}
                className="h-9 gap-1.5 rounded-xl bg-white text-[#C77C12] hover:bg-[#FFF7EF] px-3 text-xs font-bold shadow-sm transition-transform active:scale-95"
              >
                <BarChart3 className="size-3.5 stroke-[2.2]" />
                <span className="hidden sm:inline">Farm Analytics</span>
                <span className="sm:hidden">Analytics</span>
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => onOpenQuickAdd("record-milk")}
                className="h-9 gap-1.5 rounded-xl bg-white text-[#C77C12] hover:bg-[#FFF7EF] px-3 text-xs font-bold shadow-sm transition-transform active:scale-95"
              >
                <Plus className="size-3.5 stroke-[2.5]" />
                <span className="hidden sm:inline">Record Milk</span>
                <span className="sm:hidden">Log</span>
              </Button>
            )}
          </div>
        </div>

        {/* 2. THE THREE COMPACT KPI CARDS ROW */}
        <div className="relative grid grid-cols-3 gap-2 sm:gap-3 pt-1">
          {/* Card 1: Milk Production */}
          <button
            type="button"
            onClick={() => onNavigateModule("milking")}
            className="flex flex-col items-center rounded-2xl bg-white p-2.5 sm:p-3.5 text-center shadow-sm border border-[#ECE7E0] transition-transform active:scale-[0.98] hover:scale-[1.01]"
          >
            <div className="grid size-8 sm:size-9 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22]">
              <TrendingUp className="size-4.5 sm:size-5 stroke-[2.2]" />
            </div>
            <p className="mt-1.5 text-[10px] sm:text-xs font-semibold text-[#738087] leading-tight">
              Milk Production
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#18343B] leading-tight">
              {todayTotalMilk > 0 ? `${todayTotalMilk.toFixed(1)} Ltr` : "0.0 Ltr"}
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-[#21875D] leading-tight">
              Today
            </span>
          </button>

          {/* Card 2: Herd Health */}
          <button
            type="button"
            onClick={() => onNavigateModule("health")}
            className="flex flex-col items-center rounded-2xl bg-white p-2.5 sm:p-3.5 text-center shadow-sm border border-[#ECE7E0] transition-transform active:scale-[0.98] hover:scale-[1.01]"
          >
            <div className="relative grid size-8 sm:size-9 place-items-center rounded-full bg-[#FBE5EB] text-[#D85C78]">
              <HeartPulse className="size-4.5 sm:size-5 stroke-[2.2]" />
              {urgentAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 size-3.5 rounded-full bg-[#D94B55] text-[8px] font-bold text-white flex items-center justify-center ring-2 ring-white">
                  !
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[10px] sm:text-xs font-semibold text-[#738087] leading-tight">
              Herd Health
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#18343B] leading-tight">
              {animals.length} Active
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-[#D85C78] leading-tight">
              {urgentAlerts.length} Alerts
            </span>
          </button>

          {/* Card 3: Feed Stock */}
          <button
            type="button"
            onClick={() => onNavigateModule("stock")}
            className="flex flex-col items-center rounded-2xl bg-white p-2.5 sm:p-3.5 text-center shadow-sm border border-[#ECE7E0] transition-transform active:scale-[0.98] hover:scale-[1.01]"
          >
            <div className="grid size-8 sm:size-9 place-items-center rounded-full bg-[#E5E2FA] text-[#8173C8]">
              <Package className="size-4.5 sm:size-5 stroke-[2.2]" />
            </div>
            <p className="mt-1.5 text-[10px] sm:text-xs font-semibold text-[#738087] leading-tight">
              Feed Stock
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#18343B] leading-tight">
              {stockItems.length > 0 ? `${feedStockPercent}% Full` : "0%"}
            </p>
            <span className="text-[9px] sm:text-[10px] font-semibold text-[#8173C8] leading-tight">
              Silo Status
            </span>
          </button>
        </div>
      </div>

      {/* 3. FOUR PRIMARY MODULES GRID */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#738087]">
            Primary Farm Operations
          </h2>
          <button
            type="button"
            onClick={() => onNavigateModule("more")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#C77C12] hover:text-[#E99A20]"
          >
            More Modules <ChevronRight className="size-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {PRIMARY_FOUR_MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            const iconTints = [
              "bg-[#FCE0C9] text-[#E99A20]",
              "bg-[#FFF0D7] text-[#D49A22]",
              "bg-[#E5E2FA] text-[#8173C8]",
              "bg-[#E6F1FA] text-[#4389BB]",
            ];
            const tint = iconTints[idx % iconTints.length];
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigateModule(mod.id)}
                className="group flex min-h-[155px] sm:min-h-[175px] flex-col items-center justify-center rounded-[20px] border border-[#ECE7E0] bg-white p-4 text-center shadow-xs transition-all hover:scale-[1.01] hover:shadow-md hover:border-[#F2A928] active:scale-[0.98]"
              >
                <div className={`grid size-14 place-items-center rounded-full ${tint} transition-transform group-hover:scale-105`}>
                  {mod.isCustomIcon ? (
                    <CowIcon className="size-8" />
                  ) : (
                    <Icon className="size-7 stroke-[2]" />
                  )}
                </div>

                <p className="mt-3 text-sm font-bold text-[#18343B] leading-tight group-hover:text-[#C77C12] transition-colors">
                  {mod.name}
                </p>

                <span className="mt-1.5 inline-block rounded-full bg-[#FFF7EF] border border-[#ECE7E0] px-2.5 py-0.5 text-[10px] font-semibold text-[#C77C12] truncate max-w-[140px]">
                  {mod.badge}
                </span>
                <p className="mt-1 text-[10px] text-[#738087] line-clamp-1 hidden sm:block">
                  {mod.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. DEDICATED MORE MODULES ACCESS BANNER */}
      <div
        onClick={() => onNavigateModule("more")}
        className="flex items-center justify-between rounded-[18px] border border-[#ECE7E0] bg-[#FFF0D7]/65 p-3 sm:p-3.5 hover:bg-[#FFF0D7] cursor-pointer transition-all shadow-xs"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#FCE0C9] text-[#C77C12]">
            <Layers className="size-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[#18343B] truncate">
              Explore Secondary Modules & Tools
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#738087] truncate">
              Veterinary, Fodder Fields, Stock Storage, Tanker Delivery & Certified Reports
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] px-3 py-1.5 text-xs font-semibold text-white shrink-0 shadow-xs">
          View All <ChevronRight className="size-3.5" />
        </span>
      </div>

      {/* 5. COMPACT CRITICAL ALERT SECTION */}
      {urgentAlerts.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-[18px] border border-[#D94B55]/30 bg-[#FBE5EB]/60 p-3 sm:p-4 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="grid size-8 sm:size-9 shrink-0 place-items-center rounded-full bg-[#D94B55]/15 text-[#D94B55]">
              <AlertTriangle className="size-4.5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#18343B] truncate">
                {urgentAlerts[0]?.title}
              </p>
              <p className="text-[10px] sm:text-xs text-[#738087] truncate">
                {urgentAlerts[0]?.subtitle}
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => onNavigateModule("health")}
            className="shrink-0 h-8 rounded-xl bg-[#D94B55] text-white hover:bg-[#b83b44] text-xs font-semibold px-3"
          >
            Review
          </Button>
        </div>
      )}

      {/* 6. STREAMLINED OPERATIONAL PREVIEWS */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        {/* Latest Milk Logs Preview */}
        <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-3.5 sm:p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#ECE7E0] pb-2">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#18343B]">
                Latest Milking Logs
              </h2>
              <p className="text-[10px] text-[#738087]">
                Recent individual cow yields
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule("milking")}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C77C12] hover:text-[#E99A20]"
            >
              View all <ChevronRight className="size-3" />
            </button>
          </div>

          <div className="space-y-1.5">
            {recentMilk.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between rounded-xl bg-[#FAF7F2] border border-[#ECE7E0]/60 p-2.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22]">
                    <CowIcon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[#18343B] truncate">
                      Cow #{rec.tag}
                    </p>
                    <p className="text-[10px] text-[#738087] truncate">
                      {rec.session} round
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-[#21875D]">
                    {rec.litres.toFixed(1)} L
                  </p>
                  <p className="text-[9px] text-[#738087]">{rec.recordedAt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Calvings Preview */}
        <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-3.5 sm:p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#ECE7E0] pb-2">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-[#18343B]">
                Upcoming Calvings
              </h2>
              <p className="text-[10px] text-[#738087]">
                Gestation & calving schedule
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule("animals")}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C77C12] hover:text-[#E99A20]"
            >
              View herd <ChevronRight className="size-3" />
            </button>
          </div>

          <div className="space-y-1.5">
            {animals
              .filter((a) => a.dueDate)
              .slice(0, 3)
              .map((cow) => (
                <div
                  key={cow.id}
                  onClick={() => onSelectAnimal(cow)}
                  className="flex items-center justify-between rounded-xl border border-[#ECE7E0] bg-[#FFF7EF] p-2.5 cursor-pointer transition-all hover:bg-[#FFF0D7]"
                >
                  <div className="min-w-0 pr-1">
                    <p className="text-xs font-bold text-[#18343B] truncate">
                      Cow #{cow.tag}
                    </p>
                    <p className="text-[10px] text-[#738087] truncate">
                      Pen: {cow.pen} · {cow.breed}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#FCE0C9] px-2 py-0.5 text-[10px] font-semibold text-[#C77C12] shrink-0">
                    Due {cow.dueDate}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
