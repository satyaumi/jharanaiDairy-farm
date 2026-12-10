import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Award,
  CalendarClock,
  CheckCircle2,
  Edit3,
  History,
  Loader2,
  Search,
  Settings2,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  Animal,
  GroupReviewOverview,
  MilkGroupConfig,
  MilkGroupHistoryItem,
} from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import { notify } from "@/lib/notify";
import { formatDateDisplay } from "@/lib/age-calculator";

interface MilkGroupManagementViewProps {
  animals: Animal[];
  onSelectAnimal: (animal: Animal) => void;
  onDataUpdated?: () => void;
}

export function MilkGroupManagementView({
  animals,
  onSelectAnimal,
  onDataUpdated,
}: MilkGroupManagementViewProps) {
  const { isOwner, isManager, isAdmin } = useAuth();
  const isManagement = (isManager || isAdmin) && !isOwner;

  const [subTab, setSubTab] = useState<"groups" | "assign" | "reviews" | "history">("groups");
  const [groups, setGroups] = useState<MilkGroupConfig[]>([]);
  const [history, setHistory] = useState<MilkGroupHistoryItem[]>([]);
  const [reviews, setReviews] = useState<GroupReviewOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Group threshold edit modal
  const [editingGroup, setEditingGroup] = useState<MilkGroupConfig | null>(null);
  const [editName, setEditName] = useState("");
  const [editMin, setEditMin] = useState("");
  const [editMax, setEditMax] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editActive, setEditActive] = useState(true);

  // Manual group assignment state
  const [cowSearch, setCowSearch] = useState("");
  const [selectedCowId, setSelectedCowId] = useState("");
  const [newGroupCode, setNewGroupCode] = useState("B");
  const [assignReason, setAssignReason] = useState("");
  const [confirmAssignOpen, setConfirmAssignOpen] = useState(false);

  // Review interval & review filter
  const [reviewFilter, setReviewFilter] = useState("ALL");
  const [intervalInput, setIntervalInput] = useState("15");
  const [reviewingCowId, setReviewingCowId] = useState<string | null>(null);
  const [reviewNewGroup, setReviewNewGroup] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, hRes, rRes] = await Promise.all([
        farmService.getMilkGroups(),
        farmService.getMilkGroupHistory(),
        farmService.getGroupReviews(reviewFilter),
      ]);
      setGroups(gRes);
      setHistory(hRes);
      setReviews(rRes);
      if (rRes?.intervalDays) setIntervalInput(String(rRes.intervalDays));
    } finally {
      setLoading(false);
    }
  }, [reviewFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const matchedCows = useMemo(() => {
    const q = cowSearch.trim().toLowerCase();
    return animals
      .filter((a) => a.active !== false && a.type !== "Calf")
      .filter((a) => !q || (a.tag || "").toLowerCase().includes(q) || (a.breed || "").toLowerCase().includes(q));
  }, [animals, cowSearch]);

  const selectedCow = useMemo(
    () => animals.find((a) => a.id === selectedCowId) || matchedCows[0] || null,
    [animals, selectedCowId, matchedCows]
  );

  const openEditGroup = (g: MilkGroupConfig) => {
    setEditingGroup(g);
    setEditName(g.name);
    setEditMin(g.minMilkLitres !== undefined && g.minMilkLitres !== null ? String(g.minMilkLitres) : "0");
    setEditMax(g.maxMilkLitres !== undefined && g.maxMilkLitres !== null ? String(g.maxMilkLitres) : "");
    setEditDesc(g.description || "");
    setEditActive(g.active);
  };

  const handleSaveGroupConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;
    setSaving(true);
    try {
      await farmService.updateMilkGroup(editingGroup.id, {
        name: editName,
        description: editDesc,
        minMilkLitres: editMin ? parseFloat(editMin) : 0,
        maxMilkLitres: editMax.trim() ? parseFloat(editMax) : null,
        active: editActive,
      });
      notify.success("Milk Group Updated", {
        description: `${editName} configuration saved to PostgreSQL.`,
      });
      setEditingGroup(null);
      await loadAll();
    } catch (err: any) {
      notify.error("Configuration Error", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmManualAssign = async () => {
    if (!selectedCow || !assignReason.trim()) {
      notify.error("Reason Required", { description: "Please enter the reason for changing the group." });
      return;
    }
    setSaving(true);
    try {
      await farmService.assignAnimalMilkGroup(selectedCow.id, {
        newGroupCode,
        reason: assignReason.trim(),
      });
      notify.success("Group Assigned Manually", {
        description: `Cow #${selectedCow.tag} is now in Group ${newGroupCode}. Previous history preserved.`,
      });
      setConfirmAssignOpen(false);
      setAssignReason("");
      await loadAll();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Assignment Failed", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInterval = async (days: number) => {
    setSaving(true);
    try {
      await farmService.updateReviewSettings(days);
      setIntervalInput(String(days));
      notify.success("Review Interval Saved", { description: `Periodic group review set to every ${days} days.` });
      await loadAll();
    } catch (err: any) {
      notify.error("Failed to update interval", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteReview = async (animalId: string, currentGroup?: string) => {
    setSaving(true);
    try {
      await farmService.completeGroupReview(animalId, {
        ...(reviewNewGroup && reviewNewGroup !== currentGroup ? { newGroupCode: reviewNewGroup } : {}),
        ...(reviewNotes.trim() ? { reviewNotes: reviewNotes.trim(), reason: reviewNotes.trim() } : {}),
      });
      notify.success("Group Review Completed", {
        description: "Next review date scheduled based on configured farm interval.",
      });
      setReviewingCowId(null);
      setReviewNewGroup("");
      setReviewNotes("");
      await loadAll();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Review Failed", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Sub-Navigation */}
      <div className="farm-glass rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
            <Award className="size-5 text-[#E99A20]" />
            Milk Performance Group Management (A–F)
          </h2>
          <p className="text-xs text-muted-foreground">
            Manual classification only — milk yield never automatically reassigns a cow&apos;s group.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "groups", label: "A–F Groups", icon: SlidersHorizontal },
            ...(!isOwner ? [{ id: "assign", label: "Assign / Move Cow", icon: Edit3 }] : []),
            { id: "reviews", label: `Group Reviews (${(reviews?.dueCount || 0) + (reviews?.overdueCount || 0)})`, icon: CalendarClock },
            { id: "history", label: "Change History", icon: History },
          ].map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              variant={subTab === t.id ? "default" : "outline"}
              onClick={() => setSubTab(t.id as any)}
              className={`h-9 rounded-xl text-xs font-bold gap-1.5 ${
                subTab === t.id ? "bg-[#E99A20] hover:bg-[#C77C12] text-white" : ""
              }`}
            >
              <t.icon className="size-3.5" />
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-[#E99A20]" />
          Loading manual milk groups & reviews...
        </div>
      ) : (
        <>
          {/* 1. A-F GROUPS CONFIGURATION & COUNTS */}
          {subTab === "groups" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {groups.map((g) => (
                  <div
                    key={g.id}
                    className={`rounded-2xl border p-4 bg-white space-y-2 ${
                      g.active ? "border-[#ECE7E0]" : "border-slate-200 opacity-60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#C77C12]">
                          Group {g.code}
                        </span>
                        <h3 className="mt-1 text-sm font-extrabold text-foreground">{g.name}</h3>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-black text-foreground">{g.animalCount}</p>
                        <p className="text-[10px] text-muted-foreground">Assigned cows</p>
                      </div>
                    </div>

                    <p className="text-xs font-bold text-[#18343B]">
                      Suggested Threshold:{" "}
                      {g.maxMilkLitres !== undefined && g.maxMilkLitres !== null
                        ? `${g.minMilkLitres ?? 0} – ${g.maxMilkLitres} L/day`
                        : `${g.minMilkLitres ?? 0}+ L/day`}
                    </p>
                    {g.description && (
                      <p className="text-[11px] text-muted-foreground">{g.description}</p>
                    )}

                    {isManagement && (
                      <div className="pt-1 flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditGroup(g)}
                          className="h-8 rounded-xl text-xs font-bold gap-1"
                        >
                          <Settings2 className="size-3" />
                          Configure
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {editingGroup && isManagement && (
                <form
                  onSubmit={handleSaveGroupConfig}
                  className="rounded-2xl border border-[#E99A20]/40 bg-[#FFF7EF]/80 p-4 space-y-3"
                >
                  <h4 className="text-xs font-extrabold uppercase text-[#C77C12]">
                    Configure Group {editingGroup.code}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <Label className="text-[11px] font-bold">Group Name</Label>
                      <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" required />
                    </div>
                    <div>
                      <Label className="text-[11px] font-bold">Min Milk (L/day)</Label>
                      <Input type="number" step="0.1" value={editMin} onChange={(e) => setEditMin(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" required />
                    </div>
                    <div>
                      <Label className="text-[11px] font-bold">Max Milk (blank = no upper limit)</Label>
                      <Input type="number" step="0.1" value={editMax} onChange={(e) => setEditMax(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" />
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer pb-2">
                        <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />
                        Active Group
                      </label>
                    </div>
                    <div className="sm:col-span-4">
                      <Label className="text-[11px] font-bold">Description</Label>
                      <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditingGroup(null)} className="rounded-xl text-xs">
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving} size="sm" className="rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold">
                      {saving ? "Saving..." : "Save Configuration"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* 2. MANUAL GROUP ASSIGNMENT */}
          {subTab === "assign" && !isOwner && (
            <div className="farm-glass rounded-2xl p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-bold">Search by Cow Number</Label>
                  <div className="relative mt-1">
                    <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Type Cow # (e.g. C-10, J-68)..."
                      value={cowSearch}
                      onChange={(e) => setCowSearch(e.target.value)}
                      className="pl-9 h-10 rounded-xl bg-white text-xs"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-bold">Select Cow</Label>
                  <select
                    value={selectedCow?.id || ""}
                    onChange={(e) => setSelectedCowId(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-input bg-white px-3 text-xs font-semibold"
                  >
                    {matchedCows.slice(0, 100).map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.tag} ({c.breed}) — Current: {c.assignedMilkGroupCode ? `Group ${c.assignedMilkGroupCode}` : "Unassigned"} · Yield: {c.yield || 0} L
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedCow && (
                <div className="rounded-2xl border border-[#ECE7E0] bg-white p-4 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Cow Number</p>
                      <p className="font-extrabold text-foreground">#{selectedCow.tag}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Current Group</p>
                      <p className="font-extrabold text-[#C77C12]">
                        {selectedCow.assignedMilkGroupCode ? `Group ${selectedCow.assignedMilkGroupCode}` : "Unassigned"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Previous Group</p>
                      <p className="font-bold text-foreground">
                        {selectedCow.previousMilkGroupCode ? `Group ${selectedCow.previousMilkGroupCode}` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Recent Production</p>
                      <p className="font-bold text-foreground">{selectedCow.yield || 0} L/day</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/50">
                    <div>
                      <Label className="text-[11px] font-bold">New Milk Group *</Label>
                      <select
                        value={newGroupCode}
                        onChange={(e) => setNewGroupCode(e.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-input bg-white px-3 text-xs font-bold"
                      >
                        {groups.filter((g) => g.active).map((g) => (
                          <option key={g.id} value={g.code}>
                            Group {g.code} ({g.minMilkLitres ?? 0}{g.maxMilkLitres != null ? `–${g.maxMilkLitres}` : "+"} L/d)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-[11px] font-bold">Reason for Group Assignment / Change *</Label>
                      <Input
                        placeholder="e.g. Production reduced following pregnancy and requires reassessment"
                        value={assignReason}
                        onChange={(e) => setAssignReason(e.target.value)}
                        className="mt-1 h-10 rounded-xl bg-white text-xs"
                      />
                    </div>
                  </div>

                  {!confirmAssignOpen ? (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={() => {
                          if (!assignReason.trim()) {
                            notify.error("Reason required", { description: "Please enter a reason before confirming." });
                            return;
                          }
                          setConfirmAssignOpen(true);
                        }}
                        className="h-10 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold"
                      >
                        Review & Confirm Group Change
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-amber-900">
                        Confirm moving Cow #{selectedCow.tag} from{" "}
                        {selectedCow.assignedMilkGroupCode ? `Group ${selectedCow.assignedMilkGroupCode}` : "Unassigned"} to{" "}
                        <strong>Group {newGroupCode}</strong>?
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setConfirmAssignOpen(false)} className="rounded-xl text-xs">
                          Cancel
                        </Button>
                        <Button size="sm" disabled={saving} onClick={handleConfirmManualAssign} className="rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold">
                          {saving ? "Saving..." : "Confirm & Save"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. PERIODIC GROUP REVIEWS */}
          {subTab === "reviews" && (
            <div className="space-y-4">
              {/* Review Interval Config & Summary */}
              <div className="farm-glass rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2 text-xs">
                  {[
                    { id: "ALL", label: "All" },
                    { id: "DUE_FOR_REVIEW", label: `Due (${reviews?.dueCount || 0})` },
                    { id: "REVIEW_OVERDUE", label: `Overdue (${reviews?.overdueCount || 0})` },
                    { id: "REVIEW_SCHEDULED", label: `Scheduled (${reviews?.scheduledCount || 0})` },
                    { id: "REVIEW_COMPLETED", label: `Completed (${reviews?.completedCount || 0})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setReviewFilter(f.id)}
                      className={`rounded-xl px-3 py-1.5 font-bold border ${
                        reviewFilter === f.id
                          ? "bg-[#E99A20] text-white border-[#E99A20]"
                          : "bg-white text-foreground border-[#ECE7E0]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {isManagement && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-muted-foreground">Interval:</span>
                    {[7, 10, 15, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveInterval(d)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                          reviews?.intervalDays === d
                            ? "bg-[#18343B] text-white border-[#18343B]"
                            : "bg-white text-foreground border-[#ECE7E0]"
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                    <Input
                      type="number"
                      min="1"
                      max="365"
                      value={intervalInput}
                      onChange={(e) => setIntervalInput(e.target.value)}
                      className="w-16 h-8 rounded-lg bg-white text-xs text-center"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => handleSaveInterval(parseInt(intervalInput || "15", 10))}
                      className="h-8 rounded-lg text-[11px] font-bold"
                    >
                      Set Custom
                    </Button>
                  </div>
                )}
              </div>

              <div className="farm-glass rounded-2xl border border-border/70 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/70 bg-[#FFF7EF]/80 text-[10px] font-extrabold uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Cow #</th>
                        <th className="px-4 py-3">Current Group (Suggested)</th>
                        <th className="px-4 py-3">Latest Milk</th>
                        <th className="px-4 py-3">Health / Pregnancy</th>
                        <th className="px-4 py-3">Last / Next Review</th>
                        <th className="px-4 py-3">Status</th>
                        {!isOwner && <th className="px-4 py-3 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50 bg-white/80">
                      {(reviews?.animals || []).map((r) => (
                        <React.Fragment key={r.animalId}>
                          <tr className="hover:bg-[#FFF7EF]/60">
                            <td className="px-4 py-3 font-extrabold">#{r.cowNumber}</td>
                            <td className="px-4 py-3">
                              <span className="font-bold">{r.currentGroup ? `Group ${r.currentGroup}` : "Unassigned"}</span>
                              {r.suggestedGroup && r.suggestedGroup !== r.currentGroup && (
                                <span className="ml-1.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Suggested: {r.suggestedGroup}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-bold">{r.latestMilkProduction ?? 0} L/d</td>
                            <td className="px-4 py-3 text-[11px] text-muted-foreground">
                              {r.healthCondition} · {r.pregnancyStage.replace(/_/g, " ")}
                            </td>
                            <td className="px-4 py-3 text-[11px]">
                              <div>Last: {r.lastReviewDate ? formatDateDisplay(r.lastReviewDate) : "Never"}</div>
                              <div className="text-muted-foreground">Next: {r.nextReviewDate ? formatDateDisplay(r.nextReviewDate) : "Due now"}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                  r.reviewStatus === "REVIEW_OVERDUE"
                                    ? "bg-rose-500/15 text-rose-700"
                                    : r.reviewStatus === "DUE_FOR_REVIEW"
                                    ? "bg-amber-500/15 text-amber-800"
                                    : r.reviewStatus === "REVIEW_COMPLETED"
                                    ? "bg-emerald-500/15 text-emerald-700"
                                    : "bg-slate-500/15 text-slate-700"
                                }`}
                              >
                                {r.reviewStatus.replace(/_/g, " ")}
                              </span>
                            </td>
                            {!isOwner && (
                              <td className="px-4 py-3 text-right">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setReviewingCowId(reviewingCowId === r.animalId ? null : r.animalId);
                                    setReviewNewGroup(r.currentGroup || r.suggestedGroup || "B");
                                  }}
                                  className="h-7 rounded-lg text-[11px] font-bold"
                                >
                                  Reassess
                                </Button>
                              </td>
                            )}
                          </tr>
                          {!isOwner && reviewingCowId === r.animalId && (
                            <tr className="bg-[#FFF7EF]">
                              <td colSpan={7} className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={reviewNewGroup}
                                    onChange={(e) => setReviewNewGroup(e.target.value)}
                                    className="h-8 rounded-lg border border-input bg-white px-2 text-xs font-bold"
                                  >
                                    {["A", "B", "C", "D", "E", "F"].map((c) => (
                                      <option key={c} value={c}>
                                        {c === r.currentGroup ? `Keep Group ${c}` : `Move to Group ${c}`}
                                      </option>
                                    ))}
                                  </select>
                                  <Input
                                    placeholder="Review notes / reason..."
                                    value={reviewNotes}
                                    onChange={(e) => setReviewNotes(e.target.value)}
                                    className="h-8 flex-1 min-w-[200px] rounded-lg bg-white text-xs"
                                  />
                                  <Button
                                    size="sm"
                                    disabled={saving}
                                    onClick={() => handleCompleteReview(r.animalId, r.currentGroup)}
                                    className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1"
                                  >
                                    <CheckCircle2 className="size-3.5" />
                                    Complete Review
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. GROUP CHANGE HISTORY */}
          {subTab === "history" && (
            <div className="farm-glass rounded-2xl border border-border/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border/70 bg-[#FFF7EF]/80 text-[10px] font-extrabold uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Effective Date</th>
                      <th className="px-4 py-3">Cow #</th>
                      <th className="px-4 py-3">Group Movement</th>
                      <th className="px-4 py-3">Production (Prev → Curr)</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Updated By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50 bg-white/80">
                    {history.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                          No manual milk group changes recorded yet.
                        </td>
                      </tr>
                    ) : (
                      history.map((h) => (
                        <tr key={h.id}>
                          <td className="px-4 py-3 font-semibold">{formatDateDisplay(h.effectiveDate)}</td>
                          <td className="px-4 py-3 font-extrabold">#{h.cowNumber}</td>
                          <td className="px-4 py-3 font-bold">
                            {h.previousGroupCode ? `Group ${h.previousGroupCode}` : "Unassigned"} →{" "}
                            <span className="text-[#C77C12]">Group {h.newGroupCode}</span>
                          </td>
                          <td className="px-4 py-3">
                            {h.previousAvgProduction ?? 0} L → {h.currentAvgProduction ?? 0} L
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{h.reason}</td>
                          <td className="px-4 py-3 font-semibold">{h.updatedByName || "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
