package com.dairyfarm.app.modules.classification.controller;

import com.dairyfarm.app.modules.classification.model.GrowthStage;
import com.dairyfarm.app.modules.classification.service.ClassificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/classification")
@RequiredArgsConstructor
@Tag(name = "Manual Classification, Reviews & Growth", description = "Manual A-F milk groups, periodic reviews, and separate weight-based growth tracking")
public class ClassificationController {

    private final ClassificationService classificationService;

    @GetMapping("/milk-groups")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "List configurable A-F milk performance groups with assigned animal counts")
    public ResponseEntity<Map<String, Object>> getMilkGroups() {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getMilkGroups()));
    }

    @PutMapping("/milk-groups/{id}")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    @Operation(summary = "Configure milk group thresholds, name, description, or active flag (Management only)")
    public ResponseEntity<Map<String, Object>> updateMilkGroup(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body
    ) {
        String name = body.get("name") != null ? body.get("name").toString() : null;
        String description = body.get("description") != null ? body.get("description").toString() : null;
        BigDecimal minMilk = body.get("minMilkLitres") != null && !body.get("minMilkLitres").toString().isBlank()
                ? new BigDecimal(body.get("minMilkLitres").toString()) : null;
        BigDecimal maxMilk = body.get("maxMilkLitres") != null && !body.get("maxMilkLitres").toString().isBlank()
                ? new BigDecimal(body.get("maxMilkLitres").toString()) : null;
        Boolean active = body.get("active") != null ? Boolean.parseBoolean(body.get("active").toString()) : null;

        Map<String, Object> updated = classificationService.updateMilkGroup(id, name, description, minMilk, maxMilk, active);
        return ResponseEntity.ok(Map.of("success", true, "data", updated, "message", "Milk group configuration updated."));
    }

    @PostMapping("/animals/{animalId}/milk-group")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Manually assign or move an animal's Milk Performance Group (A-F) with reason & history")
    public ResponseEntity<Map<String, Object>> assignMilkGroup(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        String newGroupCode = body.get("newGroupCode") != null ? body.get("newGroupCode").toString() : null;
        String reason = body.get("reason") != null ? body.get("reason").toString() : null;
        LocalDate effectiveDate = body.get("effectiveDate") != null && !body.get("effectiveDate").toString().isBlank()
                ? LocalDate.parse(body.get("effectiveDate").toString().trim()) : null;

        Map<String, Object> saved = classificationService.assignMilkGroup(animalId, newGroupCode, reason, effectiveDate);
        return new ResponseEntity<>(Map.of("success", true, "data", saved, "message", "Milk group assignment saved."), HttpStatus.CREATED);
    }

    @GetMapping("/milk-group-history")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get historical manual milk group changes")
    public ResponseEntity<Map<String, Object>> getMilkGroupHistory(@RequestParam(required = false) UUID animalId) {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getMilkGroupHistory(animalId)));
    }

    @GetMapping("/review-settings")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get configured periodic group review interval")
    public ResponseEntity<Map<String, Object>> getReviewSettings() {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getReviewSettings()));
    }

    @PutMapping("/review-settings")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    @Operation(summary = "Update periodic group review interval in days (Management only)")
    public ResponseEntity<Map<String, Object>> updateReviewSettings(@RequestBody Map<String, Object> body) {
        Integer days = body.get("reviewIntervalDays") != null
                ? Integer.parseInt(body.get("reviewIntervalDays").toString()) : null;
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.updateReviewSettings(days)));
    }

    @GetMapping("/reviews")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get group review queue and historical review records")
    public ResponseEntity<Map<String, Object>> getGroupReviews(@RequestParam(required = false, defaultValue = "ALL") String status) {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getGroupReviews(status)));
    }

    @PostMapping("/animals/{animalId}/review")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Complete periodic group review for an animal (keep or manually change group)")
    public ResponseEntity<Map<String, Object>> completeGroupReview(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        String newGroupCode = body.get("newGroupCode") != null ? body.get("newGroupCode").toString() : null;
        String reason = body.get("reason") != null ? body.get("reason").toString() : null;
        String notes = body.get("reviewNotes") != null ? body.get("reviewNotes").toString() : null;
        LocalDate reviewDate = body.get("reviewDate") != null && !body.get("reviewDate").toString().isBlank()
                ? LocalDate.parse(body.get("reviewDate").toString().trim()) : null;

        Map<String, Object> saved = classificationService.completeGroupReview(animalId, newGroupCode, reason, reviewDate, notes);
        return new ResponseEntity<>(Map.of("success", true, "data", saved, "message", "Group review completed."), HttpStatus.CREATED);
    }

    @GetMapping("/growth-stages")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "List configurable weight-based growth stages with assigned animal counts")
    public ResponseEntity<Map<String, Object>> getGrowthStages() {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getGrowthStages()));
    }

    @PostMapping("/growth-stages")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    @Operation(summary = "Create a new configurable growth stage (Management only)")
    public ResponseEntity<Map<String, Object>> createGrowthStage(@RequestBody Map<String, Object> body) {
        GrowthStage saved = classificationService.saveGrowthStage(null, body);
        return new ResponseEntity<>(Map.of("success", true, "data", saved, "message", "Growth stage created."), HttpStatus.CREATED);
    }

    @PutMapping("/growth-stages/{id}")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    @Operation(summary = "Update a configurable growth stage (Management only)")
    public ResponseEntity<Map<String, Object>> updateGrowthStage(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body
    ) {
        GrowthStage saved = classificationService.saveGrowthStage(id, body);
        return ResponseEntity.ok(Map.of("success", true, "data", saved, "message", "Growth stage updated."));
    }

    @GetMapping("/animals/{animalId}/growth")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get animal weight history, ADG, and manual growth stage overview")
    public ResponseEntity<Map<String, Object>> getAnimalGrowthOverview(@PathVariable UUID animalId) {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getAnimalGrowthOverview(animalId)));
    }

    @PostMapping("/animals/{animalId}/weight")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Record weight measurement and compute weight gain & ADG")
    public ResponseEntity<Map<String, Object>> recordWeight(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        LocalDate measurementDate = body.get("measurementDate") != null && !body.get("measurementDate").toString().isBlank()
                ? LocalDate.parse(body.get("measurementDate").toString().trim()) : null;
        BigDecimal currentWeightKg = body.get("currentWeightKg") != null
                ? new BigDecimal(body.get("currentWeightKg").toString()) : null;
        UUID stageId = body.get("growthStageId") != null && !body.get("growthStageId").toString().isBlank()
                ? UUID.fromString(body.get("growthStageId").toString().trim()) : null;
        String remarks = body.get("remarks") != null ? body.get("remarks").toString() : null;

        Map<String, Object> saved = classificationService.recordWeight(animalId, measurementDate, currentWeightKg, stageId, remarks);
        return new ResponseEntity<>(Map.of("success", true, "data", saved, "message", "Weight record saved."), HttpStatus.CREATED);
    }

    @PostMapping("/animals/{animalId}/growth-stage")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Manually approve and assign a growth stage for an animal")
    public ResponseEntity<Map<String, Object>> assignGrowthStage(
            @PathVariable UUID animalId,
            @RequestBody Map<String, Object> body
    ) {
        UUID stageId = UUID.fromString(body.get("growthStageId").toString().trim());
        LocalDate effDate = body.get("effectiveDate") != null && !body.get("effectiveDate").toString().isBlank()
                ? LocalDate.parse(body.get("effectiveDate").toString().trim()) : null;
        String reason = body.get("reason") != null ? body.get("reason").toString() : null;

        Map<String, Object> saved = classificationService.assignGrowthStage(animalId, stageId, effDate, reason);
        return new ResponseEntity<>(Map.of("success", true, "data", saved, "message", "Growth stage assigned."), HttpStatus.CREATED);
    }

    @GetMapping("/performance")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get Cow Performance list using manual groups and verified period milk averages")
    public ResponseEntity<Map<String, Object>> getPerformanceOverview(
            @RequestParam(required = false, defaultValue = "7D") String period,
            @RequestParam(required = false, defaultValue = "ALL") String filter,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(Map.of("success", true, "data", classificationService.getPerformanceOverview(period, filter, search)));
    }
}
