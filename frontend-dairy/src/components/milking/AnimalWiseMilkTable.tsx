import React from "react";
import { Search, Loader2, AlertCircle, Milk, Edit3 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface AnimalWiseMilkRow {
  animalId: string;
  cowNumber: string;
  animalName?: string;
  groupName?: string;
  morningLitres: number;
  eveningLitres: number;
  totalLitres: number;
  morningRecorded: boolean;
  eveningRecorded: boolean;
}

interface AnimalWiseMilkTableProps {
  rows: AnimalWiseMilkRow[];
  isLoading?: boolean;
  error?: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedGroup?: string;
  onGroupChange?: (group: string) => void;
  morningTotal: number;
  eveningTotal: number;
  grossTotal: number;
  isOwner: boolean;
  onEditCow?: (cowNumber: string) => void;
  emptyMessage?: string;
}

const GROUPS = ["ALL", "A", "B", "C", "D", "E", "F"];

export function AnimalWiseMilkTable({
  rows,
  isLoading = false,
  error = null,
  searchQuery,
  onSearchChange,
  selectedGroup = "ALL",
  onGroupChange,
  morningTotal,
  eveningTotal,
  grossTotal,
  isOwner,
  onEditCow,
  emptyMessage = "No milk records found for the selected period.",
}: AnimalWiseMilkTableProps) {
  return (
    <div className="rounded-[20px] border border-[#ECE7E0] bg-white shadow-xs overflow-hidden">
      {/* Search & Group Filter Bar */}
      <div className="flex flex-col gap-2.5 border-b border-[#ECE7E0] bg-[#FAF7F2]/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#738087]" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by Cow Number..."
            className="h-10 rounded-xl border-[#ECE7E0] bg-white pl-9 text-xs sm:text-sm font-medium text-[#18343B]"
          />
        </div>

        {onGroupChange && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {GROUPS.map((grp) => {
              const active = selectedGroup === grp;
              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => onGroupChange(grp)}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#E99A20] text-white"
                      : "bg-white border border-[#ECE7E0] text-[#738087] hover:bg-[#FFF0D7] hover:text-[#18343B]"
                  }`}
                >
                  {grp === "ALL" ? "All Groups" : `Grp ${grp}`}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* States: Loading / Error / Empty / Table */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-12 text-xs text-[#738087]">
          <Loader2 className="size-6 animate-spin text-[#E99A20] mb-2" />
          <span>Loading animal-wise milk records...</span>
        </div>
      ) : error ? (
        <div className="flex items-center gap-2.5 m-4 rounded-xl border border-[#D94B55]/30 bg-[#FBE5EB] p-3.5 text-xs font-medium text-[#D94B55]">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : rows.length === 0 ? (
        <div className="py-12 px-4 text-center text-xs text-[#738087]">
          <Milk className="size-7 text-[#738087]/40 mx-auto mb-2" />
          <p className="font-semibold text-[#18343B]">{emptyMessage}</p>
          <p className="mt-1 text-[11px]">
            Try changing the date, reporting period, or Cow Number filter.
          </p>
        </div>
      ) : (
        <div className="max-h-[460px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className="sticky top-0 z-10 bg-[#FFF7EF] border-b border-[#ECE7E0] text-[11px] font-bold uppercase tracking-wider text-[#738087]">
              <tr>
                <th className="px-3 py-3 sm:px-4">Cow Number</th>
                <th className="px-3 py-3 sm:px-4 text-right">Morning Milk</th>
                <th className="px-3 py-3 sm:px-4 text-right">Evening Milk</th>
                <th className="px-3 py-3 sm:px-4 text-right">Total Milk</th>
                {!isOwner && onEditCow && (
                  <th className="px-3 py-3 sm:px-4 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECE7E0]">
              {rows.map((row) => (
                <tr
                  key={row.animalId}
                  className="transition-colors hover:bg-[#FFF7EF]/60"
                >
                  <td className="px-3 py-2.5 sm:px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#C77C12]">
                        #{row.cowNumber}
                      </span>
                      {row.groupName && (
                        <span className="hidden sm:inline-block rounded-md bg-[#FAF7F2] border border-[#ECE7E0] px-1.5 py-0.5 text-[10px] font-medium text-[#738087]">
                          {row.groupName}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 sm:px-4 text-right font-medium text-[#18343B] tabular-nums">
                    {row.morningRecorded ? `${row.morningLitres.toFixed(1)} L` : "—"}
                  </td>
                  <td className="px-3 py-2.5 sm:px-4 text-right font-medium text-[#18343B] tabular-nums">
                    {row.eveningRecorded ? `${row.eveningLitres.toFixed(1)} L` : "—"}
                  </td>
                  <td className="px-3 py-2.5 sm:px-4 text-right font-bold text-[#21875D] tabular-nums">
                    {row.totalLitres.toFixed(1)} L
                  </td>
                  {!isOwner && onEditCow && (
                    <td className="px-3 py-2.5 sm:px-4 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => onEditCow(row.cowNumber)}
                        className="h-7 px-2 text-xs font-semibold text-[#C77C12] hover:bg-[#FFF0D7]"
                      >
                        <Edit3 className="size-3.5 mr-1" />
                        Edit
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 z-10 border-t-2 border-[#ECE7E0] bg-[#FFF0D7]/90 font-bold text-[#18343B]">
              <tr>
                <td className="px-3 py-2.5 sm:px-4 text-xs">
                  Total ({rows.length} {rows.length === 1 ? "animal" : "animals"})
                </td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-xs sm:text-sm">
                  {morningTotal.toFixed(1)} L
                </td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-xs sm:text-sm">
                  {eveningTotal.toFixed(1)} L
                </td>
                <td className="px-3 py-2.5 sm:px-4 text-right tabular-nums text-xs sm:text-sm text-[#C77C12]">
                  {grossTotal.toFixed(1)} L
                </td>
                {!isOwner && onEditCow && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
