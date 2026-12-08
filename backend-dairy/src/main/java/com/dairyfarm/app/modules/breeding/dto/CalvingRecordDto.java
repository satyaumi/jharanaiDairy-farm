package com.dairyfarm.app.modules.breeding.dto;

import com.dairyfarm.app.modules.breeding.model.CalvingRecord;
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
public class CalvingRecordDto {
    private UUID id;
    private UUID motherAnimalId;
    private String motherCowNumber;
    private UUID pregnancyRecordId;
    private UUID calfAnimalId;
    private String calfCowNumber;
    private LocalDate actualCalvingDate;
    private String calvingTime;
    private String calvingOutcome;
    private String calvingDetails;
    private String placentaStatus;
    private String calfSex;
    private LocalDate calfDob;
    private String calfHealthStatus;
    private Integer gestationDays;
    private Integer interCalvingDays;
    private String remarks;
    private String recordedByName;
    private OffsetDateTime createdAt;

    public static CalvingRecordDto fromEntity(CalvingRecord c) {
        if (c == null) return null;
        return CalvingRecordDto.builder()
                .id(c.getId())
                .motherAnimalId(c.getMotherAnimal().getId())
                .motherCowNumber(c.getMotherCowNumber())
                .pregnancyRecordId(c.getPregnancyRecord() != null ? c.getPregnancyRecord().getId() : null)
                .calfAnimalId(c.getCalfAnimal() != null ? c.getCalfAnimal().getId() : null)
                .calfCowNumber(c.getCalfCowNumber())
                .actualCalvingDate(c.getActualCalvingDate())
                .calvingTime(c.getCalvingTime())
                .calvingOutcome(c.getCalvingOutcome())
                .calvingDetails(c.getCalvingDetails())
                .placentaStatus(c.getPlacentaStatus())
                .calfSex(c.getCalfSex())
                .calfDob(c.getCalfDob())
                .calfHealthStatus(c.getCalfHealthStatus())
                .gestationDays(c.getGestationDays())
                .interCalvingDays(c.getInterCalvingDays())
                .remarks(c.getRemarks())
                .recordedByName(c.getRecordedByName())
                .createdAt(c.getCreatedAt())
                .build();
    }
}
