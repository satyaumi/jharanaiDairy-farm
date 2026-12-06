import React, { useState, useEffect, useMemo } from "react";
import {
  Wheat,
  Plus,
  Truck,
  History,
  BarChart3,
  Search,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  SlidersHorizontal,
  Loader2,
  Eye,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  FeedItem,
  StockBalance,
  StockTransaction,
  FeedStockReport,
  FeedItemDetail,
} from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import { useActionStatus, ActionInlineFeedback } from "@/components/common/ActionStatus";

interface FeedingModuleViewProps {
  onOpenQuickFeeding?: () => void;
}

type ActivePanel = "overview" | "history" | "reports" | "detail";
type ReportPeriod = "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";

function getTodayIst(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().split("T")[0] || "";
  }
}

function formatActivityLabel(type: string): { label: string; isPositive: boolean } {
  const t = (type || "").toUpperCase();
  if (t === "OPENING") return { label: "Opening Stock", isPositive: true };
  if (t === "RECEIVED" || t === "PURCHASE" || t === "SUPPLY" || t === "ADD") {
    return { label: "Stock Received", isPositive: true };
  }
  if (t === "ADJUSTMENT_IN") return { label: "Adjustment (+)", isPositive: true };
  if (t === "ADJUSTMENT_OUT") return { label: "Adjustment (-)", isPositive: false };
  if (t === "WASTE") return { label: "Waste / Spoilage", isPositive: false };
  return { label: "Feed Consumed", isPositive: false };
}

function StatusBadge({ status }: { status?: string | undefined }) {
  const s = (status || "AVAILABLE").toUpperCase();
  if (s === "OUT_OF_STOCK") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
        <XCircle className="size-3" />
        OUT OF STOCK
      </span>
    );
  }
  if (s === "LOW_STOCK") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
        <AlertTriangle className="size-3" />
        LOW STOCK
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
      <CheckCircle2 className="size-3" />
      AVAILABLE
    </span>
  );
}

export function FeedingModuleView({}: FeedingModuleViewProps) {
  const { isOwner, isWorker } = useAuth();
  const isManagement = !isOwner && !isWorker;

  const supplyAction = useActionStatus();
  const usageAction = useActionStatus();
  const thresholdAction = useActionStatus();

  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activePanel, setActivePanel] = useState<ActivePanel>("overview");

  // Modals
  const [addStockOpen, setAddStockOpen] = useState(false);
  const [recordUsageOpen, setRecordUsageOpen] = useState(false);

  // Add Feed Stock form state
  const [addFeedId, setAddFeedId] = useState("");
  const [addQty, setAddQty] = useState("");
  const [addUnit, setAddUnit] = useState("KG");
  const [addDate, setAddDate] = useState(getTodayIst);
  const [addSupplier, setAddSupplier] = useState("");
  const [addNotes, setAddNotes] = useState("");

  // Record Feed Usage form state
  const [useFeedId, setUseFeedId] = useState("");
  const [useQty, setUseQty] = useState("");
  const [useDate, setUseDate] = useState(getTodayIst);
  const [useSession, setUseSession] = useState("Morning");
  const [useNotes, setUseNotes] = useState("");

  // Stock History state
  const [historyRows, setHistoryRows] = useState<StockTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFeedFilter, setHistoryFeedFilter] = useState("");
  const [historyTypeFilter, setHistoryTypeFilter] = useState("ALL");
  const [historyFromDate, setHistoryFromDate] = useState("");
  const [historyToDate, setHistoryToDate] = useState("");

  // Feed Reports state
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>("DAILY");
  const [reportFromDate, setReportFromDate] = useState(getTodayIst);
  const [reportToDate, setReportToDate] = useState(getTodayIst);
  const [reportData, setReportData] = useState<FeedStockReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Feed-wise Detail state
  const [selectedDetailId, setSelectedDetailId] = useState<string>("");
  const [detailPeriod, setDetailPeriod] = useState<ReportPeriod>("MONTHLY");
  const [detailFromDate, setDetailFromDate] = useState(getTodayIst);
  const [detailToDate, setDetailToDate] = useState(getTodayIst);
  const [detailData, setDetailData] = useState<FeedItemDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [thresholdInput, setThresholdInput] = useState("");

  const loadOverview = async () => {
    setLoading(true);
    try {
      const [balRes, itemsRes] = await Promise.all([
        farmService.getStockBalances(),
        farmService.listFeedItems(),
      ]);
      setBalances(balRes);
      setFeedItems(itemsRes);
      const firstId = balRes[0]?.feedItemId || balRes[0]?.stockItemId || itemsRes[0]?.id || "";
      if (firstId) {
        if (!addFeedId) setAddFeedId(firstId);
        if (!useFeedId) setUseFeedId(firstId);
      }
    } catch {
      // handled gracefully with empty state
    }
    setLoading(false);
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const selectedBal = balances.find(
        (b) => b.feedItemId === historyFeedFilter || b.stockItemId === historyFeedFilter
      );
      const txs = await farmService.getStockTransactions({
        ...(selectedBal?.stockItemId ? { stockItemId: selectedBal.stockItemId } : {}),
        ...(selectedBal?.feedItemId || historyFeedFilter
          ? { feedItemId: selectedBal?.feedItemId || historyFeedFilter }
          : {}),
        ...(historyFromDate ? { fromDate: historyFromDate } : {}),
        ...(historyToDate ? { toDate: historyToDate } : {}),
        transactionType: historyTypeFilter,
      });
      setHistoryRows(txs);
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadReport = async (periodOverride?: ReportPeriod) => {
    const p = periodOverride || reportPeriod;
    setReportLoading(true);
    try {
      const res = await farmService.getFeedStockReport({
        period: p,
        ...(p === "CUSTOM" ? { fromDate: reportFromDate, toDate: reportToDate } : {}),
      });
      setReportData(res);
    } finally {
      setReportLoading(false);
    }
  };

  const loadFeedDetail = async (id: string, periodOverride?: ReportPeriod) => {
    if (!id) return;
    const p = periodOverride || detailPeriod;
    setDetailLoading(true);
    try {
      const res = await farmService.getFeedItemDetail(id, {
        period: p,
        ...(p === "CUSTOM" ? { fromDate: detailFromDate, toDate: detailToDate } : {}),
      });
      setDetailData(res);
      if (res) {
        setThresholdInput(String(res.minThreshold ?? 0));
      }
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (activePanel === "history") {
      loadHistory();
    } else if (activePanel === "reports") {
      loadReport();
    } else if (activePanel === "detail" && selectedDetailId) {
      loadFeedDetail(selectedDetailId);
    }
  }, [activePanel]);

  const totalAvailableStock = useMemo(
    () => balances.reduce((sum, b) => sum + Number(b.currentStock || 0), 0),
    [balances]
  );

  const totalUsedToday = useMemo(
    () => balances.reduce((sum, b) => sum + Number(b.usedToday || 0), 0),
    [balances]
  );

  const lowOrOutCount = useMemo(
    () =>
      balances.filter(
        (b) => b.stockStatus === "LOW_STOCK" || b.stockStatus === "OUT_OF_STOCK" || b.lowStock
      ).length,
    [balances]
  );

  const filteredBalances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return balances;
    return balances.filter((b) => {
      const text = `${b.displayName || ""} ${b.englishName || ""} ${b.localName || ""} ${b.itemName || ""}`.toLowerCase();
      return text.includes(q);
    });
  }, [balances, searchQuery]);

  const feedOptions = useMemo(() => {
    if (balances.length > 0) {
      return balances.map((b) => ({
        id: b.feedItemId || b.stockItemId || "",
        stockItemId: b.stockItemId,
        feedItemId: b.feedItemId,
        label: b.displayName || b.itemName || b.englishName,
        unit: b.unit || "KG",
        available: Number(b.currentStock || 0),
      }));
    }
    return feedItems.map((f) => ({
      id: f.id,
      stockItemId: undefined,
      feedItemId: f.id,
      label: f.displayName || `${f.localName} · ${f.englishName}`,
      unit: f.unit || "KG",
      available: 0,
    }));
  }, [balances, feedItems]);

  const selectedUseOption = feedOptions.find((o) => o.id === useFeedId);

  const handleAddStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(addQty);
    const opt = feedOptions.find((o) => o.id === addFeedId);
    if (!opt || isNaN(qty) || qty <= 0) {
      supplyAction.setError("Select a feed item and enter a quantity greater than 0.");
      return;
    }

    supplyAction.setSubmitting();
    try {
      const noteParts: string[] = [];
      if (addSupplier.trim()) noteParts.push(`Supplier: ${addSupplier.trim()}`);
      if (addNotes.trim()) noteParts.push(addNotes.trim());

      await farmService.recordStockTransaction({
        ...(opt.stockItemId ? { stockItemId: opt.stockItemId } : {}),
        feedItemId: opt.feedItemId,
        itemName: opt.label,
        transactionType: "RECEIVED",
        quantity: qty,
        unit: addUnit || opt.unit || "KG",
        transactionDate: addDate || getTodayIst(),
        notes: noteParts.join(" · ") || "Feed stock received",
        referenceType: "SUPPLY",
      });

      supplyAction.setSuccess(`Added ${qty} ${addUnit || opt.unit} to ${opt.label}.`);
      await loadOverview();
      if (activePanel === "history") await loadHistory();
      if (activePanel === "reports") await loadReport();
      setTimeout(() => {
        setAddQty("");
        setAddSupplier("");
        setAddNotes("");
        setAddStockOpen(false);
        supplyAction.setIdle();
      }, 650);
    } catch (err: any) {
      supplyAction.setError(err.message || "Failed to add feed stock.");
    }
  };

  const handleRecordUsageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(useQty);
    const opt = feedOptions.find((o) => o.id === useFeedId);
    if (!opt || isNaN(qty) || qty <= 0) {
      usageAction.setError("Select a feed item and enter a quantity greater than 0.");
      return;
    }
    if (qty > opt.available) {
      usageAction.setError(
        `Insufficient stock for ${opt.label}. Available: ${opt.available} ${opt.unit}, requested: ${qty} ${opt.unit}.`
      );
      return;
    }

    usageAction.setSubmitting();
    try {
      const noteParts: string[] = [];
      if (useSession) noteParts.push(`Session: ${useSession}`);
      if (useNotes.trim()) noteParts.push(useNotes.trim());

      await farmService.recordStockTransaction({
        ...(opt.stockItemId ? { stockItemId: opt.stockItemId } : {}),
        feedItemId: opt.feedItemId,
        itemName: opt.label,
        transactionType: "CONSUMPTION",
        quantity: qty,
        unit: opt.unit || "KG",
        transactionDate: useDate || getTodayIst(),
        notes: noteParts.join(" · ") || "Feed consumption",
        referenceType: "FEEDING",
      });

      usageAction.setSuccess(`Recorded ${qty} ${opt.unit} usage for ${opt.label}.`);
      await loadOverview();
      if (activePanel === "history") await loadHistory();
      if (activePanel === "reports") await loadReport();
      setTimeout(() => {
        setUseQty("");
        setUseNotes("");
        setRecordUsageOpen(false);
        usageAction.setIdle();
      }, 650);
    } catch (err: any) {
      usageAction.setError(err.message || "Failed to record feed usage.");
    }
  };

  const handleSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailData) return;
    const val = parseFloat(thresholdInput);
    if (isNaN(val) || val < 0) {
      thresholdAction.setError("Enter a valid non-negative minimum stock level.");
      return;
    }
    const targetId = detailData.stockItemId || detailData.feedItemId;
    if (!targetId) return;

    thresholdAction.setSubmitting();
    try {
      await farmService.updateStockMinThreshold(targetId, val);
      thresholdAction.setSuccess("Minimum stock threshold updated.");
      await Promise.all([loadOverview(), loadFeedDetail(targetId)]);
    } catch (err: any) {
      thresholdAction.setError(err.message || "Failed to update threshold.");
    }
  };

  const openFeedDetail = (b: StockBalance) => {
    const id = b.stockItemId || b.feedItemId;
    if (!id) return;
    setSelectedDetailId(id);
    thresholdAction.setIdle();
    setActivePanel("detail");
    loadFeedDetail(id, detailPeriod);
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-amber-500/15 text-[#C77C12]">
              <Wheat className="size-5" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-foreground">
                Feed & Rations · ଖାଦ୍ୟ ଓ ରାସନ୍
              </h1>
              <p className="text-xs text-muted-foreground">
                Available stock, daily consumption, ledger history & reports
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-[#FFF7EF] px-3 py-1 text-xs font-bold text-[#C77C12]">
              <Eye className="size-3.5" />
              Owner View · Read-Only
            </span>
          )}

          {isManagement && (
            <Button
              onClick={() => {
                supplyAction.setIdle();
                setAddStockOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] px-3.5 text-xs font-bold text-white shadow-sm"
            >
              <Truck className="size-3.5" />
              Add Feed Stock
            </Button>
          )}

          {!isOwner && (
            <Button
              onClick={() => {
                usageAction.setIdle();
                setRecordUsageOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 px-3.5 text-xs font-bold text-white shadow-sm"
            >
              <Plus className="size-3.5" />
              Record Feed Usage
            </Button>
          )}
        </div>
      </div>

      {/* Two Prominent Summary Figures */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="farm-glass rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Available Stock
            </p>
            <p className="mt-1 text-3xl font-black text-[#C77C12]">
              {totalAvailableStock.toLocaleString(undefined, { maximumFractionDigits: 1 })} KG
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Total current balance across {balances.length} feed items
            </p>
          </div>
          {lowOrOutCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-700">
              <AlertTriangle className="size-3.5" />
              {lowOrOutCount} Low / Out
            </span>
          )}
        </div>

        <div className="farm-glass rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Used Today
            </p>
            <p className="mt-1 text-3xl font-black text-foreground">
              {totalUsedToday.toLocaleString(undefined, { maximumFractionDigits: 1 })} KG
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Confirmed feed consumption today (IST)
            </p>
          </div>
        </div>
      </div>

      {/* STOCK ACTIVITIES */}
      <div className="farm-glass rounded-2xl p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <h2 className="text-xs font-black uppercase tracking-wider text-muted-foreground">
            Stock Activities
          </h2>
          {activePanel !== "overview" && (
            <button
              type="button"
              onClick={() => setActivePanel("overview")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#C77C12] hover:underline"
            >
              <ArrowLeft className="size-3.5" />
              Back to Feed Stock Overview
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {isManagement && (
            <button
              type="button"
              onClick={() => {
                supplyAction.setIdle();
                setAddStockOpen(true);
              }}
              className="flex items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-3 py-2.5 text-left text-xs font-bold text-foreground hover:border-[#E99A20] hover:bg-[#FFF7EF] transition-colors"
            >
              <Truck className="size-4 text-[#E99A20] shrink-0" />
              <span>Add Feed Stock</span>
            </button>
          )}

          {!isOwner && (
            <button
              type="button"
              onClick={() => {
                usageAction.setIdle();
                setRecordUsageOpen(true);
              }}
              className="flex items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-3 py-2.5 text-left text-xs font-bold text-foreground hover:border-amber-600 hover:bg-[#FFF7EF] transition-colors"
            >
              <Plus className="size-4 text-amber-700 shrink-0" />
              <span>Record Feed Usage</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "history" ? "overview" : "history")}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
              activePanel === "history"
                ? "border-[#E99A20] bg-[#FFF7EF] text-[#C77C12]"
                : "border-border/70 bg-card/80 text-foreground hover:border-[#E99A20] hover:bg-[#FFF7EF]"
            }`}
          >
            <History className="size-4 text-[#C77C12] shrink-0" />
            <span>View Stock History</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel(activePanel === "reports" ? "overview" : "reports")}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
              activePanel === "reports"
                ? "border-[#E99A20] bg-[#FFF7EF] text-[#C77C12]"
                : "border-border/70 bg-card/80 text-foreground hover:border-[#E99A20] hover:bg-[#FFF7EF]"
            }`}
          >
            <BarChart3 className="size-4 text-[#C77C12] shrink-0" />
            <span>Feed Reports</span>
          </button>
        </div>
      </div>

      {/* PANEL 1: FEED STOCK OVERVIEW */}
      {activePanel === "overview" && (
        <div className="farm-glass rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              <h2 className="text-base font-black text-foreground">
                Feed Stock Overview
              </h2>
              <p className="text-xs text-muted-foreground">
                Click any feed item to view opening/received/consumed breakdown & ledger
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search feed name..."
                className="w-full rounded-xl border border-border bg-background/80 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#E99A20]"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10 text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              Loading feed inventory...
            </div>
          ) : filteredBalances.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No feed items match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/70 text-[11px] font-bold uppercase text-muted-foreground">
                    <th className="py-2.5 pr-3">Feed Name</th>
                    <th className="py-2.5 px-3 text-right">Available Stock</th>
                    <th className="py-2.5 px-3 text-right hidden sm:table-cell">Used Today</th>
                    <th className="py-2.5 pl-3 text-right">Stock Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 text-xs">
                  {filteredBalances.map((b) => {
                    const key = b.stockItemId || b.feedItemId || b.itemName;
                    return (
                      <tr
                        key={key}
                        onClick={() => openFeedDetail(b)}
                        className="cursor-pointer hover:bg-[#FFF7EF]/70 transition-colors"
                      >
                        <td className="py-3 pr-3">
                          <p className="font-bold text-foreground">
                            {b.displayName || b.itemName || b.englishName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {b.englishName} · Min: {Number(b.minThreshold ?? 0)} {b.unit}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-black text-foreground whitespace-nowrap">
                          {Number(b.currentStock || 0).toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}{" "}
                          {b.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                          {Number(b.usedToday || 0).toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}{" "}
                          {b.unit}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <StatusBadge status={b.stockStatus} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PANEL 2: VIEW STOCK HISTORY */}
      {activePanel === "history" && (
        <div className="farm-glass rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-foreground">Stock History</h2>
              <p className="text-xs text-muted-foreground">
                Chronological ledger with remaining stock balance after each movement
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <select
              value={historyFeedFilter}
              onChange={(e) => setHistoryFeedFilter(e.target.value)}
              className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
            >
              <option value="">All Feed Items</option>
              {feedOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              value={historyTypeFilter}
              onChange={(e) => setHistoryTypeFilter(e.target.value)}
              className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Activities</option>
              <option value="RECEIVED">Stock Received</option>
              <option value="CONSUMPTION">Feed Consumed</option>
              <option value="ADJUSTMENT">Adjustments</option>
            </select>

            <input
              type="date"
              value={historyFromDate}
              onChange={(e) => setHistoryFromDate(e.target.value)}
              className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
              aria-label="Start Date"
            />
            <input
              type="date"
              value={historyToDate}
              onChange={(e) => setHistoryToDate(e.target.value)}
              className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
              aria-label="End Date"
            />
            <Button
              type="button"
              onClick={loadHistory}
              className="h-8 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-xs font-bold text-white"
            >
              Apply Filter
            </Button>
          </div>

          {historyLoading ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              Loading stock history...
            </div>
          ) : historyRows.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No stock transactions found for the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/70 text-[11px] font-bold uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 px-3">Feed Name</th>
                    <th className="py-2 px-3">Activity</th>
                    <th className="py-2 px-3 text-right">Quantity</th>
                    <th className="py-2 pl-3 text-right">Remaining Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 text-xs">
                  {historyRows.map((tx) => {
                    const act = formatActivityLabel(tx.transactionType);
                    return (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-muted-foreground font-medium">
                          {tx.transactionDate}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-foreground">
                            {tx.itemName || tx.feedItemName}
                          </p>
                          {tx.notes && (
                            <p className="text-[11px] text-muted-foreground">{tx.notes}</p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              act.isPositive
                                ? "bg-emerald-500/15 text-emerald-700"
                                : "bg-amber-500/15 text-amber-800"
                            }`}
                          >
                            {act.label}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${
                            act.isPositive ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {act.isPositive ? "+" : "-"}
                          {Number(tx.quantity || 0)} {tx.unit}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-black text-foreground whitespace-nowrap">
                          {tx.remainingStock != null
                            ? `${Number(tx.remainingStock)} ${tx.unit}`
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PANEL 3: FEED REPORTS */}
      {activePanel === "reports" && (
        <div className="farm-glass rounded-2xl p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-foreground">Feed Reports</h2>
              <p className="text-xs text-muted-foreground">
                Opening + Received − Consumed + Adjustments = Closing Stock
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["DAILY", "WEEKLY", "MONTHLY", "CUSTOM"] as ReportPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setReportPeriod(p);
                    if (p !== "CUSTOM") loadReport(p);
                  }}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                    reportPeriod === p
                      ? "bg-[#E99A20] text-white"
                      : "bg-background border border-border text-foreground hover:bg-[#FFF7EF]"
                  }`}
                >
                  {p === "DAILY"
                    ? "Daily"
                    : p === "WEEKLY"
                    ? "Weekly"
                    : p === "MONTHLY"
                    ? "Monthly"
                    : "Custom Date"}
                </button>
              ))}
            </div>
          </div>

          {reportPeriod === "CUSTOM" && (
            <div className="flex flex-wrap items-end gap-2 rounded-xl bg-background/60 p-3 border border-border/60">
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={reportFromDate}
                  onChange={(e) => setReportFromDate(e.target.value)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={reportToDate}
                  onChange={(e) => setReportToDate(e.target.value)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
              <Button
                type="button"
                onClick={() => loadReport("CUSTOM")}
                className="h-8 rounded-lg bg-[#E99A20] hover:bg-[#C77C12] text-xs font-bold text-white"
              >
                Apply Filter
              </Button>
            </div>
          )}

          {reportLoading ? (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              Generating feed report...
            </div>
          ) : !reportData ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No report data available.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">Opening Stock</p>
                  <p className="text-lg font-black text-foreground">
                    {Number(reportData.totalOpeningStock || 0).toLocaleString()} KG
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">Total Received</p>
                  <p className="text-lg font-black text-emerald-700">
                    +{Number(reportData.totalReceived || 0).toLocaleString()} KG
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">Total Consumed</p>
                  <p className="text-lg font-black text-rose-700">
                    -{Number(reportData.totalConsumed || 0).toLocaleString()} KG
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Closing Stock ({reportData.toDate})
                  </p>
                  <p className="text-lg font-black text-[#C77C12]">
                    {Number(reportData.totalClosingStock || 0).toLocaleString()} KG
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border/70 text-[11px] font-bold uppercase text-muted-foreground">
                      <th className="py-2 pr-3">Feed Name</th>
                      <th className="py-2 px-2 text-right">Opening</th>
                      <th className="py-2 px-2 text-right">Received</th>
                      <th className="py-2 px-2 text-right">Consumed</th>
                      <th className="py-2 px-2 text-right">Closing</th>
                      <th className="py-2 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50 text-xs">
                    {reportData.items.map((row, idx) => (
                      <tr key={row.stockItemId || row.feedItemId || idx}>
                        <td className="py-2.5 pr-3 font-bold text-foreground">{row.itemName}</td>
                        <td className="py-2.5 px-2 text-right">{Number(row.openingStock)} {row.unit}</td>
                        <td className="py-2.5 px-2 text-right text-emerald-700 font-semibold">
                          +{Number(row.stockReceived)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-rose-700 font-semibold">
                          -{Number(row.stockConsumed)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-black text-foreground">
                          {Number(row.closingStock)} {row.unit}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <StatusBadge status={row.stockStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* PANEL 4: FEED-WISE DETAIL VIEW */}
      {activePanel === "detail" && (
        <div className="farm-glass rounded-2xl p-4 space-y-4">
          {detailLoading || !detailData ? (
            <div className="flex items-center justify-center py-10 text-xs text-muted-foreground gap-2">
              <Loader2 className="size-4 animate-spin" />
              Loading feed item details...
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/60 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-black text-foreground">{detailData.itemName}</h2>
                    <StatusBadge status={detailData.stockStatus} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {detailData.englishName} · Minimum Stock Level: {Number(detailData.minThreshold)}{" "}
                    {detailData.unit}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(["DAILY", "WEEKLY", "MONTHLY", "CUSTOM"] as ReportPeriod[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setDetailPeriod(p);
                        if (p !== "CUSTOM") loadFeedDetail(selectedDetailId, p);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                        detailPeriod === p
                          ? "bg-[#E99A20] text-white"
                          : "bg-background border border-border text-foreground"
                      }`}
                    >
                      {p === "DAILY"
                        ? "Daily"
                        : p === "WEEKLY"
                        ? "Weekly"
                        : p === "MONTHLY"
                        ? "Monthly"
                        : "Custom"}
                    </button>
                  ))}
                </div>
              </div>

              {detailPeriod === "CUSTOM" && (
                <div className="flex flex-wrap items-end gap-2 rounded-xl bg-background/60 p-3 border border-border/60">
                  <input
                    type="date"
                    value={detailFromDate}
                    onChange={(e) => setDetailFromDate(e.target.value)}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="date"
                    value={detailToDate}
                    onChange={(e) => setDetailToDate(e.target.value)}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  />
                  <Button
                    type="button"
                    onClick={() => loadFeedDetail(selectedDetailId, "CUSTOM")}
                    className="h-8 rounded-lg bg-[#E99A20] hover:bg-[#C77C12] text-xs font-bold text-white"
                  >
                    Apply Filter
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="rounded-xl border border-border/60 bg-background/70 p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">Opening Stock</p>
                  <p className="text-base font-black">{Number(detailData.openingStock)} {detailData.unit}</p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">Total Received</p>
                  <p className="text-base font-black text-emerald-700">
                    +{Number(detailData.totalReceived)} {detailData.unit}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">Total Consumed</p>
                  <p className="text-base font-black text-rose-700">
                    -{Number(detailData.totalConsumed)} {detailData.unit}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">Current Available</p>
                  <p className="text-base font-black text-[#C77C12]">
                    {Number(detailData.currentAvailableStock)} {detailData.unit}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-background/70 p-2.5">
                  <p className="text-[11px] font-bold text-muted-foreground">Min Stock Level</p>
                  <p className="text-base font-black">{Number(detailData.minThreshold)} {detailData.unit}</p>
                </div>
              </div>

              {/* Management-only Low Stock Threshold Config */}
              {isManagement && (
                <form
                  onSubmit={handleSaveThreshold}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background/70 p-3"
                >
                  <SlidersHorizontal className="size-4 text-[#C77C12]" />
                  <span className="text-xs font-bold text-foreground">
                    Configure Minimum Stock Level ({detailData.unit}):
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={thresholdInput}
                    onChange={(e) => setThresholdInput(e.target.value)}
                    className="w-28 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-bold"
                  />
                  <Button
                    type="submit"
                    disabled={thresholdAction.status === "submitting"}
                    className="h-7 rounded-lg bg-[#E99A20] hover:bg-[#C77C12] px-3 text-xs font-bold text-white"
                  >
                    Save Level
                  </Button>
                  <ActionInlineFeedback status={thresholdAction.status} message={thresholdAction.message || ""} />
                </form>
              )}

              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">
                  Date-wise Transactions ({detailData.fromDate} to {detailData.toDate})
                </h3>
                {detailData.transactions.length === 0 ? (
                  <p className="py-4 text-xs text-muted-foreground">
                    No transactions recorded in this period.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border/70 text-[11px] font-bold uppercase text-muted-foreground">
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 px-3">Activity</th>
                          <th className="py-2 px-3 text-right">Quantity</th>
                          <th className="py-2 pl-3 text-right">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50 text-xs">
                        {detailData.transactions.map((tx) => {
                          const act = formatActivityLabel(tx.transactionType);
                          return (
                            <tr key={tx.id}>
                              <td className="py-2 pr-3 text-muted-foreground">{tx.transactionDate}</td>
                              <td className="py-2 px-3">
                                <span className="font-bold text-foreground">{act.label}</span>
                                {tx.notes && (
                                  <span className="block text-[11px] text-muted-foreground">
                                    {tx.notes}
                                  </span>
                                )}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-bold ${
                                  act.isPositive ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                {act.isPositive ? "+" : "-"}
                                {Number(tx.quantity)} {tx.unit}
                              </td>
                              <td className="py-2 pl-3 text-right font-black text-foreground">
                                {tx.remainingStock != null
                                  ? `${Number(tx.remainingStock)} ${tx.unit}`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* MODAL 1: ADD FEED STOCK (Management only) */}
      {addStockOpen && isManagement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-foreground">Add Feed Stock</h3>
              <button
                type="button"
                onClick={() => setAddStockOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleAddStockSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1">Feed Name</label>
                <select
                  value={addFeedId}
                  onChange={(e) => {
                    setAddFeedId(e.target.value);
                    const found = feedOptions.find((o) => o.id === e.target.value);
                    if (found) setAddUnit(found.unit || "KG");
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  required
                >
                  {feedOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">
                    Quantity Received
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={addQty}
                    onChange={(e) => setAddQty(e.target.value)}
                    placeholder="e.g. 300"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">Unit</label>
                  <select
                    value={addUnit}
                    onChange={(e) => setAddUnit(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="KG">KG</option>
                    <option value="LITRE">LITRE</option>
                    <option value="BAG">BAG</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">
                    Date Received
                  </label>
                  <input
                    type="date"
                    value={addDate}
                    onChange={(e) => setAddDate(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">
                    Supplier (Optional)
                  </label>
                  <input
                    type="text"
                    value={addSupplier}
                    onChange={(e) => setAddSupplier(e.target.value)}
                    placeholder="Supplier name"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={addNotes}
                  onChange={(e) => setAddNotes(e.target.value)}
                  placeholder="Invoice / batch notes"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </div>

              <ActionInlineFeedback status={supplyAction.status} message={supplyAction.message || ""} />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddStockOpen(false)}
                  className="h-9 rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={supplyAction.isSubmitting}
                  className="h-9 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] px-4 text-xs font-bold text-white"
                >
                  {supplyAction.isSubmitting ? "Saving..." : "Save Stock Receipt"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: RECORD FEED USAGE (Management + Worker) */}
      {recordUsageOpen && !isOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card border border-border p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-foreground">Record Feed Usage</h3>
              <button
                type="button"
                onClick={() => setRecordUsageOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleRecordUsageSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1">Feed Name</label>
                <select
                  value={useFeedId}
                  onChange={(e) => setUseFeedId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  required
                >
                  {feedOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label} (Available: {o.available} {o.unit})
                    </option>
                  ))}
                </select>
                {selectedUseOption && (
                  <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                    Available Stock: {selectedUseOption.available} {selectedUseOption.unit}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">
                    Quantity Used ({selectedUseOption?.unit || "KG"})
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={useQty}
                    onChange={(e) => setUseQty(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">Date</label>
                  <input
                    type="date"
                    value={useDate}
                    onChange={(e) => setUseDate(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Feeding Session (Optional)
                </label>
                <select
                  value={useSession}
                  onChange={(e) => setUseSession(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="Morning">Morning</option>
                  <option value="Afternoon">Afternoon</option>
                  <option value="Evening">Evening</option>
                  <option value="All Day">All Day</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={useNotes}
                  onChange={(e) => setUseNotes(e.target.value)}
                  placeholder="Group / shed notes"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </div>

              <ActionInlineFeedback status={usageAction.status} message={usageAction.message || ""} />

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRecordUsageOpen(false)}
                  className="h-9 rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={usageAction.isSubmitting}
                  className="h-9 rounded-xl bg-amber-700 hover:bg-amber-800 px-4 text-xs font-bold text-white"
                >
                  {usageAction.isSubmitting ? "Saving..." : "Save Feed Usage"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
