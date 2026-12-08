import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useMemo } from "react";
import { notify } from "@/lib/notify";
import { Loader2, ShieldAlert } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileHeader } from "@/components/layout/MobileHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ModulesDrawer } from "@/components/layout/ModulesDrawer";
import { QuickAddModal } from "@/components/quick-add/QuickAddModal";
import { AnimalProfileModal } from "@/components/animals/AnimalProfileModal";
import { EditAnimalModal } from "@/components/animals/EditAnimalModal";
import { LifecycleModal } from "@/components/animals/LifecycleModal";
import { AnimalListView } from "@/components/animals/AnimalListView";
import { CowPerformanceGroupsView } from "@/components/animals/CowPerformanceGroupsView";
import { FarmDashboard } from "@/components/dashboard/FarmDashboard";
import { WorkerOperationsHome } from "@/components/dashboard/WorkerOperationsHome";
import { AnalyticsDashboardView } from "@/components/dashboard/AnalyticsDashboardView";
import { MilkingModuleView } from "@/components/modules/MilkingModuleView";
import { AnimalWiseMilkView, type ReportingPeriod } from "@/components/milking/AnimalWiseMilkView";
import { EquipmentModuleView } from "@/components/modules/EquipmentModuleView";
import { MoreModulesView } from "@/components/modules/MoreModulesView";
import { HealthModuleView } from "@/components/modules/HealthModuleView";
import { FeedingModuleView } from "@/components/modules/FeedingModuleView";
import { StockModuleView } from "@/components/modules/StockModuleView";
import { FodderModuleView } from "@/components/modules/FodderModuleView";
import { ProductionModuleView } from "@/components/modules/ProductionModuleView";
import { SupplyModuleView } from "@/components/modules/SupplyModuleView";
import { AlertsView } from "@/components/alerts/AlertsView";
import { ReportsView } from "@/components/modules/ReportsView";
import { TeamView } from "@/components/modules/TeamView";
import { ProfileSettingsView } from "@/components/profile/ProfileSettingsView";
import { ProfileModal } from "@/components/auth/ProfileModal";
import { ExportModal } from "@/components/common/ExportModal";
import { CowBrandLogo } from "@/components/common/CowBrandLogo";
import { farmService, INITIAL_FIELDS } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import type { Animal, FarmAlert, MilkRecord, StockItem } from "@/types/farm";

export interface FarmSearch {
  page?: string;
  action?: string;
  cow?: string;
  tab?: string;
  modal?: string;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): FarmSearch => ({
    page: typeof search?.page === "string" ? search.page : undefined,
    action: typeof search?.action === "string" ? search.action : undefined,
    cow: typeof search?.cow === "string" ? search.cow : undefined,
    tab: typeof search?.tab === "string" ? search.tab : undefined,
    modal: typeof search?.modal === "string" ? search.modal : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Jharanai Farm | Dairy Farm Management" },
      {
        name: "description",
        content:
          "Mobile-first, practical daily farm management for dairy cows, milking, health, rations, and stock.",
      },
      { property: "og:title", content: "Jharanai Farm | Dairy Farm Management" },
      {
        property: "og:description",
        content:
          "Mobile-first, practical daily farm management for dairy cows, milking, health, rations, and stock.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FarmApp,
});

export function FarmApp() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { user, isAuthenticated, isLoading, isRestoringSession, isWorker, isManager, isOwner } = useAuth();

  // Navigation & Page State driven by URL search params
  const currentPage = search.page || "home";
  const actionParam = search.action;
  const cowParam = search.cow;
  const tabParam = search.tab;
  const modalParam = search.modal;

  // Modals state synced with URL search params
  const [localQuickAddOpen, setLocalQuickAddOpen] = useState<boolean>(false);
  const [localQuickAddAction, setLocalQuickAddAction] = useState<string>("menu");
  const quickAddOpen = Boolean(actionParam) || localQuickAddOpen;
  const quickAddInitialAction = actionParam || localQuickAddAction;

  const [modulesDrawerOpen, setModulesDrawerOpen] = useState<boolean>(false);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);

  // Selected Animal state synced with ?cow=...
  const [localSelectedAnimal, setLocalSelectedAnimal] = useState<Animal | null>(null);

  const [localEditAnimalOpen, setLocalEditAnimalOpen] = useState<boolean>(false);
  const [animalToEdit, setAnimalToEdit] = useState<Animal | null>(null);
  const editAnimalOpen = modalParam === "edit" || localEditAnimalOpen;
  const [localLifecycleModalOpen, setLocalLifecycleModalOpen] = useState<boolean>(false);
  const [animalForLifecycle, setAnimalForLifecycle] = useState<Animal | null>(null);
  const lifecycleModalOpen = modalParam === "lifecycle" || localLifecycleModalOpen;
  const [milkReportParams, setMilkReportParams] = useState<{
    period: ReportingPeriod;
    date: string;
    startDate: string;
    endDate: string;
  }>({
    period: "DAILY",
    date: new Date().toISOString().split("T")[0],
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
  });

  // Domain Data State & Background Fetch State
  const [isDataLoading, setIsDataLoading] = useState<boolean>(true);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [alerts, setAlerts] = useState<FarmAlert[]>([]);
  const [recentMilk, setRecentMilk] = useState<MilkRecord[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [profileDefaultTab, setProfileDefaultTab] = useState<"basic" | "pregnancy">("basic");

  // Resolve selected animal from URL search parameter ?cow=... or fallback to local
  const selectedAnimal = useMemo(() => {
    if (cowParam) {
      return (
        animals.find(
          (a) =>
            a.tag?.toLowerCase() === cowParam.toLowerCase() ||
            a.id === cowParam
        ) || localSelectedAnimal
      );
    }
    return localSelectedAnimal;
  }, [cowParam, animals, localSelectedAnimal]);

  // Frontend Route Protection Guard: wait until session check completes before redirecting
  useEffect(() => {
    if (!isRestoringSession && !isAuthenticated) {
      navigate({ to: "/login" });
    }
  }, [isRestoringSession, isAuthenticated, navigate]);

  // Load latest data from reactive farm service
  const loadData = useCallback(async () => {
    setIsDataLoading(true);
    try {
      const [animalList, alertList, milkList, stockList] = await Promise.all([
        farmService.listAnimals(),
        farmService.getAlerts(),
        farmService.getMilkRecords(),
        farmService.getStock(),
      ]);
      setAnimals(animalList);
      setAlerts(alertList);
      setRecentMilk(milkList);
      setStockItems(stockList);
    } catch (err) {
      console.error("Failed to load farm domain data:", err);
    } finally {
      setIsDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      void loadData();
    }
  }, [isAuthenticated, loadData]);

  // RBAC Navigation Guard & Search Params Push
  const handleNavigate = (page: string) => {
    if (isWorker && (page === "analytics" || page === "reports" || page === "users")) {
      notify.error("Access Restricted", {
        description:
          page === "users"
            ? "Team & Role management is restricted to Farm Management."
            : "Business analytics and certified reports are restricted to Farm Management and Owner.",
      });
      return;
    }

    // Dismiss stale notifications on successful navigation
    notify.onNavigate();

    navigate({
      search: (prev) => ({
        ...prev,
        page: page === "home" ? undefined : page,
      }),
    });
  };

  // URL Direct Access Guard (protect against typing unauthorized ?page=... directly)
  useEffect(() => {
    if (!isAuthenticated || isLoading) return;

    if (isWorker && (currentPage === "analytics" || currentPage === "reports" || currentPage === "users" || currentPage === "production")) {
      notify.error("Access Restricted", {
        description: "This management module is reserved for Farm Supervision and Owners.",
      });
      navigate({
        search: (prev) => {
          const next: FarmSearch = { ...prev };
          delete next.page;
          return next;
        },
      });
    }
  }, [currentPage, isAuthenticated, isLoading, isWorker]);

  // Open Quick Add with specific preselected action (pushes ?action=...)
  const handleOpenQuickAdd = (actionKey?: string) => {
    const act = actionKey || "menu";
    setLocalQuickAddAction(act);
    setLocalQuickAddOpen(true);
    navigate({
      search: (prev) => ({
        ...prev,
        action: act,
      }),
    });
  };

  const handleCloseQuickAdd = (open: boolean) => {
    if (!open) {
      setLocalQuickAddOpen(false);
      if (actionParam && window.history.length > 1) {
        window.history.back();
        return;
      }
      navigate({
        search: (prev) => {
          const next: FarmSearch = { ...prev };
          delete next.action;
          return next;
        },
      });
    }
  };

  // Select Animal (pushes ?cow=... & optional ?tab=...)
  const handleSelectAnimal = (animal: Animal | null, initialTab?: string) => {
    setLocalSelectedAnimal(animal);
    if (!animal && cowParam && window.history.length > 1) {
      window.history.back();
      return;
    }
    navigate({
      search: (prev) => {
        const next: FarmSearch = { ...prev };
        if (animal) {
          next.cow = animal.tag || animal.id;
          if (initialTab) next.tab = initialTab;
          else delete next.tab;
        } else {
          delete next.cow;
          delete next.tab;
        }
        return next;
      },
    });
  };

  const handleOpenEditModal = (a: Animal) => {
    setAnimalToEdit(a);
    setLocalEditAnimalOpen(true);
    navigate({
      search: (prev) => ({
        ...prev,
        modal: "edit",
      }),
    });
  };

  const handleCloseEditModal = (open: boolean) => {
    if (!open) {
      setLocalEditAnimalOpen(false);
      if (modalParam === "edit" && window.history.length > 1) {
        window.history.back();
        return;
      }
      navigate({
        search: (prev) => {
          const next: FarmSearch = { ...prev };
          delete next.modal;
          return next;
        },
      });
    }
  };

  const handleOpenLifecycleModal = (a: Animal) => {
    setAnimalForLifecycle(a);
    setLocalLifecycleModalOpen(true);
    navigate({
      search: (prev) => ({
        ...prev,
        modal: "lifecycle",
      }),
    });
  };

  const handleCloseLifecycleModal = (open: boolean) => {
    if (!open) {
      setLocalLifecycleModalOpen(false);
      if (modalParam === "lifecycle" && window.history.length > 1) {
        window.history.back();
        return;
      }
      navigate({
        search: (prev) => {
          const next: FarmSearch = { ...prev };
          delete next.modal;
          return next;
        },
      });
    }
  };

  // In-app & Mobile Back Navigation (preserves browser history stack)
  const handleBack = () => {
    if (modalParam) {
      if (window.history.length > 1) window.history.back();
      else {
        setLocalEditAnimalOpen(false);
        setLocalLifecycleModalOpen(false);
      }
      return;
    }
    if (actionParam) {
      handleCloseQuickAdd(false);
      return;
    }
    if (cowParam) {
      handleSelectAnimal(null);
      return;
    }
    if (window.history.length > 1 && currentPage !== "home") {
      window.history.back();
      return;
    }
    if (currentPage !== "home") {
      handleNavigate("home");
      return;
    }
    if (window.history.length > 1) {
      window.history.back();
    }
  };

  // Urgent alerts count for header and bottom nav badges
  const urgentAlertCount = alerts.filter((a) => a.level === "Urgent").length;

  // Session verification loading screen (only on initial session restoration)
  if (isRestoringSession) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
        <CowBrandLogo size="lg" />
        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground font-semibold">
          <Loader2 className="size-4 animate-spin text-[#E99A20]" />
          <span>Verifying farm session...</span>
        </div>
      </div>
    );
  }

  // If not authenticated, show graceful transition while redirecting
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
        <CowBrandLogo size="lg" />
        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground font-semibold">
          <Loader2 className="size-4 animate-spin text-[#E99A20]" />
          <span>Redirecting to Sign In...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground antialiased selection:bg-[#FFF0D7]0/20">

      {/* Atmospheric Soft Gradient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-[#FFF0D7]/70 blur-3xl dark:bg-[#FFF0D7]0/5" />
        <div className="absolute -right-24 top-20 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-500/5" />
        <div className="absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl dark:bg-amber-500/5" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1600px] gap-4 p-2 sm:gap-5 sm:p-4 lg:p-5">
        {/* Desktop Sidebar */}
        <Sidebar
          currentPage={currentPage}
          onNavigate={handleNavigate}
          onOpenProfile={() => setProfileModalOpen(true)}
          alertCount={urgentAlertCount}
        />

        {/* Main Application Area */}
        <div className="min-w-0 flex-1 pb-24 lg:pb-6">
          {/* Mobile Top Header (hidden on desktop, and hidden on home/analytics where the gradient app bar is built-in) */}
          {currentPage !== "home" && currentPage !== "analytics" && (
            <MobileHeader
              onOpenModules={() => setModulesDrawerOpen(true)}
              onOpenAlerts={() => handleNavigate("alerts")}
              onOpenProfile={() => setProfileModalOpen(true)}
              onBack={handleBack}
              alertCount={urgentAlertCount}
            />
          )}

          {/* Module Views */}
          <main className="animate-fade-in space-y-4">
            {currentPage === "home" && (
              isWorker ? (
                <WorkerOperationsHome
                  animals={animals}
                  recentMilk={recentMilk}
                  stockItems={stockItems}
                  onNavigateModule={handleNavigate}
                  onOpenQuickAdd={handleOpenQuickAdd}
                  onSelectAnimal={handleSelectAnimal}
                  onEditAnimal={(a) => handleOpenEditModal(a)}
                />
              ) : (
                <FarmDashboard
                  animals={animals}
                  alerts={alerts}
                  recentMilk={recentMilk}
                  stockItems={stockItems}
                  isLoading={isDataLoading}
                  onNavigateModule={handleNavigate}
                  onOpenQuickAdd={handleOpenQuickAdd}
                  onSelectAnimal={handleSelectAnimal}
                  onOpenModulesDrawer={() => setModulesDrawerOpen(true)}
                />
              )
            )}

            {currentPage === "analytics" && (
              <AnalyticsDashboardView
                animals={animals}
                alerts={alerts}
                recentMilk={recentMilk}
                stockItems={stockItems}
                onOpenModulesDrawer={() => setModulesDrawerOpen(true)}
                onOpenQuickRecord={() => handleOpenQuickAdd("record-milk")}
                onSelectAnimal={handleSelectAnimal}
                onOpenExport={() => setExportModalOpen(true)}
              />
            )}

            {currentPage === "animals" && (
              <AnimalListView
                animals={animals}
                recentMilk={recentMilk}
                onSelectAnimal={(a) => {
                  setProfileDefaultTab("basic");
                  handleSelectAnimal(a, "basic");
                }}
                onSelectAnimalPregnancy={(a) => {
                  setProfileDefaultTab("pregnancy");
                  handleSelectAnimal(a, "pregnancy");
                }}
                onAddNew={!isOwner ? () => handleOpenQuickAdd("add-animal") : undefined}
                onRecordMilk={!isOwner ? () => handleOpenQuickAdd("record-milk") : undefined}
                onEditAnimal={
                  !isOwner
                    ? (a) => handleOpenEditModal(a)
                    : undefined
                }
                onChangeStatus={
                  !isOwner
                    ? (a) => handleOpenLifecycleModal(a)
                    : undefined
                }
                onAnimalDeleted={loadData}
                onRefresh={loadData}
              />
            )}

            {currentPage === "performance" && (
              <CowPerformanceGroupsView
                animals={animals}
                recentMilk={recentMilk}
                onSelectAnimal={handleSelectAnimal}
                onRecordMilk={!isOwner ? () => handleOpenQuickAdd("record-milk") : undefined}
              />
            )}

            {currentPage === "milking" && (
              <MilkingModuleView
                records={recentMilk}
                animals={animals}
                onRefresh={loadData}
                onOpenQuickRecord={() => handleOpenQuickAdd("record-milk")}
                onRecordForAnimal={() => handleOpenQuickAdd("record-milk")}
                onViewAnimalWise={(params) => {
                  setMilkReportParams(params);
                  handleNavigate("milk-records");
                }}
              />
            )}

            {currentPage === "milk-records" && (
              <AnimalWiseMilkView
                initialPeriod={milkReportParams.period}
                initialDate={milkReportParams.date}
                onBack={() => handleNavigate("milking")}
                onEditCow={!isOwner ? () => handleOpenQuickAdd("record-milk") : undefined}
              />
            )}

            {currentPage === "production" && (
              <ProductionModuleView
                animals={animals}
                records={recentMilk}
                onSelectAnimal={handleSelectAnimal}
              />
            )}

            {currentPage === "health" && (
              <HealthModuleView
                animals={animals}
                onOpenQuickHealth={() => handleOpenQuickAdd("health")}
                onSelectAnimal={handleSelectAnimal}
              />
            )}

            {currentPage === "equipment" && <EquipmentModuleView />}
            
            {currentPage === "more" && (
              <MoreModulesView
                onNavigate={handleNavigate}
                urgentAlertCount={urgentAlertCount}
              />
            )}

            {currentPage === "feeding" && (
              <FeedingModuleView
                onOpenQuickFeeding={() => handleOpenQuickAdd("feeding")}
              />
            )}

            {currentPage === "stock" && (
              <StockModuleView
                stockItems={stockItems}
                animals={animals}
                onOpenQuickStock={() => handleOpenQuickAdd("stock")}
              />
            )}

            {currentPage === "fodder" && (
              <FodderModuleView
                fields={INITIAL_FIELDS}
                onOpenQuickFodder={() => handleOpenQuickAdd("fodder")}
              />
            )}

            {currentPage === "supply" && (
              <SupplyModuleView
                onOpenQuickSupply={() => handleOpenQuickAdd("supply")}
              />
            )}

            {currentPage === "alerts" && (
              <AlertsView
                alerts={alerts}
                onNavigateModule={handleNavigate}
              />
            )}

            {currentPage === "reports" && <ReportsView />}

            {currentPage === "users" && <TeamView />}

            {currentPage === "settings" && <ProfileSettingsView />}
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Navigation (hidden on desktop) */}
      <MobileBottomNav
        currentPage={currentPage}
        onNavigate={handleNavigate}
        onOpenQuickAdd={() => handleOpenQuickAdd("record-milk")}
        onOpenModules={() => setModulesDrawerOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        alertCount={urgentAlertCount}
      />

      {/* Global Modals & Drawers */}
      <QuickAddModal
        open={quickAddOpen}
        onOpenChange={handleCloseQuickAdd}
        animals={animals}
        records={recentMilk}
        initialAction={quickAddInitialAction}
        onDataUpdated={loadData}
        onSelectAnimal={handleSelectAnimal}
      />

      <AnimalProfileModal
        animal={selectedAnimal && !editAnimalOpen && !lifecycleModalOpen ? selectedAnimal : null}
        defaultTab={(tabParam as any) || profileDefaultTab}
        onTabChange={(tab) => {
          navigate({
            search: (prev) => ({
              ...prev,
              tab,
            }),
          });
        }}
        onDataUpdated={loadData}
        onOpenChange={(open) => !open && handleSelectAnimal(null)}
        onRecordMilk={() => handleOpenQuickAdd("record-milk")}
        onEditAnimal={
          !isOwner
            ? (a) => handleOpenEditModal(a)
            : undefined
        }
        onLifecycleChange={
          !isOwner
            ? (a) => handleOpenLifecycleModal(a)
            : undefined
        }
      />

      <EditAnimalModal
        animal={animalToEdit}
        open={editAnimalOpen}
        onOpenChange={handleCloseEditModal}
        availableAnimals={animals}
        onAnimalUpdated={(updated) => {
          loadData();
          if (selectedAnimal?.id === updated.id) {
            setLocalSelectedAnimal(updated);
          }
        }}
      />

      <LifecycleModal
        animal={animalForLifecycle}
        open={lifecycleModalOpen}
        onOpenChange={handleCloseLifecycleModal}
        onStatusChanged={(updated) => {
          loadData();
          if (selectedAnimal?.id === updated.id) {
            setLocalSelectedAnimal(updated);
          }
        }}
      />

      <ModulesDrawer
        open={modulesDrawerOpen}
        onOpenChange={setModulesDrawerOpen}
        onSelectModule={handleNavigate}
        currentModule={currentPage}
      />

      <ProfileModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
      />

      <ExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        defaultModule="milk"
        title="Export Farm Analytics & Certified Records"
      />
    </div>
  );
}