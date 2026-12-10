-- V20: Manual Milk Performance Groups (A-F), Periodic Group Reviews & Separate Animal Growth/Weight Tracking
ALTER TABLE farms
    ADD COLUMN IF NOT EXISTS group_review_interval_days INT NOT NULL DEFAULT 15;

ALTER TABLE animal_groups
    ADD COLUMN IF NOT EXISTS min_milk_litres NUMERIC(6, 2),
    ADD COLUMN IF NOT EXISTS max_milk_litres NUMERIC(6, 2),
    ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

ALTER TABLE animals
    ADD COLUMN IF NOT EXISTS assigned_milk_group_code VARCHAR(10),
    ADD COLUMN IF NOT EXISTS previous_milk_group_code VARCHAR(10),
    ADD COLUMN IF NOT EXISTS last_group_review_date DATE,
    ADD COLUMN IF NOT EXISTS next_group_review_date DATE,
    ADD COLUMN IF NOT EXISTS group_review_status VARCHAR(40),
    ADD COLUMN IF NOT EXISTS growth_stage_id UUID,
    ADD COLUMN IF NOT EXISTS growth_stage_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS previous_weight_kg NUMERIC(7, 2),
    ADD COLUMN IF NOT EXISTS last_weight_date DATE;

CREATE TABLE IF NOT EXISTS milk_group_history (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    cow_number VARCHAR(100) NOT NULL,
    previous_group_code VARCHAR(10),
    new_group_code VARCHAR(10) NOT NULL,
    previous_avg_production NUMERIC(6, 2),
    current_avg_production NUMERIC(6, 2),
    effective_date DATE NOT NULL,
    reason TEXT NOT NULL,
    updated_by_user_id UUID,
    updated_by_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_review_records (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    cow_number VARCHAR(100) NOT NULL,
    review_date DATE NOT NULL,
    next_review_date DATE NOT NULL,
    interval_days INT NOT NULL,
    previous_group_code VARCHAR(10),
    assigned_group_code VARCHAR(10),
    latest_milk_production NUMERIC(6, 2),
    health_condition VARCHAR(100),
    pregnancy_stage VARCHAR(100),
    group_changed BOOLEAN NOT NULL DEFAULT FALSE,
    review_notes TEXT,
    reviewed_by_user_id UUID,
    reviewed_by_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS growth_stages (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    min_weight_kg NUMERIC(7, 2) NOT NULL,
    max_weight_kg NUMERIC(7, 2),
    target_breed VARCHAR(100),
    min_age_months INT,
    max_age_months INT,
    description TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS animal_weight_records (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    cow_number VARCHAR(100) NOT NULL,
    measurement_date DATE NOT NULL,
    current_weight_kg NUMERIC(7, 2) NOT NULL,
    previous_weight_kg NUMERIC(7, 2),
    weight_difference_kg NUMERIC(7, 2),
    days_between INT,
    average_daily_gain_kg NUMERIC(7, 3),
    growth_stage_id UUID REFERENCES growth_stages(id) ON DELETE SET NULL,
    growth_stage_name VARCHAR(100),
    recorded_by_user_id UUID,
    recorded_by_name VARCHAR(150),
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS animal_growth_stage_history (
    id UUID PRIMARY KEY,
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    animal_id UUID NOT NULL REFERENCES animals(id) ON DELETE CASCADE,
    cow_number VARCHAR(100) NOT NULL,
    previous_stage_name VARCHAR(100),
    new_stage_name VARCHAR(100) NOT NULL,
    weight_at_change_kg NUMERIC(7, 2),
    effective_date DATE NOT NULL,
    reason TEXT,
    updated_by_user_id UUID,
    updated_by_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Preserve existing explicit A-F group assignments without recalculating from milk yield
UPDATE animals a
SET assigned_milk_group_code = CASE
    WHEN UPPER(COALESCE(g.code, '')) IN ('GRP-A', 'A') OR UPPER(COALESCE(g.name, '')) IN ('GROUP A', 'A') THEN 'A'
    WHEN UPPER(COALESCE(g.code, '')) IN ('GRP-B', 'B') OR UPPER(COALESCE(g.name, '')) IN ('GROUP B', 'B') THEN 'B'
    WHEN UPPER(COALESCE(g.code, '')) IN ('GRP-C', 'C') OR UPPER(COALESCE(g.name, '')) IN ('GROUP C', 'C') THEN 'C'
    WHEN UPPER(COALESCE(g.code, '')) IN ('GRP-D', 'D') OR UPPER(COALESCE(g.name, '')) IN ('GROUP D', 'D') THEN 'D'
    WHEN UPPER(COALESCE(g.code, '')) IN ('GRP-E', 'E') OR UPPER(COALESCE(g.name, '')) IN ('GROUP E', 'E') THEN 'E'
    WHEN UPPER(COALESCE(g.code, '')) IN ('GRP-F', 'F') OR UPPER(COALESCE(g.name, '')) IN ('GROUP F', 'F') THEN 'F'
    ELSE a.assigned_milk_group_code
END
FROM animal_groups g
WHERE a.group_id = g.id AND a.assigned_milk_group_code IS NULL;

CREATE INDEX IF NOT EXISTS idx_animals_milk_group_code ON animals(farm_id, assigned_milk_group_code);
CREATE INDEX IF NOT EXISTS idx_animals_growth_stage ON animals(farm_id, growth_stage_id);
CREATE INDEX IF NOT EXISTS idx_milk_group_history_animal ON milk_group_history(farm_id, animal_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_group_review_animal ON group_review_records(farm_id, animal_id, review_date DESC);
CREATE INDEX IF NOT EXISTS idx_weight_records_animal ON animal_weight_records(farm_id, animal_id, measurement_date DESC);
CREATE INDEX IF NOT EXISTS idx_growth_stage_history_animal ON animal_growth_stage_history(farm_id, animal_id, created_at DESC);
