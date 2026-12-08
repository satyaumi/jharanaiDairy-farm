package com.dairyfarm.app.modules.breeding.repository;

import com.dairyfarm.app.modules.breeding.model.AiAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiAttemptRepository extends JpaRepository<AiAttempt, UUID> {
    List<AiAttempt> findByFarmIdAndAnimalIdOrderByAttemptNumberDescAiDateDescCreatedAtDesc(UUID farmId, UUID animalId);
    Optional<AiAttempt> findByIdAndFarmId(UUID id, UUID farmId);
    Optional<AiAttempt> findByFarmIdAndAnimalIdAndAiDate(UUID farmId, UUID animalId, LocalDate aiDate);
    int countByFarmIdAndAnimalId(UUID farmId, UUID animalId);
}
