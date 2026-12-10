import React, { useState, useEffect, useCallback } from "react";
import { Loader2, Plus, Scale, Settings2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Animal, GrowthStageConfig } from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import { notify } from "@/lib/notify";

interface AnimalGrowthManagementViewProps {
  animals: Animal[];
  onSelectAnimal: (animal: Animal) => void;
  onDataUpdated?: () => void;
}

export function AnimalGrowthManagementView({
  animals,
  onSelectAnimal,
  onDataUpdated,
}: AnimalGrowthManagementViewProps) {
  const { isOwner, isManager, isAdmin } = useAuth();
  const isManagement = (isManager || isAdmin) && !isOwner;

  const [stages, setStages] = useState<GrowthStageConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Stage config form
  const [editingStage, setEditingStage] = useState<Partial<GrowthStageConfig> | null>(null);

  // Quick weight + manual growth stage recording
  const [selectedAnimalId, setSelectedAnimalId] = useState("");
  const [measureDate, setMeasureDate] = useState(new Date().toISOString().split("T")[0] || "");
  const [weightKg, setWeightKg] = useState("");
  const [manualStageId, setManualStageId] = useState("");
  const [remarks, setRemarks] = useState("");

  const loadStages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await farmService.getGrowthStages();
      setStages(res);
      if (animals.length > 0 && !selectedAnimalId) {
        setSelectedAnimalId(animals[0]!.id);
      }
    } finally {
      setLoading(false);
    }
  }, [animals, selectedAnimalId]);

  useEffect(() => {
    loadStages();
  }, [loadStages]);

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStage?.name?.trim()) return;
    setSaving(true);
    try {
      await farmService.saveGrowthStage(editingStage.id || null, {
        name: editingStage.name.trim(),
        minWeightKg: Number(editingStage.minWeightKg ?? 0),
        maxWeightKg: editingStage.maxWeightKg !== undefined && editingStage.maxWeightKg !== null
          ? Number(editingStage.maxWeightKg)
          : null,
        ...(editingStage.targetBreed ? { targetBreed: editingStage.targetBreed } : {}),
        ...(editingStage.description ? { description: editingStage.description } : {}),
        active: editingStage.active !== false,
      });
      notify.success("Growth Stage Saved", { description: "Weight-based growth stage configuration updated." });
      setEditingStage(null);
      await loadStages();
    } catch (err: any) {
      notify.error("Failed to save stage", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleRecordWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightKg);
    if (!selectedAnimalId || isNaN(w) || w <= 0) {
      notify.error("Valid weight (kg) is required.");
      return;
    }
    setSaving(true);
    try {
      const res = await farmService.recordAnimalWeight(selectedAnimalId, {
        measurementDate: measureDate,
        currentWeightKg: w,
        ...(manualStageId ? { growthStageId: manualStageId } : {}),
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      });
      notify.success("Weight Recorded", {
        description: `Weight ${w} kg saved${res.weightDifferenceKg != null ? ` (${res.weightDifferenceKg >= 0 ? "+" : ""}${res.weightDifferenceKg} kg)` : ""}.`,
      });
      setWeightKg("");
      setRemarks("");
      await loadStages();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Weight Save Failed", { description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="farm-glass rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
            <Scale className="size-5 text-[#13858C]" />
            Animal Growth & Weight Management
          </h2>
          <p className="text-xs text-muted-foreground">
            Separate weight-based growth stages (independent from A–F milk groups). Stages require manual approval.
          </p>
        </div>

        {isManagement && (
          <Button
            size="sm"
            onClick={() => setEditingStage({ name: "", minWeightKg: 0, maxWeightKg: 100, active: true })}
            className="h-9 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold gap-1.5"
          >
            <Plus className="size-3.5" />
            Add Growth Stage
          </Button>
        )}
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-[#E99A20]" />
          Loading growth stages...
        </div>
      ) : (
        <>
          {/* Growth Stages Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stages.map((s) => (
              <div key={s.id} className="rounded-2xl border border-[#ECE7E0] bg-white p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-full bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-extrabold text-teal-800">
                      {s.minWeightKg} – {s.maxWeightKg != null ? `${s.maxWeightKg} kg` : "∞ kg"}
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold text-foreground">{s.name}</h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-black text-foreground">{s.animalCount}</p>
                    <p className="text-[10px] text-muted-foreground">Animals</p>
                  </div>
                </div>
                {s.description && <p className="text-[11px] text-muted-foreground">{s.description}</p>}
                {isManagement && (
                  <div className="flex justify-end pt-1">
                    <Button size="sm" variant="outline" onClick={() => setEditingStage(s)} className="h-7 rounded-lg text-[11px] font-bold gap-1">
                      <Settings2 className="size-3" />
                      Edit Range
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {editingStage && isManagement && (
            <form onSubmit={handleSaveStage} className="rounded-2xl border border-[#E99A20]/40 bg-[#FFF7EF]/80 p-4 space-y-3">
              <h4 className="text-xs font-extrabold uppercase text-[#C77C12]">
                {editingStage.id ? `Edit ${editingStage.name}` : "New Growth Stage"}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-[11px] font-bold">Stage Name *</Label>
                  <Input value={editingStage.name || ""} onChange={(e) => setEditingStage({ ...editingStage, name: e.target.value })} className="mt-1 h-9 rounded-xl bg-white text-xs" required />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Min Weight (kg) *</Label>
                  <Input type="number" step="0.1" value={editingStage.minWeightKg ?? 0} onChange={(e) => setEditingStage({ ...editingStage, minWeightKg: parseFloat(e.target.value) })} className="mt-1 h-9 rounded-xl bg-white text-xs" required />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Max Weight (kg, optional)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={editingStage.maxWeightKg ?? ""}
                    onChange={(e) => setEditingStage({ ...editingStage, maxWeightKg: e.target.value ? parseFloat(e.target.value) : undefined })}
                    className="mt-1 h-9 rounded-xl bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Target Breed (optional)</Label>
                  <Input value={editingStage.targetBreed || ""} onChange={(e) => setEditingStage({ ...editingStage, targetBreed: e.target.value })} placeholder="All breeds" className="mt-1 h-9 rounded-xl bg-white text-xs" />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingStage(null)} className="rounded-xl text-xs">Cancel</Button>
                <Button type="submit" disabled={saving} size="sm" className="rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold">
                  {saving ? "Saving..." : "Save Stage"}
                </Button>
              </div>
            </form>
          )}

          {/* Record Weight Form (Hidden for Owner) */}
          {!isOwner && (
            <form onSubmit={handleRecordWeight} className="farm-glass rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <TrendingUp className="size-4 text-[#E99A20]" />
                Record Animal Weight & Optional Manual Stage Approval
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div>
                  <Label className="text-[11px] font-bold">Animal (Cow #) *</Label>
                  <select
                    value={selectedAnimalId}
                    onChange={(e) => setSelectedAnimalId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
                  >
                    {animals.filter((a) => a.active !== false).map((a) => (
                      <option key={a.id} value={a.id}>
                        #{a.tag} ({a.breed}) · {a.weight || 0} kg
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Measurement Date *</Label>
                  <Input type="date" value={measureDate} onChange={(e) => setMeasureDate(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" required />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Current Weight (kg) *</Label>
                  <Input type="number" step="0.1" min="0.1" placeholder="e.g. 50.0" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs font-bold" required />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Assign Growth Stage (Manual)</Label>
                  <select
                    value={manualStageId}
                    onChange={(e) => setManualStageId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="">Keep current stage</option>
                    {stages.filter((s) => s.active).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Remarks</Label>
                  <Input placeholder="Optional note" value={remarks} onChange={(e) => setRemarks(e.target.value)} className="mt-1 h-9 rounded-xl bg-white text-xs" />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={saving} size="sm" className="h-9 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold">
                  {saving ? "Saving..." : "Save Weight Measurement"}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
