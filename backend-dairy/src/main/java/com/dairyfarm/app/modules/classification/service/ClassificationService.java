package com.dairyfarm.app.modules.classification.service;

import com.dairyfarm.app.common.audit.AuditService;
import com.dairyfarm.app.common.context.TenantContext;
import com.dairyfarm.app.common.exception.BadRequestException;
import com.dairyfarm.app.common.exception.ResourceNotFoundException;
import com.dairyfarm.app.modules.animal.model.*;
import com.dairyfarm.app.modules.animal.repository.AnimalGroupRepository;
import com.dairyfarm.app.modules.animal.repository.AnimalHistoryRepository;
import com.dairyfarm.app.modules.animal.repository.AnimalRepository;
import com.dairyfarm.app.modules.classification.model.*;
import com.dairyfarm.app.modules.classification.repository.*;
import com.dairyfarm.app.modules.farm.model.Farm;
import com.dairyfarm.app.modules.farm.repository.FarmRepository;
import com.dairyfarm.app.modules.milk.model.MilkRecord;
import com.dairyfarm.app.modules.milk.repository.MilkRecordRepository;
import com.dairyfarm.app.modules.user.model.User;
import com.dairyfarm.app.modules.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class ClassificationService {

    public static final ZoneId FARM_ZONE = ZoneId.of("Asia/Kolkata");

    private final AnimalRepository animalRepository;
    private final AnimalGroupRepository groupRepository;
    private final AnimalHistoryRepository animalHistoryRepository;
    private final MilkRecordRepository milkRecordRepository;
    private final MilkGroupHistoryRepository milkGroupHistoryRepository;
    private final GroupReviewRecordRepository groupReviewRecordRepository;
    private final GrowthStageRepository growthStageRepository;
    private final AnimalWeightRecordRepository weightRecordRepository;
    private final AnimalGrowthStageHistoryRepository growthStageHistoryRepository;
    private final FarmRepository farmRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    private UUID getTenantFarmId() {
        UUID farmId = TenantContext.getFarmId();
        return farmId != null ? farmId : UUID.fromString("a0000000-0000-0000-0000-000000000001");
    }

    private LocalDate todayIst() {
        return LocalDate.now(FARM_ZONE);
    }

    private String resolveUserName() {
        UUID uid = TenantContext.getUserId();
        if (uid == null) return "Farm Team";
        return userRepository.findById(uid).map(User::getFullName).orElse("Farm Team");
    }

    private String normalizeGroupCode(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String up = raw.trim().toUpperCase();
        if (up.startsWith("GRP-")) up = up.substring(4);
        if (up.startsWith("GROUP ")) up = up.substring(6).trim();
        if (Set.of("A", "B", "C", "D", "E", "F").contains(up)) return up;
        return up;
    }

    @Transactional
    public List<AnimalGroup> ensureDefaultMilkGroups(Farm farm) {
        List<AnimalGroup> existing = groupRepository.findByFarmIdOrderByNameAsc(farm.getId());
        Map<String, AnimalGroup> byCode = new HashMap<>();
        for (AnimalGroup g : existing) {
            String code = normalizeGroupCode(g.getCode() != null ? g.getCode() : g.getName());
            if (code != null && Set.of("A", "B", "C", "D", "E", "F").contains(code)) {
                byCode.put(code, g);
            }
        }

        record DefaultDef(String code, String name, String min, String max, String desc, int order) {}
        List<DefaultDef> defs = List.of(
                new DefaultDef("A", "Group A", "18.0", null, "18 L/day or above (High Yield)", 1),
                new DefaultDef("B", "Group B", "14.0", "17.9", "14–17.9 L/day (Commercial Yield)", 2),
                new DefaultDef("C", "Group C", "10.0", "13.9", "10–13.9 L/day (Moderate Yield)", 3),
                new DefaultDef("D", "Group D", "7.0", "9.9", "7–9.9 L/day (Mid-Lactation)", 4),
                new DefaultDef("E", "Group E", "4.0", "6.9", "4–6.9 L/day (Low / Late Lactation)", 5),
                new DefaultDef("F", "Group F", "0.0", "3.9", "Below 4 L/day (Minimal / Transition)", 6)
        );

        for (DefaultDef d : defs) {
            if (!byCode.containsKey(d.code())) {
                AnimalGroup saved = groupRepository.save(AnimalGroup.builder()
                        .farm(farm)
                        .name(d.name())
                        .code("GRP-" + d.code())
                        .description(d.desc())
                        .minMilkLitres(new BigDecimal(d.min()))
                        .maxMilkLitres(d.max() != null ? new BigDecimal(d.max()) : null)
                        .sortOrder(d.order())
                        .active(true)
                        .build());
                byCode.put(d.code(), saved);
            } else {
                AnimalGroup g = byCode.get(d.code());
                boolean changed = false;
                if (g.getMinMilkLitres() == null) {
                    g.setMinMilkLitres(new BigDecimal(d.min()));
                    g.setMaxMilkLitres(d.max() != null ? new BigDecimal(d.max()) : null);
                    changed = true;
                }
                if (g.getSortOrder() == null || g.getSortOrder() == 0) {
                    g.setSortOrder(d.order());
                    changed = true;
                }
                if (changed) groupRepository.save(g);
            }
        }

        List<AnimalGroup> all = new ArrayList<>(byCode.values());
        all.sort(Comparator.comparing(AnimalGroup::getSortOrder, Comparator.nullsLast(Comparator.naturalOrder())));
        return all;
    }

    @Transactional
    public List<Map<String, Object>> getMilkGroups() {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        List<AnimalGroup> groups = ensureDefaultMilkGroups(farm);
        List<Animal> activeAnimals = animalRepository.findByFarmIdAndActiveTrue(farmId);

        Map<String, Long> countByCode = new HashMap<>();
        for (Animal a : activeAnimals) {
            String c = normalizeGroupCode(a.getAssignedMilkGroupCode());
            if (c != null) countByCode.merge(c, 1L, Long::sum);
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (AnimalGroup g : groups) {
            String code = normalizeGroupCode(g.getCode() != null ? g.getCode() : g.getName());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", g.getId());
            m.put("code", code);
            m.put("name", g.getName());
            m.put("description", g.getDescription());
            m.put("minMilkLitres", g.getMinMilkLitres());
            m.put("maxMilkLitres", g.getMaxMilkLitres());
            m.put("sortOrder", g.getSortOrder());
            m.put("active", g.isActive());
            m.put("animalCount", countByCode.getOrDefault(code, 0L));
            result.add(m);
        }
        return result;
    }

    @Transactional
    public Map<String, Object> updateMilkGroup(
            UUID groupId,
            String name,
            String description,
            BigDecimal minMilkLitres,
            BigDecimal maxMilkLitres,
            Boolean active
    ) {
        UUID farmId = getTenantFarmId();
        AnimalGroup group = groupRepository.findByIdAndFarmId(groupId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("AnimalGroup", "id", groupId));

        if (minMilkLitres != null && maxMilkLitres != null && minMilkLitres.compareTo(maxMilkLitres) >= 0) {
            throw new BadRequestException("Minimum milk threshold must be less than maximum milk threshold");
        }
        if (minMilkLitres != null && minMilkLitres.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Minimum milk threshold cannot be negative");
        }

        BigDecimal newMin = minMilkLitres != null ? minMilkLitres : group.getMinMilkLitres();
        BigDecimal newMax = maxMilkLitres != null ? maxMilkLitres : group.getMaxMilkLitres();
        boolean willBeActive = active != null ? active : group.isActive();

        // Validate no overlapping thresholds with other active A-F groups
        if (willBeActive && newMin != null) {
            List<AnimalGroup> others = groupRepository.findByFarmIdOrderByNameAsc(farmId);
            for (AnimalGroup other : others) {
                if (other.getId().equals(groupId) || !other.isActive()) continue;
                String otherCode = normalizeGroupCode(other.getCode() != null ? other.getCode() : other.getName());
                if (otherCode == null || !Set.of("A", "B", "C", "D", "E", "F").contains(otherCode)) continue;
                BigDecimal oMin = other.getMinMilkLitres();
                BigDecimal oMax = other.getMaxMilkLitres();
                if (oMin == null) continue;

                boolean newBelowOther = newMax != null && newMax.compareTo(oMin) < 0;
                boolean newAboveOther = oMax != null && newMin.compareTo(oMax) > 0;
                if (!newBelowOther && !newAboveOther) {
                    throw new BadRequestException("Threshold range overlaps with " + other.getName()
                            + " (" + oMin + "–" + (oMax != null ? oMax : "∞") + " L/day)");
                }
            }
        }

        if (name != null && !name.isBlank()) group.setName(name.trim());
        if (description != null) group.setDescription(description.trim());
        if (minMilkLitres != null) group.setMinMilkLitres(minMilkLitres);
        group.setMaxMilkLitres(maxMilkLitres);
        if (active != null) group.setActive(active);

        AnimalGroup saved = groupRepository.save(group);
        String code = normalizeGroupCode(saved.getCode() != null ? saved.getCode() : saved.getName());
        long count = animalRepository.findByFarmIdAndActiveTrue(farmId).stream()
                .filter(a -> code != null && code.equalsIgnoreCase(a.getAssignedMilkGroupCode()))
                .count();

        auditService.record("MILK_GROUP_CONFIG_UPDATED", "AnimalGroup", saved.getId().toString(),
                "Updated " + saved.getName() + " (" + saved.getMinMilkLitres() + " - " + saved.getMaxMilkLitres() + " L/day)");

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", saved.getId());
        m.put("code", code);
        m.put("name", saved.getName());
        m.put("description", saved.getDescription());
        m.put("minMilkLitres", saved.getMinMilkLitres());
        m.put("maxMilkLitres", saved.getMaxMilkLitres());
        m.put("sortOrder", saved.getSortOrder());
        m.put("active", saved.isActive());
        m.put("animalCount", count);
        return m;
    }

    private BigDecimal computeRecentAvgDailyMilk(UUID farmId, Animal animal, int days) {
        LocalDate end = todayIst();
        LocalDate start = end.minusDays(days - 1L);
        List<MilkRecord> recs = milkRecordRepository
                .findByFarmIdAndAnimalIdAndRecordDateBetweenOrderByRecordDateDescCreatedAtDesc(
                        farmId, animal.getId(), start, end);
        if (recs.isEmpty()) {
            return animal.getMilkYield() != null ? animal.getMilkYield() : BigDecimal.ZERO;
        }
        Map<LocalDate, BigDecimal> dailyTotals = new HashMap<>();
        for (MilkRecord r : recs) {
            if (r.getRecordDate() != null && r.getLitres() != null) {
                dailyTotals.merge(r.getRecordDate(), r.getLitres(), BigDecimal::add);
            }
        }
        if (dailyTotals.isEmpty()) return BigDecimal.ZERO;
        BigDecimal sum = dailyTotals.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(dailyTotals.size()), 2, RoundingMode.HALF_UP);
    }

    private String suggestGroupFromProduction(BigDecimal avgLitres, List<AnimalGroup> groups) {
        if (avgLitres == null) return null;
        for (AnimalGroup g : groups) {
            if (!g.isActive() || g.getMinMilkLitres() == null) continue;
            boolean geMin = avgLitres.compareTo(g.getMinMilkLitres()) >= 0;
            boolean leMax = g.getMaxMilkLitres() == null || avgLitres.compareTo(g.getMaxMilkLitres()) <= 0;
            if (geMin && leMax) {
                return normalizeGroupCode(g.getCode() != null ? g.getCode() : g.getName());
            }
        }
        return null;
    }

    @Transactional
    public Map<String, Object> assignMilkGroup(
            UUID animalId,
            String newGroupCodeRaw,
            String reason,
            LocalDate effectiveDate
    ) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));

        String newCode = normalizeGroupCode(newGroupCodeRaw);
        if (newCode == null || !Set.of("A", "B", "C", "D", "E", "F").contains(newCode)) {
            throw new BadRequestException("Valid Milk Performance Group (A–F) is required");
        }
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Reason for group assignment/change is required");
        }

        List<AnimalGroup> groups = ensureDefaultMilkGroups(farm);
        AnimalGroup targetGroup = groups.stream()
                .filter(g -> newCode.equalsIgnoreCase(normalizeGroupCode(g.getCode() != null ? g.getCode() : g.getName())))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("AnimalGroup", "code", newCode));

        String prevCode = normalizeGroupCode(animal.getAssignedMilkGroupCode());
        BigDecimal currentAvg = computeRecentAvgDailyMilk(farmId, animal, 7);
        LocalDate effDate = effectiveDate != null ? effectiveDate : todayIst();
        String byName = resolveUserName();
        UUID uid = TenantContext.getUserId();

        MilkGroupHistory history = milkGroupHistoryRepository.save(MilkGroupHistory.builder()
                .farm(farm)
                .animal(animal)
                .cowNumber(animal.getEarTag())
                .previousGroupCode(prevCode)
                .newGroupCode(newCode)
                .previousAvgProduction(animal.getMilkYield())
                .currentAvgProduction(currentAvg)
                .effectiveDate(effDate)
                .reason(reason.trim())
                .updatedByUserId(uid)
                .updatedByName(byName)
                .build());

        animal.setPreviousMilkGroupCode(prevCode);
        animal.setAssignedMilkGroupCode(newCode);
        animal.setGroup(targetGroup);
        if (animal.getNextGroupReviewDate() == null) {
            int interval = farm.getGroupReviewIntervalDays() != null ? farm.getGroupReviewIntervalDays() : 15;
            animal.setNextGroupReviewDate(effDate.plusDays(interval));
            animal.setGroupReviewStatus("REVIEW_SCHEDULED");
        }
        animalRepository.save(animal);

        User recUser = uid != null ? userRepository.findById(uid).orElse(null) : null;
        animalHistoryRepository.save(AnimalHistory.builder()
                .farm(farm)
                .animal(animal)
                .eventType(HistoryEventType.OTHER)
                .eventDate(effDate)
                .title("Milk Group Changed: " + (prevCode != null ? "Group " + prevCode : "Unassigned") + " → Group " + newCode)
                .detail("Reason: " + reason.trim() + " (Avg yield: " + currentAvg + " L/day)")
                .badge("Group " + newCode)
                .recordedBy(recUser)
                .build());

        auditService.record("MILK_GROUP_ASSIGNED", "Animal", animal.getId().toString(),
                "Cow #" + animal.getEarTag() + " moved from " + prevCode + " to Group " + newCode + ": " + reason.trim());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", history.getId());
        out.put("animalId", animal.getId());
        out.put("cowNumber", animal.getEarTag());
        out.put("previousGroupCode", prevCode);
        out.put("newGroupCode", newCode);
        out.put("currentAvgProduction", currentAvg);
        out.put("effectiveDate", effDate);
        out.put("reason", history.getReason());
        out.put("updatedByName", byName);
        out.put("createdAt", history.getCreatedAt());
        return out;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getMilkGroupHistory(UUID animalId) {
        UUID farmId = getTenantFarmId();
        List<MilkGroupHistory> list = animalId != null
                ? milkGroupHistoryRepository.findByFarmIdAndAnimalIdOrderByCreatedAtDesc(farmId, animalId)
                : milkGroupHistoryRepository.findByFarmIdOrderByCreatedAtDesc(farmId);

        return list.stream().map(h -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", h.getId());
            m.put("animalId", h.getAnimal().getId());
            m.put("cowNumber", h.getCowNumber());
            m.put("previousGroupCode", h.getPreviousGroupCode());
            m.put("newGroupCode", h.getNewGroupCode());
            m.put("previousAvgProduction", h.getPreviousAvgProduction());
            m.put("currentAvgProduction", h.getCurrentAvgProduction());
            m.put("effectiveDate", h.getEffectiveDate());
            m.put("reason", h.getReason());
            m.put("updatedByName", h.getUpdatedByName());
            m.put("createdAt", h.getCreatedAt());
            return m;
        }).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getReviewSettings() {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        return Map.of("reviewIntervalDays", farm.getGroupReviewIntervalDays() != null ? farm.getGroupReviewIntervalDays() : 15);
    }

    @Transactional
    public Map<String, Object> updateReviewSettings(Integer intervalDays) {
        if (intervalDays == null || intervalDays < 1 || intervalDays > 365) {
            throw new BadRequestException("Review interval must be between 1 and 365 days");
        }
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        farm.setGroupReviewIntervalDays(intervalDays);
        farmRepository.save(farm);
        auditService.record("GROUP_REVIEW_INTERVAL_UPDATED", "Farm", farm.getId().toString(),
                "Set group review interval to " + intervalDays + " days");
        return Map.of("reviewIntervalDays", intervalDays);
    }

    private String computeReviewStatus(Animal a, LocalDate today) {
        if (a.getNextGroupReviewDate() == null) {
            return a.getAssignedMilkGroupCode() != null ? "DUE_FOR_REVIEW" : "REVIEW_SCHEDULED";
        }
        if (a.getNextGroupReviewDate().isBefore(today)) {
            return "REVIEW_OVERDUE";
        }
        if (!a.getNextGroupReviewDate().isAfter(today.plusDays(2))) {
            return "DUE_FOR_REVIEW";
        }
        if (a.getLastGroupReviewDate() != null && a.getLastGroupReviewDate().equals(today)) {
            return "REVIEW_COMPLETED";
        }
        return "REVIEW_SCHEDULED";
    }

    @Transactional
    public Map<String, Object> getGroupReviews(String statusFilter) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        List<AnimalGroup> groups = ensureDefaultMilkGroups(farm);
        List<Animal> activeAnimals = animalRepository.findByFarmIdAndActiveTrue(farmId);
        LocalDate today = todayIst();

        List<Map<String, Object>> animalsForReview = new ArrayList<>();
        long dueCount = 0;
        long overdueCount = 0;
        long completedCount = 0;
        long scheduledCount = 0;

        for (Animal a : activeAnimals) {
            if (a.getAnimalType() == AnimalType.Calf && a.getAssignedMilkGroupCode() == null) continue;
            if (a.getAssignedMilkGroupCode() == null && a.getAnimalType() != AnimalType.Lactating) continue;

            String rStatus = computeReviewStatus(a, today);
            if ("REVIEW_OVERDUE".equals(rStatus)) overdueCount++;
            else if ("DUE_FOR_REVIEW".equals(rStatus)) dueCount++;
            else if ("REVIEW_COMPLETED".equals(rStatus)) completedCount++;
            else scheduledCount++;

            if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)
                    && !statusFilter.equalsIgnoreCase(rStatus)) {
                continue;
            }

            BigDecimal avgMilk = computeRecentAvgDailyMilk(farmId, a, 7);
            String suggested = suggestGroupFromProduction(avgMilk, groups);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("animalId", a.getId());
            row.put("cowNumber", a.getEarTag());
            row.put("breed", a.getBreed());
            row.put("currentGroup", a.getAssignedMilkGroupCode());
            row.put("suggestedGroup", suggested);
            row.put("latestMilkProduction", avgMilk);
            row.put("healthCondition", a.getStatus());
            row.put("pregnancyStage", a.getPregnancyStatus() != null ? a.getPregnancyStatus() : "NOT_INSEMINATED");
            row.put("lastReviewDate", a.getLastGroupReviewDate());
            row.put("nextReviewDate", a.getNextGroupReviewDate());
            row.put("reviewStatus", rStatus);
            animalsForReview.add(row);
        }

        List<Map<String, Object>> history = groupReviewRecordRepository.findByFarmIdOrderByReviewDateDescCreatedAtDesc(farmId)
                .stream().limit(50).map(r -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", r.getId());
                    m.put("cowNumber", r.getCowNumber());
                    m.put("reviewDate", r.getReviewDate());
                    m.put("nextReviewDate", r.getNextReviewDate());
                    m.put("previousGroupCode", r.getPreviousGroupCode());
                    m.put("assignedGroupCode", r.getAssignedGroupCode());
                    m.put("latestMilkProduction", r.getLatestMilkProduction());
                    m.put("groupChanged", r.isGroupChanged());
                    m.put("reviewNotes", r.getReviewNotes());
                    m.put("reviewedByName", r.getReviewedByName());
                    return m;
                }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("intervalDays", farm.getGroupReviewIntervalDays() != null ? farm.getGroupReviewIntervalDays() : 15);
        res.put("dueCount", dueCount);
        res.put("overdueCount", overdueCount);
        res.put("completedCount", completedCount);
        res.put("scheduledCount", scheduledCount);
        res.put("animals", animalsForReview);
        res.put("history", history);
        return res;
    }

    @Transactional
    public Map<String, Object> completeGroupReview(
            UUID animalId,
            String newGroupCodeRaw,
            String reason,
            LocalDate reviewDate,
            String reviewNotes
    ) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));

        LocalDate effDate = reviewDate != null ? reviewDate : todayIst();
        int interval = farm.getGroupReviewIntervalDays() != null ? farm.getGroupReviewIntervalDays() : 15;
        LocalDate nextDate = effDate.plusDays(interval);

        String prevGroup = normalizeGroupCode(animal.getAssignedMilkGroupCode());
        String targetCode = normalizeGroupCode(newGroupCodeRaw);
        boolean groupChanged = targetCode != null && !targetCode.equalsIgnoreCase(prevGroup);

        if (groupChanged) {
            String changeReason = (reason != null && !reason.isBlank()) ? reason.trim()
                    : (reviewNotes != null && !reviewNotes.isBlank() ? reviewNotes.trim() : "Updated during periodic group review");
            assignMilkGroup(animalId, targetCode, changeReason, effDate);
            animal = animalRepository.findByIdAndFarmId(animalId, farmId).orElseThrow();
        }

        BigDecimal avgMilk = computeRecentAvgDailyMilk(farmId, animal, 7);
        String byName = resolveUserName();
        UUID uid = TenantContext.getUserId();

        GroupReviewRecord saved = groupReviewRecordRepository.save(GroupReviewRecord.builder()
                .farm(farm)
                .animal(animal)
                .cowNumber(animal.getEarTag())
                .reviewDate(effDate)
                .nextReviewDate(nextDate)
                .intervalDays(interval)
                .previousGroupCode(prevGroup)
                .assignedGroupCode(animal.getAssignedMilkGroupCode())
                .latestMilkProduction(avgMilk)
                .healthCondition(animal.getStatus())
                .pregnancyStage(animal.getPregnancyStatus())
                .groupChanged(groupChanged)
                .reviewNotes(reviewNotes != null ? reviewNotes : reason)
                .reviewedByUserId(uid)
                .reviewedByName(byName)
                .build());

        animal.setLastGroupReviewDate(effDate);
        animal.setNextGroupReviewDate(nextDate);
        animal.setGroupReviewStatus("REVIEW_COMPLETED");
        animalRepository.save(animal);

        auditService.record("GROUP_REVIEW_COMPLETED", "Animal", animal.getId().toString(),
                "Reviewed Cow #" + animal.getEarTag() + " (Group " + animal.getAssignedMilkGroupCode() + "), next review " + nextDate);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", saved.getId());
        out.put("cowNumber", saved.getCowNumber());
        out.put("reviewDate", saved.getReviewDate());
        out.put("nextReviewDate", saved.getNextReviewDate());
        out.put("assignedGroupCode", saved.getAssignedGroupCode());
        out.put("groupChanged", saved.isGroupChanged());
        out.put("reviewedByName", byName);
        return out;
    }

    // ---------------------------------------------------------
    // SEPARATE ANIMAL GROWTH & WEIGHT MANAGEMENT
    // ---------------------------------------------------------

    @Transactional
    public List<GrowthStage> ensureDefaultGrowthStages(Farm farm) {
        List<GrowthStage> existing = growthStageRepository.findByFarmIdOrderBySortOrderAscMinWeightKgAsc(farm.getId());
        if (!existing.isEmpty()) return existing;

        record StageDef(String code, String name, String min, String max, Integer minAge, Integer maxAge, String desc, int order) {}
        List<StageDef> defs = List.of(
                new StageDef("NEWBORN_CALF", "Newborn Calf", "0", "40", 0, 2, "Birth to weaning transition", 1),
                new StageDef("GROWING_1", "Growing Stage 1", "40.1", "90", 2, 6, "Early calf growth & starter ration", 2),
                new StageDef("GROWING_2", "Growing Stage 2", "90.1", "160", 6, 12, "Mid-growth young stock", 3),
                new StageDef("GROWING_3", "Growing Stage 3", "160.1", "250", 12, 18, "Pre-breeding young stock", 4),
                new StageDef("HEIFER", "Heifer / Development Stage", "250.1", "360", 18, 28, "Breeding & pregnancy development", 5),
                new StageDef("ADULT", "Adult / Mature Animal", "360.1", null, 28, null, "Mature cow weight class", 6)
        );

        List<GrowthStage> created = new ArrayList<>();
        for (StageDef d : defs) {
            created.add(growthStageRepository.save(GrowthStage.builder()
                    .farm(farm)
                    .code(d.code())
                    .name(d.name())
                    .minWeightKg(new BigDecimal(d.min()))
                    .maxWeightKg(d.max() != null ? new BigDecimal(d.max()) : null)
                    .minAgeMonths(d.minAge())
                    .maxAgeMonths(d.maxAge())
                    .description(d.desc())
                    .sortOrder(d.order())
                    .active(true)
                    .build()));
        }
        return created;
    }

    @Transactional
    public List<Map<String, Object>> getGrowthStages() {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        List<GrowthStage> stages = ensureDefaultGrowthStages(farm);
        List<Animal> activeAnimals = animalRepository.findByFarmIdAndActiveTrue(farmId);

        Map<UUID, Long> countByStageId = new HashMap<>();
        for (Animal a : activeAnimals) {
            if (a.getGrowthStageId() != null) {
                countByStageId.merge(a.getGrowthStageId(), 1L, Long::sum);
            }
        }

        return stages.stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", s.getId());
            m.put("code", s.getCode());
            m.put("name", s.getName());
            m.put("minWeightKg", s.getMinWeightKg());
            m.put("maxWeightKg", s.getMaxWeightKg());
            m.put("targetBreed", s.getTargetBreed());
            m.put("minAgeMonths", s.getMinAgeMonths());
            m.put("maxAgeMonths", s.getMaxAgeMonths());
            m.put("description", s.getDescription());
            m.put("sortOrder", s.getSortOrder());
            m.put("active", s.isActive());
            m.put("animalCount", countByStageId.getOrDefault(s.getId(), 0L));
            return m;
        }).toList();
    }

    @Transactional
    public GrowthStage saveGrowthStage(UUID id, Map<String, Object> body) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        GrowthStage stage = id != null
                ? growthStageRepository.findByIdAndFarmId(id, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("GrowthStage", "id", id))
                : GrowthStage.builder().farm(farm).build();

        String name = body.get("name") != null ? body.get("name").toString().trim() : stage.getName();
        if (name == null || name.isBlank()) throw new BadRequestException("Growth stage name is required");
        stage.setName(name);
        if (body.get("code") != null && !body.get("code").toString().isBlank()) {
            stage.setCode(body.get("code").toString().trim().toUpperCase().replace(" ", "_"));
        } else if (stage.getCode() == null) {
            stage.setCode(name.toUpperCase().replaceAll("[^A-Z0-9]+", "_"));
        }
        if (body.get("minWeightKg") != null) {
            BigDecimal minW = new BigDecimal(body.get("minWeightKg").toString());
            if (minW.compareTo(BigDecimal.ZERO) < 0) throw new BadRequestException("Minimum weight cannot be negative");
            stage.setMinWeightKg(minW);
        } else if (stage.getMinWeightKg() == null) {
            stage.setMinWeightKg(BigDecimal.ZERO);
        }
        if (body.containsKey("maxWeightKg")) {
            Object rawMax = body.get("maxWeightKg");
            BigDecimal maxW = (rawMax != null && !rawMax.toString().isBlank()) ? new BigDecimal(rawMax.toString()) : null;
            if (maxW != null && maxW.compareTo(stage.getMinWeightKg()) <= 0) {
                throw new BadRequestException("Maximum weight must be greater than minimum weight");
            }
            stage.setMaxWeightKg(maxW);
        }
        if (body.containsKey("targetBreed")) {
            stage.setTargetBreed(body.get("targetBreed") != null ? body.get("targetBreed").toString().trim() : null);
        }
        if (body.containsKey("description")) {
            stage.setDescription(body.get("description") != null ? body.get("description").toString().trim() : null);
        }
        if (body.containsKey("active") && body.get("active") != null) {
            stage.setActive(Boolean.parseBoolean(body.get("active").toString()));
        }
        if (body.get("sortOrder") != null) {
            stage.setSortOrder(Integer.parseInt(body.get("sortOrder").toString()));
        }

        return growthStageRepository.save(stage);
    }

    private GrowthStage suggestGrowthStage(BigDecimal weightKg, String breed, List<GrowthStage> stages) {
        if (weightKg == null) return null;
        for (GrowthStage s : stages) {
            if (!s.isActive()) continue;
            if (s.getTargetBreed() != null && !s.getTargetBreed().isBlank() && breed != null
                    && !s.getTargetBreed().equalsIgnoreCase(breed)) {
                continue;
            }
            boolean geMin = weightKg.compareTo(s.getMinWeightKg()) >= 0;
            boolean leMax = s.getMaxWeightKg() == null || weightKg.compareTo(s.getMaxWeightKg()) <= 0;
            if (geMin && leMax) return s;
        }
        return null;
    }

    @Transactional
    public Map<String, Object> getAnimalGrowthOverview(UUID animalId) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));

        List<GrowthStage> stages = ensureDefaultGrowthStages(farm);
        List<AnimalWeightRecord> weights = weightRecordRepository
                .findByFarmIdAndAnimalIdOrderByMeasurementDateDescCreatedAtDesc(farmId, animalId);
        List<AnimalGrowthStageHistory> stageHistory = growthStageHistoryRepository
                .findByFarmIdAndAnimalIdOrderByCreatedAtDesc(farmId, animalId);

        AnimalWeightRecord latest = weights.isEmpty() ? null : weights.get(0);
        BigDecimal currentW = latest != null ? latest.getCurrentWeightKg() : animal.getWeight();
        BigDecimal prevW = latest != null ? latest.getPreviousWeightKg() : animal.getPreviousWeightKg();
        BigDecimal diff = latest != null ? latest.getWeightDifferenceKg()
                : (currentW != null && prevW != null && prevW.compareTo(BigDecimal.ZERO) > 0 ? currentW.subtract(prevW) : null);

        GrowthStage suggested = suggestGrowthStage(currentW, animal.getBreed(), stages);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("animalId", animal.getId());
        out.put("cowNumber", animal.getEarTag());
        out.put("breed", animal.getBreed());
        out.put("currentWeightKg", currentW);
        out.put("previousWeightKg", prevW);
        out.put("weightGainKg", diff);
        out.put("averageDailyGainKg", latest != null ? latest.getAverageDailyGainKg() : null);
        out.put("lastMeasurementDate", latest != null ? latest.getMeasurementDate() : animal.getLastWeightDate());
        out.put("currentGrowthStageId", animal.getGrowthStageId());
        out.put("currentGrowthStageName", animal.getGrowthStageName());
        out.put("suggestedGrowthStageId", suggested != null ? suggested.getId() : null);
        out.put("suggestedGrowthStageName", suggested != null ? suggested.getName() : null);
        out.put("nextReviewDate", animal.getNextGroupReviewDate());
        out.put("weightHistory", weights.stream().map(w -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", w.getId());
            m.put("measurementDate", w.getMeasurementDate());
            m.put("currentWeightKg", w.getCurrentWeightKg());
            m.put("previousWeightKg", w.getPreviousWeightKg());
            m.put("weightDifferenceKg", w.getWeightDifferenceKg());
            m.put("daysBetween", w.getDaysBetween());
            m.put("averageDailyGainKg", w.getAverageDailyGainKg());
            m.put("growthStageName", w.getGrowthStageName());
            m.put("recordedByName", w.getRecordedByName());
            m.put("remarks", w.getRemarks());
            return m;
        }).toList());
        out.put("stageHistory", stageHistory.stream().map(h -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", h.getId());
            m.put("previousStageName", h.getPreviousStageName());
            m.put("newStageName", h.getNewStageName());
            m.put("weightAtChangeKg", h.getWeightAtChangeKg());
            m.put("effectiveDate", h.getEffectiveDate());
            m.put("reason", h.getReason());
            m.put("updatedByName", h.getUpdatedByName());
            m.put("createdAt", h.getCreatedAt());
            return m;
        }).toList());
        return out;
    }

    @Transactional
    public Map<String, Object> recordWeight(
            UUID animalId,
            LocalDate measurementDate,
            BigDecimal currentWeightKg,
            UUID explicitGrowthStageId,
            String remarks
    ) {
        if (currentWeightKg == null || currentWeightKg.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Current weight (kg) must be greater than zero");
        }
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));

        LocalDate mDate = measurementDate != null ? measurementDate : todayIst();
        Optional<AnimalWeightRecord> prevOpt = weightRecordRepository
                .findFirstByFarmIdAndAnimalIdOrderByMeasurementDateDescCreatedAtDesc(farmId, animalId);

        BigDecimal prevWeight = null;
        LocalDate prevDate = null;
        if (prevOpt.isPresent()) {
            prevWeight = prevOpt.get().getCurrentWeightKg();
            prevDate = prevOpt.get().getMeasurementDate();
        } else if (animal.getWeight() != null && animal.getWeight().compareTo(BigDecimal.ZERO) > 0) {
            prevWeight = animal.getWeight();
            prevDate = animal.getLastWeightDate();
        }

        BigDecimal diff = prevWeight != null ? currentWeightKg.subtract(prevWeight).setScale(2, RoundingMode.HALF_UP) : null;
        Integer daysBetween = (prevDate != null) ? (int) ChronoUnit.DAYS.between(prevDate, mDate) : null;
        BigDecimal adg = null;
        if (diff != null && daysBetween != null && daysBetween > 0) {
            adg = diff.divide(BigDecimal.valueOf(daysBetween), 3, RoundingMode.HALF_UP);
        }

        // Only update growth stage if user explicitly approved/selected one — NEVER automatically!
        if (explicitGrowthStageId != null && !explicitGrowthStageId.equals(animal.getGrowthStageId())) {
            assignGrowthStage(animalId, explicitGrowthStageId, mDate, "Assigned with weight measurement");
            animal = animalRepository.findByIdAndFarmId(animalId, farmId).orElseThrow();
        }

        String byName = resolveUserName();
        UUID uid = TenantContext.getUserId();

        AnimalWeightRecord saved = weightRecordRepository.save(AnimalWeightRecord.builder()
                .farm(farm)
                .animal(animal)
                .cowNumber(animal.getEarTag())
                .measurementDate(mDate)
                .currentWeightKg(currentWeightKg)
                .previousWeightKg(prevWeight)
                .weightDifferenceKg(diff)
                .daysBetween(daysBetween)
                .averageDailyGainKg(adg)
                .growthStage(animal.getGrowthStageId() != null
                        ? growthStageRepository.findById(animal.getGrowthStageId()).orElse(null)
                        : null)
                .growthStageName(animal.getGrowthStageName())
                .recordedByUserId(uid)
                .recordedByName(byName)
                .remarks(remarks)
                .build());

        animal.setPreviousWeightKg(prevWeight);
        animal.setWeight(currentWeightKg);
        animal.setLastWeightDate(mDate);
        animalRepository.save(animal);

        auditService.record("WEIGHT_RECORDED", "Animal", animal.getId().toString(),
                "Cow #" + animal.getEarTag() + " weight " + currentWeightKg + " kg on " + mDate);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", saved.getId());
        out.put("cowNumber", saved.getCowNumber());
        out.put("measurementDate", saved.getMeasurementDate());
        out.put("currentWeightKg", saved.getCurrentWeightKg());
        out.put("previousWeightKg", saved.getPreviousWeightKg());
        out.put("weightDifferenceKg", saved.getWeightDifferenceKg());
        out.put("daysBetween", saved.getDaysBetween());
        out.put("averageDailyGainKg", saved.getAverageDailyGainKg());
        out.put("growthStageName", saved.getGrowthStageName());
        return out;
    }

    @Transactional
    public Map<String, Object> assignGrowthStage(
            UUID animalId,
            UUID growthStageId,
            LocalDate effectiveDate,
            String reason
    ) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));
        GrowthStage stage = growthStageRepository.findByIdAndFarmId(growthStageId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("GrowthStage", "id", growthStageId));

        String prevStage = animal.getGrowthStageName();
        LocalDate effDate = effectiveDate != null ? effectiveDate : todayIst();
        String byName = resolveUserName();
        UUID uid = TenantContext.getUserId();

        AnimalGrowthStageHistory hist = growthStageHistoryRepository.save(AnimalGrowthStageHistory.builder()
                .farm(farm)
                .animal(animal)
                .cowNumber(animal.getEarTag())
                .previousStageName(prevStage)
                .newStageName(stage.getName())
                .weightAtChangeKg(animal.getWeight())
                .effectiveDate(effDate)
                .reason(reason != null && !reason.isBlank() ? reason.trim() : "Manual growth stage assignment")
                .updatedByUserId(uid)
                .updatedByName(byName)
                .build());

        animal.setGrowthStageId(stage.getId());
        animal.setGrowthStageName(stage.getName());
        animalRepository.save(animal);

        User recUser = uid != null ? userRepository.findById(uid).orElse(null) : null;
        animalHistoryRepository.save(AnimalHistory.builder()
                .farm(farm)
                .animal(animal)
                .eventType(HistoryEventType.WEIGHT)
                .eventDate(effDate)
                .title("Growth Stage: " + (prevStage != null ? prevStage + " → " : "") + stage.getName())
                .detail(hist.getReason() + (animal.getWeight() != null ? " (Weight: " + animal.getWeight() + " kg)" : ""))
                .badge(stage.getName())
                .recordedBy(recUser)
                .build());

        auditService.record("GROWTH_STAGE_ASSIGNED", "Animal", animal.getId().toString(),
                "Cow #" + animal.getEarTag() + " assigned to growth stage " + stage.getName());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", hist.getId());
        out.put("cowNumber", hist.getCowNumber());
        out.put("previousStageName", prevStage);
        out.put("newStageName", stage.getName());
        out.put("effectiveDate", effDate);
        out.put("reason", hist.getReason());
        out.put("updatedByName", byName);
        return out;
    }

    // ---------------------------------------------------------
    // COW PERFORMANCE DASHBOARD (MANUAL GROUPS + REAL AVERAGES)
    // ---------------------------------------------------------

    @Transactional
    public Map<String, Object> getPerformanceOverview(String period, String filter, String search) {
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));
        List<AnimalGroup> groups = ensureDefaultMilkGroups(farm);
        List<Animal> activeAnimals = animalRepository.findByFarmIdAndActiveTrue(farmId);

        LocalDate end = todayIst();
        String p = period != null ? period.trim().toUpperCase() : "7D";
        int days = "TODAY".equals(p) ? 1 : ("30D".equals(p) ? 30 : 7);
        LocalDate start = end.minusDays(days - 1L);

        List<MilkRecord> periodRecords = milkRecordRepository
                .findByFarmIdAndRecordDateBetweenOrderByRecordDateDescCreatedAtDesc(farmId, start, end);

        Map<UUID, Map<LocalDate, BigDecimal>> dailyByAnimal = new HashMap<>();
        for (MilkRecord r : periodRecords) {
            if (r.getAnimal() != null && r.getRecordDate() != null && r.getLitres() != null) {
                dailyByAnimal
                        .computeIfAbsent(r.getAnimal().getId(), k -> new HashMap<>())
                        .merge(r.getRecordDate(), r.getLitres(), BigDecimal::add);
            }
        }

        List<Map<String, Object>> allRows = new ArrayList<>();
        String f = filter != null ? filter.trim().toUpperCase() : "ALL";
        String q = search != null ? search.trim().toLowerCase() : "";

        for (Animal a : activeAnimals) {
            Map<LocalDate, BigDecimal> dayMap = dailyByAnimal.getOrDefault(a.getId(), Collections.emptyMap());
            BigDecimal avgDaily;
            if (!dayMap.isEmpty()) {
                BigDecimal sum = dayMap.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
                avgDaily = sum.divide(BigDecimal.valueOf(dayMap.size()), 2, RoundingMode.HALF_UP);
            } else {
                avgDaily = a.getMilkYield() != null ? a.getMilkYield() : BigDecimal.ZERO;
            }

            boolean isDryOrCalf = a.getAnimalType() == AnimalType.Dry || a.getAnimalType() == AnimalType.Calf;
            boolean isSickOrRecovering = "Sick".equalsIgnoreCase(a.getStatus()) || "Needs check".equalsIgnoreCase(a.getStatus());
            boolean isPregnant = "PREGNANCY_CONFIRMED".equalsIgnoreCase(a.getPregnancyStatus())
                    || a.getAnimalType() == AnimalType.Pregnant;
            String currentGroup = normalizeGroupCode(a.getAssignedMilkGroupCode());
            String suggested = isDryOrCalf ? null : suggestGroupFromProduction(avgDaily, groups);

            boolean matchesSearch = q.isEmpty()
                    || (a.getEarTag() != null && a.getEarTag().toLowerCase().contains(q))
                    || (a.getBreed() != null && a.getBreed().toLowerCase().contains(q));
            if (!matchesSearch) continue;

            boolean matchesFilter = switch (f) {
                case "A", "B", "C", "D", "E", "F" -> f.equalsIgnoreCase(currentGroup);
                case "DRY" -> a.getAnimalType() == AnimalType.Dry;
                case "PREGNANT" -> isPregnant;
                case "TOP", "LOW" -> !isDryOrCalf && !isSickOrRecovering && avgDaily.compareTo(BigDecimal.ZERO) > 0;
                default -> true;
            };
            if (!matchesFilter) continue;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("animalId", a.getId());
            row.put("cowNumber", a.getEarTag());
            row.put("breed", a.getBreed());
            row.put("animalType", a.getAnimalType() != null ? a.getAnimalType().name() : null);
            row.put("avgDailyMilk", avgDaily);
            row.put("recordsCount", dayMap.size());
            row.put("currentGroup", currentGroup);
            row.put("previousGroup", a.getPreviousMilkGroupCode());
            row.put("suggestedGroup", suggested);
            row.put("pregnancyStatus", a.getPregnancyStatus() != null ? a.getPregnancyStatus() : "NOT_INSEMINATED");
            row.put("healthStatus", a.getStatus());
            row.put("lastReviewDate", a.getLastGroupReviewDate());
            row.put("nextReviewDate", a.getNextGroupReviewDate());
            row.put("reviewStatus", computeReviewStatus(a, end));
            row.put("dryOrCalf", isDryOrCalf);
            row.put("sickOrRecovering", isSickOrRecovering);
            allRows.add(row);
        }

        if ("LOW".equals(f)) {
            allRows.sort(Comparator.comparing(r -> (BigDecimal) r.get("avgDailyMilk")));
        } else {
            allRows.sort((r1, r2) -> ((BigDecimal) r2.get("avgDailyMilk")).compareTo((BigDecimal) r1.get("avgDailyMilk")));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("period", p);
        out.put("fromDate", start);
        out.put("toDate", end);
        out.put("rows", allRows);
        return out;
    }
}
