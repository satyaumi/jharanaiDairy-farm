-- V19: Complete Breeding, AI Attempts, Pregnancy Confirmation & Calving Tracking
ALTER TABLE animals
    ADD COLUMN IF NOT EXISTS pregnancy_status VARCHAR(60),
    ADD COLUMN IF NOT EXISTS pregnancy_confirmation_date DATE,
    ADD COLUMN IF NOT EXISTS pregnancy_confirmation_method VARCHAR(50),
    ADD COLUMN IF NOT EXISTS pregnancy_confirmed_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS active_pregnancy_id UUID,
    ADD COLUMN IF NOT EXISTS gender VARCHAR(20);

CREATE TABLE IF NOT EXISTS ai_attempts (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    attempt_number INT NOT NULL,
    ai_date DATE NOT NULL,
    heat_date DATE,
    bull_used VARCHAR(150),
    performed_by VARCHAR(150),
    ai_result VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    remarks TEXT,
    recorded_by_user_id UUID,
    recorded_by_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pregnancy_records (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    ai_attempt_id UUID REFERENCES ai_attempts(id) ON DELETE SET NULL,
    successful_ai_date DATE,
    bull_used VARCHAR(150),
    status VARCHAR(60) NOT NULL,
    confirmation_date DATE,
    confirmation_result VARCHAR(30),
    confirmation_method VARCHAR(50),
    confirmed_by VARCHAR(150),
    expected_delivery_date DATE,
    expected_drying_date DATE,
    actual_calving_date DATE,
    closed_at TIMESTAMPTZ,
    remarks TEXT,
    recorded_by_user_id UUID,
    recorded_by_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS calving_records (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    mother_animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    pregnancy_record_id UUID REFERENCES pregnancy_records(id) ON DELETE SET NULL,
    calf_animal_id UUID REFERENCES animals(id) ON DELETE SET NULL,
    mother_cow_number VARCHAR(100) NOT NULL,
    calf_cow_number VARCHAR(100),
    actual_calving_date DATE NOT NULL,
    calving_time VARCHAR(30),
    calving_outcome VARCHAR(40) NOT NULL DEFAULT 'NORMAL',
    calving_details TEXT,
    placenta_status VARCHAR(60),
    calf_sex VARCHAR(20),
    calf_dob DATE,
    calf_health_status VARCHAR(100),
    gestation_days INT,
    inter_calving_days INT,
    remarks TEXT,
    recorded_by_user_id UUID,
    recorded_by_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_animals_pregnancy_status ON animals(farm_id, pregnancy_status);
CREATE INDEX IF NOT EXISTS idx_ai_attempts_animal ON ai_attempts(farm_id, animal_id, attempt_number);
CREATE INDEX IF NOT EXISTS idx_pregnancy_records_animal ON pregnancy_records(farm_id, animal_id, status);
CREATE INDEX IF NOT EXISTS idx_pregnancy_records_due ON pregnancy_records(farm_id, expected_delivery_date);
CREATE INDEX IF NOT EXISTS idx_calving_records_mother ON calving_records(farm_id, mother_animal_id, actual_calving_date);
