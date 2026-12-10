package com.dairyfarm.app.modules.classification.repository;

import com.dairyfarm.app.modules.classification.model.MilkGroupHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface MilkGroupHistoryRepository extends JpaRepository<MilkGroupHistory, UUID> {
    List<MilkGroupHistory> findByFarmIdOrderByCreatedAtDesc(UUID farmId);
    List<MilkGroupHistory> findByFarmIdAndAnimalIdOrderByCreatedAtDesc(UUID farmId, UUID animalId);
}
