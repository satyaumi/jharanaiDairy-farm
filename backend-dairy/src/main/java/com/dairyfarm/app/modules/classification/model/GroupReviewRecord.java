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
@Table(name = "group_review_records")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GroupReviewRecord {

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

    @Column(name = "review_date", nullable = false)
    private LocalDate reviewDate;

    @Column(name = "next_review_date", nullable = false)
    private LocalDate nextReviewDate;

    @Column(name = "interval_days", nullable = false)
    private Integer intervalDays;

    @Column(name = "previous_group_code", length = 10)
    private String previousGroupCode;

    @Column(name = "assigned_group_code", length = 10)
    private String assignedGroupCode;

    @Column(name = "latest_milk_production", precision = 6, scale = 2)
    private BigDecimal latestMilkProduction;

    @Column(name = "health_condition", length = 100)
    private String healthCondition;

    @Column(name = "pregnancy_stage", length = 100)
    private String pregnancyStage;

    @Builder.Default
    @Column(name = "group_changed", nullable = false)
    private boolean groupChanged = false;

    @Column(name = "review_notes", columnDefinition = "TEXT")
    private String reviewNotes;

    @Column(name = "reviewed_by_user_id")
    private UUID reviewedByUserId;

    @Column(name = "reviewed_by_name", length = 150)
    private String reviewedByName;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;
}
