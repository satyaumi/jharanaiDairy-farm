import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Baby,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  HeartPulse,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Animal, AnimalPregnancyOverview, PregnancyStatusCode } from "@/types/farm";
import { farmService } from "@/services/farm-service";
import { useAuth } from "@/context/AuthContext";
import { notify } from "@/lib/notify";
import { formatDateDisplay } from "@/lib/age-calculator";

interface PregnancyTabViewProps {
  animal: Animal;
  onDataUpdated?: () => void;
}

const STATUS_META: Record<
  PregnancyStatusCode,
  { label: string; badgeClass: string; desc: string }
> = {
  NOT_INSEMINATED: {
    label: "Not Inseminated",
    badgeClass: "bg-slate-500/15 text-slate-700 border-slate-500/30",
    desc: "No active AI or pregnancy recorded",
  },
  AI_PERFORMED_AWAITING_RESULT: {
    label: "AI Performed — Awaiting Result",
    badgeClass: "bg-amber-500/15 text-amber-800 border-amber-500/30",
    desc: "Insemination recorded; awaiting AI outcome",
  },
  AI_SUCCESSFUL_AWAITING_CONFIRMATION: {
    label: "AI Successful — Awaiting Pregnancy Confirmation",
    badgeClass: "bg-orange-500/15 text-orange-800 border-orange-500/30",
    desc: "Preliminary estimates shown (unconfirmed until veterinary check)",
  },
  PREGNANCY_CONFIRMED: {
    label: "Pregnancy Confirmed",
    badgeClass: "bg-emerald-500/15 text-emerald-800 border-emerald-500/30",
    desc: "Veterinary confirmation positive — gestation actively tracked",
  },
  PREGNANCY_NEGATIVE: {
    label: "Pregnancy Negative",
    badgeClass: "bg-rose-500/15 text-rose-700 border-rose-500/30",
    desc: "Confirmed negative — ready for next AI attempt",
  },
  CALVED_COMPLETED: {
    label: "Calved / Pregnancy Completed",
    badgeClass: "bg-sky-500/15 text-sky-800 border-sky-500/30",
    desc: "Delivery completed and historical record preserved",
  },
};

function todayIso() {
  return new Date().toISOString().split("T")[0] || "";
}

export function PregnancyTabView({ animal, onDataUpdated }: PregnancyTabViewProps) {
  const { isOwner } = useAuth();
  const [overview, setOverview] = useState<AnimalPregnancyOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeForm, setActiveForm] = useState<"none" | "ai" | "confirm" | "calving">("none");
  const [submitting, setSubmitting] = useState(false);

  // AI Attempt Form State
  const [aiDate, setAiDate] = useState(todayIso());
  const [heatDate, setHeatDate] = useState("");
  const [bullUsed, setBullUsed] = useState("");
  const [performedBy, setPerformedBy] = useState("");
  const [aiResult, setAiResult] = useState<"PENDING" | "SUCCESSFUL" | "FAILED">("PENDING");
  const [aiRemarks, setAiRemarks] = useState("");

  // Stage 2 Confirmation Form State
  const [confirmDate, setConfirmDate] = useState(todayIso());
  const [confirmResult, setConfirmResult] = useState<"POSITIVE" | "NEGATIVE">("POSITIVE");
  const [confirmMethod, setConfirmMethod] = useState<"VETERINARY_EXAMINATION" | "ULTRASOUND" | "OTHER">("VETERINARY_EXAMINATION");
  const [confirmedBy, setConfirmedBy] = useState("");
  const [confirmRemarks, setConfirmRemarks] = useState("");

  // Calving + Calf Registration Form State
  const [calvingDate, setCalvingDate] = useState(todayIso());
  const [calvingTime, setCalvingTime] = useState("");
  const [calvingOutcome, setCalvingOutcome] = useState<"NORMAL" | "ASSISTED" | "COMPLICATED">("NORMAL");
  const [calvingDetails, setCalvingDetails] = useState("");
  const [placentaStatus, setPlacentaStatus] = useState("FELL DOWN");
  const [registerCalf, setRegisterCalf] = useState(true);
  const [calfCowNumber, setCalfCowNumber] = useState("");
  const [calfSex, setCalfSex] = useState<"FEMALE" | "MALE">("FEMALE");
  const [calfHealthStatus, setCalfHealthStatus] = useState("Healthy");
  const [calvingRemarks, setCalvingRemarks] = useState("");

  const loadOverview = useCallback(async () => {
    if (!animal.id) return;
    setLoading(true);
    const data = await farmService.getAnimalPregnancyOverview(animal.id);
    setOverview(data);
    setLoading(false);
  }, [animal.id]);

  useEffect(() => {
    loadOverview();
    setActiveForm("none");
  }, [loadOverview]);

  const handleRecordAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animal.id || !aiDate) return;
    setSubmitting(true);
    try {
      await farmService.recordAiAttempt(animal.id, {
        aiDate,
        ...(heatDate ? { heatDate } : {}),
        ...(bullUsed.trim() ? { bullUsed: bullUsed.trim() } : {}),
        ...(performedBy.trim() ? { performedBy: performedBy.trim() } : {}),
        aiResult,
        ...(aiRemarks.trim() ? { remarks: aiRemarks.trim() } : {}),
      });
      notify.success("AI Attempt Recorded", {
        description:
          aiResult === "SUCCESSFUL"
            ? "Marked AI Successful — Awaiting Veterinary Pregnancy Confirmation."
            : `AI Attempt saved as ${aiResult}.`,
      });
      setActiveForm("none");
      setBullUsed("");
      setAiRemarks("");
      await loadOverview();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Failed to record AI", { description: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAiUpdate = async (attemptId: string, result: "SUCCESSFUL" | "FAILED") => {
    setSubmitting(true);
    try {
      await farmService.updateAiAttemptResult(attemptId, { aiResult: result });
      notify.success("AI Result Updated", {
        description:
          result === "SUCCESSFUL"
            ? "Marked AI Successful — Awaiting Veterinary Pregnancy Confirmation."
            : "Marked AI Failed. You can record another AI attempt.",
      });
      await loadOverview();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Update failed", { description: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPregnancy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animal.id || !confirmDate) return;
    setSubmitting(true);
    try {
      await farmService.confirmPregnancy(animal.id, {
        confirmationDate: confirmDate,
        confirmationResult: confirmResult,
        confirmationMethod: confirmMethod,
        ...(confirmedBy.trim() ? { confirmedBy: confirmedBy.trim() } : {}),
        ...(confirmRemarks.trim() ? { remarks: confirmRemarks.trim() } : {}),
      });
      notify.success(
        confirmResult === "POSITIVE" ? "Pregnancy Confirmed" : "Pregnancy Marked Negative",
        {
          description:
            confirmResult === "POSITIVE"
              ? "Gestation tracking (277d delivery / 210d drying) is now active."
              : "History preserved. Ready for a new AI attempt.",
        }
      );
      setActiveForm("none");
      setConfirmRemarks("");
      await loadOverview();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Confirmation failed", { description: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordCalving = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animal.id || !calvingDate) return;
    if (registerCalf && !calfCowNumber.trim()) {
      notify.error("Calf Cow Number required", {
        description: "Enter a unique Cow Number for the newborn calf or uncheck Register Calf.",
      });
      return;
    }
    setSubmitting(true);
    try {
      await farmService.recordCalving(animal.id, {
        actualCalvingDate: calvingDate,
        ...(calvingTime.trim() ? { calvingTime: calvingTime.trim() } : {}),
        calvingOutcome,
        ...(calvingDetails.trim() ? { calvingDetails: calvingDetails.trim() } : {}),
        ...(placentaStatus.trim() ? { placentaStatus: placentaStatus.trim() } : {}),
        registerCalf,
        ...(registerCalf && calfCowNumber.trim() ? { calfCowNumber: calfCowNumber.trim() } : {}),
        ...(registerCalf ? { calfSex, calfDob: calvingDate, calfHealthStatus } : {}),
        ...(calvingRemarks.trim() ? { remarks: calvingRemarks.trim() } : {}),
      });
      notify.success("Calving Recorded", {
        description: registerCalf
          ? `Pregnancy closed & Calf #${calfCowNumber.trim()} registered.`
          : "Calving saved and active pregnancy closed.",
      });
      setActiveForm("none");
      setCalfCowNumber("");
      setCalvingDetails("");
      setCalvingRemarks("");
      await loadOverview();
      onDataUpdated?.();
    } catch (err: any) {
      notify.error("Calving save failed", { description: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-[#E99A20]" />
        Loading pregnancy & breeding records...
      </div>
    );
  }

  if (overview?.maleAnimal || animal.gender === "MALE") {
    return (
      <div className="rounded-2xl border border-border/70 bg-card/60 p-6 text-center space-y-2">
        <p className="text-sm font-bold text-foreground">Male Animal</p>
        <p className="text-xs text-muted-foreground">
          Pregnancy, AI tracking, and calving workflows are only applicable to female animals.
        </p>
      </div>
    );
  }

  const statusCode: PregnancyStatusCode = overview?.pregnancyStatus || "NOT_INSEMINATED";
  const statusInfo = STATUS_META[statusCode] || STATUS_META.NOT_INSEMINATED;
  const hasSuccessfulAi = (overview?.successfulAiAttemptsCount || 0) > 0;
  const canConfirm = !isOwner && hasSuccessfulAi && statusCode !== "PREGNANCY_CONFIRMED";

  return (
    <div className="space-y-4">
      {/* Status Banner + Role Action Bar */}
      <div className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Current Pregnancy Status
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${statusInfo.badgeClass}`}
              >
                {statusCode === "PREGNANCY_CONFIRMED" ? (
                  <CheckCircle2 className="size-3.5" />
                ) : (
                  <HeartPulse className="size-3.5" />
                )}
                {statusInfo.label}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{statusInfo.desc}</p>
          </div>

          {!isOwner && (
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={activeForm === "ai" ? "default" : "outline"}
                onClick={() => setActiveForm(activeForm === "ai" ? "none" : "ai")}
                className="h-8 rounded-xl text-xs font-bold gap-1"
              >
                <Plus className="size-3.5" />
                Add AI Attempt
              </Button>
              {canConfirm && (
                <Button
                  size="sm"
                  variant={activeForm === "confirm" ? "default" : "outline"}
                  onClick={() => setActiveForm(activeForm === "confirm" ? "none" : "confirm")}
                  className="h-8 rounded-xl text-xs font-bold gap-1 border-[#E99A20]/50 text-[#C77C12] hover:bg-[#FFF7EF]"
                >
                  <Stethoscope className="size-3.5" />
                  Confirm Pregnancy
                </Button>
              )}
              <Button
                size="sm"
                variant={activeForm === "calving" ? "default" : "outline"}
                onClick={() => setActiveForm(activeForm === "calving" ? "none" : "calving")}
                className="h-8 rounded-xl text-xs font-bold gap-1"
              >
                <Baby className="size-3.5" />
                Record Calving
              </Button>
            </div>
          )}
        </div>

        {/* Warnings */}
        {overview && overview.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1">
            {overview.warnings.map((w, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline Action Forms (Hidden for Owner) */}
      {!isOwner && activeForm === "ai" && (
        <form
          onSubmit={handleRecordAi}
          className="rounded-2xl border border-[#E99A20]/40 bg-[#FFF7EF]/60 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#C77C12]">
              Record AI Attempt #{(overview?.aiAttempts.length || 0) + 1}
            </h4>
            <button
              type="button"
              onClick={() => setActiveForm("none")}
              className="text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-[11px] font-bold">AI Date *</Label>
              <Input
                type="date"
                required
                value={aiDate}
                onChange={(e) => setAiDate(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Heat Date</Label>
              <Input
                type="date"
                value={heatDate}
                onChange={(e) => setHeatDate(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">AI Result *</Label>
              <select
                value={aiResult}
                onChange={(e) => setAiResult(e.target.value as any)}
                className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
              >
                <option value="PENDING">Pending</option>
                <option value="SUCCESSFUL">Successful (Awaiting Confirmation)</option>
                <option value="FAILED">Failed</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px] font-bold">Bull Used / Sire</Label>
              <Input
                placeholder="e.g. HULK-ST, SNOWMAN"
                value={bullUsed}
                onChange={(e) => setBullUsed(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">AI Performed By</Label>
              <Input
                placeholder="Technician / Worker name"
                value={performedBy}
                onChange={(e) => setPerformedBy(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Remarks</Label>
              <Input
                placeholder="Optional notes"
                value={aiRemarks}
                onChange={(e) => setAiRemarks(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={submitting} size="sm" className="rounded-xl bg-[#E99A20] hover:bg-[#C77C12] text-white text-xs font-bold">
              {submitting ? "Saving..." : "Save AI Attempt"}
            </Button>
          </div>
        </form>
      )}

      {!isOwner && activeForm === "confirm" && (
        <form
          onSubmit={handleConfirmPregnancy}
          className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
              Stage 2: Veterinary Pregnancy Confirmation
            </h4>
            <button
              type="button"
              onClick={() => setActiveForm("none")}
              className="text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-[11px] font-bold">Confirmation Date *</Label>
              <Input
                type="date"
                required
                value={confirmDate}
                onChange={(e) => setConfirmDate(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Confirmation Result *</Label>
              <select
                value={confirmResult}
                onChange={(e) => setConfirmResult(e.target.value as any)}
                className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
              >
                <option value="POSITIVE">Positive (Pregnancy Confirmed)</option>
                <option value="NEGATIVE">Negative (Not Pregnant)</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px] font-bold">Confirmation Method *</Label>
              <select
                value={confirmMethod}
                onChange={(e) => setConfirmMethod(e.target.value as any)}
                className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
              >
                <option value="VETERINARY_EXAMINATION">Veterinary Examination</option>
                <option value="ULTRASOUND">Ultrasound</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px] font-bold">Confirmed By</Label>
              <Input
                placeholder="Vet / Doctor name"
                value={confirmedBy}
                onChange={(e) => setConfirmedBy(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px] font-bold">Remarks</Label>
              <Input
                placeholder="Clinical observations"
                value={confirmRemarks}
                onChange={(e) => setConfirmRemarks(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={submitting} size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              {submitting ? "Saving..." : "Save Pregnancy Confirmation"}
            </Button>
          </div>
        </form>
      )}

      {!isOwner && activeForm === "calving" && (
        <form
          onSubmit={handleRecordCalving}
          className="rounded-2xl border border-sky-500/40 bg-sky-500/5 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
              Record Calving & Newborn Calf
            </h4>
            <button
              type="button"
              onClick={() => setActiveForm("none")}
              className="text-xs font-bold text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-[11px] font-bold">Actual Calving Date *</Label>
              <Input
                type="date"
                required
                value={calvingDate}
                onChange={(e) => setCalvingDate(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Calving Time</Label>
              <Input
                type="time"
                value={calvingTime}
                onChange={(e) => setCalvingTime(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div>
              <Label className="text-[11px] font-bold">Calving Outcome *</Label>
              <select
                value={calvingOutcome}
                onChange={(e) => setCalvingOutcome(e.target.value as any)}
                className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
              >
                <option value="NORMAL">Normal</option>
                <option value="ASSISTED">Assisted</option>
                <option value="COMPLICATED">Complicated</option>
              </select>
            </div>
            <div>
              <Label className="text-[11px] font-bold">Placenta Status</Label>
              <Input
                placeholder="FELL DOWN / REMOVED"
                value={placentaStatus}
                onChange={(e) => setPlacentaStatus(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px] font-bold">Calving Details</Label>
              <Input
                placeholder="Delivery details"
                value={calvingDetails}
                onChange={(e) => setCalvingDetails(e.target.value)}
                className="mt-1 h-9 rounded-xl text-xs bg-white"
              />
            </div>
          </div>

          <div className="border-t border-border/60 pt-3 space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={registerCalf}
                onChange={(e) => setRegisterCalf(e.target.checked)}
                className="rounded border-border"
              />
              Register Newborn Calf in Herd Records (linked to Mother #{animal.tag})
            </label>

            {registerCalf && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-[11px] font-bold">Calf Cow Number *</Label>
                  <Input
                    placeholder="e.g. C-2026-01"
                    value={calfCowNumber}
                    onChange={(e) => setCalfCowNumber(e.target.value)}
                    className="mt-1 h-9 rounded-xl text-xs bg-white"
                  />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Calf Sex *</Label>
                  <select
                    value={calfSex}
                    onChange={(e) => setCalfSex(e.target.value as any)}
                    className="mt-1 h-9 w-full rounded-xl border border-input bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="FEMALE">Female (Future Heifer)</option>
                    <option value="MALE">Male</option>
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Calf Health Status</Label>
                  <Input
                    value={calfHealthStatus}
                    onChange={(e) => setCalfHealthStatus(e.target.value)}
                    className="mt-1 h-9 rounded-xl text-xs bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={submitting} size="sm" className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">
              {submitting ? "Saving..." : "Complete Calving & Close Pregnancy"}
            </Button>
          </div>
        </form>
      )}

      {/* Pregnancy Overview Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">AI Attempts</p>
          <p className="mt-0.5 text-lg font-black text-foreground">
            {overview?.aiAttemptsCount || 0}{" "}
            <span className="text-[11px] font-semibold text-muted-foreground">
              ({overview?.successfulAiAttemptsCount || 0} success)
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Last Successful AI</p>
          <p className="mt-0.5 text-xs font-extrabold text-foreground">
            {overview?.lastSuccessfulAiDate ? formatDateDisplay(overview.lastSuccessfulAiDate) : "—"}
          </p>
          {overview?.bullUsed && (
            <p className="text-[10px] text-muted-foreground truncate">Bull: {overview.bullUsed}</p>
          )}
        </div>
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">
            {overview?.confirmed ? "Expected Delivery" : "Prelim. Delivery (Unconfirmed)"}
          </p>
          <p className="mt-0.5 text-xs font-extrabold text-foreground">
            {overview?.confirmed
              ? formatDateDisplay(overview.expectedDeliveryDate)
              : overview?.preliminaryExpectedDeliveryDate
              ? formatDateDisplay(overview.preliminaryExpectedDeliveryDate)
              : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card/60 p-3">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">
            {overview?.confirmed ? "Drying Date (AI+210)" : "Prelim. Drying (Unconfirmed)"}
          </p>
          <p className="mt-0.5 text-xs font-extrabold text-foreground">
            {overview?.confirmed
              ? formatDateDisplay(overview.expectedDryingDate)
              : overview?.preliminaryExpectedDryingDate
              ? formatDateDisplay(overview.preliminaryExpectedDryingDate)
              : "—"}
          </p>
        </div>
      </div>

      {/* Confirmed Pregnancy Progress Card */}
      {overview?.confirmed && overview.pregnancyProgressPercent !== undefined && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Pregnancy Progress ({overview.pregnancyStage} Stage)
              </h4>
              <p className="text-[11px] text-muted-foreground">
                Confirmed on {formatDateDisplay(overview.confirmationDate)} via{" "}
                {(overview.confirmationMethod || "VETERINARY_EXAMINATION").replace(/_/g, " ")}
                {overview.confirmedBy ? ` · By ${overview.confirmedBy}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-black text-emerald-700">
                {overview.gestationDaysCompleted ?? 0} / {overview.gestationTargetDays} days
              </p>
              <p className="text-[11px] font-bold text-foreground">
                {overview.remainingDays !== undefined
                  ? overview.remainingDays < 0
                    ? `${Math.abs(overview.remainingDays)} days overdue`
                    : `${overview.remainingDays} days remaining`
                  : ""}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-3 w-full overflow-hidden rounded-full bg-emerald-950/10">
              <div
                className={`h-full rounded-full transition-all ${
                  overview.pregnancyStage === "OVERDUE"
                    ? "bg-rose-500"
                    : overview.pregnancyStage === "LATE"
                    ? "bg-amber-500"
                    : "bg-emerald-600"
                }`}
                style={{ width: `${Math.min(100, overview.pregnancyProgressPercent || 0)}%` }}
              />
            </div>
            <div className="grid grid-cols-4 text-[10px] font-semibold text-muted-foreground">
              <span>Early (0–90d)</span>
              <span className="text-center">Mid (91–185d)</span>
              <span className="text-center">Late (186–277d)</span>
              <span className="text-right">Delivery (277d)</span>
            </div>
          </div>
        </div>
      )}

      {/* AI Attempt History */}
      <div className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-2.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          AI Attempt History ({overview?.aiAttempts.length || 0})
        </h4>
        {!overview || overview.aiAttempts.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No AI attempts recorded for Cow #{animal.tag}.
          </p>
        ) : (
          <div className="space-y-2 max-h-52 overflow-y-auto">
            {overview.aiAttempts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 p-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-foreground">
                    Attempt #{a.attemptNumber} · {formatDateDisplay(a.aiDate)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Bull: {a.bullUsed || "—"} · By: {a.performedBy || a.recordedByName || "—"}
                    {a.remarks ? ` · ${a.remarks}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      a.aiResult === "SUCCESSFUL"
                        ? "bg-emerald-500/15 text-emerald-700"
                        : a.aiResult === "FAILED"
                        ? "bg-rose-500/15 text-rose-700"
                        : "bg-amber-500/15 text-amber-800"
                    }`}
                  >
                    {a.aiResult}
                  </span>
                  {!isOwner && a.aiResult === "PENDING" && (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleQuickAiUpdate(a.id, "SUCCESSFUL")}
                        className="rounded-lg border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-500/10"
                      >
                        Mark Success
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleQuickAiUpdate(a.id, "FAILED")}
                        className="rounded-lg border border-rose-500/40 px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-500/10"
                      >
                        Mark Failed
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Calving History */}
      <div className="rounded-2xl border border-border/70 bg-card/60 p-4 space-y-2.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          Calving & Newborn Calf History ({overview?.calvingHistory.length || 0})
        </h4>
        {!overview || overview.calvingHistory.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted-foreground">
            No calving events recorded yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {overview.calvingHistory.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 p-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-foreground">
                    Calved {formatDateDisplay(c.actualCalvingDate)}
                    {c.calvingTime ? ` at ${c.calvingTime}` : ""} · {c.calvingOutcome}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {c.calfCowNumber ? `Calf #${c.calfCowNumber}` : "Calf"} ({c.calfSex || "—"})
                    {c.placentaStatus ? ` · Placenta: ${c.placentaStatus}` : ""}
                    {c.gestationDays ? ` · Gestation: ${c.gestationDays}d` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-800">
                  Completed
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
