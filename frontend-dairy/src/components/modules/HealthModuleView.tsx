import React, { useState, useMemo } from "react";
import {
  HeartPulse,
  Plus,
  AlertTriangle,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Pill,
  FileText,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Animal } from "@/types/farm";
import { useAuth } from "@/context/AuthContext";

interface HealthModuleViewProps {
  animals: Animal[];
  onOpenQuickHealth: () => void;
  onSelectAnimal: (animal: Animal) => void;
}

type HealthCategoryFilter = "ALL" | "VACCINATION" | "TREATMENT" | "DEWORMING" | "RECORDS";

export function HealthModuleView({
  animals,
  onOpenQuickHealth,
  onSelectAnimal,
}: HealthModuleViewProps) {
  const { isOwner } = useAuth();
  const [categoryFilter, setCategoryFilter] = useState<HealthCategoryFilter>("ALL");

  const sickAnimals = useMemo(
    () =>
      animals.filter(
        (a) => a.status === "Sick" || a.status === "Needs check"
      ),
    [animals]
  );
  const healthyCount = useMemo(
    () => animals.filter((a) => a.status === "Healthy").length,
    [animals]
  );

  // Derive real health events from animal records
  const healthEvents = useMemo(() => {
    const events: Array<{
      id: string;
      animal: Animal;
      cowTag: string;
      recordType: "Vaccination" | "Treatment" | "Deworming" | "Health Check";
      date: string;
      detail: string;
      vetInfo: string;
      status: string;
    }> = [];

    for (const a of animals) {
      if (a.lastVaccinationDate || a.lastVaccineName) {
        events.push({
          id: `${a.id}-vac`,
          animal: a,
          cowTag: a.tag,
          recordType: "Vaccination",
          date: a.lastVaccinationDate || "Recorded",
          detail: a.lastVaccineName || a.vaccinationStatus || "Vaccination",
          vetInfo: a.vaccinationStatus || "Completed",
          status: a.status,
        });
      }
      if (a.medicineUsed) {
        const isDeworm = a.medicineUsed.toLowerCase().includes("helm") || a.medicineUsed.toLowerCase().includes("deworm");
        events.push({
          id: `${a.id}-med`,
          animal: a,
          cowTag: a.tag,
          recordType: isDeworm ? "Deworming" : "Treatment",
          date: a.lastHealthCheck || "Recorded",
          detail: `${a.medicineUsed}${a.medicineDose ? ` (${a.medicineDose})` : ""}`,
          vetInfo: a.remarks || a.pen || "Veterinary",
          status: a.status,
        });
      } else if (a.lastHealthCheck || a.status === "Sick" || a.status === "Needs check") {
        events.push({
          id: `${a.id}-chk`,
          animal: a,
          cowTag: a.tag,
          recordType: "Health Check",
          date: a.lastHealthCheck || "Active",
          detail: a.remarks || (a.status === "Healthy" ? "Routine checkup" : "Clinical follow-up"),
          vetInfo: a.pen || "Main Barn",
          status: a.status,
        });
      }
    }

    return events.filter((ev) => {
      if (categoryFilter === "ALL" || categoryFilter === "RECORDS") return true;
      if (categoryFilter === "VACCINATION") return ev.recordType === "Vaccination";
      if (categoryFilter === "TREATMENT") return ev.recordType === "Treatment" || ev.recordType === "Health Check";
      if (categoryFilter === "DEWORMING") return ev.recordType === "Deworming";
      return true;
    });
  }, [animals, categoryFilter]);

  const shortcuts: Array<{
    id: HealthCategoryFilter;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
    text: string;
  }> = [
    { id: "VACCINATION", label: "Vaccination", icon: Syringe, bg: "bg-[#E6F3EB]", text: "text-[#21875D]" },
    { id: "TREATMENT", label: "Treatments", icon: Stethoscope, bg: "bg-[#FBE5EB]", text: "text-[#D85C78]" },
    { id: "DEWORMING", label: "Deworming", icon: Pill, bg: "bg-[#FFF0D7]", text: "text-[#D49A22]" },
    { id: "RECORDS", label: "Health Records", icon: FileText, bg: "bg-[#E6F1FA]", text: "text-[#4389BB]" },
  ];

  return (
    <div className="space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-full bg-[#FBE5EB] text-[#D85C78]">
              <HeartPulse className="size-5" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#18343B]">
                Health Reports &amp; Care
              </h1>
              <p className="text-xs text-[#738087]">
                Vaccinations, treatments, deworming &amp; clinical follow-ups
              </p>
            </div>
          </div>
        </div>

        {!isOwner && (
          <Button
            onClick={onOpenQuickHealth}
            className="h-11 gap-2 rounded-xl bg-[#E99A20] hover:bg-[#C77C12] px-4 text-xs sm:text-sm font-semibold text-white shadow-xs active:scale-95"
          >
            <Plus className="size-4 stroke-[2.5]" />
            Record Health Check
          </Button>
        )}
      </div>

      {/* Category Shortcuts (Right Reference Style: Circular Pastel Icons) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          const isSelected = categoryFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                setCategoryFilter((prev) => (prev === item.id ? "ALL" : item.id))
              }
              className={`flex items-center gap-3 rounded-[18px] border p-3.5 text-left transition-all active:scale-[0.98] ${
                isSelected
                  ? "border-[#E99A20] bg-[#FFF7EF] ring-2 ring-[#F2A928]/25"
                  : "border-[#ECE7E0] bg-white hover:border-[#F2A928]"
              }`}
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-full ${item.bg} ${item.text}`}
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[#18343B] truncate">
                  {item.label}
                </p>
                <p className="text-[11px] text-[#738087]">
                  {isSelected ? "Active filter" : "Tap to filter"}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Health Overview KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-[18px] border border-[#ECE7E0] bg-[#E6F3EB]/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#738087]">
            Healthy Animals
          </p>
          <p className="mt-1 text-2xl font-bold text-[#21875D]">{healthyCount}</p>
          <p className="mt-0.5 text-[11px] text-[#738087]">In active herd</p>
        </div>

        <div className="rounded-[18px] border border-[#ECE7E0] bg-[#FBE5EB]/70 p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#738087]">
            Needs Attention
          </p>
          <p className="mt-1 text-2xl font-bold text-[#D94B55]">
            {sickAnimals.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#D85C78] font-medium">
            Daily follow-up
          </p>
        </div>

        <div className="rounded-[18px] border border-[#ECE7E0] bg-[#FFF0D7]/75 p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#738087]">
            Vaccination Logs
          </p>
          <p className="mt-1 text-2xl font-bold text-[#C77C12]">
            {animals.filter((a) => a.lastVaccinationDate || a.lastVaccineName).length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#738087]">Recorded batches</p>
        </div>

        <div className="rounded-[18px] border border-[#ECE7E0] bg-[#E6F1FA]/75 p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#738087]">
            Total Health Events
          </p>
          <p className="mt-1 text-2xl font-bold text-[#4389BB]">
            {healthEvents.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#738087]">Filtered records</p>
        </div>
      </div>

      {/* Urgent Sick Animals Banner */}
      {sickAnimals.length > 0 && (
        <div className="rounded-[20px] border border-[#D94B55]/30 bg-[#FBE5EB]/55 p-4 space-y-3">
          <div className="flex items-center gap-2 text-[#D94B55]">
            <AlertTriangle className="size-5" />
            <p className="text-sm font-bold">
              {sickAnimals.length} animals currently require health follow-up
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {sickAnimals.map((animal) => (
              <div
                key={animal.id}
                onClick={() => onSelectAnimal(animal)}
                className="flex items-center justify-between rounded-2xl border border-[#ECE7E0] bg-white p-3 hover:border-[#D94B55] cursor-pointer transition-all"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-xs text-[#18343B]">
                      Cow #{animal.tag}
                    </p>
                    <span className="rounded-full bg-[#FBE5EB] px-2 py-0.5 text-[10px] font-semibold text-[#D94B55]">
                      {animal.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#738087]">
                    Pen: {animal.pen || "General"} · {animal.breed}
                  </p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-xl text-xs font-semibold border-[#D94B55]/30 text-[#D94B55] hover:bg-[#FBE5EB]"
                >
                  Inspect
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Health Events (Clean White Minimal Table / Mobile Cards) */}
      <div className="rounded-[20px] border border-[#ECE7E0] bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECE7E0] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#18343B] flex items-center gap-2">
              <ShieldCheck className="size-4.5 text-[#D85C78]" />
              <span>Recent Health Events</span>
            </h2>
            <p className="text-xs text-[#738087]">
              Vaccinations, medicines, and checkups from farm records
            </p>
          </div>

          {categoryFilter !== "ALL" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCategoryFilter("ALL")}
              className="h-8 rounded-xl border-[#ECE7E0] text-xs font-semibold text-[#18343B]"
            >
              Show All Events
            </Button>
          )}
        </div>

        {healthEvents.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#738087]">
            No health events found for the selected category.
          </p>
        ) : (
          <>
            {/* Mobile Record Cards */}
            <div className="space-y-2.5 md:hidden">
              {healthEvents.slice(0, 25).map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => onSelectAnimal(ev.animal)}
                  className="flex items-center justify-between rounded-2xl border border-[#ECE7E0] bg-[#FAF7F2]/60 p-3 cursor-pointer hover:border-[#E99A20] transition-all"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#C77C12]">
                        Cow #{ev.cowTag}
                      </span>
                      <span className="rounded-full bg-[#FFF0D7] px-2 py-0.5 text-[10px] font-semibold text-[#C77C12]">
                        {ev.recordType}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#18343B] truncate">
                      {ev.detail}
                    </p>
                    <p className="text-[11px] text-[#738087]">
                      {ev.date} · {ev.vetInfo}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-[#738087]" />
                </div>
              ))}
            </div>

            {/* Desktop Clean Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECE7E0] bg-[#FFF7EF] text-[11px] font-bold uppercase tracking-wider text-[#738087]">
                    <th className="px-3.5 py-3">Cow Number</th>
                    <th className="px-3.5 py-3">Record Type</th>
                    <th className="px-3.5 py-3">Date</th>
                    <th className="px-3.5 py-3">Treatment / Vaccine</th>
                    <th className="px-3.5 py-3">Veterinary / Pen</th>
                    <th className="px-3.5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE7E0]">
                  {healthEvents.slice(0, 30).map((ev) => (
                    <tr
                      key={ev.id}
                      onClick={() => onSelectAnimal(ev.animal)}
                      className="cursor-pointer transition-colors hover:bg-[#FFF7EF]/60"
                    >
                      <td className="px-3.5 py-3 font-bold text-[#C77C12]">
                        Cow #{ev.cowTag}
                      </td>
                      <td className="px-3.5 py-3">
                        <span className="rounded-full bg-[#FFF0D7] px-2.5 py-0.5 text-[11px] font-semibold text-[#C77C12]">
                          {ev.recordType}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-[#738087]">{ev.date}</td>
                      <td className="px-3.5 py-3 font-semibold text-[#18343B]">
                        {ev.detail}
                      </td>
                      <td className="px-3.5 py-3 text-[#738087]">{ev.vetInfo}</td>
                      <td className="px-3.5 py-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            ev.status === "Healthy"
                              ? "bg-[#E6F3EB] text-[#21875D]"
                              : "bg-[#FBE5EB] text-[#D94B55]"
                          }`}
                        >
                          {ev.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
