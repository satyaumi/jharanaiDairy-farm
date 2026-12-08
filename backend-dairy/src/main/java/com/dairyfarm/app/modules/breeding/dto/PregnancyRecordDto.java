package com.dairyfarm.app.modules.breeding.dto;

import com.dairyfarm.app.modules.breeding.model.PregnancyRecord;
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
public class PregnancyRecordDto {
    private UUID id;
    private UUID animalId;
    private String cowNumber;
    private UUID aiAttemptId;
    private LocalDate successfulAiDate;
    private String bullUsed;
    private String status;
    private LocalDate confirmationDate;
    private String confirmationResult;
    private String confirmationMethod;
    private String confirmedBy;
    private LocalDate expectedDeliveryDate;
    private LocalDate expectedDryingDate;
    private LocalDate actualCalvingDate;
    private OffsetDateTime closedAt;
    private String remarks;
    private String recordedByName;
    private OffsetDateTime createdAt;

    public static PregnancyRecordDto fromEntity(PregnancyRecord p) {
        if (p == null) return null;
        return PregnancyRecordDto.builder()
                .id(p.getId())
                .animalId(p.getAnimal().getId())
                .cowNumber(p.getAnimal().getEarTag())
                .aiAttemptId(p.getAiAttempt() != null ? p.getAiAttempt().getId() : null)
                .successfulAiDate(p.getSuccessfulAiDate())
                .bullUsed(p.getBullUsed())
                .status(p.getStatus())
                .confirmationDate(p.getConfirmationDate())
                .confirmationResult(p.getConfirmationResult())
                .confirmationMethod(p.getConfirmationMethod())
                .confirmedBy(p.getConfirmedBy())
                .expectedDeliveryDate(p.getExpectedDeliveryDate())
                .expectedDryingDate(p.getExpectedDryingDate())
                .actualCalvingDate(p.getActualCalvingDate())
                .closedAt(p.getClosedAt())
                .remarks(p.getRemarks())
                .recordedByName(p.getRecordedByName())
                .createdAt(p.getCreatedAt())
                .build();
    }
}
