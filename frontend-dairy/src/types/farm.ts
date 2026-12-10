export type AnimalStatus = "Healthy" | "Needs check" | "Sick";
export type AnimalType = "Lactating" | "Pregnant" | "Calf" | "Dry";

export type LifecycleStatus =
  | "ACTIVE"
  | "SICK"
  | "SOLD"
  | "DECEASED"
  | "RETIRED"
  | "ARCHIVED";

export interface TimelineEvent {
  id: string;
  type:
    | "added"
    | "weight"
    | "vaccination"
    | "health"
    | "pregnancy"
    | "calving"
    | "lactation"
    | "milk"
    | "death"
    | "sale"
    | "retirement"
    | "lifecycle";
  title: string;
  date: string;
  detail: string;
  badge?: string;
}

export interface Animal {
  id: string;
  name: string;
  tag: string;
  breed: string;
  type: AnimalType;
  status: AnimalStatus;
  lifecycleStatus?: LifecycleStatus | undefined;
  lifecycleDate?: string | undefined;
  lifecycleReason?: string | undefined;
  lifecycleNotes?: string | undefined;
  active?: boolean | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
  age: string;
  weight: number;
  yield: number;
  pen: string;
  dueDate?: string | undefined;
  lactationCycle?: number | undefined;
  lastMilkingDate?: string | undefined;
  lastHealthCheck?: string | undefined;
  feedRation?: string | undefined;
  // Animal History Details
  birthDate?: string | undefined;
  birthStatus?: string | undefined;
  fatherAnimalId?: string | undefined;
  fatherTag?: string | undefined;
  fatherName?: string | undefined;
  motherAnimalId?: string | undefined;
  motherTag?: string | undefined;
  motherName?: string | undefined;
  aiDate?: string | undefined;
  lastVaccinationDate?: string | undefined;
  vaccinations?:
    { name: string; date: string; status: "Done" | "Due" }[] | undefined;
  timeline?: TimelineEvent[] | undefined;
  // Expanded Jharanai Farm Excel Compatible Fields
  lastCalvingDate?: string | undefined;
  milkingStatus?: string | undefined;
  animalStatusCategory?: string | undefined;
  photoUrl?: string | undefined;
  vaccinationStatus?: string | undefined;
  lastVaccineName?: string | undefined;
  heatDate?: string | undefined;
  aiAttemptsCount?: number | undefined;
  aiSuccess?: boolean | undefined;
  bullUsed?: string | undefined;
  dryingDate?: string | undefined;
  calfDob?: string | undefined;
  calfSex?: string | undefined;
  bestYield?: number | undefined;
  medicineUsed?: string | undefined;
  medicineDose?: string | undefined;
  gestationDays?: number | undefined;
  interCalvingDays?: number | undefined;
  pregnancyStatus?: string | undefined;
  pregnancyConfirmationDate?: string | undefined;
  pregnancyConfirmationMethod?: string | undefined;
  pregnancyConfirmedBy?: string | undefined;
  activePregnancyId?: string | undefined;
  gender?: string | undefined;
  assignedMilkGroupCode?: string | undefined;
  previousMilkGroupCode?: string | undefined;
  lastGroupReviewDate?: string | undefined;
  nextGroupReviewDate?: string | undefined;
  groupReviewStatus?: string | undefined;
  growthStageId?: string | undefined;
  growthStageName?: string | undefined;
  previousWeightKg?: number | undefined;
  lastWeightDate?: string | undefined;
  remarks?: string | undefined;
}

export interface UpdateAnimalData {
  name?: string | undefined;
  tag?: string | undefined;
  breed?: string | undefined;
  type?: AnimalType | undefined;
  status?: AnimalStatus | undefined;
  lifecycleStatus?: LifecycleStatus | undefined;
  age?: string | undefined;
  weight?: number | undefined;
  yield?: number | undefined;
  pen?: string | undefined;
  lactationCycle?: number | undefined;
  feedRation?: string | undefined;
  dueDate?: string | undefined;
  birthDate?: string | undefined;
  birthStatus?: string | undefined;
  fatherAnimalId?: string | undefined;
  fatherTag?: string | undefined;
  fatherName?: string | undefined;
  motherAnimalId?: string | undefined;
  motherTag?: string | undefined;
  motherName?: string | undefined;
  aiDate?: string | undefined;
  lastVaccinationDate?: string | undefined;
  lastHealthCheck?: string | undefined;
  active?: boolean | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
  lastCalvingDate?: string | undefined;
  milkingStatus?: string | undefined;
  animalStatusCategory?: string | undefined;
  photoUrl?: string | undefined;
  vaccinationStatus?: string | undefined;
  lastVaccineName?: string | undefined;
  heatDate?: string | undefined;
  aiAttemptsCount?: number | undefined;
  aiSuccess?: boolean | undefined;
  bullUsed?: string | undefined;
  dryingDate?: string | undefined;
  calfDob?: string | undefined;
  calfSex?: string | undefined;
  bestYield?: number | undefined;
  medicineUsed?: string | undefined;
  medicineDose?: string | undefined;
  gestationDays?: number | undefined;
  interCalvingDays?: number | undefined;
  pregnancyStatus?: string | undefined;
  pregnancyConfirmationDate?: string | undefined;
  pregnancyConfirmationMethod?: string | undefined;
  pregnancyConfirmedBy?: string | undefined;
  activePregnancyId?: string | undefined;
  gender?: string | undefined;
  assignedMilkGroupCode?: string | undefined;
  previousMilkGroupCode?: string | undefined;
  lastGroupReviewDate?: string | undefined;
  nextGroupReviewDate?: string | undefined;
  groupReviewStatus?: string | undefined;
  growthStageId?: string | undefined;
  growthStageName?: string | undefined;
  previousWeightKg?: number | undefined;
  lastWeightDate?: string | undefined;
  remarks?: string | undefined;
}

export interface ChangeLifecycleStatusData {
  status: LifecycleStatus;
  effectiveDate?: string | undefined;
  reason?: string | undefined;
  notes?: string | undefined;
}

export interface AnimalMilkRecordItem {
  id: string;
  recordDate: string;
  shift: string;
  litres: number;
  quality?: string;
  fatPercentage?: number;
  snfPercentage?: number;
  notes?: string;
}

export interface AnimalFeedRecordItem {
  id: string;
  recordDate: string;
  feedType: string;
  groupName: string;
  quantityKg: number;
  recordedBy?: string;
  notes?: string;
}

export interface MilkRecord {
  id: string;
  animalId: string;
  animalName: string;
  tag: string;
  session: "Morning" | "Evening";
  litres: number;
  recordedAt: string;
  quality?: "Normal" | "Check needed";
  date?: string;
  fat?: number;
  snf?: number;
  temperature?: number;
}

export interface FeedingRecord {
  id: string;
  feedType:
    | "Green fodder"
    | "Dry fodder"
    | "Dairy concentrate"
    | "Mineral mix"
    | "Calf starter";
  group: "Milking herd" | "Dry cows" | "Young stock" | "Whole farm";
  quantityKg: number;
  time: string;
  recordedBy?: string;
}

export interface HealthCheckRecord {
  id: string;
  animalId: string;
  animalName: string;
  tag: string;
  status: AnimalStatus;
  temperature?: number;
  symptoms?: string;
  treatment?: string;
  checkDate: string;
  followUpRequired?: boolean;
}

export interface VaccinationRecord {
  id: string;
  animalTag: string;
  animalName: string;
  vaccineName: string;
  administeredDate: string;
  nextDueDate: string;
  notes?: string;
}

export interface StockItem {
  id: string;
  name: string;
  category: "Fodder" | "Feed" | "Medicine";
  amount: number;
  unit: string;
  percent: number;
  trend: "low" | "steady" | "good";
  minThreshold: number;
}

export interface FodderField {
  id: string;
  field: string;
  crop: string;
  area: string;
  planted: string;
  harvest: string;
  stage: "Land" | "Planting" | "Growing" | "Ready soon" | "Harvested";
  expectedYield: string;
}

export interface SupplyDispatch {
  id: string;
  session: "Morning" | "Evening";
  litres: number;
  time: string;
  status: "Ready" | "Collected" | "Dispatched";
  qualityCheck: "Passed" | "Review needed";
  pickupVehicle?: string;
}

export interface FarmAlert {
  id: string;
  category: "health" | "milking" | "breeding" | "vaccination" | "stock";
  title: string;
  subtitle: string;
  level: "Urgent" | "Today" | "Upcoming";
  targetModule: string;
  date: string;
}

export interface AnimalGroup {
  id: string;
  farmId?: string;
  name: string;
  code?: string;
  description?: string;
  animalCount?: number;
  active?: boolean;
}

export interface FeedItem {
  id: string;
  farmId?: string;
  englishName: string;
  localName: string;
  displayName?: string;
  category: string;
  unit: string;
  defaultDailyKg?: number;
  active?: boolean;
}

export interface StockBalance {
  stockItemId?: string;
  feedItemId: string;
  itemName?: string;
  englishName: string;
  localName: string;
  displayName: string;
  category: string;
  unit: string;
  openingStock?: number;
  totalAdded: number;
  totalConsumed: number;
  usedToday?: number;
  currentStock: number;
  minThreshold?: number;
  minimumThreshold?: number;
  lowStock?: boolean;
  stockStatus?: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
}

export interface StockTransaction {
  id: string;
  stockItemId?: string;
  feedItemId?: string;
  itemName?: string;
  feedItemName?: string;
  transactionType: string;
  quantity: number;
  remainingStock?: number;
  unit: string;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  recordedByName?: string;
  transactionDate: string;
  createdAt?: string;
}

export interface FeedReportItemRow {
  stockItemId?: string;
  feedItemId?: string;
  itemName: string;
  englishName?: string;
  localName?: string;
  unit: string;
  minThreshold: number;
  openingStock: number;
  stockReceived: number;
  stockConsumed: number;
  stockAdjustments: number;
  closingStock: number;
  stockStatus: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
}

export interface FeedStockReport {
  period: "DAILY" | "WEEKLY" | "MONTHLY" | "CUSTOM";
  fromDate: string;
  toDate: string;
  totalOpeningStock: number;
  totalReceived: number;
  totalConsumed: number;
  totalAdjustments: number;
  totalClosingStock: number;
  items: FeedReportItemRow[];
}

export interface FeedItemDetail {
  stockItemId?: string;
  feedItemId?: string;
  itemName: string;
  englishName?: string;
  localName?: string;
  category?: string;
  unit: string;
  minThreshold: number;
  currentAvailableStock: number;
  stockStatus: "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";
  period: string;
  fromDate: string;
  toDate: string;
  openingStock: number;
  totalReceived: number;
  totalConsumed: number;
  stockAdjustments: number;
  closingStock: number;
  transactions: StockTransaction[];
}

export interface Medicine {
  id: string;
  name: string;
  genericName?: string;
  category?: string;
  unit: string;
  currentStock: number;
  minimumThreshold: number;
  batchNumber?: string;
  expiryDate?: string;
  lowStock?: boolean;
  expired?: boolean;
}

export interface MedicineTransaction {
  id: string;
  medicineId: string;
  medicineName: string;
  transactionType: "RECEIPT" | "USAGE" | "DISCARD";
  quantity: number;
  unit: string;
  animalId?: string;
  animalTag?: string;
  reason?: string;
  notes?: string;
  transactionDate: string;
}

export interface MilkSummary {
  todayLitres: number;
  morningLitres: number;
  eveningLitres: number;
  lactatingCowsCount: number;
  averagePerCow: number;
}

export interface BulkMilkRecordItem {
  animalId: string;
  animalTag: string;
  litres: number;
}

export type PregnancyStatusCode =
  | "NOT_INSEMINATED"
  | "AI_PERFORMED_AWAITING_RESULT"
  | "AI_SUCCESSFUL_AWAITING_CONFIRMATION"
  | "PREGNANCY_CONFIRMED"
  | "PREGNANCY_NEGATIVE"
  | "CALVED_COMPLETED";

export interface AiAttempt {
  id: string;
  animalId: string;
  cowNumber: string;
  attemptNumber: number;
  aiDate: string;
  heatDate?: string | undefined;
  bullUsed?: string | undefined;
  performedBy?: string | undefined;
  aiResult: "PENDING" | "SUCCESSFUL" | "FAILED";
  remarks?: string | undefined;
  recordedByName?: string | undefined;
  createdAt?: string | undefined;
}

export interface PregnancyRecord {
  id: string;
  animalId: string;
  cowNumber: string;
  aiAttemptId?: string | undefined;
  successfulAiDate?: string | undefined;
  bullUsed?: string | undefined;
  status: PregnancyStatusCode;
  confirmationDate?: string | undefined;
  confirmationResult?: "POSITIVE" | "NEGATIVE" | undefined;
  confirmationMethod?: string | undefined;
  confirmedBy?: string | undefined;
  expectedDeliveryDate?: string | undefined;
  expectedDryingDate?: string | undefined;
  actualCalvingDate?: string | undefined;
  closedAt?: string | undefined;
  remarks?: string | undefined;
  recordedByName?: string | undefined;
  createdAt?: string | undefined;
}

export interface CalvingRecord {
  id: string;
  motherAnimalId: string;
  motherCowNumber: string;
  pregnancyRecordId?: string | undefined;
  calfAnimalId?: string | undefined;
  calfCowNumber?: string | undefined;
  actualCalvingDate: string;
  calvingTime?: string | undefined;
  calvingOutcome: "NORMAL" | "ASSISTED" | "COMPLICATED";
  calvingDetails?: string | undefined;
  placentaStatus?: string | undefined;
  calfSex?: "MALE" | "FEMALE" | undefined;
  calfDob?: string | undefined;
  calfHealthStatus?: string | undefined;
  gestationDays?: number | undefined;
  interCalvingDays?: number | undefined;
  remarks?: string | undefined;
  recordedByName?: string | undefined;
  createdAt?: string | undefined;
}

export interface AnimalPregnancyOverview {
  animalId: string;
  cowNumber: string;
  breed: string;
  age: string;
  gender?: string | undefined;
  maleAnimal: boolean;
  pregnancyStatus: PregnancyStatusCode;
  aiAttemptsCount: number;
  successfulAiAttemptsCount: number;
  lastAiDate?: string | undefined;
  lastSuccessfulAiDate?: string | undefined;
  bullUsed?: string | undefined;
  confirmationDate?: string | undefined;
  confirmationMethod?: string | undefined;
  confirmedBy?: string | undefined;
  confirmed: boolean;
  expectedDeliveryDate?: string | undefined;
  expectedDryingDate?: string | undefined;
  preliminaryExpectedDeliveryDate?: string | undefined;
  preliminaryExpectedDryingDate?: string | undefined;
  gestationDaysCompleted?: number | undefined;
  remainingDays?: number | undefined;
  pregnancyProgressPercent?: number | undefined;
  pregnancyStage?: "EARLY" | "MID" | "LATE" | "OVERDUE" | undefined;
  gestationTargetDays: number;
  dryingTargetDays: number;
  warnings: string[];
  activePregnancy?: PregnancyRecord | undefined;
  aiAttempts: AiAttempt[];
  pregnancyHistory: PregnancyRecord[];
  calvingHistory: CalvingRecord[];
}

export interface PregnantCowRow {
  animalId: string;
  cowNumber: string;
  breed: string;
  age: string;
  pen?: string | undefined;
  pregnancyStatus: PregnancyStatusCode;
  lastSuccessfulAiDate?: string | undefined;
  bullUsed?: string | undefined;
  confirmationStatus: string;
  confirmationDate?: string | undefined;
  expectedDeliveryDate?: string | undefined;
  expectedDryingDate?: string | undefined;
  gestationDays?: number | undefined;
  remainingDays?: number | undefined;
  pregnancyStage?: string | undefined;
  warnings: string[];
}

export interface HerdPregnancySummary {
  confirmedPregnant: number;
  aiSuccessfulAwaitingConfirmation: number;
  aiPending: number;
  dueWithin30Days: number;
  overdue: number;
  recentlyCalved: number;
  dryingSoon: number;
  cows: PregnantCowRow[];
}

export interface MilkGroupConfig {
  id: string;
  code: string;
  name: string;
  description?: string | undefined;
  minMilkLitres?: number | undefined;
  maxMilkLitres?: number | undefined;
  sortOrder: number;
  active: boolean;
  animalCount: number;
}

export interface MilkGroupHistoryItem {
  id: string;
  animalId: string;
  cowNumber: string;
  previousGroupCode?: string | undefined;
  newGroupCode: string;
  previousAvgProduction?: number | undefined;
  currentAvgProduction?: number | undefined;
  effectiveDate: string;
  reason: string;
  updatedByName?: string | undefined;
  createdAt?: string | undefined;
}

export interface GroupReviewItem {
  animalId: string;
  cowNumber: string;
  breed: string;
  currentGroup?: string | undefined;
  suggestedGroup?: string | undefined;
  latestMilkProduction: number;
  healthCondition: string;
  pregnancyStage: string;
  lastReviewDate?: string | undefined;
  nextReviewDate?: string | undefined;
  reviewStatus: "REVIEW_SCHEDULED" | "DUE_FOR_REVIEW" | "REVIEW_COMPLETED" | "REVIEW_OVERDUE";
}

export interface GroupReviewOverview {
  intervalDays: number;
  dueCount: number;
  overdueCount: number;
  completedCount: number;
  scheduledCount: number;
  animals: GroupReviewItem[];
  history: Array<{
    id: string;
    cowNumber: string;
    reviewDate: string;
    nextReviewDate: string;
    previousGroupCode?: string | undefined;
    assignedGroupCode?: string | undefined;
    latestMilkProduction?: number | undefined;
    groupChanged: boolean;
    reviewNotes?: string | undefined;
    reviewedByName?: string | undefined;
  }>;
}

export interface GrowthStageConfig {
  id: string;
  code: string;
  name: string;
  minWeightKg: number;
  maxWeightKg?: number | undefined;
  targetBreed?: string | undefined;
  minAgeMonths?: number | undefined;
  maxAgeMonths?: number | undefined;
  description?: string | undefined;
  sortOrder: number;
  active: boolean;
  animalCount: number;
}

export interface AnimalWeightRecord {
  id: string;
  measurementDate: string;
  currentWeightKg: number;
  previousWeightKg?: number | undefined;
  weightDifferenceKg?: number | undefined;
  daysBetween?: number | undefined;
  averageDailyGainKg?: number | undefined;
  growthStageName?: string | undefined;
  recordedByName?: string | undefined;
  remarks?: string | undefined;
}

export interface AnimalGrowthOverview {
  animalId: string;
  cowNumber: string;
  breed: string;
  currentWeightKg?: number | undefined;
  previousWeightKg?: number | undefined;
  weightGainKg?: number | undefined;
  averageDailyGainKg?: number | undefined;
  lastMeasurementDate?: string | undefined;
  currentGrowthStageId?: string | undefined;
  currentGrowthStageName?: string | undefined;
  suggestedGrowthStageId?: string | undefined;
  suggestedGrowthStageName?: string | undefined;
  nextReviewDate?: string | undefined;
  weightHistory: AnimalWeightRecord[];
  stageHistory: Array<{
    id: string;
    previousStageName?: string | undefined;
    newStageName: string;
    weightAtChangeKg?: number | undefined;
    effectiveDate: string;
    reason?: string | undefined;
    updatedByName?: string | undefined;
  }>;
}

export interface PerformanceCowRow {
  animalId: string;
  cowNumber: string;
  breed: string;
  animalType?: string | undefined;
  avgDailyMilk: number;
  recordsCount: number;
  currentGroup?: string | undefined;
  previousGroup?: string | undefined;
  suggestedGroup?: string | undefined;
  pregnancyStatus: string;
  healthStatus: string;
  lastReviewDate?: string | undefined;
  nextReviewDate?: string | undefined;
  reviewStatus: string;
  dryOrCalf: boolean;
  sickOrRecovering: boolean;
}

export interface PerformanceOverview {
  period: string;
  fromDate: string;
  toDate: string;
  rows: PerformanceCowRow[];
}

