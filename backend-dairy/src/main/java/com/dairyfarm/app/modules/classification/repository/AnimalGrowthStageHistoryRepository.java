package com.dairyfarm.app.modules.classification.repository;

import com.dairyfarm.app.modules.classification.model.AnimalGrowthStageHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AnimalGrowthStageHistoryRepository extends JpaRepository<AnimalGrowthStageHistory, UUID> {
    List<AnimalGrowthStageHistory> findByFarmIdAndAnimalIdOrderByCreatedAtDesc(UUID farmId, UUID animalId);
    List<AnimalGrowthStageHistory> findByFarmIdOrderByCreatedAtDesc(UUID farmId);
}
