package com.dairyfarm.app.modules.breeding.dto;

import com.dairyfarm.app.modules.breeding.model.AiAttempt;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiAttemptDto {
    private UUID id;
    private UUID animalId;
    private String cowNumber;
    private Integer attemptNumber;
    private LocalDate aiDate;
    private LocalDate heatDate;
    private String bullUsed;
    private String performedBy;
    private String aiResult; // PENDING, SUCCESSFUL, FAILED
    private String remarks;
    private String recordedByName;
    private OffsetDateTime createdAt;

    public static AiAttemptDto fromEntity(AiAttempt a) {
        if (a == null) return null;
        return AiAttemptDto.builder()
                .id(a.getId())
                .animalId(a.getAnimal().getId())
                .cowNumber(a.getAnimal().getEarTag())
                .attemptNumber(a.getAttemptNumber())
                .aiDate(a.getAiDate())
                .heatDate(a.getHeatDate())
                .bullUsed(a.getBullUsed())
                .performedBy(a.getPerformedBy())
                .aiResult(a.getAiResult())
                .remarks(a.getRemarks())
                .recordedByName(a.getRecordedByName())
                .createdAt(a.getCreatedAt())
                .build();
    }
}
