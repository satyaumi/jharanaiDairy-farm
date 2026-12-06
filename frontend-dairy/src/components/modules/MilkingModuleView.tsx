import React, { useState, useEffect, useCallback } from "react";
import {
  Milk,
  Download,
  UploadCloud,
  RotateCw,
  Calendar,
  ChevronRight,
  ShieldCheck,
  Award,
  CheckCircle2,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MilkRecord, Animal } from "@/types/farm";
import { UnifiedGroupMilking } from "@/components/milking/UnifiedGroupMilking";
import {
  AnimalWiseMilkTable,
  type AnimalWiseMilkRow,
} from "@/components/milking/AnimalWiseMilkTable";
import { type ReportingPeriod } from "@/components/milking/AnimalWiseMilkView";
import { ExportModal } from "@/components/common/ExportModal";
import { ImportRecordsModal } from "@/components/common/ImportRecordsModal";
import { farmService } from "@/services/farm-service";
import { notify as toast } from "@/lib/notify";
import { useAuth } from "@/context/AuthContext";

/**
 * Phase 1 Feature Flags: Temporarily hide non-essential dashboard sections
 * while preserving underlying backend models, tables, and routes for future phases.
 */
const MILK_FEATURE_FLAGS = {
  showHerdPerformanceGrades: false,
  showMilkQualityChecks: false,
  showDairyTankerPickup: false,
};

interface MilkingModuleViewProps {
  records: MilkRecord[];
  animals: Animal[];
  onOpenQuickRecord?: () => void;
  onRecordForAnimal?: (animal: Animal) => void;
  onRefresh?: () => void;
  onViewAnimalWise?: (params: {
    period: ReportingPeriod;
    date: string;
    startDate: string;
    endDate: string;
  }) => void;
}

export function MilkingModuleView({
  records,
  animals,
  onRefresh,
  onViewAnimalWise,
}: MilkingModuleViewProps) {
  const { isOwner } = useAuth();
  const todayStr = new Date().toISOString().split("T")[0];

  // Reporting period & date controls for Session Milk Records
  const [period, setPeriod] = useState<ReportingPeriod>("DAILY");
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [startDate, setStartDate] = useState<string>(todayStr);
  const [endDate, setEndDate] = useState<string>(todayStr);

  // Persisted Session Summary & Animal-wise preview
  const [morningLitres, setMorningLitres] = useState<number>(0);
  const [eveningLitres, setEveningLitres] = useState<number>(0);
  const [grossLitres, setGrossLitres] = useState<number>(0);
  const [morningAnimalsCount, setMorningAnimalsCount] = useState<number>(0);
  const [eveningAnimalsCount, setEveningAnimalsCount] = useState<number>(0);
  const [totalAnimalsCount, setTotalAnimalsCount] = useState<number>(0);
  const [rangeLabel, setRangeLabel] = useState<string>(todayStr);

  // Compact list for Owner read-only inspection directly on Milk Harvest
  const [animalRows, setAnimalRows] = useState<AnimalWiseMilkRow[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedGroup, setSelectedGroup] = useState<string>("ALL");
  const [isSummaryLoading, setIsSummaryLoading] = useState<boolean>(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const loadSessionSummary = useCallback(async () => {
    setIsSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await farmService.getAnimalWiseMilkSummary({
        period,
        date: selectedDate,
        startDate: period === "CUSTOM" ? startDate : undefined,
        endDate: period === "CUSTOM" ? endDate : undefined,
        search: searchQuery.trim() || undefined,
        group: selectedGroup !== "ALL" ? selectedGroup : undefined,
      });

      setMorningLitres(Number(res.morningLitres || 0));
      setEveningLitres(Number(res.eveningLitres || 0));
      setGrossLitres(Number(res.grossLitres || 0));
      setMorningAnimalsCount(Number(res.morningAnimalsCount || 0));
      setEveningAnimalsCount(Number(res.eveningAnimalsCount || 0));
      setTotalAnimalsCount(Number(res.totalAnimalsCount || 0));
      setAnimalRows(res.animals || []);
      setRangeLabel(
        res.startDate === res.endDate
          ? res.startDate
          : `${res.startDate} to ${res.endDate}`
      );
    } catch (err: any) {
      setSummaryError(err?.message || "Unable to load session milk summary.");
    } finally {
      setIsSummaryLoading(false);
    }
  }, [period, selectedDate, startDate, endDate, searchQuery, selectedGroup]);

  useEffect(() => {
    loadSessionSummary();
  }, [loadSessionSummary]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) await onRefresh();
      await loadSessionSummary();
      toast.success("Synced live milk records");
    } finally {
      setTimeout(() => setIsRefreshing(false), 300);
    }
  };

  const handleSavedMilking = async () => {
    if (onRefresh) await onRefresh();
    await loadSessionSummary();
  };

  const periodTabs: Array<{ id: ReportingPeriod; label: string }> = [
    { id: "DAILY", label: "Daily" },
    { id: "WEEKLY", label: "Weekly" },
    { id: "MONTHLY", label: "Monthly" },
    { id: "CUSTOM", label: "Custom Date" },
  ];

  return (
    <div className="space-y-4 pb-12">
      {/* 1. Header & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22]">
              <Milk className="size-5" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#18343B]">
                ଦୁଗ୍ଧ ପରିଚାଳନା · Milk Harvest
              </h1>
              <p className="text-xs text-[#738087]">
                Session totals, historical reports, and animal-wise milk records
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="h-9 gap-1.5 rounded-xl text-xs font-semibold border-[#ECE7E0] bg-white text-[#18343B] hover:bg-[#FFF0D7]"
          >
            <RotateCw className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportModalOpen(true)}
            className="h-9 gap-1.5 rounded-xl text-xs font-semibold border-[#ECE7E0] bg-white text-[#18343B] hover:bg-[#FFF0D7]"
          >
            <Download className="size-3.5" />
            Export
          </Button>

          {!isOwner && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportModalOpen(true)}
              className="h-9 gap-1.5 rounded-xl text-xs font-semibold border-[#E99A20]/30 bg-[#FFF0D7] text-[#C77C12] hover:bg-[#FCE0C9]"
            >
              <UploadCloud className="size-3.5" />
              Import Records
            </Button>
          )}
        </div>
      </div>

      {/* 2. REDESIGNED SESSION MILK RECORDS (Daily, Weekly, Monthly, Custom Date) */}
      <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#ECE7E0] pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#18343B]">
              Session Milk Records
            </h2>
            <p className="text-xs text-[#738087]">
              Period: <span className="font-semibold text-[#18343B]">{rangeLabel}</span>
            </p>
          </div>

          <Button
            type="button"
            onClick={() =>
              onViewAnimalWise?.({
                period,
                date: selectedDate,
                startDate,
                endDate,
              })
            }
            className="h-10 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs sm:text-sm font-semibold px-4 shadow-xs"
          >
            View Animal-wise Records
            <ChevronRight className="size-4 ml-1" />
          </Button>
        </div>

        {/* Period Selection & Date Controls */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] p-1 gap-1">
            {periodTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  period === tab.id
                    ? "bg-[#E99A20] text-white shadow-xs"
                    : "text-[#738087] hover:text-[#18343B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {period === "CUSTOM" ? (
              <>
                <label className="flex items-center gap-1.5 rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-[#738087]">Start:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent font-semibold text-[#18343B] focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-1.5 rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-[#738087]">End:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent font-semibold text-[#18343B] focus:outline-none"
                  />
                </label>
              </>
            ) : (
              <label className="flex items-center gap-1.5 rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs">
                <Calendar className="size-3.5 text-[#738087]" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent font-semibold text-[#18343B] focus:outline-none"
                />
              </label>
            )}
          </div>
        </div>

        {/* Compact Summary Rows: Morning Total | Evening Total | Gross Total */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="flex items-center justify-between rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-[#738087]">Morning Total</p>
              <p className="text-[11px] text-[#738087]">
                {morningAnimalsCount} {morningAnimalsCount === 1 ? "animal" : "animals"} recorded
              </p>
            </div>
            <p className="text-lg font-bold text-[#18343B] tabular-nums">
              {morningLitres.toFixed(1)} Litres
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-[#738087]">Evening Total</p>
              <p className="text-[11px] text-[#738087]">
                {eveningAnimalsCount} {eveningAnimalsCount === 1 ? "animal" : "animals"} recorded
              </p>
            </div>
            <p className="text-lg font-bold text-[#18343B] tabular-nums">
              {eveningLitres.toFixed(1)} Litres
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E99A20]/45 bg-[#FFF0D7] px-4 py-3">
            <div>
              <p className="text-xs font-bold text-[#C77C12]">Gross Total</p>
              <p className="text-[11px] text-[#C77C12]">
                {totalAnimalsCount} {totalAnimalsCount === 1 ? "animal" : "animals"} recorded
              </p>
            </div>
            <p className="text-lg sm:text-xl font-bold text-[#C77C12] tabular-nums">
              {grossLitres.toFixed(1)} Litres
            </p>
          </div>
        </div>
      </div>

      {/* 3. ROLE-BASED VIEW:
          - Owner: Strictly Read-Only compact Animal-wise Milk Records list
          - Worker & Management: Compact Group/Single Recording Workspace + Animal-wise List */}
      {isOwner ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#18343B]">
                Animal-wise Milk Records
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[10px] font-semibold text-[#C77C12]">
                <ShieldCheck className="size-3" /> Read-Only
              </span>
            </div>
            <span className="text-xs text-[#738087]">{rangeLabel}</span>
          </div>

          <AnimalWiseMilkTable
            rows={animalRows}
            isLoading={isSummaryLoading}
            error={summaryError}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedGroup={selectedGroup}
            onGroupChange={setSelectedGroup}
            morningTotal={morningLitres}
            eveningTotal={eveningLitres}
            grossTotal={grossLitres}
            isOwner={true}
          />
        </div>
      ) : (
        <UnifiedGroupMilking
          animals={animals}
          records={records}
          onSaved={handleSavedMilking}
          isModal={false}
        />
      )}

      {/* 4. TEMPORARILY HIDDEN SECTIONS (Preserved cleanly for future phase) */}
      {MILK_FEATURE_FLAGS.showHerdPerformanceGrades && (
        <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-4">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Award className="size-4 text-[#E99A20]" />
            Herd Performance Grades (A–F)
          </h2>
        </div>
      )}

      {MILK_FEATURE_FLAGS.showMilkQualityChecks && (
        <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-4">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-[#21875D]" />
            Milk Quality Checks
          </h2>
        </div>
      )}

      {MILK_FEATURE_FLAGS.showDairyTankerPickup && (
        <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-4">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Truck className="size-4 text-[#E99A20]" />
            Dairy Tanker Pickup
          </h2>
        </div>
      )}

      {/* Export & Import Modals */}
      <ExportModal
        open={exportModalOpen}
        onOpenChange={setExportModalOpen}
        defaultModule="milk"
        title="Export Milk Production Records"
      />

      <ImportRecordsModal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        defaultRecordType="MILK_RECORD"
        onImportSuccess={handleManualRefresh}
      />
    </div>
  );
}
