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
@Table(name = "milk_group_history")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MilkGroupHistory {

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

    @Column(name = "previous_group_code", length = 10)
    private String previousGroupCode;

    @Column(name = "new_group_code", nullable = false, length = 10)
    private String newGroupCode;

    @Column(name = "previous_avg_production", precision = 6, scale = 2)
    private BigDecimal previousAvgProduction;

    @Column(name = "current_avg_production", precision = 6, scale = 2)
    private BigDecimal currentAvgProduction;

    @Column(name = "effective_date", nullable = false)
    private LocalDate effectiveDate;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String reason;

    @Column(name = "updated_by_user_id")
    private UUID updatedByUserId;

    @Column(name = "updated_by_name", length = 150)
    private String updatedByName;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;
}
