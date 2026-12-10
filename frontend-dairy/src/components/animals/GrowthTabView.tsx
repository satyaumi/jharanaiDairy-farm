import React, { useState, useEffect, useCallback } from "react";
import { CheckCircle2, Loader2, Plus, Scale, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Animal, AnimalGrowthOverview, GrowthStageConfig } from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import { notify } from "@/lib/notify";
import { formatDateDisplay } from "@/lib/age-calculator";

interface GrowthTabViewProps {
  animal: Animal;
  onDataUpdated?: () => void;
}

export function GrowthTabView({ animal, onDataUpdated }: GrowthTabViewProps) {
  const { isOwner } = useAuth();
  const [overview, setOverview] = useState<AnimalGrowthOverview | null>(null);
  const [stages, setStages] = useState<GrowthStageConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [measureDate, setMeasureDate] = useState(new Date().toISOString().split("T")[0] || "");
  const [weightKg, setWeightKg] = useState("");
  const [stageId, setStageId] = useState("");
  const [remarks, setRemarks] = useState("");

  const loadData = useCallback(async () => {
    if (!animal.id) return;
    setLoading(true);
    try {
      const [gData, sList] = await Promise.all([
        farmService.getAnimalGrowthOverview(animal.id),
        farmService.getGrowthStages(),
      ]);
      setOverview(gData);
      setStages(sList);
    } finally {
      setLoading(false);
    }
  }, [animal.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightKg);
    if (!animal.id || isNaN(w) || w <= 0) {
      notify.error("Enter a valid positive weight in kg.");
      return;
    }
    setSaving(true);
    try {
      await farmService.recordAnimalWeight(animal.id, {
        measurementDate: measureDate,
        currentWeightKg: w,
        ...(stageId ? { growthStageId: stageId } : {}),
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      });
      notify.success("Weight Saved", { description: `Weight ${w} kg recorded in PostgreSQL.` });
      setWeightKg("");
      setRemarks("");
      setShowForm(false);
      await loadData();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Save Failed", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleApproveSuggestedStage = async () => {
    if (!animal.id || !overview?.suggestedGrowthStageId) return;
    setSaving(true);
    try {
      await farmService.assignAnimalGrowthStage(animal.id, {
        growthStageId: overview.suggestedGrowthStageId,
        reason: `Manually approved suggested stage (${overview.suggestedGrowthStageName})`,
      });
      notify.success("Growth Stage Assigned", {
        description: `Cow #${animal.tag} is now in ${overview.suggestedGrowthStageName}.`,
      });
      await loadData();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Assignment Failed", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-[#E99A20]" />
        Loading weight & growth history...
      </div>
    );
  }

  const maxChartWeight = Math.max(
    10,
    ...(overview?.weightHistory || []).map((w) => w.currentWeightKg || 0)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-foreground">
            Current Stage: {overview?.currentGrowthStageName || "Unassigned"}
          </p>
          {overview?.suggestedGrowthStageName &&
            overview.suggestedGrowthStageName !== overview.currentGrowthStageName && (
              <p className="text-[11px] font-semibold text-amber-800">
                Suggested stage based on weight: {overview.suggestedGrowthStageName} (requires manual approval)
              </p>
            )}
        </div>
        {!isOwner && (
          <div className="flex gap-1.5">
            {overview?.suggestedGrowthStageId &&
              overview.suggestedGrowthStageId !== overview.currentGrowthStageId && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={handleApproveSuggestedStage}
                  className="h-8 rounded-xl text-xs font-bold gap-1 border-emerald-500/40 text-emerald-700"
                >
                  <CheckCircle2 className="size-3.5" />
                  Approve {overview.suggestedGrowthStageName}
                </Button>
              )}
            <Button
              size="sm"
              onClick={() => setShowForm((p) => !p)}
              className="h-8 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold gap-1"
            >
              <Plus className="size-3.5" />
              Record Weight
            </Button>
          </div>
        )}
      </div>

      {/* Key Weight Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Current Weight</p>
          <p className="mt-0.5 text-lg font-black text-foreground">
            {overview?.currentWeightKg ?? animal.weight ?? 0} kg
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Previous Weight</p>
          <p className="mt-0.5 text-lg font-bold text-foreground">
            {overview?.previousWeightKg != null ? `${overview.previousWeightKg} kg` : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Weight Gain</p>
          <p className="mt-0.5 text-lg font-black text-emerald-700">
            {overview?.weightGainKg != null
              ? `${overview.weightGainKg >= 0 ? "+" : ""}${overview.weightGainKg} kg`
              : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Daily Gain (ADG)</p>
          <p className="mt-0.5 text-sm font-extrabold text-foreground">
            {overview?.averageDailyGainKg != null ? `${overview.averageDailyGainKg} kg/day` : "—"}
          </p>
        </div>
      </div>

      {!isOwner && showForm && (
        <form onSubmit={handleSaveWeight} className="rounded-2xl border border-[#E99A20]/40 bg-[#FFF7EF]/60 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-[11px] font-bold">Measurement Date *</Label>
              <Input type="date" value={measureDate} onChange={(e) => setMeasureDate(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" required />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Weight (kg) *</Label>
              <Input type="number" step="0.1" min="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs font-bold" required />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Growth Stage (Manual)</Label>
              <select
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2 text-xs font-semibold"
              >
                <option value="">Keep current stage</option>
                {stages.filter((s) => s.active).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Input placeholder="Remarks..." value={remarks} onChange={(e) => setRemarks(e.target.value)} className="h-9 rounded-xl bg-white text-xs flex-1" />
            <Button type="submit" disabled={saving} size="sm" className="h-9 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold">
              {saving ? "Saving..." : "Save Weight"}
            </Button>
          </div>
        </form>
      )}

      {/* Simple Growth Trend Visual */}
      {overview && overview.weightHistory.length > 0 && (
        <div className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-2">
          <h4 className="text-xs font-extrabold uppercase text-muted-foreground flex items-center gap-1.5">
            <TrendingUp className="size-3.5 text-[#13858C]" />
            Growth Trend
          </h4>
          <div className="flex items-end gap-2 h-24 pt-2">
            {[...overview.weightHistory].reverse().slice(-10).map((w) => (
              <div key={w.id} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[9px] font-bold text-foreground">{w.currentWeightKg}</span>
                <div
                  className="w-full max-w-[28px] rounded-t-md bg-[#13858C]/80"
                  style={{ height: `${Math.max(12, Math.round((w.currentWeightKg / maxChartWeight) * 64))}px` }}
                />
                <span className="text-[9px] text-muted-foreground truncate max-w-full">
                  {w.measurementDate.slice(5)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weight History Table */}
      <div className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-2">
        <h4 className="text-xs font-extrabold uppercase text-muted-foreground">
          Weight Measurement History ({overview?.weightHistory.length || 0})
        </h4>
        {!overview || overview.weightHistory.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">No weight measurements recorded yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {overview.weightHistory.map((w) => (
              <div key={w.id} className="flex items-center justify-between rounded-xl border border-border/60 bg-background/60 p-2.5 text-xs">
                <div>
                  <p className="font-bold text-foreground">
                    {w.currentWeightKg} kg{" "}
                    {w.weightDifferenceKg != null && (
                      <span className={w.weightDifferenceKg >= 0 ? "text-emerald-700" : "text-rose-600"}>
                        ({w.weightDifferenceKg >= 0 ? "+" : ""}{w.weightDifferenceKg} kg)
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {formatDateDisplay(w.measurementDate)} · {w.growthStageName || "No stage"}
                    {w.averageDailyGainKg != null ? ` · ADG: ${w.averageDailyGainKg} kg/d` : ""}
                  </p>
                </div>
                <span className="text-[10px] text-muted-foreground">{w.recordedByName || ""}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
