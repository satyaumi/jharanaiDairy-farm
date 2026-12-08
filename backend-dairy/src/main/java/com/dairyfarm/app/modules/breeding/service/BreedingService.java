package com.dairyfarm.app.modules.breeding.service;

import com.dairyfarm.app.common.audit.AuditService;
import com.dairyfarm.app.common.context.TenantContext;
import com.dairyfarm.app.common.exception.BadRequestException;
import com.dairyfarm.app.common.exception.DuplicateResourceException;
import com.dairyfarm.app.common.exception.ResourceNotFoundException;
import com.dairyfarm.app.modules.alert.model.FarmAlert;
import com.dairyfarm.app.modules.alert.repository.FarmAlertRepository;
import com.dairyfarm.app.modules.animal.model.*;
import com.dairyfarm.app.modules.animal.repository.AnimalHistoryRepository;
import com.dairyfarm.app.modules.animal.repository.AnimalRepository;
import com.dairyfarm.app.modules.breeding.dto.*;
import com.dairyfarm.app.modules.breeding.model.AiAttempt;
import com.dairyfarm.app.modules.breeding.model.CalvingRecord;
import com.dairyfarm.app.modules.breeding.model.PregnancyRecord;
import com.dairyfarm.app.modules.breeding.repository.AiAttemptRepository;
import com.dairyfarm.app.modules.breeding.repository.CalvingRecordRepository;
import com.dairyfarm.app.modules.breeding.repository.PregnancyRecordRepository;
import com.dairyfarm.app.modules.farm.model.Farm;
import com.dairyfarm.app.modules.farm.repository.FarmRepository;
import com.dairyfarm.app.modules.user.model.User;
import com.dairyfarm.app.modules.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class BreedingService {

    public static final ZoneId FARM_ZONE = ZoneId.of("Asia/Kolkata");
    public static final int GESTATION_TARGET_DAYS = 277;
    public static final int DRYING_TARGET_DAYS = 210;

    public static final String STATUS_NOT_INSEMINATED = "NOT_INSEMINATED";
    public static final String STATUS_AI_PERFORMED_AWAITING_RESULT = "AI_PERFORMED_AWAITING_RESULT";
    public static final String STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION = "AI_SUCCESSFUL_AWAITING_CONFIRMATION";
    public static final String STATUS_PREGNANCY_CONFIRMED = "PREGNANCY_CONFIRMED";
    public static final String STATUS_PREGNANCY_NEGATIVE = "PREGNANCY_NEGATIVE";
    public static final String STATUS_CALVED_COMPLETED = "CALVED_COMPLETED";

    private final AnimalRepository animalRepository;
    private final AnimalHistoryRepository animalHistoryRepository;
    private final AiAttemptRepository aiAttemptRepository;
    private final PregnancyRecordRepository pregnancyRecordRepository;
    private final CalvingRecordRepository calvingRecordRepository;
    private final FarmRepository farmRepository;
    private final UserRepository userRepository;
    private final FarmAlertRepository alertRepository;
    private final AuditService auditService;

    private UUID getTenantFarmId() {
        UUID farmId = TenantContext.getFarmId();
        return farmId != null ? farmId : UUID.fromString("a0000000-0000-0000-0000-000000000001");
    }

    private LocalDate todayIst() {
        return LocalDate.now(FARM_ZONE);
    }

    private boolean isMaleAnimal(Animal animal) {
        if (animal == null) return false;
        if ("MALE".equalsIgnoreCase(animal.getGender())) return true;
        return animal.getAnimalType() == AnimalType.Calf && "MALE".equalsIgnoreCase(animal.getCalfSex());
    }

    private void assertFemaleForBreeding(Animal animal) {
        if (isMaleAnimal(animal)) {
            throw new BadRequestException("Pregnancy and breeding actions are not applicable for male animals (Cow #" + animal.getEarTag() + ").");
        }
    }

    private String resolveRecordedByName() {
        UUID uid = TenantContext.getUserId();
        if (uid == null) return "Farm Team";
        return userRepository.findById(uid).map(User::getFullName).orElse("Farm Team");
    }

    private void createDeduplicatedAlert(
            Farm farm,
            Animal animal,
            String title,
            String message,
            String category,
            String severity,
            String targetRole,
            LocalDate dueDate
    ) {
        List<FarmAlert> activeAlerts = alertRepository.findByFarmIdAndStatusOrderByCreatedAtDesc(farm.getId(), "ACTIVE");
        boolean exists = activeAlerts.stream().anyMatch(a ->
                title.equalsIgnoreCase(a.getTitle())
                        && category.equalsIgnoreCase(a.getCategory())
                        && ((animal == null && a.getAnimal() == null)
                        || (animal != null && a.getAnimal() != null && animal.getId().equals(a.getAnimal().getId())))
        );
        if (exists) return;

        UUID uid = TenantContext.getUserId();
        String byName = resolveRecordedByName();
        alertRepository.save(FarmAlert.builder()
                .farm(farm)
                .animal(animal)
                .cowNumber(animal != null ? animal.getEarTag() : null)
                .title(title)
                .message(message)
                .category(category)
                .severity(severity)
                .targetRole(targetRole)
                .status("ACTIVE")
                .dueDate(dueDate)
                .createdBy(uid)
                .createdByName(byName)
                .build());
    }

    private void addHistory(Animal animal, HistoryEventType type, LocalDate eventDate, String details) {
        UUID uid = TenantContext.getUserId();
        User recUser = uid != null ? userRepository.findById(uid).orElse(null) : null;
        animalHistoryRepository.save(AnimalHistory.builder()
                .farm(animal.getFarm())
                .animal(animal)
                .eventType(type)
                .eventDate(eventDate != null ? eventDate : todayIst())
                .title(type.name().replace("_", " "))
                .detail(details)
                .badge(type.name())
                .recordedBy(recUser)
                .build());
    }

    private String resolveEffectivePregnancyStatus(Animal animal, List<AiAttempt> attempts, PregnancyRecord activeOrLatestPreg) {
        if (animal.getPregnancyStatus() != null && !animal.getPregnancyStatus().isBlank()) {
            return animal.getPregnancyStatus();
        }
        if (activeOrLatestPreg != null && activeOrLatestPreg.getStatus() != null) {
            return activeOrLatestPreg.getStatus();
        }
        if (Boolean.TRUE.equals(animal.getAiSuccess()) && animal.getAiDate() != null) {
            return STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION;
        }
        if (!attempts.isEmpty()) {
            boolean hasSuccess = attempts.stream().anyMatch(a -> "SUCCESSFUL".equalsIgnoreCase(a.getAiResult()));
            if (hasSuccess) return STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION;
            boolean hasPending = attempts.stream().anyMatch(a -> "PENDING".equalsIgnoreCase(a.getAiResult()));
            if (hasPending) return STATUS_AI_PERFORMED_AWAITING_RESULT;
        }
        if (animal.getAiDate() != null) {
            return STATUS_AI_PERFORMED_AWAITING_RESULT;
        }
        return STATUS_NOT_INSEMINATED;
    }

    private List<String> computeWarnings(
            String status,
            LocalDate successfulAiDate,
            LocalDate expectedDeliveryDate,
            LocalDate expectedDryingDate,
            LocalDate today
    ) {
        List<String> warnings = new ArrayList<>();
        if (STATUS_PREGNANCY_CONFIRMED.equals(status)) {
            if (successfulAiDate == null) {
                warnings.add("Missing successful AI date for confirmed pregnancy.");
            }
            if (expectedDeliveryDate != null) {
                long rem = ChronoUnit.DAYS.between(today, expectedDeliveryDate);
                if (rem < 0) {
                    warnings.add("Expected delivery date passed (" + Math.abs(rem) + " days overdue).");
                } else if (rem <= 14) {
                    warnings.add("Expected delivery approaching in " + rem + " day(s).");
                }
            }
            if (expectedDryingDate != null) {
                long dryRem = ChronoUnit.DAYS.between(today, expectedDryingDate);
                if (dryRem >= 0 && dryRem <= 14) {
                    warnings.add("Drying date approaching in " + dryRem + " day(s).");
                }
            }
        } else if (STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(status)) {
            if (successfulAiDate == null) {
                warnings.add("Missing successful AI date.");
            } else {
                long daysSinceAi = ChronoUnit.DAYS.between(successfulAiDate, today);
                if (daysSinceAi >= 45) {
                    warnings.add("Missing veterinary pregnancy confirmation (" + daysSinceAi + " days since successful AI).");
                }
            }
        }
        return warnings;
    }

    private String computeStage(int gestationDays, int remainingDays) {
        if (remainingDays < 0) return "OVERDUE";
        if (gestationDays <= 90) return "EARLY";
        if (gestationDays <= 185) return "MID";
        return "LATE";
    }

    @Transactional(readOnly = true)
    public AnimalPregnancyOverviewDto getAnimalPregnancyOverview(UUID animalId) {
        UUID farmId = getTenantFarmId();
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));

        List<AiAttempt> attempts = aiAttemptRepository.findByFarmIdAndAnimalIdOrderByAttemptNumberDescAiDateDescCreatedAtDesc(farmId, animalId);
        List<PregnancyRecord> pregHistory = pregnancyRecordRepository.findByFarmIdAndAnimalIdOrderByCreatedAtDesc(farmId, animalId);
        List<CalvingRecord> calvings = calvingRecordRepository.findByFarmIdAndMotherAnimalIdOrderByActualCalvingDateDescCreatedAtDesc(farmId, animalId);

        PregnancyRecord activePreg = pregHistory.stream()
                .filter(p -> STATUS_PREGNANCY_CONFIRMED.equals(p.getStatus())
                        || STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(p.getStatus()))
                .findFirst()
                .orElse(pregHistory.isEmpty() ? null : pregHistory.get(0));

        String effectiveStatus = resolveEffectivePregnancyStatus(animal, attempts, activePreg);
        boolean confirmed = STATUS_PREGNANCY_CONFIRMED.equals(effectiveStatus);
        LocalDate today = todayIst();

        AiAttempt latestAttempt = attempts.isEmpty() ? null : attempts.get(0);
        AiAttempt latestSuccessAttempt = attempts.stream()
                .filter(a -> "SUCCESSFUL".equalsIgnoreCase(a.getAiResult()))
                .findFirst()
                .orElse(null);

        LocalDate lastAiDate = latestAttempt != null ? latestAttempt.getAiDate() : animal.getAiDate();
        LocalDate lastSuccessfulAiDate = null;
        if (activePreg != null && (STATUS_PREGNANCY_CONFIRMED.equals(activePreg.getStatus())
                || STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(activePreg.getStatus()))) {
            lastSuccessfulAiDate = activePreg.getSuccessfulAiDate();
        }
        if (lastSuccessfulAiDate == null && latestSuccessAttempt != null) {
            lastSuccessfulAiDate = latestSuccessAttempt.getAiDate();
        }
        if (lastSuccessfulAiDate == null && Boolean.TRUE.equals(animal.getAiSuccess())) {
            lastSuccessfulAiDate = animal.getAiDate();
        }

        String bullUsed = activePreg != null && activePreg.getBullUsed() != null
                ? activePreg.getBullUsed()
                : (latestSuccessAttempt != null && latestSuccessAttempt.getBullUsed() != null
                ? latestSuccessAttempt.getBullUsed()
                : animal.getBullUsed());

        LocalDate confirmationDate = confirmed
                ? (activePreg != null && activePreg.getConfirmationDate() != null ? activePreg.getConfirmationDate() : animal.getPregnancyConfirmationDate())
                : null;
        String confirmationMethod = confirmed
                ? (activePreg != null && activePreg.getConfirmationMethod() != null ? activePreg.getConfirmationMethod() : animal.getPregnancyConfirmationMethod())
                : null;
        String confirmedBy = confirmed
                ? (activePreg != null && activePreg.getConfirmedBy() != null ? activePreg.getConfirmedBy() : animal.getPregnancyConfirmedBy())
                : null;

        LocalDate expectedDelivery = null;
        LocalDate expectedDrying = null;
        LocalDate prelimDelivery = null;
        LocalDate prelimDrying = null;
        Integer gestationDays = null;
        Integer remainingDays = null;
        Double progressPercent = null;
        String stage = null;

        if (confirmed && lastSuccessfulAiDate != null) {
            expectedDelivery = (activePreg != null && activePreg.getExpectedDeliveryDate() != null)
                    ? activePreg.getExpectedDeliveryDate()
                    : lastSuccessfulAiDate.plusDays(GESTATION_TARGET_DAYS);
            expectedDrying = (activePreg != null && activePreg.getExpectedDryingDate() != null)
                    ? activePreg.getExpectedDryingDate()
                    : lastSuccessfulAiDate.plusDays(DRYING_TARGET_DAYS);

            long gDays = ChronoUnit.DAYS.between(lastSuccessfulAiDate, today);
            if (gDays < 0) gDays = 0;
            gestationDays = (int) gDays;
            remainingDays = (int) ChronoUnit.DAYS.between(today, expectedDelivery);
            double pct = (gDays * 100.0) / GESTATION_TARGET_DAYS;
            progressPercent = Math.round(Math.min(100.0, Math.max(0.0, pct)) * 10.0) / 10.0;
            stage = computeStage(gestationDays, remainingDays);
        } else if (STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(effectiveStatus) && lastSuccessfulAiDate != null) {
            prelimDelivery = lastSuccessfulAiDate.plusDays(GESTATION_TARGET_DAYS);
            prelimDrying = lastSuccessfulAiDate.plusDays(DRYING_TARGET_DAYS);
        }

        List<String> warnings = computeWarnings(
                effectiveStatus,
                lastSuccessfulAiDate,
                confirmed ? expectedDelivery : prelimDelivery,
                confirmed ? expectedDrying : prelimDrying,
                today
        );

        int successCount = (int) attempts.stream()
                .filter(a -> "SUCCESSFUL".equalsIgnoreCase(a.getAiResult()))
                .count();

        return AnimalPregnancyOverviewDto.builder()
                .animalId(animal.getId())
                .cowNumber(animal.getEarTag())
                .breed(animal.getBreed())
                .age(com.dairyfarm.app.modules.animal.dto.AnimalDto.calculateAgeDisplay(animal.getBirthDate(), animal.getAge()))
                .gender(animal.getGender())
                .maleAnimal(isMaleAnimal(animal))
                .pregnancyStatus(effectiveStatus)
                .aiAttemptsCount(Math.max(attempts.size(), animal.getAiAttemptsCount() != null ? animal.getAiAttemptsCount() : 0))
                .successfulAiAttemptsCount(successCount)
                .lastAiDate(lastAiDate)
                .lastSuccessfulAiDate(lastSuccessfulAiDate)
                .bullUsed(bullUsed)
                .confirmationDate(confirmationDate)
                .confirmationMethod(confirmationMethod)
                .confirmedBy(confirmedBy)
                .confirmed(confirmed)
                .expectedDeliveryDate(expectedDelivery)
                .expectedDryingDate(expectedDrying)
                .preliminaryExpectedDeliveryDate(prelimDelivery)
                .preliminaryExpectedDryingDate(prelimDrying)
                .gestationDaysCompleted(gestationDays)
                .remainingDays(remainingDays)
                .pregnancyProgressPercent(progressPercent)
                .pregnancyStage(stage)
                .gestationTargetDays(GESTATION_TARGET_DAYS)
                .dryingTargetDays(DRYING_TARGET_DAYS)
                .warnings(warnings)
                .activePregnancy(activePreg != null ? PregnancyRecordDto.fromEntity(activePreg) : null)
                .aiAttempts(attempts.stream().map(AiAttemptDto::fromEntity).toList())
                .pregnancyHistory(pregHistory.stream().map(PregnancyRecordDto::fromEntity).toList())
                .calvingHistory(calvings.stream().map(CalvingRecordDto::fromEntity).toList())
                .build();
    }

    @Transactional
    public AiAttemptDto recordAiAttempt(
            UUID animalId,
            LocalDate aiDate,
            LocalDate heatDate,
            String bullUsed,
            String performedBy,
            String aiResult,
            String remarks
    ) {
        UUID farmId = getTenantFarmId();
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));
        assertFemaleForBreeding(animal);

        if (aiDate == null) {
            throw new BadRequestException("AI Date is required");
        }
        LocalDate today = todayIst();
        if (aiDate.isAfter(today.plusDays(1))) {
            throw new BadRequestException("AI Date cannot be in the future");
        }

        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        String normalizedResult = (aiResult == null || aiResult.isBlank()) ? "PENDING" : aiResult.trim().toUpperCase();
        if (!Set.of("PENDING", "SUCCESSFUL", "FAILED").contains(normalizedResult)) {
            throw new BadRequestException("AI Result must be PENDING, SUCCESSFUL, or FAILED");
        }

        // Duplicate submission guard: prevent accidental double-recording on the same date & bull
        Optional<AiAttempt> existingSameDay = aiAttemptRepository.findByFarmIdAndAnimalIdAndAiDate(farmId, animalId, aiDate);
        if (existingSameDay.isPresent()) {
            AiAttempt ex = existingSameDay.get();
            String exBull = ex.getBullUsed() != null ? ex.getBullUsed().trim() : "";
            String newBull = bullUsed != null ? bullUsed.trim() : "";
            if (exBull.equalsIgnoreCase(newBull) && normalizedResult.equalsIgnoreCase(ex.getAiResult())) {
                log.info("Duplicate AI attempt detected for animal {} on {} — returning existing attempt #{}", animalId, aiDate, ex.getAttemptNumber());
                return AiAttemptDto.fromEntity(ex);
            }
        }

        int nextAttemptNum = aiAttemptRepository.countByFarmIdAndAnimalId(farmId, animalId) + 1;
        String byName = resolveRecordedByName();
        UUID uid = TenantContext.getUserId();

        AiAttempt attempt = AiAttempt.builder()
                .farm(farm)
                .animal(animal)
                .attemptNumber(nextAttemptNum)
                .aiDate(aiDate)
                .heatDate(heatDate)
                .bullUsed(bullUsed != null ? bullUsed.trim() : null)
                .performedBy(performedBy != null && !performedBy.isBlank() ? performedBy.trim() : byName)
                .aiResult(normalizedResult)
                .remarks(remarks)
                .recordedByUserId(uid)
                .recordedByName(byName)
                .build();

        AiAttempt saved = aiAttemptRepository.save(attempt);
        applyAiResultState(farm, animal, saved, nextAttemptNum);

        addHistory(animal, HistoryEventType.AI, aiDate,
                "AI Attempt #" + nextAttemptNum + " (" + normalizedResult + ")"
                        + (saved.getBullUsed() != null ? " · Bull: " + saved.getBullUsed() : "")
                        + (saved.getPerformedBy() != null ? " · By: " + saved.getPerformedBy() : ""));

        auditService.record("AI_ATTEMPT_RECORDED", "Animal", animal.getId().toString(),
                "Attempt #" + nextAttemptNum + " on " + aiDate + " (" + normalizedResult + ")");

        return AiAttemptDto.fromEntity(saved);
    }

    @Transactional
    public AiAttemptDto updateAiAttemptResult(UUID attemptId, String aiResult, String bullUsed, String remarks) {
        UUID farmId = getTenantFarmId();
        AiAttempt attempt = aiAttemptRepository.findByIdAndFarmId(attemptId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("AiAttempt", "id", attemptId));
        Animal animal = attempt.getAnimal();
        assertFemaleForBreeding(animal);

        String normalizedResult = aiResult != null ? aiResult.trim().toUpperCase() : "";
        if (!Set.of("PENDING", "SUCCESSFUL", "FAILED").contains(normalizedResult)) {
            throw new BadRequestException("AI Result must be PENDING, SUCCESSFUL, or FAILED");
        }

        attempt.setAiResult(normalizedResult);
        if (bullUsed != null && !bullUsed.isBlank()) attempt.setBullUsed(bullUsed.trim());
        if (remarks != null) attempt.setRemarks(remarks);

        AiAttempt saved = aiAttemptRepository.save(attempt);
        int totalAttempts = aiAttemptRepository.countByFarmIdAndAnimalId(farmId, animal.getId());
        applyAiResultState(animal.getFarm(), animal, saved, totalAttempts);

        addHistory(animal, HistoryEventType.AI, saved.getAiDate(),
                "AI Attempt #" + saved.getAttemptNumber() + " updated to " + normalizedResult);

        auditService.record("AI_ATTEMPT_UPDATED", "Animal", animal.getId().toString(),
                "Attempt " + saved.getId() + " updated to " + normalizedResult);

        return AiAttemptDto.fromEntity(saved);
    }

    private void applyAiResultState(Farm farm, Animal animal, AiAttempt attempt, int totalAttempts) {
        animal.setAiDate(attempt.getAiDate());
        if (attempt.getHeatDate() != null) animal.setHeatDate(attempt.getHeatDate());
        if (attempt.getBullUsed() != null && !attempt.getBullUsed().isBlank()) animal.setBullUsed(attempt.getBullUsed());
        animal.setAiAttemptsCount(totalAttempts);

        if ("SUCCESSFUL".equals(attempt.getAiResult())) {
            // Stage 1: AI Successful — Awaiting Veterinary Pregnancy Confirmation (NOT automatically Pregnancy Confirmed!)
            LocalDate prelimDelivery = attempt.getAiDate().plusDays(GESTATION_TARGET_DAYS);
            LocalDate prelimDrying = attempt.getAiDate().plusDays(DRYING_TARGET_DAYS);

            PregnancyRecord preg = pregnancyRecordRepository.findFirstByFarmIdAndAiAttemptId(farm.getId(), attempt.getId())
                    .orElseGet(() -> PregnancyRecord.builder()
                            .farm(farm)
                            .animal(animal)
                            .aiAttempt(attempt)
                            .recordedByUserId(TenantContext.getUserId())
                            .recordedByName(resolveRecordedByName())
                            .build());

            preg.setSuccessfulAiDate(attempt.getAiDate());
            preg.setBullUsed(attempt.getBullUsed());
            preg.setStatus(STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION);
            preg.setExpectedDeliveryDate(prelimDelivery);
            preg.setExpectedDryingDate(prelimDrying);
            PregnancyRecord savedPreg = pregnancyRecordRepository.save(preg);

            animal.setAiSuccess(true);
            animal.setPregnancyStatus(STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION);
            animal.setActivePregnancyId(savedPreg.getId());
            animal.setDueDate(prelimDelivery);
            animal.setDryingDate(prelimDrying);
            animalRepository.save(animal);

            createDeduplicatedAlert(
                    farm, animal,
                    "AI Successful — Confirmation Pending",
                    "Cow #" + animal.getEarTag() + " AI on " + attempt.getAiDate() + " marked successful. Veterinary pregnancy confirmation required.",
                    "BREEDING", "IMPORTANT", "ALL", attempt.getAiDate().plusDays(45)
            );
        } else if ("FAILED".equals(attempt.getAiResult())) {
            // Failed AI attempt must never be used for pregnancy calculations
            pregnancyRecordRepository.findFirstByFarmIdAndAiAttemptId(farm.getId(), attempt.getId()).ifPresent(p -> {
                p.setStatus(STATUS_PREGNANCY_NEGATIVE);
                p.setClosedAt(OffsetDateTime.now());
                pregnancyRecordRepository.save(p);
            });
            if (!STATUS_PREGNANCY_CONFIRMED.equals(animal.getPregnancyStatus())) {
                animal.setAiSuccess(false);
                animal.setPregnancyStatus(STATUS_PREGNANCY_NEGATIVE);
                animal.setActivePregnancyId(null);
                animal.setDueDate(null);
                animal.setDryingDate(null);
                animalRepository.save(animal);
            }
        } else {
            // PENDING
            if (!STATUS_PREGNANCY_CONFIRMED.equals(animal.getPregnancyStatus())
                    && !STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(animal.getPregnancyStatus())) {
                animal.setAiSuccess(null);
                animal.setPregnancyStatus(STATUS_AI_PERFORMED_AWAITING_RESULT);
                animalRepository.save(animal);
            }
        }
    }

    @Transactional
    public PregnancyRecordDto confirmPregnancy(
            UUID animalId,
            UUID aiAttemptId,
            LocalDate confirmationDate,
            String confirmationResult,
            String confirmationMethod,
            String confirmedBy,
            String remarks
    ) {
        UUID farmId = getTenantFarmId();
        Animal animal = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));
        assertFemaleForBreeding(animal);

        if (confirmationDate == null) {
            throw new BadRequestException("Confirmation date is required");
        }

        String resUpper = confirmationResult != null ? confirmationResult.trim().toUpperCase() : "";
        if (!Set.of("POSITIVE", "NEGATIVE").contains(resUpper)) {
            throw new BadRequestException("Confirmation result must be POSITIVE or NEGATIVE");
        }

        String methodUpper = (confirmationMethod == null || confirmationMethod.isBlank())
                ? "VETERINARY_EXAMINATION"
                : confirmationMethod.trim().toUpperCase().replace(" ", "_");

        List<AiAttempt> attempts = aiAttemptRepository.findByFarmIdAndAnimalIdOrderByAttemptNumberDescAiDateDescCreatedAtDesc(farmId, animalId);
        AiAttempt successfulAttempt = null;
        if (aiAttemptId != null) {
            successfulAttempt = aiAttemptRepository.findByIdAndFarmId(aiAttemptId, farmId)
                    .orElseThrow(() -> new ResourceNotFoundException("AiAttempt", "id", aiAttemptId));
            if (!"SUCCESSFUL".equalsIgnoreCase(successfulAttempt.getAiResult())) {
                throw new BadRequestException("Only a successful AI attempt can be used for pregnancy confirmation.");
            }
        } else {
            successfulAttempt = attempts.stream()
                    .filter(a -> "SUCCESSFUL".equalsIgnoreCase(a.getAiResult()))
                    .findFirst()
                    .orElse(null);
        }

        if (successfulAttempt == null) {
            throw new BadRequestException("No successful AI attempt found for Cow #" + animal.getEarTag() + ". Record a successful AI attempt before pregnancy confirmation.");
        }

        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        final AiAttempt targetAttempt = successfulAttempt;
        PregnancyRecord preg = pregnancyRecordRepository.findFirstByFarmIdAndAiAttemptId(farmId, targetAttempt.getId())
                .orElseGet(() -> PregnancyRecord.builder()
                        .farm(farm)
                        .animal(animal)
                        .aiAttempt(targetAttempt)
                        .successfulAiDate(targetAttempt.getAiDate())
                        .bullUsed(targetAttempt.getBullUsed())
                        .recordedByUserId(TenantContext.getUserId())
                        .recordedByName(resolveRecordedByName())
                        .build());

        String byWho = (confirmedBy != null && !confirmedBy.isBlank()) ? confirmedBy.trim() : resolveRecordedByName();
        preg.setConfirmationDate(confirmationDate);
        preg.setConfirmationResult(resUpper);
        preg.setConfirmationMethod(methodUpper);
        preg.setConfirmedBy(byWho);
        if (remarks != null) preg.setRemarks(remarks);

        if ("POSITIVE".equals(resUpper)) {
            LocalDate delivery = successfulAttempt.getAiDate().plusDays(GESTATION_TARGET_DAYS);
            LocalDate drying = successfulAttempt.getAiDate().plusDays(DRYING_TARGET_DAYS);
            preg.setStatus(STATUS_PREGNANCY_CONFIRMED);
            preg.setExpectedDeliveryDate(delivery);
            preg.setExpectedDryingDate(drying);
            preg.setClosedAt(null);
            PregnancyRecord savedPreg = pregnancyRecordRepository.save(preg);

            animal.setPregnancyStatus(STATUS_PREGNANCY_CONFIRMED);
            animal.setPregnancyConfirmationDate(confirmationDate);
            animal.setPregnancyConfirmationMethod(methodUpper);
            animal.setPregnancyConfirmedBy(byWho);
            animal.setActivePregnancyId(savedPreg.getId());
            animal.setDueDate(delivery);
            animal.setDryingDate(drying);
            animal.setAiDate(successfulAttempt.getAiDate());
            animal.setBullUsed(successfulAttempt.getBullUsed());
            animal.setAiSuccess(true);
            animalRepository.save(animal);

            addHistory(animal, HistoryEventType.PREGNANCY, confirmationDate,
                    "Pregnancy Confirmed POSITIVE (" + methodUpper + ") by " + byWho + " · Expected Delivery: " + delivery);

            createDeduplicatedAlert(
                    farm, animal,
                    "Pregnancy Confirmed Positive",
                    "Cow #" + animal.getEarTag() + " confirmed pregnant (" + methodUpper + "). Expected delivery: " + delivery + ", Drying: " + drying,
                    "BREEDING", "IMPORTANT", "ALL", delivery
            );

            auditService.record("PREGNANCY_CONFIRMED", "Animal", animal.getId().toString(),
                    "Pregnancy " + savedPreg.getId() + " confirmed POSITIVE, due " + delivery);

            return PregnancyRecordDto.fromEntity(savedPreg);
        } else {
            preg.setStatus(STATUS_PREGNANCY_NEGATIVE);
            preg.setClosedAt(OffsetDateTime.now());
            PregnancyRecord savedPreg = pregnancyRecordRepository.save(preg);

            animal.setPregnancyStatus(STATUS_PREGNANCY_NEGATIVE);
            animal.setPregnancyConfirmationDate(confirmationDate);
            animal.setPregnancyConfirmationMethod(methodUpper);
            animal.setPregnancyConfirmedBy(byWho);
            animal.setActivePregnancyId(null);
            animal.setDueDate(null);
            animal.setDryingDate(null);
            animalRepository.save(animal);

            addHistory(animal, HistoryEventType.PREGNANCY, confirmationDate,
                    "Pregnancy Confirmation NEGATIVE (" + methodUpper + ") by " + byWho + " · Ready for next AI");

            createDeduplicatedAlert(
                    farm, animal,
                    "Pregnancy Confirmation Negative",
                    "Cow #" + animal.getEarTag() + " tested negative for pregnancy on " + confirmationDate + ". Ready for re-insemination.",
                    "BREEDING", "NORMAL", "ALL", confirmationDate
            );

            auditService.record("PREGNANCY_NEGATIVE", "Animal", animal.getId().toString(),
                    "Pregnancy " + savedPreg.getId() + " confirmed NEGATIVE");

            return PregnancyRecordDto.fromEntity(savedPreg);
        }
    }

    @Transactional
    public CalvingRecordDto recordCalving(
            UUID animalId,
            LocalDate actualCalvingDate,
            String calvingTime,
            String calvingOutcome,
            String calvingDetails,
            String placentaStatus,
            String calfCowNumber,
            String calfSex,
            LocalDate calfDob,
            String calfHealthStatus,
            String remarks,
            boolean registerCalf
    ) {
        UUID farmId = getTenantFarmId();
        Animal mother = animalRepository.findByIdAndFarmId(animalId, farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Animal", "id", animalId));
        assertFemaleForBreeding(mother);

        if (actualCalvingDate == null) {
            throw new BadRequestException("Actual calving date is required");
        }
        if (calvingRecordRepository.findByFarmIdAndMotherAnimalIdAndActualCalvingDate(farmId, animalId, actualCalvingDate).isPresent()) {
            throw new DuplicateResourceException("A calving record for Cow #" + mother.getEarTag() + " on " + actualCalvingDate + " already exists.");
        }
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        PregnancyRecord activePreg = pregnancyRecordRepository
                .findFirstByFarmIdAndAnimalIdAndStatusInOrderByCreatedAtDesc(
                        farmId, animalId,
                        List.of(STATUS_PREGNANCY_CONFIRMED, STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION))
                .orElse(null);

        Integer gestationDays = null;
        LocalDate aiDateRef = activePreg != null && activePreg.getSuccessfulAiDate() != null
                ? activePreg.getSuccessfulAiDate()
                : mother.getAiDate();
        if (aiDateRef != null && !actualCalvingDate.isBefore(aiDateRef)) {
            gestationDays = (int) ChronoUnit.DAYS.between(aiDateRef, actualCalvingDate);
        }

        Integer interCalvingDays = null;
        if (mother.getLastCalvingDate() != null && actualCalvingDate.isAfter(mother.getLastCalvingDate())) {
            interCalvingDays = (int) ChronoUnit.DAYS.between(mother.getLastCalvingDate(), actualCalvingDate);
        }

        String normalizedSex = (calfSex != null && !calfSex.isBlank()) ? calfSex.trim().toUpperCase() : null;
        String normalizedOutcome = (calvingOutcome != null && !calvingOutcome.isBlank()) ? calvingOutcome.trim().toUpperCase() : "NORMAL";
        LocalDate effectiveCalfDob = calfDob != null ? calfDob : actualCalvingDate;

        Animal calfAnimal = null;
        String trimmedCalfNum = calfCowNumber != null ? calfCowNumber.trim() : null;
        if (registerCalf && trimmedCalfNum != null && !trimmedCalfNum.isBlank()) {
            if (animalRepository.existsByFarmIdAndEarTag(farmId, trimmedCalfNum)) {
                throw new DuplicateResourceException("Cow Number '" + trimmedCalfNum + "' already exists on this farm");
            }
            String bullFather = activePreg != null && activePreg.getBullUsed() != null
                    ? activePreg.getBullUsed()
                    : mother.getBullUsed();

            calfAnimal = Animal.builder()
                    .farm(farm)
                    .earTag(trimmedCalfNum)
                    .animalName("Calf-" + trimmedCalfNum)
                    .breed(mother.getBreed())
                    .animalType(AnimalType.Calf)
                    .gender(normalizedSex != null ? normalizedSex : "FEMALE")
                    .birthDate(effectiveCalfDob)
                    .birthStatus("Born on farm (Mother #" + mother.getEarTag() + ")")
                    .mother(mother)
                    .motherTag(mother.getEarTag())
                    .motherName(mother.getAnimalName())
                    .fatherTag(bullFather)
                    .fatherName(bullFather)
                    .status(calfHealthStatus != null && !calfHealthStatus.isBlank() ? calfHealthStatus.trim() : "Healthy")
                    .lifecycleStatus(LifecycleStatus.ACTIVE)
                    .pregnancyStatus(STATUS_NOT_INSEMINATED)
                    .pen(mother.getPen())
                    .active(true)
                    .build();
            calfAnimal = animalRepository.save(calfAnimal);

            addHistory(calfAnimal, HistoryEventType.BIRTH, effectiveCalfDob,
                    "Newborn " + (normalizedSex != null ? normalizedSex : "") + " calf registered from Mother #" + mother.getEarTag());

            createDeduplicatedAlert(
                    farm, calfAnimal,
                    "New Calf Registered",
                    "Newborn " + (normalizedSex != null ? normalizedSex : "") + " calf #" + calfAnimal.getEarTag()
                            + " registered from Mother #" + mother.getEarTag() + " on " + effectiveCalfDob,
                    "CALVING", "NORMAL", "ALL", effectiveCalfDob
            );
        }

        if (activePreg != null) {
            activePreg.setStatus(STATUS_CALVED_COMPLETED);
            activePreg.setActualCalvingDate(actualCalvingDate);
            activePreg.setClosedAt(OffsetDateTime.now());
            pregnancyRecordRepository.save(activePreg);
        }

        String byName = resolveRecordedByName();
        CalvingRecord calving = CalvingRecord.builder()
                .farm(farm)
                .motherAnimal(mother)
                .pregnancyRecord(activePreg)
                .calfAnimal(calfAnimal)
                .motherCowNumber(mother.getEarTag())
                .calfCowNumber(trimmedCalfNum)
                .actualCalvingDate(actualCalvingDate)
                .calvingTime(calvingTime)
                .calvingOutcome(normalizedOutcome)
                .calvingDetails(calvingDetails)
                .placentaStatus(placentaStatus)
                .calfSex(normalizedSex)
                .calfDob(effectiveCalfDob)
                .calfHealthStatus(calfHealthStatus)
                .gestationDays(gestationDays)
                .interCalvingDays(interCalvingDays)
                .remarks(remarks)
                .recordedByUserId(TenantContext.getUserId())
                .recordedByName(byName)
                .build();

        CalvingRecord savedCalving = calvingRecordRepository.save(calving);

        // Update mother animal summary and close active pregnancy
        mother.setPregnancyStatus(STATUS_CALVED_COMPLETED);
        mother.setLastCalvingDate(actualCalvingDate);
        mother.setCalfDob(effectiveCalfDob);
        mother.setCalfSex(normalizedSex);
        mother.setGestationDays(gestationDays);
        mother.setInterCalvingDays(interCalvingDays);
        mother.setLactationCycle((mother.getLactationCycle() != null ? mother.getLactationCycle() : 0) + 1);
        mother.setActivePregnancyId(null);
        mother.setDueDate(null);
        mother.setDryingDate(null);
        mother.setAiSuccess(null);
        mother.setAnimalType(AnimalType.Lactating);
        mother.setMilkingStatus("Milking NP");
        animalRepository.save(mother);

        addHistory(mother, HistoryEventType.CALVING, actualCalvingDate,
                "Calving recorded (" + normalizedOutcome + ")"
                        + (trimmedCalfNum != null ? " · Calf #" + trimmedCalfNum + " (" + normalizedSex + ")" : ""));

        createDeduplicatedAlert(
                farm, mother,
                "Calving Recorded",
                "Cow #" + mother.getEarTag() + " calved on " + actualCalvingDate + " (" + normalizedOutcome + ").",
                "CALVING", "IMPORTANT", "ALL", actualCalvingDate
        );

        auditService.record("CALVING_RECORDED", "Animal", mother.getId().toString(),
                "Calving " + savedCalving.getId() + " on " + actualCalvingDate
                        + (trimmedCalfNum != null ? " (Calf #" + trimmedCalfNum + ")" : ""));

        return CalvingRecordDto.fromEntity(savedCalving);
    }

    @Transactional(readOnly = true)
    public HerdPregnancySummaryDto getHerdPregnancySummary(String filter, String search) {
        UUID farmId = getTenantFarmId();
        LocalDate today = todayIst();

        List<Animal> animals = animalRepository.findByFarmIdAndActiveTrue(farmId);
        List<AiAttempt> allAttempts = aiAttemptRepository.findAll(); // scoped below by animalId
        Map<UUID, List<AiAttempt>> attemptsByAnimal = new HashMap<>();
        for (AiAttempt a : allAttempts) {
            if (a.getFarm() != null && farmId.equals(a.getFarm().getId())) {
                attemptsByAnimal.computeIfAbsent(a.getAnimal().getId(), k -> new ArrayList<>()).add(a);
            }
        }

        List<PregnancyRecord> allPregs = pregnancyRecordRepository.findByFarmIdOrderByCreatedAtDesc(farmId);
        Map<UUID, PregnancyRecord> latestPregByAnimal = new HashMap<>();
        for (PregnancyRecord p : allPregs) {
            latestPregByAnimal.putIfAbsent(p.getAnimal().getId(), p);
        }

        long confirmedCount = 0;
        long awaitingConfirmCount = 0;
        long aiPendingCount = 0;
        long dueWithin30Count = 0;
        long overdueCount = 0;
        long recentlyCalvedCount = 0;
        long dryingSoonCount = 0;

        List<HerdPregnancySummaryDto.PregnantCowRow> rows = new ArrayList<>();
        String q = search != null ? search.trim().toLowerCase() : "";
        String f = filter != null ? filter.trim().toUpperCase() : "ALL";

        for (Animal a : animals) {
            if (isMaleAnimal(a)) continue;

            List<AiAttempt> aAttempts = attemptsByAnimal.getOrDefault(a.getId(), Collections.emptyList());
            aAttempts.sort(Comparator.comparing(AiAttempt::getAttemptNumber, Comparator.nullsLast(Comparator.reverseOrder())));
            PregnancyRecord latestPreg = latestPregByAnimal.get(a.getId());
            String status = resolveEffectivePregnancyStatus(a, aAttempts, latestPreg);

            LocalDate lastSuccessAi = null;
            if (latestPreg != null && (STATUS_PREGNANCY_CONFIRMED.equals(latestPreg.getStatus())
                    || STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(latestPreg.getStatus()))) {
                lastSuccessAi = latestPreg.getSuccessfulAiDate();
            }
            if (lastSuccessAi == null && Boolean.TRUE.equals(a.getAiSuccess())) {
                lastSuccessAi = a.getAiDate();
            }

            LocalDate expDelivery = null;
            LocalDate expDrying = null;
            Integer gestationDays = null;
            Integer remainingDays = null;
            String stage = null;

            if (STATUS_PREGNANCY_CONFIRMED.equals(status)) {
                confirmedCount++;
                if (lastSuccessAi != null) {
                    expDelivery = (latestPreg != null && latestPreg.getExpectedDeliveryDate() != null)
                            ? latestPreg.getExpectedDeliveryDate()
                            : lastSuccessAi.plusDays(GESTATION_TARGET_DAYS);
                    expDrying = (latestPreg != null && latestPreg.getExpectedDryingDate() != null)
                            ? latestPreg.getExpectedDryingDate()
                            : lastSuccessAi.plusDays(DRYING_TARGET_DAYS);
                    gestationDays = (int) Math.max(0, ChronoUnit.DAYS.between(lastSuccessAi, today));
                    remainingDays = (int) ChronoUnit.DAYS.between(today, expDelivery);
                    stage = computeStage(gestationDays, remainingDays);

                    if (remainingDays < 0) overdueCount++;
                    else if (remainingDays <= 30) dueWithin30Count++;

                    long dryRem = ChronoUnit.DAYS.between(today, expDrying);
                    if (dryRem >= 0 && dryRem <= 14) dryingSoonCount++;
                }
            } else if (STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(status)) {
                awaitingConfirmCount++;
                if (lastSuccessAi != null) {
                    expDelivery = lastSuccessAi.plusDays(GESTATION_TARGET_DAYS);
                    expDrying = lastSuccessAi.plusDays(DRYING_TARGET_DAYS);
                }
            } else if (STATUS_AI_PERFORMED_AWAITING_RESULT.equals(status)) {
                aiPendingCount++;
            }

            boolean isRecentlyCalved = a.getLastCalvingDate() != null
                    && !a.getLastCalvingDate().isAfter(today)
                    && ChronoUnit.DAYS.between(a.getLastCalvingDate(), today) <= 30;
            if (isRecentlyCalved) recentlyCalvedCount++;

            boolean matchesFilter = switch (f) {
                case "PREGNANCY_CONFIRMED", "CONFIRMED" -> STATUS_PREGNANCY_CONFIRMED.equals(status);
                case "AWAITING_CONFIRMATION", "AI_SUCCESSFUL_AWAITING_CONFIRMATION" -> STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(status);
                case "AI_PENDING", "AI_PERFORMED_AWAITING_RESULT" -> STATUS_AI_PERFORMED_AWAITING_RESULT.equals(status);
                case "DUE_SOON", "DUE_WITHIN_30" -> STATUS_PREGNANCY_CONFIRMED.equals(status) && remainingDays != null && remainingDays >= 0 && remainingDays <= 30;
                case "OVERDUE" -> STATUS_PREGNANCY_CONFIRMED.equals(status) && remainingDays != null && remainingDays < 0;
                case "RECENTLY_CALVED" -> isRecentlyCalved;
                default -> !STATUS_NOT_INSEMINATED.equals(status) || isRecentlyCalved;
            };

            boolean matchesSearch = q.isEmpty()
                    || (a.getEarTag() != null && a.getEarTag().toLowerCase().contains(q))
                    || (a.getBreed() != null && a.getBreed().toLowerCase().contains(q));

            if (matchesFilter && matchesSearch) {
                rows.add(HerdPregnancySummaryDto.PregnantCowRow.builder()
                        .animalId(a.getId())
                        .cowNumber(a.getEarTag())
                        .breed(a.getBreed())
                        .age(com.dairyfarm.app.modules.animal.dto.AnimalDto.calculateAgeDisplay(a.getBirthDate(), a.getAge()))
                        .pen(a.getPen())
                        .pregnancyStatus(status)
                        .lastSuccessfulAiDate(lastSuccessAi)
                        .bullUsed(latestPreg != null && latestPreg.getBullUsed() != null ? latestPreg.getBullUsed() : a.getBullUsed())
                        .confirmationStatus(STATUS_PREGNANCY_CONFIRMED.equals(status) ? "Confirmed"
                                : STATUS_AI_SUCCESSFUL_AWAITING_CONFIRMATION.equals(status) ? "Awaiting Confirmation"
                                : STATUS_AI_PERFORMED_AWAITING_RESULT.equals(status) ? "AI Pending"
                                : STATUS_PREGNANCY_NEGATIVE.equals(status) ? "Negative"
                                : STATUS_CALVED_COMPLETED.equals(status) ? "Calved"
                                : "Not Inseminated")
                        .confirmationDate(latestPreg != null ? latestPreg.getConfirmationDate() : a.getPregnancyConfirmationDate())
                        .expectedDeliveryDate(expDelivery)
                        .expectedDryingDate(expDrying)
                        .gestationDays(gestationDays)
                        .remainingDays(remainingDays)
                        .pregnancyStage(stage)
                        .warnings(computeWarnings(status, lastSuccessAi, expDelivery, expDrying, today))
                        .build());
            }
        }

        rows.sort(Comparator.comparing(
                HerdPregnancySummaryDto.PregnantCowRow::getExpectedDeliveryDate,
                Comparator.nullsLast(Comparator.naturalOrder())
        ));

        return HerdPregnancySummaryDto.builder()
                .confirmedPregnant(confirmedCount)
                .aiSuccessfulAwaitingConfirmation(awaitingConfirmCount)
                .aiPending(aiPendingCount)
                .dueWithin30Days(dueWithin30Count)
                .overdue(overdueCount)
                .recentlyCalved(recentlyCalvedCount)
                .dryingSoon(dryingSoonCount)
                .cows(rows)
                .build();
    }
}
