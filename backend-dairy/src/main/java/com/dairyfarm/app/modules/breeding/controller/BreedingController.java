package com.dairyfarm.app.modules.breeding.controller;

import com.dairyfarm.app.modules.breeding.dto.*;
import com.dairyfarm.app.modules.breeding.service.BreedingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/breeding")
@RequiredArgsConstructor
@Tag(name = "Breeding & Pregnancy", description = "AI attempts, two-stage pregnancy confirmation, gestation tracking & calving")
public class BreedingController {

    private final BreedingService breedingService;

    @GetMapping("/summary")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get herd pregnancy summary counts and filtered pregnant/breeding cow list")
    public ResponseEntity<Map<String, Object>> getHerdPregnancySummary(
            @RequestParam(required = false, defaultValue = "ALL") String filter,
            @RequestParam(required = false) String search
    ) {
        HerdPregnancySummaryDto summary = breedingService.getHerdPregnancySummary(filter, search);
        return ResponseEntity.ok(Map.of("success", true, "data", summary));
    }

    @GetMapping("/animals/{animalId}/overview")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get complete breeding & pregnancy overview for an animal")
    public ResponseEntity<Map<String, Object>> getAnimalPregnancyOverview(@PathVariable UUID animalId) {
        AnimalPregnancyOverviewDto overview = breedingService.getAnimalPregnancyOverview(animalId);
        return ResponseEntity.ok(Map.of("success", true, "data", overview));
    }

    @PostMapping("/animals/{animalId}/ai-attempts")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Record a new AI attempt for a female animal")
    public ResponseEntity<Map<String, Object>> recordAiAttempt(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        LocalDate aiDate = body.get("aiDate") != null && !body.get("aiDate").toString().isBlank()
                ? LocalDate.parse(body.get("aiDate").toString().trim())
                : null;
        LocalDate heatDate = body.get("heatDate") != null && !body.get("heatDate").toString().isBlank()
                ? LocalDate.parse(body.get("heatDate").toString().trim())
                : null;
        String bullUsed = body.get("bullUsed") != null ? body.get("bullUsed").toString() : null;
        String performedBy = body.get("performedBy") != null ? body.get("performedBy").toString() : null;
        String aiResult = body.get("aiResult") != null ? body.get("aiResult").toString() : "PENDING";
        String remarks = body.get("remarks") != null ? body.get("remarks").toString() : null;

        AiAttemptDto dto = breedingService.recordAiAttempt(animalId, aiDate, heatDate, bullUsed, performedBy, aiResult, remarks);
        return new ResponseEntity<>(Map.of("success", true, "data", dto, "message", "AI attempt recorded."), HttpStatus.CREATED);
    }

    @PutMapping("/ai-attempts/{attemptId}/result")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Update AI attempt result (PENDING / SUCCESSFUL / FAILED)")
    public ResponseEntity<Map<String, Object>> updateAiAttemptResult(
            @PathVariable UUID attemptId,
            @RequestBody Map<String, Object> body
    ) {
        String aiResult = body.get("aiResult") != null ? body.get("aiResult").toString() : "";
        String bullUsed = body.get("bullUsed") != null ? body.get("bullUsed").toString() : null;
        String remarks = body.get("remarks") != null ? body.get("remarks").toString() : null;

        AiAttemptDto dto = breedingService.updateAiAttemptResult(attemptId, aiResult, bullUsed, remarks);
        return ResponseEntity.ok(Map.of("success", true, "data", dto, "message", "AI attempt result updated."));
    }

    @PostMapping("/animals/{animalId}/pregnancy-confirmation")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Stage 2: Record veterinary pregnancy confirmation (POSITIVE / NEGATIVE)")
    public ResponseEntity<Map<String, Object>> confirmPregnancy(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        UUID aiAttemptId = null;
        if (body.get("aiAttemptId") != null && !body.get("aiAttemptId").toString().isBlank()) {
            aiAttemptId = UUID.fromString(body.get("aiAttemptId").toString().trim());
        }
        LocalDate confirmationDate = body.get("confirmationDate") != null && !body.get("confirmationDate").toString().isBlank()
                ? LocalDate.parse(body.get("confirmationDate").toString().trim())
                : null;
        String confirmationResult = body.get("confirmationResult") != null ? body.get("confirmationResult").toString() : "";
        String confirmationMethod = body.get("confirmationMethod") != null ? body.get("confirmationMethod").toString() : "VETERINARY_EXAMINATION";
        String confirmedBy = body.get("confirmedBy") != null ? body.get("confirmedBy").toString() : null;
        String remarks = body.get("remarks") != null ? body.get("remarks").toString() : null;

        PregnancyRecordDto dto = breedingService.confirmPregnancy(
                animalId, aiAttemptId, confirmationDate, confirmationResult, confirmationMethod, confirmedBy, remarks
        );
        return new ResponseEntity<>(Map.of("success", true, "data", dto, "message", "Pregnancy confirmation saved."), HttpStatus.CREATED);
    }

    @PostMapping("/animals/{animalId}/calving")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Record calving event, close active pregnancy, and optionally register newborn calf")
    public ResponseEntity<Map<String, Object>> recordCalving(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        LocalDate actualCalvingDate = body.get("actualCalvingDate") != null && !body.get("actualCalvingDate").toString().isBlank()
                ? LocalDate.parse(body.get("actualCalvingDate").toString().trim())
                : null;
        String calvingTime = body.get("calvingTime") != null ? body.get("calvingTime").toString() : null;
        String calvingOutcome = body.get("calvingOutcome") != null ? body.get("calvingOutcome").toString() : "NORMAL";
        String calvingDetails = body.get("calvingDetails") != null ? body.get("calvingDetails").toString() : null;
        String placentaStatus = body.get("placentaStatus") != null ? body.get("placentaStatus").toString() : null;
        String calfCowNumber = body.get("calfCowNumber") != null ? body.get("calfCowNumber").toString() : null;
        String calfSex = body.get("calfSex") != null ? body.get("calfSex").toString() : null;
        LocalDate calfDob = body.get("calfDob") != null && !body.get("calfDob").toString().isBlank()
                ? LocalDate.parse(body.get("calfDob").toString().trim())
                : null;
        String calfHealthStatus = body.get("calfHealthStatus") != null ? body.get("calfHealthStatus").toString() : null;
        String remarks = body.get("remarks") != null ? body.get("remarks").toString() : null;
        boolean registerCalf = body.get("registerCalf") == null || Boolean.parseBoolean(body.get("registerCalf").toString());

        CalvingRecordDto dto = breedingService.recordCalving(
                animalId, actualCalvingDate, calvingTime, calvingOutcome, calvingDetails, placentaStatus,
                calfCowNumber, calfSex, calfDob, calfHealthStatus, remarks, registerCalf
        );
        return new ResponseEntity<>(Map.of("success", true, "data", dto, "message", "Calving recorded and pregnancy closed."), HttpStatus.CREATED);
    }
}
