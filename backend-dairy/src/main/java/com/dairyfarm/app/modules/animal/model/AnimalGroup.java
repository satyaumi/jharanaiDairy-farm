package com.dairyfarm.app.modules.animal.model;

import com.dairyfarm.app.common.audit.AuditableEntity;
import com.dairyfarm.app.modules.farm.model.Farm;
import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "animal_groups", uniqueConstraints = {
        @UniqueConstraint(name = "uk_animal_group_farm_name", columnNames = {"farm_id", "name"})
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AnimalGroup extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "farm_id", nullable = false)
    private Farm farm;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 50)
    private String code;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "min_milk_litres", precision = 6, scale = 2)
    private java.math.BigDecimal minMilkLitres;

    @Column(name = "max_milk_litres", precision = 6, scale = 2)
    private java.math.BigDecimal maxMilkLitres;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Builder.Default
    @Column(nullable = false)
    private boolean active = true;
}
