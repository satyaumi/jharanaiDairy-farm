package com.dairyfarm.app.modules.classification.repository;

import com.dairyfarm.app.modules.classification.model.AnimalWeightRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AnimalWeightRecordRepository extends JpaRepository<AnimalWeightRecord, UUID> {
    List<AnimalWeightRecord> findByFarmIdAndAnimalIdOrderByMeasurementDateDescCreatedAtDesc(UUID farmId, UUID animalId);
    Optional<AnimalWeightRecord> findFirstByFarmIdAndAnimalIdOrderByMeasurementDateDescCreatedAtDesc(UUID farmId, UUID animalId);
    List<AnimalWeightRecord> findByFarmIdOrderByMeasurementDateDescCreatedAtDesc(UUID farmId);
}
