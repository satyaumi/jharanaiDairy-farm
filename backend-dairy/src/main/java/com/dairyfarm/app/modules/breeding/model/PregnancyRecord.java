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
@Table(name = "pregnancy_records")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PregnancyRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false)
    private Farm farm;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "animal_id", nullable = false)
    private Animal animal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ai_attempt_id")
    private AiAttempt aiAttempt;

    @Column(name = "successful_ai_date")
    private LocalDate successfulAiDate;

    @Column(name = "bull_used", length = 150)
    private String bullUsed;

    @Column(nullable = false, length = 60)
    private String status; // AI_SUCCESSFUL_AWAITING_CONFIRMATION, PREGNANCY_CONFIRMED, PREGNANCY_NEGATIVE, CALVED_COMPLETED

    @Column(name = "confirmation_date")
    private LocalDate confirmationDate;

    @Column(name = "confirmation_result", length = 30)
    private String confirmationResult; // POSITIVE, NEGATIVE

    @Column(name = "confirmation_method", length = 50)
    private String confirmationMethod; // VETERINARY_EXAMINATION, ULTRASOUND, OTHER

    @Column(name = "confirmed_by", length = 150)
    private String confirmedBy;

    @Column(name = "expected_delivery_date")
    private LocalDate expectedDeliveryDate;

    @Column(name = "expected_drying_date")
    private LocalDate expectedDryingDate;

    @Column(name = "actual_calving_date")
    private LocalDate actualCalvingDate;

    @Column(name = "closed_at")
    private OffsetDateTime closedAt;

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
