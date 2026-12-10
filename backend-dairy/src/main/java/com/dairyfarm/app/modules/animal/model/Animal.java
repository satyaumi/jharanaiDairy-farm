package com.dairyfarm.app.modules.animal.model;

import com.dairyfarm.app.common.audit.AuditableEntity;
import com.dairyfarm.app.modules.farm.model.Farm;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "animals", uniqueConstraints = {
        @UniqueConstraint(name = "uk_animal_farm_ear_tag", columnNames = {"farm_id", "ear_tag"})
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Animal extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false)
    private Farm farm;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private AnimalGroup group;

    @Column(name = "animal_name", length = 100)
    private String animalName;

    @Column(name = "ear_tag", nullable = false, length = 100)
    private String earTag;

    @Column(nullable = false, length = 100)
    private String breed;

    @Enumerated(EnumType.STRING)
    @Column(name = "animal_type", nullable = false, length = 50)
    @Builder.Default
    private AnimalType animalType = AnimalType.Lactating;

    @Column(nullable = false, length = 50)
    @Builder.Default
    private String status = "Healthy";

    @Column(length = 50)
    private String age;

    @Column(precision = 7, scale = 2)
    @Builder.Default
    private BigDecimal weight = BigDecimal.ZERO;

    @Column(name = "yield", precision = 6, scale = 2)
    @Builder.Default
    private BigDecimal milkYield = BigDecimal.ZERO;

    @Column(length = 100)
    private String pen;

    @Column(name = "lactation_cycle")
    @Builder.Default
    private Integer lactationCycle = 1;

    @Column(name = "feed_ration")
    private String feedRation;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Column(name = "birth_status", length = 100)
    private String birthStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "father_animal_id")
    private Animal father;

    @Column(name = "father_tag", length = 100)
    private String fatherTag;

    @Column(name = "father_name", length = 100)
    private String fatherName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mother_animal_id")
    private Animal mother;

    @Column(name = "mother_tag", length = 100)
    private String motherTag;

    @Column(name = "mother_name", length = 100)
    private String motherName;

    @Column(name = "ai_date")
    private LocalDate aiDate;

    @Column(name = "last_vaccination_date")
    private LocalDate lastVaccinationDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "last_milking_date")
    private Instant lastMilkingDate;

    @Column(name = "last_health_check")
    private LocalDate lastHealthCheck;

    @Enumerated(EnumType.STRING)
    @Column(name = "lifecycle_status", nullable = false, length = 50)
    @Builder.Default
    private LifecycleStatus lifecycleStatus = LifecycleStatus.ACTIVE;

    @Column(name = "lifecycle_date")
    private LocalDate lifecycleDate;

    @Column(name = "lifecycle_reason", length = 255)
    private String lifecycleReason;

    @Column(name = "lifecycle_notes", columnDefinition = "TEXT")
    private String lifecycleNotes;

    @Column(name = "last_calving_date")
    private LocalDate lastCalvingDate;

    @Column(name = "milking_status", length = 50)
    private String milkingStatus;

    @Column(name = "animal_status_category", length = 50)
    private String animalStatusCategory;

    @Column(name = "photo_url", length = 500)
    private String photoUrl;

    @Column(name = "vaccination_status", length = 50)
    private String vaccinationStatus;

    @Column(name = "last_vaccine_name", length = 100)
    private String lastVaccineName;

    @Column(name = "heat_date")
    private LocalDate heatDate;

    @Column(name = "ai_attempts_count")
    private Integer aiAttemptsCount;

    @Column(name = "ai_success")
    private Boolean aiSuccess;

    @Column(name = "bull_used", length = 100)
    private String bullUsed;

    @Column(name = "drying_date")
    private LocalDate dryingDate;

    @Column(name = "calf_dob")
    private LocalDate calfDob;

    @Column(name = "calf_sex", length = 20)
    private String calfSex;

    @Column(name = "best_yield", precision = 7, scale = 2)
    private BigDecimal bestYield;

    @Column(name = "medicine_used", length = 150)
    private String medicineUsed;

    @Column(name = "medicine_dose", length = 50)
    private String medicineDose;

    @Column(name = "gestation_days")
    private Integer gestationDays;

    @Column(name = "inter_calving_days")
    private Integer interCalvingDays;

    @Column(name = "pregnancy_status", length = 60)
    private String pregnancyStatus;

    @Column(name = "pregnancy_confirmation_date")
    private LocalDate pregnancyConfirmationDate;

    @Column(name = "pregnancy_confirmation_method", length = 50)
    private String pregnancyConfirmationMethod;

    @Column(name = "pregnancy_confirmed_by", length = 150)
    private String pregnancyConfirmedBy;

    @Column(name = "active_pregnancy_id")
    private UUID activePregnancyId;

    @Column(name = "gender", length = 20)
    private String gender;

    @Column(name = "assigned_milk_group_code", length = 10)
    private String assignedMilkGroupCode;

    @Column(name = "previous_milk_group_code", length = 10)
    private String previousMilkGroupCode;

    @Column(name = "last_group_review_date")
    private LocalDate lastGroupReviewDate;

    @Column(name = "next_group_review_date")
    private LocalDate nextGroupReviewDate;

    @Column(name = "group_review_status", length = 40)
    private String groupReviewStatus;

    @Column(name = "growth_stage_id")
    private UUID growthStageId;

    @Column(name = "growth_stage_name", length = 100)
    private String growthStageName;

    @Column(name = "previous_weight_kg", precision = 7, scale = 2)
    private BigDecimal previousWeightKg;

    @Column(name = "last_weight_date")
    private LocalDate lastWeightDate;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @Builder.Default
    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "animal", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("eventDate DESC")
    @Builder.Default
    private List<AnimalHistory> historyList = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "animal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.breeding.model.AiAttempt> aiAttempts = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "animal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.breeding.model.PregnancyRecord> pregnancyRecords = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "motherAnimal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.breeding.model.CalvingRecord> calvingRecords = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "animal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.classification.model.MilkGroupHistory> milkGroupHistories = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "animal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.classification.model.GroupReviewRecord> groupReviewRecords = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "animal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.classification.model.AnimalWeightRecord> weightRecords = new ArrayList<>();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @OneToMany(mappedBy = "animal", cascade = CascadeType.REMOVE, orphanRemoval = true)
    @Builder.Default
    private List<com.dairyfarm.app.modules.classification.model.AnimalGrowthStageHistory> growthStageHistories = new ArrayList<>();
}
