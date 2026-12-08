package com.dairyfarm.app.modules.breeding.model;

import com.dairyfarm.app.modules.animal.model.Animal;
import com.dairyfarm.app.modules.farm.model.Farm;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "calving_records")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CalvingRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false)
    private Farm farm;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mother_animal_id", nullable = false)
    private Animal motherAnimal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pregnancy_record_id")
    private PregnancyRecord pregnancyRecord;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "calf_animal_id")
    private Animal calfAnimal;

    @Column(name = "mother_cow_number", nullable = false, length = 100)
    private String motherCowNumber;

    @Column(name = "calf_cow_number", length = 100)
    private String calfCowNumber;

    @Column(name = "actual_calving_date", nullable = false)
    private LocalDate actualCalvingDate;

    @Column(name = "calving_time", length = 30)
    private String calvingTime;

    @Builder.Default
    @Column(name = "calving_outcome", nullable = false, length = 40)
    private String calvingOutcome = "NORMAL"; // NORMAL, ASSISTED, COMPLICATED

    @Column(name = "calving_details", columnDefinition = "TEXT")
    private String calvingDetails;

    @Column(name = "placenta_status", length = 60)
    private String placentaStatus;

    @Column(name = "calf_sex", length = 20)
    private String calfSex; // MALE, FEMALE

    @Column(name = "calf_dob")
    private LocalDate calfDob;

    @Column(name = "calf_health_status", length = 100)
    private String calfHealthStatus;

    @Column(name = "gestation_days")
    private Integer gestationDays;

    @Column(name = "inter_calving_days")
    private Integer interCalvingDays;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "recorded_by_user_id")
    private UUID recordedByUserId;

    @Column(name = "recorded_by_name", length = 150)
    private String recordedByName;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;
}
