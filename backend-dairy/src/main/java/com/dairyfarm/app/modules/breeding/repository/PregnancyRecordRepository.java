package com.dairyfarm.app.modules.breeding.repository;

import com.dairyfarm.app.modules.breeding.model.PregnancyRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PregnancyRecordRepository extends JpaRepository<PregnancyRecord, UUID> {
    List<PregnancyRecord> findByFarmIdAndAnimalIdOrderByCreatedAtDesc(UUID farmId, UUID animalId);
    Optional<PregnancyRecord> findByIdAndFarmId(UUID id, UUID farmId);
    Optional<PregnancyRecord> findFirstByFarmIdAndAnimalIdAndStatusInOrderByCreatedAtDesc(
            UUID farmId, UUID animalId, List<String> statuses);
    Optional<PregnancyRecord> findFirstByFarmIdAndAiAttemptId(UUID farmId, UUID aiAttemptId);
    List<PregnancyRecord> findByFarmIdOrderByCreatedAtDesc(UUID farmId);
}
