package com.dairyfarm.app.modules.breeding.repository;

import com.dairyfarm.app.modules.breeding.model.CalvingRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CalvingRecordRepository extends JpaRepository<CalvingRecord, UUID> {
    List<CalvingRecord> findByFarmIdAndMotherAnimalIdOrderByActualCalvingDateDescCreatedAtDesc(UUID farmId, UUID motherAnimalId);
    Optional<CalvingRecord> findByFarmIdAndMotherAnimalIdAndActualCalvingDate(UUID farmId, UUID motherAnimalId, LocalDate actualCalvingDate);
    List<CalvingRecord> findByFarmIdOrderByActualCalvingDateDescCreatedAtDesc(UUID farmId);
}
