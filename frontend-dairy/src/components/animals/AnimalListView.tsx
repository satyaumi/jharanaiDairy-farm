import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  ArrowUpDown,
  Plus,
  Filter,
  ChevronRight,
  Milk,
  HeartPulse,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ShieldAlert,
  Award,
  ListFilter,
  Trash2,
  Download,
  UploadCloud,
  Baby,
  Scale,
} from "lucide-react";
import { CowIcon } from "@/components/common/CowBrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Animal, MilkRecord } from "@/types/farm";
import { HerdPregnancyView } from "./HerdPregnancyView";
import { MilkGroupManagementView } from "./MilkGroupManagementView";
import { AnimalGrowthManagementView } from "./AnimalGrowthManagementView";
import { useAuth } from "@/context/AuthContext";
import { farmService } from "@/services/farm-service";
import { notify } from "@/lib/notify";
import {
  useActionStatus,
  ActionSubmitButton,
  ActionInlineFeedback,
} from "@/components/common/ActionStatus";
import { ExportModal } from "@/components/common/ExportModal";
import { ImportRecordsModal } from "@/components/common/ImportRecordsModal";
import { calculateAgeFromDob } from "@/lib/age-calculator";


export type AnimalSortOption =
  | "recently-added"
  | "oldest-added"
  | "cow-number-asc"
  | "cow-number-desc"
  | "breed-asc"
  | "breed-desc";

interface AnimalListViewProps {
  animals: Animal[];
  recentMilk?: MilkRecord[];
  onSelectAnimal: (animal: Animal) => void;
  onSelectAnimalPregnancy?: ((animal: Animal) => void) | undefined;
  onAddNew?: () => void;
  onRecordMilk: (animal: Animal) => void;
  onEditAnimal?: (animal: Animal) => void;
  onChangeStatus?: (animal: Animal) => void;
  onAnimalDeleted?: (animal: Animal) => void;
  onRefresh?: () => Promise<void> | void;
}

export function AnimalListView({
  animals,
  recentMilk = [],
  onSelectAnimal,
  onSelectAnimalPregnancy,
  onAddNew,
  onRecordMilk,
  onEditAnimal,
  onChangeStatus,
  onAnimalDeleted,
  onRefresh,
}: AnimalListViewProps) {
  const { role, isManager, isAdmin, isWorker, isOwner } = useAuth();
  const canDeleteAnimal = (isManager || isAdmin) && !isWorker && !isOwner;

  const [animalToDelete, setAnimalToDelete] = useState<Animal | null>(null);
  const [deleteReason, setDeleteReason] = useState<string>("");
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const deleteAction = useActionStatus();

  const handleDeleteAnimalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animalToDelete) return;
    deleteAction.startSubmitting("Archiving animal from herd records...");
    try {
      await farmService.deleteAnimal(animalToDelete.id || animalToDelete.tag, deleteReason);
      deleteAction.setSuccess(`Cow #${animalToDelete.tag} archived successfully.`);
      notify.success("Animal Archived", {
        description: `Cow #${animalToDelete.tag} removed from active herd records. Historical data preserved.`,
      });
      setTimeout(async () => {
        const deleted = animalToDelete;
        setAnimalToDelete(null);
        setDeleteReason("");
        deleteAction.reset();
        if (onAnimalDeleted) {
          await onAnimalDeleted(deleted);
        }
      }, 900);
    } catch (err: any) {
      deleteAction.setError(err.message || "Failed to delete animal. Please verify permissions.");
    }
  };

  const [activeTab, setActiveTab] = useState<"inventory" | "pregnancy" | "performance" | "growth">(() => {
    try {
      const saved = sessionStorage.getItem("jharanai_herd_tab");
      if (saved === "pregnancy" || saved === "performance" || saved === "growth" || saved === "inventory") return saved;
    } catch {}
    return "inventory";
  });
  const [search, setSearch] = useState(() => {
    try { return sessionStorage.getItem("jharanai_herd_search") || ""; } catch { return ""; }
  });
  const [activeFilter, setActiveFilter] = useState<string>(() => {
    try { return sessionStorage.getItem("jharanai_herd_filter") || "Active"; } catch { return "Active"; }
  });
  const [sortOption, setSortOption] = useState<AnimalSortOption>(() => {
    try { return (sessionStorage.getItem("jharanai_herd_sort") as AnimalSortOption) || "recently-added"; } catch { return "recently-added"; }
  });
  const [pageSize, setPageSize] = useState<string>("25");
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    try {
      sessionStorage.setItem("jharanai_herd_tab", activeTab);
      sessionStorage.setItem("jharanai_herd_search", search);
      sessionStorage.setItem("jharanai_herd_filter", activeFilter);
      sessionStorage.setItem("jharanai_herd_sort", sortOption);
    } catch {}
  }, [activeTab, search, activeFilter, sortOption]);

  // Reset to first page when search, filter, or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeFilter, sortOption, pageSize]);

  const FILTERS = [
    "Active",
    "All",
    "Lactating",
    "Pregnant",
    "Calves",
    "Sick",
    "Sold",
    "Deceased",
    "Retired",
  ];

  // Filter calculations
  const totalCount = animals.length;
  const activeAnimals = animals.filter((a) => a.active !== false);
  const activeCount = activeAnimals.length;
  const lactatingCount = animals.filter(
    (a) => a.active !== false && a.type === "Lactating",
  ).length;
  const pregnantCount = animals.filter(
    (a) =>
      a.active !== false &&
      (a.type === "Pregnant" || a.pregnancyStatus === "PREGNANCY_CONFIRMED"),
  ).length;
  const calvesCount = animals.filter(
    (a) => a.active !== false && a.type === "Calf",
  ).length;
  const sickCount = animals.filter(
    (a) =>
      a.active !== false &&
      (a.status === "Sick" ||
        a.status === "Needs check" ||
        a.lifecycleStatus === "SICK"),
  ).length;
  const inactiveCount = animals.filter((a) => a.active === false).length;

  const filteredAnimals = useMemo(() => {
    return animals.filter((animal) => {
      const matchesSearch =
        `${animal.tag} ${animal.breed}`
          .toLowerCase()
          .includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (activeFilter === "All") return true;
      if (activeFilter === "Active") return animal.active !== false;
      if (activeFilter === "Lactating")
        return animal.active !== false && animal.type === "Lactating";
      if (activeFilter === "Pregnant")
        return (
          animal.active !== false &&
          (animal.type === "Pregnant" || animal.pregnancyStatus === "PREGNANCY_CONFIRMED")
        );
      if (activeFilter === "Calves")
        return animal.active !== false && animal.type === "Calf";
      if (activeFilter === "Sick")
        return (
          animal.status === "Sick" ||
          animal.status === "Needs check" ||
          animal.lifecycleStatus === "SICK"
        );
      if (activeFilter === "Sold") return animal.lifecycleStatus === "SOLD";
      if (activeFilter === "Deceased") return animal.lifecycleStatus === "DECEASED";
      if (activeFilter === "Retired") return animal.lifecycleStatus === "RETIRED";
      return true;
    });
  }, [animals, search, activeFilter]);

  const sortedAnimals = useMemo(() => {
    const list = [...filteredAnimals];
    list.sort((a, b) => {
      if (sortOption === "recently-added") {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeA !== timeB) return timeB - timeA;
        return (b.tag || "").localeCompare(a.tag || "", undefined, { numeric: true, sensitivity: "base" });
      }
      if (sortOption === "oldest-added") {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (timeA !== timeB) return timeA - timeB;
        return (a.tag || "").localeCompare(b.tag || "", undefined, { numeric: true, sensitivity: "base" });
      }
      if (sortOption === "cow-number-asc") {
        return (a.tag || "").localeCompare(b.tag || "", undefined, { numeric: true, sensitivity: "base" });
      }
      if (sortOption === "cow-number-desc") {
        return (b.tag || "").localeCompare(a.tag || "", undefined, { numeric: true, sensitivity: "base" });
      }
      if (sortOption === "breed-asc") {
        const cmp = (a.breed || "").localeCompare(b.breed || "");
        return cmp !== 0 ? cmp : (a.tag || "").localeCompare(b.tag || "", undefined, { numeric: true, sensitivity: "base" });
      }
      if (sortOption === "breed-desc") {
        const cmp = (b.breed || "").localeCompare(a.breed || "");
        return cmp !== 0 ? cmp : (a.tag || "").localeCompare(b.tag || "", undefined, { numeric: true, sensitivity: "base" });
      }
      return 0;
    });
    return list;
  }, [filteredAnimals, sortOption]);

  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(sortedAnimals.length / Number(pageSize)));
  const paginatedAnimals = useMemo(() => {
    if (pageSize === "all") return sortedAnimals;
    const size = Number(pageSize);
    const start = (currentPage - 1) * size;
    return sortedAnimals.slice(start, start + size);
  }, [sortedAnimals, pageSize, currentPage]);

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
              <CowIcon className="size-6" />
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
              Animals & Herd Management
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Clear records of individual dairy cows, lactation, health, and lifecycle status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportModalOpen(true)}
            className="h-10 gap-1.5 rounded-xl text-xs font-bold border-border/80"
          >
            <Download className="size-3.5" />
            Export Records
          </Button>

          {!isOwner && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportModalOpen(true)}
              className="h-10 gap-1.5 rounded-xl text-xs font-semibold border-[#ECE7E0] bg-[#FFF0D7] text-[#C77C12] hover:bg-[#FCE0C9]"
            >
              <UploadCloud className="size-3.5" />
              Import Records
            </Button>
          )}

          {onAddNew && (
            <Button
              onClick={onAddNew}
              className="h-10 gap-2 rounded-xl bg-[#E99A20] px-4 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#C77C12] active:scale-95"
            >
              <Plus className="size-4 stroke-[2.5]" />
              Add Animal to Herd
            </Button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs: Herd Inventory vs Milk Performance Groups */}
      <div className="flex border-b border-[#ECE7E0] pb-2 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("inventory")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "inventory"
              ? "bg-[#E99A20] text-white shadow-xs font-bold"
              : "text-[#738087] hover:text-[#18343B] hover:bg-[#FFF7EF]"
          }`}
        >
          <ListFilter className="size-3.5" />
          <span>Herd Inventory ({activeCount} Active / {totalCount} Total)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pregnancy")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "pregnancy"
              ? "bg-[#E99A20] text-white shadow-xs font-bold"
              : "text-[#738087] hover:text-[#18343B] hover:bg-[#FFF7EF]"
          }`}
        >
          <Baby className="size-3.5" />
          <span>Pregnancy & Breeding</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("performance")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "performance"
              ? "bg-[#E99A20] text-white shadow-xs font-bold"
              : "text-[#738087] hover:text-[#18343B] hover:bg-[#FFF7EF]"
          }`}
        >
          <Award className="size-3.5" />
          <span>Milk Performance Groups</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("growth")}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "growth"
              ? "bg-[#E99A20] text-white shadow-xs font-bold"
              : "text-[#738087] hover:text-[#18343B] hover:bg-[#FFF7EF]"
          }`}
        >
          <Scale className="size-3.5" />
          <span>Animal Growth & Weight</span>
        </button>
      </div>

      {activeTab === "pregnancy" ? (
        <HerdPregnancyView
          animals={animals}
          onSelectAnimalPregnancy={(a) =>
            onSelectAnimalPregnancy ? onSelectAnimalPregnancy(a) : onSelectAnimal(a)
          }
        />
      ) : activeTab === "performance" ? (
        <MilkGroupManagementView
          animals={animals}
          onSelectAnimal={onSelectAnimal}
          onDataUpdated={() => onRefresh?.()}
        />
      ) : activeTab === "growth" ? (
        <AnimalGrowthManagementView
          animals={animals}
          onSelectAnimal={onSelectAnimal}
          onDataUpdated={() => onRefresh?.()}
        />
      ) : (
        <>
          {/* Summary KPI Cards for Quick Farm Understanding */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => setActiveFilter("Active")}
              className={`rounded-[18px] border p-3.5 text-left transition-all ${
                activeFilter === "Active"
                  ? "border-[#E99A20] bg-[#FCE0C9]/80 ring-2 ring-[#F2A928]/25"
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#738087]">
                Active Herd
              </p>
              <p className="mt-1 text-2xl font-bold text-[#C77C12]">
                {activeCount}
              </p>
              <p className="text-[10px] text-[#738087]">In daily operations</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("Lactating")}
              className={`rounded-[18px] border p-3.5 text-left transition-all ${
                activeFilter === "Lactating"
                  ? "border-[#D49A22] bg-[#FFF0D7] ring-2 ring-[#F2A928]/25"
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#738087]">
                Lactating
              </p>
              <p className="mt-1 text-2xl font-bold text-[#D49A22]">
                {lactatingCount}
              </p>
              <p className="text-[10px] text-[#738087]">In daily milking</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("Pregnant")}
              className={`rounded-[18px] border p-3.5 text-left transition-all ${
                activeFilter === "Pregnant"
                  ? "border-[#8173C8] bg-[#E5E2FA] ring-2 ring-[#8173C8]/25"
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#738087]">
                Pregnant
              </p>
              <p className="mt-1 text-2xl font-bold text-[#8173C8]">
                {pregnantCount}
              </p>
              <p className="text-[10px] text-[#738087]">Calving ahead</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("Calves")}
              className={`rounded-[18px] border p-3.5 text-left transition-all ${
                activeFilter === "Calves"
                  ? "border-[#4389BB] bg-[#E6F1FA] ring-2 ring-[#4389BB]/25"
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#738087]">
                Calves
              </p>
              <p className="mt-1 text-2xl font-bold text-[#4389BB]">
                {calvesCount}
              </p>
              <p className="text-[10px] text-[#738087]">Young stock</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("Sick")}
              className={`rounded-[18px] border p-3.5 text-left transition-all ${
                activeFilter === "Sick"
                  ? "border-[#D94B55] bg-[#FBE5EB] ring-2 ring-[#D94B55]/25"
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#738087]">
                Sick / Check
              </p>
              <p className="mt-1 text-2xl font-bold text-[#D94B55]">
                {sickCount}
              </p>
              <p className="text-[10px] text-[#D85C78] font-semibold">Needs care</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter("All")}
              className={`rounded-[18px] border p-3.5 text-left transition-all ${
                activeFilter === "All"
                  ? "border-[#E99A20] bg-[#FFF0D7] ring-2 ring-[#F2A928]/25"
                  : "border-[#ECE7E0] bg-white hover:bg-[#FFF7EF]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#738087]">
                All Records
              </p>
              <p className="mt-1 text-2xl font-bold text-[#18343B]">
                {totalCount}
              </p>
              <p className="text-[10px] text-[#738087]">{inactiveCount} Inactive</p>
            </button>
          </div>

          {/* Search and Filters Bar */}
          <div className="farm-glass rounded-2xl p-3 sm:p-4 space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by Cow Number (e.g. C-1024) or breed..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-11 rounded-xl bg-background/80 pl-10 text-xs sm:text-sm"
                />
              </div>
              {search && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearch("")}
                  className="text-xs h-10 px-3"
                >
                  Clear Search
                </Button>
              )}

              {/* Professional Herd Inventory Sorting Control */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold text-muted-foreground flex items-center gap-1">
                  <ArrowUpDown className="size-3.5 text-emerald-800 dark:text-emerald-300" />
                  <span className="hidden sm:inline">Sort:</span>
                </span>
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value as AnimalSortOption)}
                  className="h-11 rounded-xl border border-input bg-background/90 px-3 text-xs font-bold text-foreground focus:outline-none shadow-xs"
                >
                  <option value="recently-added">Recently Added – Newest First (Default)</option>
                  <option value="oldest-added">Oldest Added – Oldest First</option>
                  <option value="cow-number-asc">Cow Number – Ascending (A–Z / 1–9)</option>
                  <option value="cow-number-desc">Cow Number – Descending (Z–A / 9–1)</option>
                  <option value="breed-asc">Breed – Ascending (A–Z)</option>
                  <option value="breed-desc">Breed – Descending (Z–A)</option>
                </select>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {FILTERS.map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={activeFilter === item ? "default" : "outline"}
                  onClick={() => setActiveFilter(item)}
                  className={`h-9 shrink-0 rounded-xl px-3 text-xs font-semibold ${
                    activeFilter === item
                      ? "bg-[#E99A20] hover:bg-[#C77C12] text-white"
                      : "bg-white border-[#ECE7E0] text-[#18343B] hover:bg-[#FFF0D7]"
                  }`}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>

          {/* ANIMALS LIST: MOBILE CARDS vs DESKTOP TABLE */}
          {sortedAnimals.length === 0 ? (
            <div className="farm-glass grid min-h-60 place-content-center rounded-3xl p-8 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                <CowIcon className="size-8" />
              </div>
              <p className="mt-3 text-base font-bold text-foreground">
                No animals found matching "{search}"
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try a different name, tag number, or change your filter.
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setActiveFilter("Active");
                }}
                className="mt-4 mx-auto rounded-xl"
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <>
              {/* 1. MOBILE-FIRST CARDS VIEW */}
              <div className="space-y-2.5 md:hidden">
                {paginatedAnimals.map((animal) => {
                  const isSick =
                    animal.status === "Sick" || animal.status === "Needs check";
                  const isInactive = animal.active === false;
                  return (
                    <div
                      key={animal.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectAnimal(animal)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectAnimal(animal);
                        }
                      }}
                      aria-label={`View Cow #${animal.tag} profile`}
                      className={`group flex flex-col gap-2 rounded-[18px] border p-3.5 transition-all cursor-pointer select-none active:scale-[0.985] hover:shadow-md ${
                        isInactive
                          ? "border-[#ECE7E0] bg-[#FAF7F2] opacity-85"
                          : isSick
                          ? "border-[#D94B55]/40 bg-[#FBE5EB]/50 hover:border-[#D94B55]"
                          : "border-[#ECE7E0] bg-white hover:border-[#E99A20]"
                      }`}
                    >
                      {/* Top Line: Tag, Name & Health/Lifecycle Status */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#FCE0C9] text-[#E99A20] transition-transform group-hover:scale-105">
                            <CowIcon className="size-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#C77C12] text-sm bg-[#FFF0D7] px-2 py-0.5 rounded-lg">
                                Cow #{animal.tag}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-[#738087]">
                              {animal.breed} · {calculateAgeFromDob(animal.birthDate, animal.age)} · {animal.pen || "Unassigned"}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              isInactive
                                ? "bg-muted text-[#738087]"
                                : animal.status === "Healthy"
                                ? "bg-[#E6F3EB] text-[#21875D]"
                                : "bg-[#FBE5EB] text-[#D94B55]"
                            }`}
                          >
                            {animal.lifecycleStatus || animal.status}
                          </span>
                        </div>
                      </div>

                      {/* Middle Line: Lactation / Breeding Info */}
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
                        <div>
                          <span className="text-[10px] font-semibold uppercase text-[#738087]">
                            Status & Group
                          </span>
                          <p className="font-bold text-[#18343B]">
                            {animal.milkingStatus || animal.type} {animal.milkingGroup ? `· Group ${animal.milkingGroup}` : ""}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] font-semibold uppercase text-[#738087]">
                            Today's Yield
                          </span>
                          <p className="font-bold text-[#21875D]">
                            {animal.yield > 0 ? `${animal.yield.toFixed(1)} L` : "0 L"}
                          </p>
                        </div>
                      </div>

                      {/* Bottom Line: Quick Actions (Profile, Edit, Status) */}
                      <div className="flex items-center justify-between pt-1 border-t border-border/40">
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                          {animal.dueDate ? (
                            <>
                              <Calendar className="size-3.5 text-amber-600" />
                              Due {animal.dueDate}
                            </>
                          ) : (
                            `Pen: ${animal.pen || "—"}`
                          )}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {onEditAnimal && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditAnimal(animal);
                              }}
                              className="h-8 px-2 text-xs font-bold text-muted-foreground hover:text-foreground active:scale-95"
                            >
                              <Edit3 className="size-3.5 mr-1" />
                              Edit
                            </Button>
                          )}
                          {canDeleteAnimal && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnimalToDelete(animal);
                              }}
                              className="h-8 px-2 text-xs font-bold text-destructive hover:bg-destructive/10 hover:text-destructive active:scale-95"
                              title="Delete Animal (Management Only)"
                            >
                              <Trash2 className="size-3.5 mr-1" />
                              Delete
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectAnimal(animal);
                            }}
                            className="h-8 px-2.5 text-xs font-bold text-primary group-hover:text-emerald-700 dark:group-hover:text-emerald-400 active:scale-95"
                          >
                            Profile <ChevronRight className="size-3.5 ml-0.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 2. DESKTOP / TABLET RESPONSIVE TABLE VIEW */}
              <div className="hidden overflow-hidden rounded-[20px] border border-[#ECE7E0] bg-white shadow-xs md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#ECE7E0] bg-[#FFF7EF] text-[11px] font-bold uppercase tracking-wider text-[#738087]">
                        <th className="px-4 py-3.5">Cow Number</th>
                        <th className="px-4 py-3.5">Breed & Age</th>
                        <th className="px-4 py-3.5">Herd Group</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5">Pen Location</th>
                        <th className="px-4 py-3.5 text-right">Today's Milk</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE7E0]">
                      {paginatedAnimals.map((animal) => {
                        const isInactive = animal.active === false;
                        return (
                          <tr
                            key={animal.id}
                            className={`transition-colors hover:bg-[#FFF7EF]/60 ${
                              isInactive ? "opacity-75 bg-[#FAF7F2]" : ""
                            }`}
                          >
                            <td
                              onClick={() => onSelectAnimal(animal)}
                              className="px-4 py-3.5 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#FCE0C9] text-[#E99A20]">
                                  <CowIcon className="size-6" />
                                </span>
                                <div>
                                  <p className="font-bold text-[#C77C12] text-sm">
                                    Cow #{animal.tag}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-semibold text-[#18343B]">
                                {animal.breed}
                              </p>
                              <p className="text-[11px] text-[#738087]">
                                {calculateAgeFromDob(animal.birthDate, animal.age)}
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-col gap-0.5">
                                <span className="rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[11px] font-semibold text-[#C77C12] inline-block w-fit">
                                  {animal.milkingStatus || animal.type}
                                </span>
                                {animal.milkingGroup && (
                                  <span className="text-[10px] font-bold text-[#738087]">
                                    Group {animal.milkingGroup}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                  isInactive
                                    ? "bg-muted text-[#738087]"
                                    : animal.status === "Healthy"
                                    ? "bg-[#E6F3EB] text-[#21875D]"
                                    : "bg-[#FBE5EB] text-[#D94B55]"
                                }`}
                              >
                                {animal.lifecycleStatus || animal.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-medium text-[#18343B]">
                              {animal.pen || "—"}
                            </td>
                            <td className="px-4 py-3.5 text-right font-bold text-[#18343B] text-sm">
                              {animal.yield > 0 ? (
                                <span className="text-[#21875D]">
                                  {animal.yield.toFixed(1)} L
                                </span>
                              ) : (
                                <span className="text-[#738087]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {onEditAnimal && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => onEditAnimal(animal)}
                                    className="h-8 rounded-xl px-2.5 text-xs font-semibold border-[#ECE7E0] bg-[#FAF7F2] text-[#18343B] hover:bg-[#FFF0D7]"
                                  >
                                    <Edit3 className="size-3 mr-1" />
                                    Edit
                                  </Button>
                                )}
                                {canDeleteAnimal && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setAnimalToDelete(animal)}
                                    className="h-8 rounded-xl px-2.5 text-xs font-semibold text-[#D94B55] hover:bg-[#FBE5EB] border-[#D94B55]/30"
                                    title="Delete Animal (Management Only)"
                                  >
                                    <Trash2 className="size-3 mr-1" />
                                    Delete
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onSelectAnimal(animal)}
                                  className="h-8 rounded-xl px-2.5 text-xs font-semibold text-[#C77C12] hover:bg-[#FFF0D7]"
                                >
                                  View Profile
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pagination Controls Bar */}
              {sortedAnimals.length > 0 && (
                <div className="farm-glass rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    <span>
                      Showing{" "}
                      <strong className="text-foreground">
                        {sortedAnimals.length === 0 ? 0 : (currentPage - 1) * (pageSize === "all" ? sortedAnimals.length : Number(pageSize)) + 1}
                      </strong>{" "}
                      to{" "}
                      <strong className="text-foreground">
                        {pageSize === "all" ? sortedAnimals.length : Math.min(currentPage * Number(pageSize), sortedAnimals.length)}
                      </strong>{" "}
                      of <strong className="text-foreground">{sortedAnimals.length}</strong> animals
                    </span>
                    <span className="text-border">|</span>
                    <label className="flex items-center gap-1.5 font-semibold text-foreground">
                      <span>Rows:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(e.target.value)}
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-bold"
                      >
                        <option value="25">25 per page</option>
                        <option value="50">50 per page</option>
                        <option value="100">100 per page</option>
                        <option value="all">All records ({sortedAnimals.length})</option>
                      </select>
                    </label>
                  </div>

                  {pageSize !== "all" && totalPages > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                        className="h-8 rounded-xl px-3 text-xs font-bold"
                      >
                        Previous
                      </Button>
                      <span className="px-2 text-xs font-bold text-foreground">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                        className="h-8 rounded-xl px-3 text-xs font-bold"
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Delete / Archive Animal Confirmation Modal (Management Only) */}
      {animalToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="w-full max-w-md rounded-3xl border border-destructive/30 bg-background p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center gap-2 pb-3 border-b border-border/60">
              <span className="grid size-9 place-items-center rounded-xl bg-destructive/15 text-destructive">
                <Trash2 className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-black text-foreground">
                  Archive & Delete Animal
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Management Authorization Required
                </p>
              </div>
            </div>

            <form onSubmit={handleDeleteAnimalSubmit} className="space-y-4 pt-4">
              <div className="rounded-2xl border border-border/80 bg-muted/30 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-800 dark:text-emerald-300 text-sm">
                    Cow #{animalToDelete.tag}
                  </span>
                  <span className="rounded-full bg-secondary/80 px-2 py-0.5 text-[10px] font-bold">
                    {animalToDelete.type || "Cow"}
                  </span>
                </div>
                <p className="text-xs text-foreground font-semibold">
                  {animalToDelete.name || animalToDelete.breed} · {animalToDelete.breed}
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed pt-1">
                  Soft-deleting removes this animal from active herds, fast group milking, and daily chores. <strong>All historical milk yields, health records, and audit logs are safely preserved.</strong>
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">
                  Reason for Deletion / Archival (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sold to another farm, culled, natural demise, data entry error"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border bg-background px-3 text-xs focus:outline-none"
                />
              </div>

              <ActionInlineFeedback
                status={deleteAction.status}
                message={deleteAction.message}
                onDismiss={deleteAction.reset}
                className="mt-2"
              />

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    deleteAction.reset();
                    setAnimalToDelete(null);
                    setDeleteReason("");
                  }}
                  className="flex-1 rounded-xl text-xs font-bold h-10"
                >
                  Cancel
                </Button>
                <ActionSubmitButton
                  status={deleteAction.status}
                  idleText="Confirm Delete"
                  submittingText="Archiving Animal..."
                  successText="Archived!"
                  variant="danger"
                  icon={<Trash2 className="size-4" />}
                  className="flex-1 rounded-xl font-bold text-xs h-10 bg-destructive hover:bg-destructive/90 text-white"
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Export & Import Modals for Cow/Animal Records */}
      <ExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        defaultModule="cows"
        title="Export Cattle & Animal Herd Records"
      />

      <ImportRecordsModal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        defaultRecordType="COW_RECORD"
        onImportSuccess={onRefresh}
      />
    </div>
  );
}
