package com.dairyfarm.app.modules.classification.repository;

import com.dairyfarm.app.modules.classification.model.GrowthStage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GrowthStageRepository extends JpaRepository<GrowthStage, UUID> {
    List<GrowthStage> findByFarmIdOrderBySortOrderAscMinWeightKgAsc(UUID farmId);
    List<GrowthStage> findByFarmIdAndActiveTrueOrderBySortOrderAscMinWeightKgAsc(UUID farmId);
    Optional<GrowthStage> findByIdAndFarmId(UUID id, UUID farmId);
    Optional<GrowthStage> findByFarmIdAndCodeIgnoreCase(UUID farmId, String code);
}
