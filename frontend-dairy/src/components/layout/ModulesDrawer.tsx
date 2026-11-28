import React from "react";
import {
  Milestone,
  Milk,
  BarChart3,
  HeartPulse,
  Wheat,
  Package,
  Sprout,
  Truck,
  Tractor,
  Leaf,
  ShoppingBag,
  Users,
  DollarSign,
  Receipt,
  Settings2,
  X,
  Lock,
  Award,
} from "lucide-react";
import { CowIcon } from "@/components/common/CowBrandLogo";
import { useAuth } from "@/context/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface ModulesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectModule: (moduleId: string) => void;
  currentModule: string;
}

export const CORE_MODULES = [
  {
    id: "animals",
    title: "Animals",
    subtitle: "Herd records, breeds, health & lactation",
    icon: CowIcon,
    isCustomIcon: true,
    badge: "Herd",
    color: "bg-[#FCE0C9] text-[#C77C12] border-[#E99A20]/30",
  },
  {
    id: "performance",
    title: "Cow Performance",
    subtitle: "Production performance grouping (Groups A to F)",
    icon: Award,
    badge: "Grades A–F",
    color: "bg-[#E6F1FA] text-[#4389BB] border-[#4389BB]/30",
  },
  {
    id: "milking",
    title: "Milking",
    subtitle: "Morning & evening animal yield rounds",
    icon: Milk,
    badge: "Harvest",
    color: "bg-[#FFF0D7] text-[#D49A22] border-[#D49A22]/30",
  },
  {
    id: "equipment",
    title: "Equipment",
    subtitle: "Equipment tracking & care (Coming Soon)",
    icon: Tractor,
    badge: "Coming Soon",
    color: "bg-[#FFF7EF] text-[#738087] border-[#ECE7E0]",
  },
  {
    id: "production",
    title: "Production",
    subtitle: "Daily trends, target yields & averages",
    icon: BarChart3,
    badge: "Trends",
    color: "bg-[#E6F1FA] text-[#4389BB] border-[#4389BB]/30",
  },
  {
    id: "health",
    title: "Health",
    subtitle: "Sick animals, hoof care & vaccinations",
    icon: HeartPulse,
    badge: "Clinical",
    color: "bg-[#FBE5EB] text-[#D85C78] border-[#D85C78]/30",
  },
  {
    id: "feeding",
    title: "Feeding",
    subtitle: "Daily ration, concentrate & green forage",
    icon: Wheat,
    badge: "Rations",
    color: "bg-[#FBE8CC] text-[#D88B27] border-[#D88B27]/30",
  },
  {
    id: "stock",
    title: "Stock",
    subtitle: "Inventory, storage levels & restock alerts",
    icon: Package,
    badge: "Reserves",
    color: "bg-[#E5E2FA] text-[#8173C8] border-[#8173C8]/30",
  },
  {
    id: "fodder",
    title: "Fodder",
    subtitle: "Land plots, crops & harvest cycles",
    icon: Sprout,
    badge: "Fields",
    color: "bg-[#E6F3EB] text-[#21875D] border-[#21875D]/30",
  },
  {
    id: "supply",
    title: "Supply",
    subtitle: "Dairy tanker dispatch (Coming Soon)",
    icon: Truck,
    badge: "Coming Soon",
    color: "bg-[#FFF7EF] text-[#738087] border-[#ECE7E0]",
  },
];

export const FUTURE_MODULES = [
  { id: "bio", title: "Bio Products", subtitle: "Gobar gas, manure & compost processing", icon: Leaf },
  { id: "procurement", title: "Procurement", subtitle: "Vendor feeds, supplements & vet supplies", icon: ShoppingBag },
  { id: "customers", title: "Customers", subtitle: "Direct milk buyers & commercial dairies", icon: Users },
  { id: "sales", title: "Sales & Invoicing", subtitle: "Daily billing & customer ledgers", icon: DollarSign },
  { id: "expenses", title: "Expenses", subtitle: "Labour, feed, diesel & maintenance costs", icon: Receipt },
  { id: "advanced", title: "Advanced Farm Mgmt", subtitle: "Breeding genetics, RFID & smart collars", icon: Settings2 },
];

export function ModulesDrawer({
  open,
  onOpenChange,
  onSelectModule,
  currentModule,
}: ModulesDrawerProps) {
  const { isWorker, isOwner } = useAuth();
  const visibleModules = CORE_MODULES.filter((m) => {
    if (isOwner && ["milking", "feeding", "health", "fodder"].includes(m.id)) {
      return false;
    }
    if (isWorker && m.id === "supply") {
      return false;
    }
    return true;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto rounded-3xl border-border/80 bg-background/95 p-4 sm:p-6">
        <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
          <div>
            <DialogTitle className="text-xl font-extrabold text-foreground">
              Farm Modules
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Direct access to operational dairy modules
            </DialogDescription>
          </div>
        </DialogHeader>

        {/* 1. Core Modules (Daily Work) */}
        <div className="space-y-3 pt-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Core Dairy Operations
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {visibleModules.map((mod) => {
              const isSelected = currentModule === mod.id;
              const Icon = mod.icon;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    onSelectModule(mod.id);
                    onOpenChange(false);
                  }}
                  className={`group flex items-start gap-3 rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-500/20 dark:bg-emerald-950/40"
                      : "border-border/70 bg-card/60 hover:bg-card hover:border-border"
                  }`}
                >
                  <div
                    className={`grid size-11 shrink-0 place-items-center rounded-xl border ${mod.color}`}
                  >
                    {mod.isCustomIcon ? (
                      <CowIcon className="size-6" />
                    ) : (
                      <Icon className="size-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-sm font-bold text-foreground">
                        {mod.title}
                      </p>
                      <span className="rounded-full bg-secondary/80 px-2 py-0.5 text-[10px] font-bold text-secondary-foreground">
                        {mod.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {mod.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Future Expansion Modules (Secondary / Coming Soon) */}
        <div className="mt-5 space-y-3 border-t border-border/60 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Secondary & Future Modules
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
              <Lock className="size-3" /> Coming Soon
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FUTURE_MODULES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-start rounded-xl border border-dashed border-border/70 bg-muted/20 p-2.5 opacity-80"
                >
                  <span className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <p className="mt-2 text-xs font-bold text-foreground">
                    {item.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                    {item.subtitle}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
