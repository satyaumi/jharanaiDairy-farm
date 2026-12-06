import React, { useState, useEffect, useCallback } from "react";
import { ArrowLeft, Calendar, Milk, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { farmService } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import {
  AnimalWiseMilkTable,
  type AnimalWiseMilkRow,
} from "@/components/milking/AnimalWiseMilkTable";

export type ReportingPeriod = "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";

interface AnimalWiseMilkViewProps {
  onBack: () => void;
  onEditCow?: (cowNumber: string) => void;
  initialPeriod?: ReportingPeriod;
  initialDate?: string;
}

export function AnimalWiseMilkView({
  onBack,
  onEditCow,
  initialPeriod = "DAILY",
  initialDate,
}: AnimalWiseMilkViewProps) {
  const { isOwner } = useAuth();
  const todayStr = new Date().toISOString().split("T")[0];

  const [period, setPeriod] = useState<ReportingPeriod>(initialPeriod);
  const [date, setDate] = useState<string>(initialDate || todayStr);
  const [startDate, setStartDate] = useState<string>(initialDate || todayStr);
  const [endDate, setEndDate] = useState<string>(initialDate || todayStr);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedGroup, setSelectedGroup] = useState<string>("ALL");

  const [rows, setRows] = useState<AnimalWiseMilkRow[]>([]);
  const [morningTotal, setMorningTotal] = useState<number>(0);
  const [eveningTotal, setEveningTotal] = useState<number>(0);
  const [grossTotal, setGrossTotal] = useState<number>(0);
  const [morningAnimalsCount, setMorningAnimalsCount] = useState<number>(0);
  const [eveningAnimalsCount, setEveningAnimalsCount] = useState<number>(0);
  const [rangeLabel, setRangeLabel] = useState<string>("");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await farmService.getAnimalWiseMilkSummary({
        period,
        date,
        startDate: period === "CUSTOM" ? startDate : undefined,
        endDate: period === "CUSTOM" ? endDate : undefined,
        search: searchQuery.trim() || undefined,
        group: selectedGroup !== "ALL" ? selectedGroup : undefined,
      });

      setRows(res.animals || []);
      setMorningTotal(Number(res.morningLitres || 0));
      setEveningTotal(Number(res.eveningLitres || 0));
      setGrossTotal(Number(res.grossLitres || 0));
      setMorningAnimalsCount(Number(res.morningAnimalsCount || 0));
      setEveningAnimalsCount(Number(res.eveningAnimalsCount || 0));
      setRangeLabel(
        res.startDate === res.endDate
          ? res.startDate
          : `${res.startDate} to ${res.endDate}`
      );
    } catch (err: any) {
      setError(err?.message || "Failed to load animal-wise milk records.");
    } finally {
      setIsLoading(false);
    }
  }, [period, date, startDate, endDate, searchQuery, selectedGroup]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const periodTabs: Array<{ id: ReportingPeriod; label: string }> = [
    { id: "DAILY", label: "Daily" },
    { id: "WEEKLY", label: "Weekly" },
    { id: "MONTHLY", label: "Monthly" },
    { id: "CUSTOM", label: "Custom Date" },
  ];

  return (
    <div className="space-y-4 pb-12">
      {/* Header & Back Navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBack}
            className="h-10 rounded-xl border-[#ECE7E0] bg-white px-3 text-xs font-semibold text-[#18343B] hover:bg-[#FFF0D7]"
          >
            <ArrowLeft className="size-4 mr-1.5" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-full bg-[#FFF0D7] text-[#D49A22]">
                <Milk className="size-4" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[#18343B]">
                Animal-wise Milk Records
              </h1>
            </div>
            <p className="text-xs text-[#738087]">
              {rangeLabel ? `Reporting Period: ${rangeLabel}` : "Individual cow morning, evening & total production"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isOwner && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0D7] px-3 py-1 text-[11px] font-semibold text-[#C77C12]">
              <ShieldCheck className="size-3.5" />
              Read-Only View
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={isLoading}
            className="h-9 rounded-xl border-[#ECE7E0] bg-white px-3 text-xs font-semibold text-[#18343B] hover:bg-[#FFF0D7]"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Period Selection & Date Controls */}
      <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-transparent font-semibold text-[#18343B] focus:outline-none"
                />
              </label>
            )}
          </div>
        </div>

        {/* Compact Summary Row: Morning Total | Evening Total | Gross Total */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="flex items-center justify-between rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-3.5 py-2.5">
            <div>
              <p className="text-[11px] font-semibold text-[#738087]">Morning Total</p>
              <p className="text-[11px] text-[#738087]">{morningAnimalsCount} animals recorded</p>
            </div>
            <p className="text-base sm:text-lg font-bold text-[#18343B] tabular-nums">
              {morningTotal.toFixed(1)} Litres
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#ECE7E0] bg-[#FAF7F2] px-3.5 py-2.5">
            <div>
              <p className="text-[11px] font-semibold text-[#738087]">Evening Total</p>
              <p className="text-[11px] text-[#738087]">{eveningAnimalsCount} animals recorded</p>
            </div>
            <p className="text-base sm:text-lg font-bold text-[#18343B] tabular-nums">
              {eveningTotal.toFixed(1)} Litres
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E99A20]/40 bg-[#FFF0D7] px-3.5 py-2.5">
            <div>
              <p className="text-[11px] font-bold text-[#C77C12]">Gross Total</p>
              <p className="text-[11px] text-[#C77C12]">{rows.length} animals total</p>
            </div>
            <p className="text-base sm:text-lg font-bold text-[#C77C12] tabular-nums">
              {grossTotal.toFixed(1)} Litres
            </p>
          </div>
        </div>
      </div>

      {/* Shared Compact Animal-wise Milk Records Table */}
      <AnimalWiseMilkTable
        rows={rows}
        isLoading={isLoading}
        error={error}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedGroup={selectedGroup}
        onGroupChange={setSelectedGroup}
        morningTotal={morningTotal}
        eveningTotal={eveningTotal}
        grossTotal={grossTotal}
        isOwner={isOwner}
        onEditCow={!isOwner ? onEditCow : undefined}
      />
    </div>
  );
}
