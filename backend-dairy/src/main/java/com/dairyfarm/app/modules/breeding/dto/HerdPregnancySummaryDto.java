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
public class HerdPregnancySummaryDto {
    private long confirmedPregnant;
    private long aiSuccessfulAwaitingConfirmation;
    private long aiPending;
    private long dueWithin30Days;
    private long overdue;
    private long recentlyCalved;
    private long dryingSoon;
    private List<PregnantCowRow> cows;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PregnantCowRow {
        private UUID animalId;
        private String cowNumber;
        private String breed;
        private String age;
        private String pen;
        private String pregnancyStatus;
        private LocalDate lastSuccessfulAiDate;
        private String bullUsed;
        private String confirmationStatus;
        private LocalDate confirmationDate;
        private LocalDate expectedDeliveryDate;
        private LocalDate expectedDryingDate;
        private Integer gestationDays;
        private Integer remainingDays;
        private String pregnancyStage;
        private List<String> warnings;
    }
}
