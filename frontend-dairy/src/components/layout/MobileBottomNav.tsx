import React from "react";
import { House, BarChart2, Plus, Bell, User, Package } from "lucide-react";
import { CowIcon } from "@/components/common/CowBrandLogo";
import { useAuth } from "@/context/AuthContext";

interface MobileBottomNavProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  onOpenQuickAdd: () => void;
  onOpenModules: () => void;
  onOpenProfile: () => void;
  alertCount?: number;
}

export function MobileBottomNav({
  currentPage,
  onNavigate,
  onOpenQuickAdd,
  alertCount = 3,
}: MobileBottomNavProps) {
  const { isWorker, isOwner } = useAuth();

  return (
    <nav
      aria-label="Farm Mobile Navigation"
      className="fixed inset-x-3 bottom-2 z-40 flex items-center justify-between rounded-3xl border border-[#ECE7E0] bg-white/95 px-2 py-1 shadow-[0_10px_30px_-10px_rgba(199,124,18,0.22)] backdrop-blur-xl dark:border-border/80 dark:bg-card/95 lg:hidden pb-safe"
    >
      {/* 1. Home */}
      <button
        type="button"
        onClick={() => onNavigate("home")}
        className={`flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
          currentPage === "home"
            ? "text-[#E99A20] font-bold"
            : "text-[#738087] hover:text-[#18343B]"
        }`}
        aria-label="Home Dashboard"
      >
        <House
          className="size-5"
          strokeWidth={currentPage === "home" ? 2.6 : 2}
        />
        <span>Home</span>
      </button>

      {/* 2. Worker: Herd; Owner/Manager: Analytics */}
      {isWorker ? (
        <button
          type="button"
          onClick={() => onNavigate("animals")}
          className={`flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
            currentPage === "animals"
              ? "text-[#E99A20] font-bold"
              : "text-[#738087] hover:text-[#18343B]"
          }`}
          aria-label="Herd Records"
        >
          <CowIcon className="size-5" />
          <span>Herd</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate("analytics")}
          className={`flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
            currentPage === "analytics"
              ? "text-[#E99A20] font-bold"
              : "text-[#738087] hover:text-[#18343B]"
          }`}
          aria-label="Farm Analytics"
        >
          <BarChart2
            className="size-5"
            strokeWidth={currentPage === "analytics" ? 2.6 : 2}
          />
          <span>Analytics</span>
        </button>
      )}

      {/* 3. CENTRAL ACTION: For Worker/Manager: Quick Add (+); For Owner: Stock */}
      {isOwner ? (
        <button
          type="button"
          onClick={() => onNavigate("stock")}
          className={`flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
            currentPage === "stock"
              ? "text-[#E99A20] font-bold"
              : "text-[#738087] hover:text-[#18343B]"
          }`}
          aria-label="Stock Reserves"
        >
          <Package className="size-5" strokeWidth={currentPage === "stock" ? 2.6 : 2} />
          <span>Stock</span>
        </button>
      ) : (
        <div className="relative -top-3 mx-1 flex shrink-0 items-center justify-center">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="group relative flex size-13 items-center justify-center rounded-full bg-gradient-to-tr from-[#C77C12] via-[#E99A20] to-[#F2A928] text-white shadow-lg shadow-[#E99A20]/40 ring-4 ring-white transition-transform active:scale-90"
            aria-label="Quick Add"
            title="Quick Add"
          >
            <Plus className="size-6 stroke-[3] transition-transform duration-200 group-hover:rotate-90" />
            <span className="sr-only">Quick Add</span>
          </button>
        </div>
      )}

      {/* 4. Alerts */}
      <button
        type="button"
        onClick={() => onNavigate("alerts")}
        className={`relative flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
          currentPage === "alerts"
            ? "text-[#E99A20] font-bold"
            : "text-[#738087] hover:text-[#18343B]"
        }`}
        aria-label="Farm Alerts"
      >
        <div className="relative">
          <Bell
            className="size-5"
            strokeWidth={currentPage === "alerts" ? 2.6 : 2}
          />
          {alertCount > 0 && (
            <span className="absolute -right-2 -top-1.5 flex size-4 items-center justify-center rounded-full bg-[#D94B55] text-[8px] font-bold text-white">
              {alertCount}
            </span>
          )}
        </div>
        <span>Alerts</span>
      </button>

      {/* 5. Profile */}
      <button
        type="button"
        onClick={() => onNavigate("settings")}
        className={`flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-all active:scale-95 ${
          currentPage === "settings" || currentPage === "users"
            ? "text-[#E99A20] font-bold"
            : "text-[#738087] hover:text-[#18343B]"
        }`}
        aria-label="Profile & Settings"
      >
        <User
          className="size-5"
          strokeWidth={currentPage === "settings" || currentPage === "users" ? 2.6 : 2}
        />
        <span>Profile</span>
      </button>
    </nav>
  );
}
