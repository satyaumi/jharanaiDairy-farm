package com.dairyfarm.app.modules.breeding.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AnimalPregnancyOverviewDto {
    private UUID animalId;
    private String cowNumber;
    private String breed;
    private String age;
    private String gender;
    private boolean maleAnimal;
    private String pregnancyStatus;
    private int aiAttemptsCount;
    private int successfulAiAttemptsCount;
    private LocalDate lastAiDate;
    private LocalDate lastSuccessfulAiDate;
    private String bullUsed;
    private LocalDate confirmationDate;
    private String confirmationMethod;
    private String confirmedBy;
    private boolean confirmed;
    private LocalDate expectedDeliveryDate;
    private LocalDate expectedDryingDate;
    private LocalDate preliminaryExpectedDeliveryDate;
    private LocalDate preliminaryExpectedDryingDate;
    private Integer gestationDaysCompleted;
    private Integer remainingDays;
    private Double pregnancyProgressPercent;
    private String pregnancyStage; // EARLY, MID, LATE, OVERDUE, null
    private int gestationTargetDays;
    private int dryingTargetDays;
    private List<String> warnings;
    private PregnancyRecordDto activePregnancy;
    private List<AiAttemptDto> aiAttempts;
    private List<PregnancyRecordDto> pregnancyHistory;
    private List<CalvingRecordDto> calvingHistory;
}
