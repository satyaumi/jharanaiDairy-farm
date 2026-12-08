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
@Table(name = "ai_attempts")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false)
    private Farm farm;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "animal_id", nullable = false)
    private Animal animal;

    @Column(name = "attempt_number", nullable = false)
    private Integer attemptNumber;

    @Column(name = "ai_date", nullable = false)
    private LocalDate aiDate;

    @Column(name = "heat_date")
    private LocalDate heatDate;

    @Column(name = "bull_used", length = 150)
    private String bullUsed;

    @Column(name = "performed_by", length = 150)
    private String performedBy;

    @Builder.Default
    @Column(name = "ai_result", nullable = false, length = 30)
    private String aiResult = "PENDING"; // PENDING, SUCCESSFUL, FAILED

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
