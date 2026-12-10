package com.dairyfarm.app.modules.classification.model;

import com.dairyfarm.app.modules.animal.model.Animal;
import com.dairyfarm.app.modules.farm.model.Farm;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "animal_weight_records")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AnimalWeightRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false)
    private Farm farm;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "animal_id", nullable = false)
    private Animal animal;

    @Column(name = "cow_number", nullable = false, length = 100)
    private String cowNumber;

    @Column(name = "measurement_date", nullable = false)
    private LocalDate measurementDate;

    @Column(name = "current_weight_kg", nullable = false, precision = 7, scale = 2)
    private BigDecimal currentWeightKg;

    @Column(name = "previous_weight_kg", precision = 7, scale = 2)
    private BigDecimal previousWeightKg;

    @Column(name = "weight_difference_kg", precision = 7, scale = 2)
    private BigDecimal weightDifferenceKg;

    @Column(name = "days_between")
    private Integer daysBetween;

    @Column(name = "average_daily_gain_kg", precision = 7, scale = 3)
    private BigDecimal averageDailyGainKg;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "growth_stage_id")
    private GrowthStage growthStage;

    @Column(name = "growth_stage_name", length = 100)
    private String growthStageName;

    @Column(name = "recorded_by_user_id")
    private UUID recordedByUserId;

    @Column(name = "recorded_by_name", length = 150)
    private String recordedByName;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;
}
