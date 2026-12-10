package com.dairyfarm.app.modules.milk.controller;

import com.dairyfarm.app.common.context.TenantContext;
import com.dairyfarm.app.common.exception.BadRequestException;
import com.dairyfarm.app.common.exception.ResourceNotFoundException;
import com.dairyfarm.app.modules.animal.model.Animal;
import com.dairyfarm.app.modules.animal.repository.AnimalRepository;
import com.dairyfarm.app.modules.farm.model.Farm;
import com.dairyfarm.app.modules.farm.repository.FarmRepository;
import com.dairyfarm.app.modules.milk.dto.MilkDto;
import com.dairyfarm.app.modules.milk.model.MilkRecord;
import com.dairyfarm.app.modules.milk.repository.MilkRecordRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@RestController
@RequestMapping("/api/milk")
@Tag(name = "Milk Operations", description = "Endpoints for daily milk records, group-level entry, and summaries")
public class MilkController {

    private final MilkRecordRepository milkRecordRepository;
    private final AnimalRepository animalRepository;
    private final FarmRepository farmRepository;
    private final com.dairyfarm.app.common.audit.AuditService auditService;

    public MilkController(
            MilkRecordRepository milkRecordRepository,
            AnimalRepository animalRepository,
            FarmRepository farmRepository,
            com.dairyfarm.app.common.audit.AuditService auditService
    ) {
        this.milkRecordRepository = milkRecordRepository;
        this.animalRepository = animalRepository;
        this.farmRepository = farmRepository;
        this.auditService = auditService;
    }

    private UUID getTenantFarmId() {
        UUID farmId = TenantContext.getFarmId();
        if (farmId == null) {
            return UUID.fromString("a0000000-0000-0000-0000-000000000001");
        }
        return farmId;
    }

    private Animal resolveAnimal(UUID farmId, String identifier) {
        if (identifier == null || identifier.isBlank()) {
            throw new BadRequestException("Cow Number is required to record milk");
        }
        String clean = identifier.trim();
        try {
            UUID id = UUID.fromString(clean);
            Optional<Animal> aOpt = animalRepository.findByIdAndFarmId(id, farmId);
            if (aOpt.isPresent()) return aOpt.get();
        } catch (IllegalArgumentException ignored) {}

        return animalRepository.findByFarmIdAndEarTagIgnoreCase(farmId, clean)
                .orElseThrow(() -> new BadRequestException("No animal found with Cow Number '" + clean + "' on this farm"));
    }

    private static final ZoneId FARM_ZONE = ZoneId.of("Asia/Kolkata");

    private LocalDate[] resolveDateRange(String period, LocalDate date, LocalDate startDate, LocalDate endDate) {
        LocalDate baseDate = date != null ? date : LocalDate.now(FARM_ZONE);
        String p = period != null ? period.trim().toUpperCase() : "DAILY";

        return switch (p) {
            case "WEEKLY" -> {
                LocalDate start = baseDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                LocalDate end = start.plusDays(6);
                yield new LocalDate[]{start, end};
            }
            case "MONTHLY" -> {
                LocalDate start = baseDate.withDayOfMonth(1);
                LocalDate end = baseDate.withDayOfMonth(baseDate.lengthOfMonth());
                yield new LocalDate[]{start, end};
            }
            case "CUSTOM" -> {
                LocalDate start = startDate != null ? startDate : baseDate;
                LocalDate end = endDate != null ? endDate : start;
                if (end.isBefore(start)) {
                    throw new BadRequestException("End date cannot be before start date");
                }
                yield new LocalDate[]{start, end};
            }
            default -> new LocalDate[]{baseDate, baseDate};
        };
    }

    @GetMapping
    @org.springframework.security.access.prepost.PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get milking records")
    public ResponseEntity<Map<String, Object>> getRecords(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String shift,
            @RequestParam(required = false) String animalId,
            @RequestParam(required = false) String cowNumber
    ) {
        UUID farmId = getTenantFarmId();
        List<MilkRecord> records;

        String targetAnimalIdent = (cowNumber != null && !cowNumber.isBlank()) ? cowNumber : animalId;
        UUID targetAnimalId = null;
        if (targetAnimalIdent != null && !targetAnimalIdent.isBlank()) {
            try {
                Animal a = resolveAnimal(farmId, targetAnimalIdent);
                targetAnimalId = a.getId();
            } catch (BadRequestException e) {
                return ResponseEntity.ok(Map.of("success", true, "data", List.of()));
            }
        }

        if (targetAnimalId != null) {
            records = milkRecordRepository.findByFarmIdAndAnimalIdOrderByRecordDateDescCreatedAtDesc(farmId, targetAnimalId);
        } else if (startDate != null && endDate != null) {
            if (endDate.isBefore(startDate)) {
                throw new BadRequestException("End date cannot be before start date");
            }
            records = milkRecordRepository.findRecordsWithAnimalForExport(farmId, startDate, endDate);
        } else if (date != null && shift != null && !shift.isBlank()) {
            records = milkRecordRepository.findByFarmIdAndRecordDateAndShift(farmId, date, shift);
        } else if (date != null) {
            records = milkRecordRepository.findByFarmIdAndRecordDateOrderByRecordDateDescCreatedAtDesc(farmId, date);
        } else {
            records = milkRecordRepository.findByFarmIdOrderByRecordDateDescCreatedAtDesc(farmId);
        }

        List<MilkDto> dtos = records.stream().map(MilkDto::fromEntity).toList();
        return ResponseEntity.ok(Map.of("success", true, "data", dtos));
    }

    @GetMapping("/summary")
    @org.springframework.security.access.prepost.PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get milk production summary for Daily, Weekly, Monthly, or Custom Date range")
    public ResponseEntity<Map<String, Object>> getSummary(
            @RequestParam(required = false, defaultValue = "DAILY") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        UUID farmId = getTenantFarmId();
        LocalDate[] range = resolveDateRange(period, date, startDate, endDate);
        LocalDate rangeStart = range[0];
        LocalDate rangeEnd = range[1];

        List<MilkRecord> periodRecords = milkRecordRepository.findRecordsWithAnimalForExport(farmId, rangeStart, rangeEnd);

        BigDecimal morningTotal = BigDecimal.ZERO;
        BigDecimal eveningTotal = BigDecimal.ZERO;
        Set<UUID> morningAnimals = new HashSet<>();
        Set<UUID> eveningAnimals = new HashSet<>();
        Set<UUID> allAnimals = new HashSet<>();

        for (MilkRecord r : periodRecords) {
            BigDecimal l = r.getLitres() != null ? r.getLitres() : BigDecimal.ZERO;
            UUID aId = r.getAnimal().getId();
            allAnimals.add(aId);
            if ("Morning".equalsIgnoreCase(r.getShift())) {
                morningTotal = morningTotal.add(l);
                morningAnimals.add(aId);
            } else if ("Evening".equalsIgnoreCase(r.getShift())) {
                eveningTotal = eveningTotal.add(l);
                eveningAnimals.add(aId);
            }
        }

        BigDecimal grossTotal = morningTotal.add(eveningTotal);

        Map<String, Object> summary = new HashMap<>();
        summary.put("period", period != null ? period.toUpperCase() : "DAILY");
        summary.put("date", rangeStart);
        summary.put("startDate", rangeStart);
        summary.put("endDate", rangeEnd);
        summary.put("morningLitres", morningTotal);
        summary.put("eveningLitres", eveningTotal);
        summary.put("totalLitres", grossTotal);
        summary.put("todayLitres", grossTotal);
        summary.put("morningAnimalsCount", morningAnimals.size());
        summary.put("eveningAnimalsCount", eveningAnimals.size());
        summary.put("animalsMilkedCount", allAnimals.size());
        summary.put("recordsCount", periodRecords.size());

        return ResponseEntity.ok(Map.of("success", true, "data", summary));
    }

    @GetMapping("/animal-summary")
    @org.springframework.security.access.prepost.PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get animal-wise milk production summary (one row per animal) for a reporting period")
    public ResponseEntity<Map<String, Object>> getAnimalWiseSummary(
            @RequestParam(required = false, defaultValue = "DAILY") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String group
    ) {
        UUID farmId = getTenantFarmId();
        LocalDate[] range = resolveDateRange(period, date, startDate, endDate);
        LocalDate rangeStart = range[0];
        LocalDate rangeEnd = range[1];

        List<MilkRecord> periodRecords = milkRecordRepository.findRecordsWithAnimalForExport(farmId, rangeStart, rangeEnd);

        Map<UUID, Map<String, Object>> byAnimal = new LinkedHashMap<>();
        BigDecimal morningTotal = BigDecimal.ZERO;
        BigDecimal eveningTotal = BigDecimal.ZERO;
        Set<UUID> morningAnimals = new HashSet<>();
        Set<UUID> eveningAnimals = new HashSet<>();

        String cleanSearch = search != null ? search.trim().toLowerCase() : "";
        String cleanGroup = group != null ? group.trim().toUpperCase() : "ALL";

        for (MilkRecord r : periodRecords) {
            Animal a = r.getAnimal();
            String earTag = a.getEarTag() != null ? a.getEarTag() : "";
            String animalName = a.getAnimalName() != null ? a.getAnimalName() : "";
            String groupName = a.getGroup() != null ? a.getGroup().getName() : (a.getPen() != null ? a.getPen() : "");

            if (!cleanSearch.isEmpty()) {
                boolean match = earTag.toLowerCase().contains(cleanSearch) || animalName.toLowerCase().contains(cleanSearch);
                if (!match) continue;
            }

            if (!"ALL".equals(cleanGroup) && !cleanGroup.isEmpty()) {
                String assignedCode = a.getAssignedMilkGroupCode() != null ? a.getAssignedMilkGroupCode().toUpperCase() : "";
                String groupCode = a.getGroup() != null && a.getGroup().getCode() != null
                        ? a.getGroup().getCode().toUpperCase() : "";
                boolean groupMatch = assignedCode.equals(cleanGroup)
                        || groupCode.equals("GRP-" + cleanGroup)
                        || groupName.toUpperCase().contains("GROUP " + cleanGroup)
                        || groupName.toUpperCase().equals(cleanGroup);
                if (!groupMatch) continue;
            }

            Map<String, Object> row = byAnimal.computeIfAbsent(a.getId(), id -> {
                Map<String, Object> m = new HashMap<>();
                m.put("animalId", a.getId());
                m.put("cowNumber", earTag);
                m.put("animalName", animalName);
                m.put("groupName", groupName);
                m.put("morningLitres", BigDecimal.ZERO);
                m.put("eveningLitres", BigDecimal.ZERO);
                m.put("totalLitres", BigDecimal.ZERO);
                m.put("morningRecorded", false);
                m.put("eveningRecorded", false);
                return m;
            });

            BigDecimal litres = r.getLitres() != null ? r.getLitres() : BigDecimal.ZERO;
            if ("Morning".equalsIgnoreCase(r.getShift())) {
                BigDecimal prevM = (BigDecimal) row.get("morningLitres");
                row.put("morningLitres", prevM.add(litres));
                row.put("morningRecorded", true);
                morningTotal = morningTotal.add(litres);
                morningAnimals.add(a.getId());
            } else if ("Evening".equalsIgnoreCase(r.getShift())) {
                BigDecimal prevE = (BigDecimal) row.get("eveningLitres");
                row.put("eveningLitres", prevE.add(litres));
                row.put("eveningRecorded", true);
                eveningTotal = eveningTotal.add(litres);
                eveningAnimals.add(a.getId());
            }

            BigDecimal mTotal = (BigDecimal) row.get("morningLitres");
            BigDecimal eTotal = (BigDecimal) row.get("eveningLitres");
            row.put("totalLitres", mTotal.add(eTotal));
        }

        List<Map<String, Object>> rows = new ArrayList<>(byAnimal.values());
        rows.sort(Comparator.comparing(m -> String.valueOf(m.get("cowNumber")), String.CASE_INSENSITIVE_ORDER));

        Map<String, Object> result = new HashMap<>();
        result.put("period", period != null ? period.toUpperCase() : "DAILY");
        result.put("startDate", rangeStart);
        result.put("endDate", rangeEnd);
        result.put("morningLitres", morningTotal);
        result.put("eveningLitres", eveningTotal);
        result.put("grossLitres", morningTotal.add(eveningTotal));
        result.put("morningAnimalsCount", morningAnimals.size());
        result.put("eveningAnimalsCount", eveningAnimals.size());
        result.put("totalAnimalsCount", rows.size());
        result.put("animals", rows);

        return ResponseEntity.ok(Map.of("success", true, "data", result));
    }

    @PostMapping
    @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    public ResponseEntity<Map<String, Object>> recordSingleMilk(@RequestBody Map<String, Object> body) {
        org.springframework.security.core.Authentication auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_OWNER"))) {
            throw new org.springframework.security.access.AccessDeniedException("Farm Owners have read-only access to milk records. Recording milk is restricted to Farm Workers and Managers.");
        }

        UUID farmId = getTenantFarmId();
        UUID currentUserId = TenantContext.getUserId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        Object rawCowIdent = body.get("cowNumber");
        if (rawCowIdent == null) rawCowIdent = body.get("animalNumber");
        if (rawCowIdent == null) rawCowIdent = body.get("earTag");
        if (rawCowIdent == null) rawCowIdent = body.get("tag");
        if (rawCowIdent == null) rawCowIdent = body.get("animalId");

        if (rawCowIdent == null || rawCowIdent.toString().isBlank()) {
            throw new BadRequestException("Cow Number is required to record milk");
        }

        Animal animal = resolveAnimal(farmId, rawCowIdent.toString());
        if (!animal.isActive()) {
            throw new BadRequestException("Animal " + rawCowIdent + " is inactive or archived");
        }
        UUID animalId = animal.getId();

        LocalDate date = body.get("recordDate") != null ? LocalDate.parse(body.get("recordDate").toString()) : LocalDate.now(FARM_ZONE);
        String rawShift = body.get("shift") != null ? body.get("shift").toString() : "Morning";
        String shift = "Evening".equalsIgnoreCase(rawShift) ? "Evening" : "Morning";

        if (body.get("litres") == null) {
            throw new BadRequestException("Litres amount is required");
        }
        BigDecimal litres = new BigDecimal(body.get("litres").toString().trim());
        if (litres.compareTo(BigDecimal.ZERO) < 0 || litres.compareTo(new BigDecimal("100.0")) > 0) {
            throw new BadRequestException("Litres must be between 0.0 and 100.0 L");
        }

        // Check if record exists for animal/date/shift to prevent duplicates
        Optional<MilkRecord> existingOpt = milkRecordRepository.findByFarmIdAndAnimalIdAndRecordDateAndShift(farmId, animalId, date, shift);
        MilkRecord record;
        if (existingOpt.isPresent()) {
            record = existingOpt.get();
            record.setLitres(litres);
            if (body.get("quality") != null) record.setQuality(body.get("quality").toString());
            if (body.get("notes") != null) record.setNotes(body.get("notes").toString());
            record.setUpdatedBy(currentUserId);
        } else {
            record = MilkRecord.builder()
                    .farm(farm)
                    .animal(animal)
                    .recordDate(date)
                    .shift(shift)
                    .litres(litres)
                    .quality(body.get("quality") != null ? body.get("quality").toString() : "Normal")
                    .notes(body.get("notes") != null ? body.get("notes").toString() : null)
                    .sourceType("MANUAL")
                    .createdBy(currentUserId)
                    .build();
        }

        MilkRecord saved = milkRecordRepository.save(record);

        // Update animal's lastMilkingDate and daily yield
        animal.setLastMilkingDate(Instant.now());
        animal.setMilkYield(litres);
        animalRepository.save(animal);

        auditService.record("RECORD_MILK", "MILK", saved.getId().toString(),
                "Recorded " + litres + " L for Cow #" + animal.getEarTag() + " (" + shift + " session)");

        return new ResponseEntity<>(Map.of("success", true, "data", MilkDto.fromEntity(saved)), HttpStatus.CREATED);
    }

    @PostMapping("/bulk")
    @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
    @org.springframework.security.access.prepost.PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Fast bulk group milking entry for mobile workflow")
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, Object>> recordBulkGroupMilk(@RequestBody Map<String, Object> body) {
        org.springframework.security.core.Authentication auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_OWNER"))) {
            throw new org.springframework.security.access.AccessDeniedException("Farm Owners have read-only access to milk records. Recording milk is restricted to Farm Workers and Managers.");
        }

        UUID farmId = getTenantFarmId();
        UUID currentUserId = TenantContext.getUserId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        LocalDate date = body.get("recordDate") != null ? LocalDate.parse(body.get("recordDate").toString()) : LocalDate.now(FARM_ZONE);
        String rawShift = body.get("shift") != null ? body.get("shift").toString() : "Morning";
        String shift = "Evening".equalsIgnoreCase(rawShift) ? "Evening" : "Morning";

        List<Map<String, Object>> entries = null;
        if (body.get("entries") instanceof List<?>) {
            entries = (List<Map<String, Object>>) body.get("entries");
        } else if (body.get("records") instanceof List<?>) {
            entries = (List<Map<String, Object>>) body.get("records");
        }

        if (entries == null || entries.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No milking entries provided"));
        }

        List<MilkDto> savedList = new ArrayList<>();
        BigDecimal bulkTotal = BigDecimal.ZERO;

        for (Map<String, Object> entry : entries) {
            Object rawIdent = entry.get("cowNumber");
            if (rawIdent == null) rawIdent = entry.get("animalNumber");
            if (rawIdent == null) rawIdent = entry.get("earTag");
            if (rawIdent == null) rawIdent = entry.get("tag");
            if (rawIdent == null) rawIdent = entry.get("animalId");
            if (rawIdent == null || entry.get("litres") == null) continue;

            Animal animal;
            try {
                animal = resolveAnimal(farmId, rawIdent.toString());
            } catch (BadRequestException e) {
                continue;
            }

            if (!animal.isActive()) {
                continue; // Skip inactive/archived animals in group entry
            }

            BigDecimal litres;
            try {
                litres = new BigDecimal(entry.get("litres").toString().trim());
            } catch (NumberFormatException e) {
                throw new BadRequestException("Invalid milk quantity for Cow #" + animal.getEarTag() + ": " + entry.get("litres"));
            }

            if (litres.compareTo(BigDecimal.ZERO) < 0 || litres.compareTo(new BigDecimal("100.0")) > 0) {
                throw new BadRequestException("Invalid milk volume for Cow #" + animal.getEarTag() + ": must be between 0 and 100 litres");
            }

            UUID animalId = animal.getId();

            // Safe duplicate prevention: update existing record if already recorded for this animal, date, and shift
            Optional<MilkRecord> existingOpt = milkRecordRepository.findByFarmIdAndAnimalIdAndRecordDateAndShift(farmId, animalId, date, shift);
            MilkRecord record;
            if (existingOpt.isPresent()) {
                record = existingOpt.get();
                record.setLitres(litres);
                if (entry.get("quality") != null) record.setQuality(entry.get("quality").toString());
                if (entry.get("notes") != null) record.setNotes(entry.get("notes").toString());
                record.setUpdatedBy(currentUserId);
            } else {
                record = MilkRecord.builder()
                        .farm(farm)
                        .animal(animal)
                        .recordDate(date)
                        .shift(shift)
                        .litres(litres)
                        .quality(entry.get("quality") != null ? entry.get("quality").toString() : "Normal")
                        .notes(entry.get("notes") != null ? entry.get("notes").toString() : null)
                        .sourceType("MANUAL")
                        .createdBy(currentUserId)
                        .build();
            }

            MilkRecord saved = milkRecordRepository.save(record);
            bulkTotal = bulkTotal.add(litres);

            // Update animal's lastMilkingDate and daily yield
            animal.setLastMilkingDate(Instant.now());
            animal.setMilkYield(litres);
            animalRepository.save(animal);

            savedList.add(MilkDto.fromEntity(saved));
        }

        if (savedList.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No valid animal milking records were processed"));
        }

        auditService.record("GROUP_MILKING", "MILK", farmId.toString(),
                "Saved " + savedList.size() + " group milking entries (" + bulkTotal + " L total) for " + shift + " on " + date);

        return new ResponseEntity<>(Map.of(
                "success", true,
                "data", savedList,
                "recordedCount", savedList.size(),
                "totalLitres", bulkTotal,
                "shift", shift,
                "recordDate", date.toString(),
                "message", "Successfully saved " + savedList.size() + " group milking entries (" + bulkTotal + " L total for " + shift + " session)"
        ), HttpStatus.CREATED);
    }
}
