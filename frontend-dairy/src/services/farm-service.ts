import type {
  Animal,
  MilkRecord,
  StockItem,
  FarmAlert,
  UpdateAnimalData,
  ChangeLifecycleStatusData,
  AnimalMilkRecordItem,
  AnimalFeedRecordItem,
  TimelineEvent,
  LifecycleStatus,
  AnimalGroup,
  FeedItem,
  StockBalance,
  StockTransaction,
  FeedStockReport,
  FeedItemDetail,
  AiAttempt,
  PregnancyRecord,
  CalvingRecord,
  AnimalPregnancyOverview,
  HerdPregnancySummary,
  MilkGroupConfig,
  MilkGroupHistoryItem,
  GroupReviewOverview,
  GrowthStageConfig,
  AnimalGrowthOverview,
  PerformanceOverview,
  Medicine,
  MedicineTransaction,
  MilkSummary,
  BulkMilkRecordItem,
} from "@/types/farm";
import { farmStore, INITIAL_FIELDS } from "./farm-store";
import { milkWeek } from "@/lib/farm-data";
import { authService } from "./auth-service";
import { apiUrl } from "@/lib/api-config";

function getAuthHeaders(): HeadersInit {
  const token = authService.getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 25000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error(
        "Request timed out. Please refresh to verify whether the record was saved before retrying.",
      );
    }
    throw new Error("Connection lost. Your record has not been confirmed as saved.");
  } finally {
    clearTimeout(timer);
  }
}

async function parseErrorResponse(response: Response, fallbackMsg: string): Promise<string> {
  if (response.status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  const errJson = await response.json().catch(() => null);
  if (errJson?.errors && Array.isArray(errJson.errors) && errJson.errors.length > 0) {
    return `${errJson.message || fallbackMsg}: ${errJson.errors.join(", ")}`;
  }
  if (response.status === 409 && !errJson?.message) {
    return "This record was updated by another user or already exists. Refresh the latest information before making changes.";
  }
  return errJson?.message || fallbackMsg;
}

export interface FarmService {
  listAnimals(params?: {
    active?: boolean;
    lifecycleStatus?: LifecycleStatus;
    search?: string;
    sort?: string;
  }): Promise<Animal[]>;
  getAnimalById(id: string): Promise<Animal>;
  saveAnimal(animal: Partial<Animal>): Promise<Animal[]>;
  updateAnimal(id: string, data: UpdateAnimalData): Promise<Animal>;
  deleteAnimal(idOrTag: string, reason?: string): Promise<{ success: boolean; message: string }>;
  changeLifecycleStatus(id: string, data: ChangeLifecycleStatusData): Promise<Animal>;
  getAnimalMilkRecords(animalId: string): Promise<AnimalMilkRecordItem[]>;
  getAnimalFeedRecords(animalId: string): Promise<AnimalFeedRecordItem[]>;
  getAnimalHistory(animalId: string): Promise<TimelineEvent[]>;
  addAnimalHistory(
    animalIdOrTag: string,
    data: {
      eventType: string;
      eventDate: string;
      title: string;
      detail?: string;
      badge?: string;
    }
  ): Promise<TimelineEvent>;
  getDashboard(): Promise<{
    milkToday: number;
    totalAnimals: number;
    lactating: number;
    pregnant: number;
    sick: number;
    feedUsedToday: number;
    totalStockKg: number;
    lowStockCount: number;
    urgentAlertsCount: number;
  }>;
  getMilkWeek(): Promise<typeof milkWeek>;
  getMilkRecords(): Promise<MilkRecord[]>;
  recordMilk(record: Omit<MilkRecord, "id" | "recordedAt">): Promise<MilkRecord>;
  getStock(): Promise<StockItem[]>;
  getAlerts(): Promise<any[]>;
  createAlert(data: {
    title: string;
    message: string;
    category?: string;
    severity?: string;
    targetRole?: string;
    targetUserId?: string;
    cowNumber?: string;
    animalId?: string;
    dueDate?: string;
  }): Promise<any>;
  markAlertAsRead(alertId: string): Promise<boolean>;
  dismissAlert(alertId: string): Promise<boolean>;

  // Real backend modules
  listGroups(): Promise<AnimalGroup[]>;
  getAnimalGroups(): Promise<AnimalGroup[]>;
  createGroup(group: Partial<AnimalGroup>): Promise<AnimalGroup>;
  listFeedItems(): Promise<FeedItem[]>;
  createFeedItem(item: Partial<FeedItem>): Promise<FeedItem>;
  getStockBalances(): Promise<StockBalance[]>;
  getStockTransactions(params?: string | {
    stockItemId?: string;
    feedItemId?: string;
    fromDate?: string;
    toDate?: string;
    transactionType?: string;
  }): Promise<StockTransaction[]>;
  getFeedStockReport(params: {
    period: "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
    fromDate?: string;
    toDate?: string;
    feedItemId?: string;
    stockItemId?: string;
  }): Promise<FeedStockReport | null>;
  getFeedItemDetail(
    id: string,
    params?: { period?: string; fromDate?: string; toDate?: string }
  ): Promise<FeedItemDetail | null>;
  updateStockMinThreshold(id: string, minThreshold: number): Promise<StockBalance>;
  recordStockTransaction(data: {
    stockItemId?: string;
    feedItemId?: string;
    itemName?: string;
    transactionType: string;
    quantity: number;
    unit?: string;
    transactionDate?: string;
    notes?: string;
    referenceType?: string;
  }): Promise<StockTransaction>;
  getMedicines(): Promise<Medicine[]>;
  recordMedicineUsage(data: {
    medicineId: string;
    animalId?: string;
    quantity: number;
    reason?: string;
    notes?: string;
  }): Promise<MedicineTransaction>;
  recordMedicineReceipt(data: {
    medicineId: string;
    quantity: number;
    batchNumber?: string;
    expiryDate?: string;
    notes?: string;
  }): Promise<MedicineTransaction>;
  getMedicineTransactions(medicineId?: string): Promise<MedicineTransaction[]>;
  getMilkSummary(): Promise<MilkSummary>;
  recordBulkMilk(data: {
    shift: string;
    recordDate: string;
    groupId?: string;
    records?: { animalId?: string; cowNumber?: string; tag?: string; litres: number; notes?: string; quality?: string }[];
    entries?: { animalId?: string; cowNumber?: string; tag?: string; litres: number; notes?: string; quality?: string }[];
  }): Promise<{ count: number; totalLitres: number; message: string }>;
  recordFeeding(data: {
    feedItemId?: string;
    feedType?: string;
    groupId?: string;
    groupName?: string;
    animalId?: string;
    quantityKg: number;
    recordDate?: string;
    notes?: string;
  }): Promise<any>;
  getFeedingRecords(date?: string): Promise<any[]>;
  getHerdPregnancySummary(filter?: string, search?: string): Promise<HerdPregnancySummary | null>;
  getAnimalPregnancyOverview(animalId: string): Promise<AnimalPregnancyOverview | null>;
  recordAiAttempt(
    animalId: string,
    data: {
      aiDate: string;
      heatDate?: string;
      bullUsed?: string;
      performedBy?: string;
      aiResult: "PENDING" | "SUCCESSFUL" | "FAILED";
      remarks?: string;
    }
  ): Promise<AiAttempt>;
  updateAiAttemptResult(
    attemptId: string,
    data: { aiResult: "PENDING" | "SUCCESSFUL" | "FAILED"; bullUsed?: string; remarks?: string }
  ): Promise<AiAttempt>;
  confirmPregnancy(
    animalId: string,
    data: {
      aiAttemptId?: string;
      confirmationDate: string;
      confirmationResult: "POSITIVE" | "NEGATIVE";
      confirmationMethod: "VETERINARY_EXAMINATION" | "ULTRASOUND" | "OTHER";
      confirmedBy?: string;
      remarks?: string;
    }
  ): Promise<PregnancyRecord>;
  recordCalving(
    animalId: string,
    data: {
      actualCalvingDate: string;
      calvingTime?: string;
      calvingOutcome: "NORMAL" | "ASSISTED" | "COMPLICATED";
      calvingDetails?: string;
      placentaStatus?: string;
      calfCowNumber?: string;
      calfSex?: "MALE" | "FEMALE";
      calfDob?: string;
      calfHealthStatus?: string;
      remarks?: string;
      registerCalf?: boolean;
    }
  ): Promise<CalvingRecord>;
  getMilkGroups(): Promise<MilkGroupConfig[]>;
  updateMilkGroup(
    id: string,
    data: {
      name?: string;
      description?: string;
      minMilkLitres?: number | null;
      maxMilkLitres?: number | null;
      active?: boolean;
    }
  ): Promise<MilkGroupConfig>;
  assignAnimalMilkGroup(
    animalId: string,
    data: { newGroupCode: string; reason: string; effectiveDate?: string }
  ): Promise<MilkGroupHistoryItem>;
  getMilkGroupHistory(animalId?: string): Promise<MilkGroupHistoryItem[]>;
  getReviewSettings(): Promise<{ reviewIntervalDays: number }>;
  updateReviewSettings(reviewIntervalDays: number): Promise<{ reviewIntervalDays: number }>;
  getGroupReviews(status?: string): Promise<GroupReviewOverview | null>;
  completeGroupReview(
    animalId: string,
    data: { newGroupCode?: string; reason?: string; reviewDate?: string; reviewNotes?: string }
  ): Promise<any>;
  getGrowthStages(): Promise<GrowthStageConfig[]>;
  saveGrowthStage(
    id: string | null,
    data: {
      name: string;
      minWeightKg: number;
      maxWeightKg?: number | null;
      targetBreed?: string;
      description?: string;
      active?: boolean;
    }
  ): Promise<GrowthStageConfig>;
  getAnimalGrowthOverview(animalId: string): Promise<AnimalGrowthOverview | null>;
  recordAnimalWeight(
    animalId: string,
    data: {
      measurementDate: string;
      currentWeightKg: number;
      growthStageId?: string;
      remarks?: string;
    }
  ): Promise<any>;
  assignAnimalGrowthStage(
    animalId: string,
    data: { growthStageId: string; effectiveDate?: string; reason?: string }
  ): Promise<any>;
  getPerformanceOverview(params?: { period?: string; filter?: string; search?: string }): Promise<PerformanceOverview | null>;
}

export const farmService: FarmService = {
  async listAnimals(params): Promise<Animal[]> {
    try {
      const query = new URLSearchParams();
      if (params?.active !== undefined) query.set("active", String(params.active));
      if (params?.lifecycleStatus) query.set("lifecycleStatus", params.lifecycleStatus);
      if (params?.sort) query.set("sort", params.sort);
      else query.set("sort", "createdAt,desc");

      const url = apiUrl(`/animals/all${query.toString() ? `?${query.toString()}` : ""}`);
      const response = await fetch(url, {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.success && Array.isArray(json.data)) {
          farmStore.setAnimals(json.data);
          return json.data;
        }
      }
    } catch {
      // Backend offline fallback to local reactive store
    }
    return farmStore.getAnimals();
  },

  async getAnimalById(id: string): Promise<Animal> {
    try {
      const response = await fetch(apiUrl(`/animals/${id}`), {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.success && json.data) {
          return json.data;
        }
      }
    } catch {
      // Offline fallback
    }
    const found = farmStore.getAnimals().find((a) => a.id === id);
    if (!found) {
      throw new Error(`Animal ${id} not found.`);
    }
    return found;
  },

  async saveAnimal(animal: Partial<Animal>): Promise<Animal[]> {
    const response = await fetchWithTimeout(apiUrl("/animals"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        ...animal,
        name: animal.name || animal.tag,
      }),
    });
    if (!response.ok) {
      throw new Error(await parseErrorResponse(response, "Failed to save animal."));
    }
    const res = await response.json();
    if (!res.success || !res.data) {
      throw new Error(res.message || "Failed to save animal.");
    }
    return farmStore.saveAnimal(res.data);
  },

  async updateAnimal(id: string, data: UpdateAnimalData): Promise<Animal> {
    const response = await fetchWithTimeout(apiUrl(`/animals/${id}`), {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(await parseErrorResponse(response, "Failed to update animal."));
    }
    const res = await response.json();
    if (!res.success || !res.data) {
      throw new Error(res.message || "Failed to update animal.");
    }
    farmStore.saveAnimal(res.data);
    return res.data;
  },

  async deleteAnimal(idOrTag: string, reason?: string): Promise<{ success: boolean; message: string }> {
    const q = reason ? `?reason=${encodeURIComponent(reason)}` : "";
    const response = await fetchWithTimeout(apiUrl(`/animals/${encodeURIComponent(idOrTag)}${q}`), {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if (response.ok) {
      const res = await response.json();
      farmStore.removeAnimal(idOrTag);
      return { success: true, message: res.message || "Animal archived successfully" };
    }
    throw new Error(await parseErrorResponse(response, "Failed to delete/archive animal."));
  },

  async changeLifecycleStatus(
    id: string,
    data: ChangeLifecycleStatusData,
  ): Promise<Animal> {
    const response = await fetchWithTimeout(apiUrl(`/animals/${id}/lifecycle`), {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(await parseErrorResponse(response, "Failed to change lifecycle status."));
    }
    const res = await response.json();
    if (!res.success || !res.data) {
      throw new Error(res.message || "Failed to change lifecycle status.");
    }
    farmStore.saveAnimal(res.data);
    return res.data;
  },

  async getAnimalMilkRecords(animalId: string): Promise<AnimalMilkRecordItem[]> {
    try {
      const response = await fetch(apiUrl(`/animals/${animalId}/milk`), {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.success && Array.isArray(json.data)) {
          return json.data;
        }
      }
    } catch {
      // Fallback
    }
    return [];
  },

  async getAnimalFeedRecords(animalId: string): Promise<AnimalFeedRecordItem[]> {
    try {
      const response = await fetch(apiUrl(`/animals/${animalId}/feed`), {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.success && Array.isArray(json.data)) {
          return json.data;
        }
      }
    } catch {
      // Fallback
    }
    return [];
  },

  async getAnimalHistory(animalId: string): Promise<TimelineEvent[]> {
    try {
      const response = await fetch(apiUrl(`/animals/${animalId}/history`), {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const json = await response.json();
        if (json.success && Array.isArray(json.data)) {
          return json.data.map((h: any) => ({
            id: h.id,
            type:
              h.eventType === "DEATH"
                ? "death"
                : h.eventType === "SALE"
                ? "sale"
                : h.eventType === "RETIREMENT"
                ? "retirement"
                : h.eventType === "VACCINATION"
                ? "vaccination"
                : h.eventType === "HEALTH_CHECK"
                ? "health"
                : h.eventType === "AI"
                ? "pregnancy"
                : h.eventType === "BIRTH"
                ? "added"
                : "lifecycle",
            title: h.title,
            date: h.eventDate,
            detail: h.detail,
            badge: h.badge,
          }));
        }
      }
    } catch {
      // Fallback
    }
    return [];
  },

  async addAnimalHistory(
    animalIdOrTag: string,
    data: {
      eventType: string;
      eventDate: string;
      title: string;
      detail?: string;
      badge?: string;
    }
  ): Promise<TimelineEvent> {
    const res = await fetchWithTimeout(
      apiUrl(`/animals/${encodeURIComponent(animalIdOrTag)}/history`),
      {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to save history event."));
    }
    const j = await res.json();
    if (!j.success || !j.data) {
      throw new Error(j.message || "Failed to save history event.");
    }
    return j.data;
  },

  async getDashboard() {
    let animals = farmStore.getAnimals().filter((a) => a.active !== false);
    try {
      const res = await fetch(apiUrl("/animals/all?active=true"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) {
          animals = j.data;
        }
      }
    } catch {}

    let milkToday = 0;
    try {
      const milkRes = await fetch(apiUrl("/milk/summary"), { headers: getAuthHeaders() });
      if (milkRes.ok) {
        const j = await milkRes.json();
        if (j.success && j.data?.todayLitres !== undefined) {
          milkToday = Math.round(j.data.todayLitres);
        }
      }
    } catch {
      const milkSum = animals.reduce((sum, a) => sum + (a.yield || 0), 0);
      milkToday = Math.round(milkSum > 0 ? milkSum : 0);
    }

    let totalStockKg = 0;
    let lowStockCount = 0;
    try {
      const stockRes = await fetch(apiUrl("/stock"), { headers: getAuthHeaders() });
      if (stockRes.ok) {
        const j = await stockRes.json();
        if (j.success && Array.isArray(j.data)) {
          const balances: StockBalance[] = j.data;
          totalStockKg = balances.reduce((sum, b) => sum + (b.currentStock || 0), 0);
          lowStockCount = balances.filter((b) => b.lowStock).length;
        }
      }
    } catch {
      const stock = farmStore.getStock();
      totalStockKg = stock.reduce((sum, s) => sum + s.amount, 0);
      lowStockCount = stock.filter((s) => s.trend === "low").length;
    }

    let feedUsedToday = 0;
    try {
      const today = new Date().toISOString().split("T")[0];
      const feedRes = await fetch(apiUrl(`/feeding?date=${today}`), { headers: getAuthHeaders() });
      if (feedRes.ok) {
        const j = await feedRes.json();
        if (j.success && Array.isArray(j.data)) {
          feedUsedToday = j.data.reduce((sum: number, f: any) => sum + (f.quantityKg || 0), 0);
        }
      }
    } catch {}

    const lactating = animals.filter((a) => a.type === "Lactating").length;
    const pregnant = animals.filter((a) => a.type === "Pregnant").length;
    const sick = animals.filter((a) => a.status === "Sick" || a.status === "Needs check").length;
    const alerts = farmStore.getAlerts();
    const urgentAlerts = alerts.filter((a) => a.level === "Urgent").length;

    return {
      milkToday,
      totalAnimals: animals.length,
      lactating,
      pregnant,
      sick,
      feedUsedToday: Math.round(feedUsedToday),
      totalStockKg: Math.round(totalStockKg),
      lowStockCount,
      urgentAlertsCount: urgentAlerts,
    };
  },

  async getMilkWeek() {
    return milkWeek;
  },

  async getMilkRecords() {
    try {
      const res = await fetch(apiUrl("/milk"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) {
          return j.data.map((r: any) => ({
            id: r.id,
            animalId: r.animalId,
            animalName: r.animalName || r.animalTag,
            tag: r.animalTag,
            session: (r.shift === "EVENING" ? "Evening" : "Morning") as "Morning" | "Evening",
            litres: r.litres,
            recordedAt: r.recordDate,
            quality: (r.quality === "CHECK_NEEDED" ? "Check needed" : "Normal") as "Normal" | "Check needed",
          }));
        }
      }
    } catch {}
    return farmStore.getMilkRecords();
  },

  async recordMilk(record: any) {
    const targetDate = record.recordDate || record.date || new Date().toISOString().split("T")[0];
    const shiftVal = record.shift || record.session || "Morning";
    const normalizedShift = String(shiftVal).toLowerCase().includes("eve") ? "Evening" : "Morning";

    const res = await fetchWithTimeout(apiUrl("/milk"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        animalId: record.animalId,
        cowNumber: record.cowNumber || record.tag,
        tag: record.tag || record.cowNumber,
        litres: record.litres,
        shift: normalizedShift,
        recordDate: targetDate,
        quality: record.quality || "Normal",
        notes: record.notes,
      }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorResponse(res, "Failed to record milk."));
    }
    const j = await res.json();
    if (!j.success || !j.data) {
      throw new Error(j.message || "Failed to record milk.");
    }
    const persisted: MilkRecord = {
      id: j.data.id,
      animalId: j.data.animalId,
      animalName: j.data.animalName || record.animalName,
      tag: j.data.animalTag || record.tag,
      session: normalizedShift,
      litres: j.data.litres,
      recordedAt: j.data.recordDate,
      quality: record.quality || "Normal",
    };
    farmStore.recordMilk(persisted);
    return persisted;
  },

  async getStock() {
    return farmStore.getStock();
  },

  async getAlerts(): Promise<any[]> {
    try {
      const res = await fetch(apiUrl("/alerts"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return farmStore.getAlerts();
  },

  async createAlert(data: {
    title: string;
    message: string;
    category?: string;
    severity?: string;
    targetRole?: string;
    targetUserId?: string;
    cowNumber?: string;
    animalId?: string;
    dueDate?: string;
  }): Promise<any> {
    const res = await fetch(apiUrl("/alerts"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) {
      throw new Error(j.message || "Failed to create farm alert");
    }
    return j.data;
  },

  async markAlertAsRead(alertId: string): Promise<boolean> {
    try {
      const res = await fetch(apiUrl(`/alerts/${alertId}/read`), {
        method: "PATCH",
        headers: getAuthHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async dismissAlert(alertId: string): Promise<boolean> {
    try {
      const res = await fetch(apiUrl(`/alerts/${alertId}`), {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // -------------------------------------------------------------
  // Groups
  // -------------------------------------------------------------
  async listGroups(): Promise<AnimalGroup[]> {
    try {
      const res = await fetch(apiUrl("/groups"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [
      { id: "grp-1", name: "ଗୋଠ କ (Group A - High Lactating)", code: "GRP-A", animalCount: 18 },
      { id: "grp-2", name: "ଗୋଠ ଖ (Group B - Moderate Lactating)", code: "GRP-B", animalCount: 14 },
      { id: "grp-3", name: "ଶୁଖିଲା ଗାଈ (Dry Cows)", code: "GRP-C", animalCount: 6 },
      { id: "grp-4", name: "ବାଛୁରୀ (Calves & Young)", code: "GRP-D", animalCount: 10 },
    ];
  },

  async getAnimalGroups(): Promise<AnimalGroup[]> {
    return this.listGroups();
  },

  async createGroup(group: Partial<AnimalGroup>): Promise<AnimalGroup> {
    const res = await fetch(apiUrl("/groups"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(group),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to create group");
    return j.data;
  },

  // -------------------------------------------------------------
  // Feed Items Master
  // -------------------------------------------------------------
  async listFeedItems(): Promise<FeedItem[]> {
    try {
      const res = await fetch(apiUrl("/feed-items"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [
      { id: "feed-1", englishName: "Dry Straw", localName: "ନଡ଼ା (Nada)", displayName: "ନଡ଼ା · Dry Straw (Nada)", category: "ROUGHAGE", unit: "KG" },
      { id: "feed-2", englishName: "Wheat Bran", localName: "ଚୋକଡ଼ା (Chokada)", displayName: "ଚୋକଡ଼ା · Wheat Bran (Chokada)", category: "CONCENTRATE", unit: "KG" },
      { id: "feed-3", englishName: "Green Fodder (Hybrid Napier)", localName: "ହାଇବ୍ରିଡ ନେପିୟର ଘାସ", displayName: "ନେପିୟର ଘାସ · Green Fodder", category: "GREEN_FODDER", unit: "KG" },
      { id: "feed-4", englishName: "Corn Silage", localName: "ମକା ସାଇଲେଜ୍ (Corn Silage)", displayName: "ମକା ସାଇଲେଜ୍ · Corn Silage", category: "SILAGE", unit: "KG" },
      { id: "feed-5", englishName: "Mineral Mixture", localName: "ଧାତବ ଲବଣ ମିଶ୍ରଣ", displayName: "ଖଣିଜ ଲବଣ · Mineral Mix", category: "SUPPLEMENT", unit: "KG" },
    ];
  },

  async createFeedItem(item: Partial<FeedItem>): Promise<FeedItem> {
    const res = await fetch(apiUrl("/feed-items"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(item),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to create feed item");
    return j.data;
  },

  // -------------------------------------------------------------
  // Stock Balances & Ledger Transactions
  // -------------------------------------------------------------
  async getStockBalances(): Promise<StockBalance[]> {
    try {
      const res = await fetch(apiUrl("/stock"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [
      {
        feedItemId: "feed-1",
        englishName: "Dry Straw",
        localName: "ନଡ଼ା (Nada)",
        displayName: "ନଡ଼ା · Dry Straw (Nada)",
        category: "ROUGHAGE",
        unit: "KG",
        openingStock: 40,
        totalAdded: 60,
        totalConsumed: 30,
        currentStock: 70,
        minimumThreshold: 50,
        lowStock: false,
      },
      {
        feedItemId: "feed-2",
        englishName: "Wheat Bran",
        localName: "ଚୋକଡ଼ା (Chokada)",
        displayName: "ଚୋକଡ଼ା · Wheat Bran (Chokada)",
        category: "CONCENTRATE",
        unit: "KG",
        openingStock: 100,
        totalAdded: 250,
        totalConsumed: 120,
        currentStock: 230,
        minimumThreshold: 100,
        lowStock: false,
      },
    ];
  },

  async getStockTransactions(
    params?:
      | string
      | {
          stockItemId?: string;
          feedItemId?: string;
          fromDate?: string;
          toDate?: string;
          transactionType?: string;
        }
  ): Promise<StockTransaction[]> {
    try {
      const qs = new URLSearchParams();
      if (typeof params === "string" && params) {
        qs.set("feedItemId", params);
      } else if (params && typeof params === "object") {
        if (params.stockItemId) qs.set("stockItemId", params.stockItemId);
        if (params.feedItemId) qs.set("feedItemId", params.feedItemId);
        if (params.fromDate) qs.set("fromDate", params.fromDate);
        if (params.toDate) qs.set("toDate", params.toDate);
        if (params.transactionType && params.transactionType !== "ALL") {
          qs.set("transactionType", params.transactionType);
        }
      }
      const query = qs.toString();
      const url = apiUrl(`/stock/transactions${query ? `?${query}` : ""}`);
      const res = await fetch(url, { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  async getFeedStockReport(params: {
    period: "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
    fromDate?: string;
    toDate?: string;
    feedItemId?: string;
    stockItemId?: string;
  }): Promise<FeedStockReport | null> {
    try {
      const qs = new URLSearchParams();
      qs.set("period", params.period);
      if (params.fromDate) qs.set("fromDate", params.fromDate);
      if (params.toDate) qs.set("toDate", params.toDate);
      if (params.feedItemId) qs.set("feedItemId", params.feedItemId);
      if (params.stockItemId) qs.set("stockItemId", params.stockItemId);
      const res = await fetch(apiUrl(`/stock/reports?${qs.toString()}`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },

  async getFeedItemDetail(
    id: string,
    params?: { period?: string; fromDate?: string; toDate?: string }
  ): Promise<FeedItemDetail | null> {
    try {
      const qs = new URLSearchParams();
      if (params?.period) qs.set("period", params.period);
      if (params?.fromDate) qs.set("fromDate", params.fromDate);
      if (params?.toDate) qs.set("toDate", params.toDate);
      const query = qs.toString();
      const res = await fetch(apiUrl(`/stock/items/${id}/detail${query ? `?${query}` : ""}`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },

  async updateStockMinThreshold(id: string, minThreshold: number): Promise<StockBalance> {
    const res = await fetch(apiUrl(`/stock/items/${id}/threshold`), {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify({ minThreshold }),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to update minimum stock level");
    return j.data;
  },

  async recordStockTransaction(data): Promise<StockTransaction> {
    const res = await fetch(apiUrl("/stock/transactions"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to record stock movement");
    return j.data;
  },

  // -------------------------------------------------------------
  // Medicines Inventory & Usage
  // -------------------------------------------------------------
  async getMedicines(): Promise<Medicine[]> {
    try {
      const res = await fetch(apiUrl("/medicine"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  async recordMedicineUsage(data): Promise<MedicineTransaction> {
    const res = await fetch(apiUrl("/medicine/usage"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to record medicine usage");
    return j.data;
  },

  async recordMedicineReceipt(data): Promise<MedicineTransaction> {
    const res = await fetch(apiUrl("/medicine/receipt"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to record medicine receipt");
    return j.data;
  },

  async getMedicineTransactions(medicineId?: string): Promise<MedicineTransaction[]> {
    try {
      const url = apiUrl(`/medicine/transactions${medicineId ? `?medicineId=${medicineId}` : ""}`);
      const res = await fetch(url, { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  // -------------------------------------------------------------
  // Milk Operations & Bulk Group Entry
  // -------------------------------------------------------------
  async getMilkSummary(params?: {
    period?: "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
    date?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<MilkSummary & {
    period?: string;
    startDate?: string;
    endDate?: string;
    totalLitres?: number;
    morningAnimalsCount?: number;
    eveningAnimalsCount?: number;
    animalsMilkedCount?: number;
    recordsCount?: number;
  }> {
    try {
      const qs = new URLSearchParams();
      if (params?.period) qs.set("period", params.period);
      if (params?.date) qs.set("date", params.date);
      if (params?.startDate) qs.set("startDate", params.startDate);
      if (params?.endDate) qs.set("endDate", params.endDate);
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const res = await fetch(apiUrl(`/milk/summary${query}`), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return {
      todayLitres: 0,
      morningLitres: 0,
      eveningLitres: 0,
      lactatingCowsCount: 0,
      averagePerCow: 0,
      morningAnimalsCount: 0,
      eveningAnimalsCount: 0,
      animalsMilkedCount: 0,
      recordsCount: 0,
    };
  },

  async getAnimalWiseMilkSummary(params?: {
    period?: "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
    date?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    group?: string;
  }): Promise<{
    period: string;
    startDate: string;
    endDate: string;
    morningLitres: number;
    eveningLitres: number;
    grossLitres: number;
    morningAnimalsCount: number;
    eveningAnimalsCount: number;
    totalAnimalsCount: number;
    animals: Array<{
      animalId: string;
      cowNumber: string;
      animalName: string;
      groupName: string;
      morningLitres: number;
      eveningLitres: number;
      totalLitres: number;
      morningRecorded: boolean;
      eveningRecorded: boolean;
    }>;
  }> {
    const qs = new URLSearchParams();
    if (params?.period) qs.set("period", params.period);
    if (params?.date) qs.set("date", params.date);
    if (params?.startDate) qs.set("startDate", params.startDate);
    if (params?.endDate) qs.set("endDate", params.endDate);
    if (params?.search) qs.set("search", params.search);
    if (params?.group) qs.set("group", params.group);
    const query = qs.toString() ? `?${qs.toString()}` : "";

    const res = await fetch(apiUrl(`/milk/animal-summary${query}`), {
      headers: getAuthHeaders(),
    });
    const j = await res.json();
    if (!res.ok || !j.success) {
      throw new Error(j.message || "Failed to fetch animal-wise milk records");
    }
    return j.data;
  },

  async recordBulkMilk(data: {
    shift: string;
    recordDate: string;
    groupId?: string;
    records?: { animalId?: string; cowNumber?: string; tag?: string; litres: number; notes?: string; quality?: string }[];
    entries?: { animalId?: string; cowNumber?: string; tag?: string; litres: number; notes?: string; quality?: string }[];
  }): Promise<{ count: number; totalLitres: number; message: string }> {
    const list = data.entries || data.records || [];
    const normalizedShift =
      data.shift?.toUpperCase() === "EVENING" || data.shift?.toLowerCase() === "evening"
        ? "Evening"
        : "Morning";

    const payload = {
      shift: normalizedShift,
      recordDate: data.recordDate,
      groupId: data.groupId,
      entries: list.map((item) => ({
        animalId: item.animalId,
        cowNumber: item.cowNumber || item.tag,
        tag: item.tag || item.cowNumber,
        litres: item.litres,
        notes: item.notes,
        quality: item.quality || "Normal",
      })),
      records: list.map((item) => ({
        animalId: item.animalId,
        cowNumber: item.cowNumber || item.tag,
        tag: item.tag || item.cowNumber,
        litres: item.litres,
        notes: item.notes,
        quality: item.quality || "Normal",
      })),
    };

    const res = await fetch(apiUrl("/milk/bulk"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const j = await res.json();
    if (!res.ok || !j.success) {
      throw new Error(j.message || "Failed to save milk records");
    }

    // Sync records to reactive local store
    list.forEach((item) => {
      farmStore.recordMilk({
        animalId: item.animalId || item.cowNumber || "",
        animalName: item.cowNumber || item.tag || "",
        tag: item.tag || item.cowNumber || "",
        litres: item.litres,
        session: normalizedShift as "Morning" | "Evening",
        date: data.recordDate,
        fat: 4.1,
        snf: 8.8,
        temperature: 3.8,
      });
    });

    const count = j.recordedCount ?? j.data?.length ?? list.length;
    const totalLitres = j.totalLitres !== undefined ? Number(j.totalLitres) : list.reduce((sum, e) => sum + e.litres, 0);

    return {
      count,
      totalLitres,
      message: j.message || `Successfully recorded ${count} entries (${totalLitres.toFixed(1)} L)`,
    };
  },

  // -------------------------------------------------------------
  // Feeding Records & Stock Auto-Consumption
  // -------------------------------------------------------------
  async recordFeeding(data: {
    feedItemId?: string;
    feedType?: string;
    groupId?: string;
    groupName?: string;
    animalId?: string;
    quantityKg: number;
    recordDate?: string;
    notes?: string;
  }): Promise<any> {
    const res = await fetch(apiUrl("/feeding"), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to record feeding");
    return j.data;
  },

  async getFeedingRecords(date?: string): Promise<any[]> {
    try {
      const url = apiUrl(`/feeding${date ? `?date=${date}` : ""}`);
      const res = await fetch(url, { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  // -------------------------------------------------------------
  // Breeding, Two-Stage Pregnancy Confirmation & Calving
  // -------------------------------------------------------------
  async getHerdPregnancySummary(filter = "ALL", search = ""): Promise<HerdPregnancySummary | null> {
    try {
      const qs = new URLSearchParams();
      if (filter) qs.set("filter", filter);
      if (search) qs.set("search", search);
      const res = await fetch(apiUrl(`/breeding/summary?${qs.toString()}`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },

  async getAnimalPregnancyOverview(animalId: string): Promise<AnimalPregnancyOverview | null> {
    try {
      const res = await fetch(apiUrl(`/breeding/animals/${animalId}/overview`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },

  async recordAiAttempt(
    animalId: string,
    data: {
      aiDate: string;
      heatDate?: string;
      bullUsed?: string;
      performedBy?: string;
      aiResult: "PENDING" | "SUCCESSFUL" | "FAILED";
      remarks?: string;
    }
  ): Promise<AiAttempt> {
    const res = await fetch(apiUrl(`/breeding/animals/${animalId}/ai-attempts`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to record AI attempt");
    return j.data;
  },

  async updateAiAttemptResult(
    attemptId: string,
    data: { aiResult: "PENDING" | "SUCCESSFUL" | "FAILED"; bullUsed?: string; remarks?: string }
  ): Promise<AiAttempt> {
    const res = await fetch(apiUrl(`/breeding/ai-attempts/${attemptId}/result`), {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to update AI attempt");
    return j.data;
  },

  async confirmPregnancy(
    animalId: string,
    data: {
      aiAttemptId?: string;
      confirmationDate: string;
      confirmationResult: "POSITIVE" | "NEGATIVE";
      confirmationMethod: "VETERINARY_EXAMINATION" | "ULTRASOUND" | "OTHER";
      confirmedBy?: string;
      remarks?: string;
    }
  ): Promise<PregnancyRecord> {
    const res = await fetch(apiUrl(`/breeding/animals/${animalId}/pregnancy-confirmation`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to save pregnancy confirmation");
    return j.data;
  },

  async recordCalving(
    animalId: string,
    data: {
      actualCalvingDate: string;
      calvingTime?: string;
      calvingOutcome: "NORMAL" | "ASSISTED" | "COMPLICATED";
      calvingDetails?: string;
      placentaStatus?: string;
      calfCowNumber?: string;
      calfSex?: "MALE" | "FEMALE";
      calfDob?: string;
      calfHealthStatus?: string;
      remarks?: string;
      registerCalf?: boolean;
    }
  ): Promise<CalvingRecord> {
    const res = await fetch(apiUrl(`/breeding/animals/${animalId}/calving`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.message || "Failed to record calving");
    return j.data;
  },

  // -------------------------------------------------------------
  // Manual Milk Groups, Periodic Reviews & Separate Animal Growth
  // -------------------------------------------------------------
  async getMilkGroups(): Promise<MilkGroupConfig[]> {
    try {
      const res = await fetchWithTimeout(apiUrl("/classification/milk-groups"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  async updateMilkGroup(id, data): Promise<MilkGroupConfig> {
    const res = await fetchWithTimeout(apiUrl(`/classification/milk-groups/${id}`), {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to update milk group"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to update milk group");
    return j.data;
  },

  async assignAnimalMilkGroup(animalId, data): Promise<MilkGroupHistoryItem> {
    const res = await fetchWithTimeout(apiUrl(`/classification/animals/${animalId}/milk-group`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to assign milk group"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to assign milk group");
    return j.data;
  },

  async getMilkGroupHistory(animalId?: string): Promise<MilkGroupHistoryItem[]> {
    try {
      const url = apiUrl(`/classification/milk-group-history${animalId ? `?animalId=${animalId}` : ""}`);
      const res = await fetchWithTimeout(url, { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  async getReviewSettings(): Promise<{ reviewIntervalDays: number }> {
    try {
      const res = await fetchWithTimeout(apiUrl("/classification/review-settings"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return { reviewIntervalDays: 15 };
  },

  async updateReviewSettings(reviewIntervalDays: number): Promise<{ reviewIntervalDays: number }> {
    const res = await fetchWithTimeout(apiUrl("/classification/review-settings"), {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify({ reviewIntervalDays }),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to update review interval"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to update review interval");
    return j.data;
  },

  async getGroupReviews(status = "ALL"): Promise<GroupReviewOverview | null> {
    try {
      const res = await fetchWithTimeout(apiUrl(`/classification/reviews?status=${encodeURIComponent(status)}`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },

  async completeGroupReview(animalId, data): Promise<any> {
    const res = await fetchWithTimeout(apiUrl(`/classification/animals/${animalId}/review`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to complete group review"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to complete group review");
    return j.data;
  },

  async getGrowthStages(): Promise<GrowthStageConfig[]> {
    try {
      const res = await fetchWithTimeout(apiUrl("/classification/growth-stages"), { headers: getAuthHeaders() });
      if (res.ok) {
        const j = await res.json();
        if (j.success && Array.isArray(j.data)) return j.data;
      }
    } catch {}
    return [];
  },

  async saveGrowthStage(id, data): Promise<GrowthStageConfig> {
    const url = id ? apiUrl(`/classification/growth-stages/${id}`) : apiUrl("/classification/growth-stages");
    const res = await fetchWithTimeout(url, {
      method: id ? "PUT" : "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to save growth stage"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to save growth stage");
    return j.data;
  },

  async getAnimalGrowthOverview(animalId: string): Promise<AnimalGrowthOverview | null> {
    try {
      const res = await fetchWithTimeout(apiUrl(`/classification/animals/${animalId}/growth`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },

  async recordAnimalWeight(animalId, data): Promise<any> {
    const res = await fetchWithTimeout(apiUrl(`/classification/animals/${animalId}/weight`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to record animal weight"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to record animal weight");
    return j.data;
  },

  async assignAnimalGrowthStage(animalId, data): Promise<any> {
    const res = await fetchWithTimeout(apiUrl(`/classification/animals/${animalId}/growth-stage`), {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await parseErrorResponse(res, "Failed to assign growth stage"));
    const j = await res.json();
    if (!j.success || !j.data) throw new Error(j.message || "Failed to assign growth stage");
    return j.data;
  },

  async getPerformanceOverview(params): Promise<PerformanceOverview | null> {
    try {
      const qs = new URLSearchParams();
      if (params?.period) qs.set("period", params.period);
      if (params?.filter) qs.set("filter", params.filter);
      if (params?.search) qs.set("search", params.search);
      const res = await fetchWithTimeout(apiUrl(`/classification/performance?${qs.toString()}`), {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const j = await res.json();
        if (j.success && j.data) return j.data;
      }
    } catch {}
    return null;
  },
};

export { INITIAL_FIELDS };