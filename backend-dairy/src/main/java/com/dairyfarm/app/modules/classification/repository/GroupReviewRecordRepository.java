package com.dairyfarm.app.modules.classification.repository;

import com.dairyfarm.app.modules.classification.model.GroupReviewRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GroupReviewRecordRepository extends JpaRepository<GroupReviewRecord, UUID> {
    List<GroupReviewRecord> findByFarmIdOrderByReviewDateDescCreatedAtDesc(UUID farmId);
    List<GroupReviewRecord> findByFarmIdAndAnimalIdOrderByReviewDateDescCreatedAtDesc(UUID farmId, UUID animalId);
}
