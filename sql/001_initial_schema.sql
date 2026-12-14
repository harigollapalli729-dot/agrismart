-- AgriSmart Database Schema (Neon PostgreSQL)
-- Complete 24-table relational schema with constraints, indexes, and timestamps.

CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. roles
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(32) NOT NULL UNIQUE CHECK (name IN ('farmer', 'admin')),
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. users
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(30) NOT NULL DEFAULT '',
    password_hash VARCHAR(255) NOT NULL,
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'te')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);

-- 3. farmer_profiles
CREATE TABLE IF NOT EXISTS farmer_profiles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    village VARCHAR(120) NOT NULL DEFAULT '',
    mandal VARCHAR(120) NOT NULL DEFAULT '',
    district VARCHAR(120) NOT NULL DEFAULT '',
    state VARCHAR(120) NOT NULL DEFAULT 'Telangana',
    experience_years INT NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    primary_crops TEXT NOT NULL DEFAULT '',
    farming_type VARCHAR(64) NOT NULL DEFAULT 'Mixed Farming',
    latitude DOUBLE PRECISION NOT NULL DEFAULT 17.3850,
    longitude DOUBLE PRECISION NOT NULL DEFAULT 78.4867,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. farms
CREATE TABLE IF NOT EXISTS farms (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(140) NOT NULL,
    location VARCHAR(200) NOT NULL,
    total_area_acres NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (total_area_acres >= 0),
    latitude DOUBLE PRECISION NOT NULL DEFAULT 17.3850,
    longitude DOUBLE PRECISION NOT NULL DEFAULT 78.4867,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_farms_user_id ON farms(user_id);

-- 5. agricultural_fields
CREATE TABLE IF NOT EXISTS agricultural_fields (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farm_id BIGINT REFERENCES farms(id) ON DELETE SET NULL,
    field_name VARCHAR(140) NOT NULL,
    location VARCHAR(200) NOT NULL,
    land_area_acres NUMERIC(10, 2) NOT NULL CHECK (land_area_acres > 0),
    soil_type VARCHAR(64) NOT NULL,
    irrigation_source VARCHAR(80) NOT NULL,
    cultivation_status VARCHAR(40) NOT NULL DEFAULT 'Active' CHECK (cultivation_status IN ('Active', 'Fallow', 'Preparation', 'Harvested')),
    previous_crop_history TEXT NOT NULL DEFAULT '',
    ownership_type VARCHAR(40) NOT NULL DEFAULT 'Owned' CHECK (ownership_type IN ('Owned', 'Leased', 'Shared', 'Family')),
    latitude DOUBLE PRECISION NOT NULL DEFAULT 17.3850,
    longitude DOUBLE PRECISION NOT NULL DEFAULT 78.4867,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fields_user_id ON agricultural_fields(user_id);
CREATE INDEX IF NOT EXISTS idx_fields_status ON agricultural_fields(cultivation_status);

-- 6. soil_records
CREATE TABLE IF NOT EXISTS soil_records (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    field_id BIGINT NOT NULL REFERENCES agricultural_fields(id) ON DELETE CASCADE,
    soil_type VARCHAR(64) NOT NULL,
    ph_level NUMERIC(4, 2) NOT NULL CHECK (ph_level >= 0 AND ph_level <= 14),
    nitrogen_kg_ha NUMERIC(8, 2) NOT NULL DEFAULT 0,
    phosphorus_kg_ha NUMERIC(8, 2) NOT NULL DEFAULT 0,
    potassium_kg_ha NUMERIC(8, 2) NOT NULL DEFAULT 0,
    organic_carbon_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
    moisture_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
    tested_at DATE NOT NULL DEFAULT CURRENT_DATE,
    lab_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_soil_field_id ON soil_records(field_id);

-- 7. crop_master
CREATE TABLE IF NOT EXISTS crop_master (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    telugu_name VARCHAR(120) NOT NULL DEFAULT '',
    category VARCHAR(64) NOT NULL,
    season VARCHAR(40) NOT NULL,
    duration_days INT NOT NULL CHECK (duration_days > 0),
    water_requirement VARCHAR(40) NOT NULL DEFAULT 'Medium',
    ideal_soil_types TEXT NOT NULL DEFAULT '',
    ideal_ph_min NUMERIC(4, 2) NOT NULL DEFAULT 5.5,
    ideal_ph_max NUMERIC(4, 2) NOT NULL DEFAULT 7.5,
    ideal_temp_min NUMERIC(5, 2) NOT NULL DEFAULT 20.0,
    ideal_temp_max NUMERIC(5, 2) NOT NULL DEFAULT 35.0,
    ideal_rainfall_min NUMERIC(7, 2) NOT NULL DEFAULT 500.0,
    ideal_rainfall_max NUMERIC(7, 2) NOT NULL DEFAULT 1500.0,
    expected_yield_per_acre NUMERIC(10, 2) NOT NULL DEFAULT 20.0,
    yield_unit VARCHAR(32) NOT NULL DEFAULT 'Quintals',
    growing_guide TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. uploaded_files
CREATE TABLE IF NOT EXISTS uploaded_files (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(255) NOT NULL UNIQUE,
    mime_type VARCHAR(120) NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
    relative_path VARCHAR(300) NOT NULL,
    entity_type VARCHAR(64) NOT NULL DEFAULT 'general',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. crop_cycles
CREATE TABLE IF NOT EXISTS crop_cycles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    field_id BIGINT NOT NULL REFERENCES agricultural_fields(id) ON DELETE CASCADE,
    crop_id BIGINT REFERENCES crop_master(id) ON DELETE SET NULL,
    crop_name VARCHAR(100) NOT NULL,
    crop_category VARCHAR(64) NOT NULL,
    season VARCHAR(40) NOT NULL DEFAULT 'Kharif',
    sowing_date DATE NOT NULL,
    expected_harvest_date DATE NOT NULL,
    actual_harvest_date DATE,
    growth_stage VARCHAR(48) NOT NULL DEFAULT 'Seedling' CHECK (growth_stage IN ('Land Preparation', 'Sowing', 'Seedling', 'Vegetative', 'Flowering', 'Fruiting / Grain Filling', 'Maturity', 'Harvested')),
    cultivated_area_acres NUMERIC(10, 2) NOT NULL CHECK (cultivated_area_acres > 0),
    expected_yield_quintals NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (expected_yield_quintals >= 0),
    actual_yield_quintals NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (actual_yield_quintals >= 0),
    cultivation_status VARCHAR(40) NOT NULL DEFAULT 'Growing' CHECK (cultivation_status IN ('Planned', 'Growing', 'Harvested', 'Failed')),
    image_url VARCHAR(300) NOT NULL DEFAULT '',
    farmer_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crop_cycles_user_id ON crop_cycles(user_id);
CREATE INDEX IF NOT EXISTS idx_crop_cycles_field_id ON crop_cycles(field_id);
CREATE INDEX IF NOT EXISTS idx_crop_cycles_status ON crop_cycles(cultivation_status);

-- 10. crop_recommendation_rules
CREATE TABLE IF NOT EXISTS crop_recommendation_rules (
    id BIGSERIAL PRIMARY KEY,
    crop_id BIGINT REFERENCES crop_master(id) ON DELETE CASCADE,
    crop_name VARCHAR(100) NOT NULL,
    soil_types TEXT NOT NULL,
    ph_min NUMERIC(4, 2) NOT NULL,
    ph_max NUMERIC(4, 2) NOT NULL,
    temp_min NUMERIC(5, 2) NOT NULL,
    temp_max NUMERIC(5, 2) NOT NULL,
    rainfall_min NUMERIC(7, 2) NOT NULL,
    rainfall_max NUMERIC(7, 2) NOT NULL,
    humidity_min NUMERIC(5, 2) NOT NULL,
    humidity_max NUMERIC(5, 2) NOT NULL,
    seasons TEXT NOT NULL,
    water_availability_levels TEXT NOT NULL,
    weight_soil INT NOT NULL DEFAULT 25,
    weight_ph INT NOT NULL DEFAULT 20,
    weight_climate INT NOT NULL DEFAULT 30,
    weight_season_water INT NOT NULL DEFAULT 25,
    growing_requirements TEXT NOT NULL DEFAULT '',
    advisory_note TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. crop_recommendations
CREATE TABLE IF NOT EXISTS crop_recommendations (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    field_id BIGINT REFERENCES agricultural_fields(id) ON DELETE SET NULL,
    soil_type VARCHAR(64) NOT NULL,
    soil_ph NUMERIC(4, 2) NOT NULL,
    temperature_c NUMERIC(5, 2) NOT NULL,
    rainfall_mm NUMERIC(7, 2) NOT NULL,
    humidity_pct NUMERIC(5, 2) NOT NULL,
    season VARCHAR(40) NOT NULL,
    water_availability VARCHAR(40) NOT NULL,
    method_label VARCHAR(80) NOT NULL DEFAULT 'Rule-Based Suitability Engine (Deterministic)',
    results_json JSONB NOT NULL,
    top_crop VARCHAR(100) NOT NULL,
    top_score NUMERIC(5, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_recommendations_user_id ON crop_recommendations(user_id);

-- 12. crop_health_records
CREATE TABLE IF NOT EXISTS crop_health_records (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    crop_cycle_id BIGINT REFERENCES crop_cycles(id) ON DELETE SET NULL,
    crop_name VARCHAR(100) NOT NULL,
    health_status VARCHAR(40) NOT NULL DEFAULT 'Monitoring' CHECK (health_status IN ('Healthy', 'Mild Issue', 'Moderate Issue', 'Critical', 'Monitoring', 'Resolved')),
    observed_symptoms TEXT NOT NULL,
    affected_part VARCHAR(64) NOT NULL DEFAULT 'Leaves',
    severity VARCHAR(32) NOT NULL DEFAULT 'Medium' CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    image_url VARCHAR(300) NOT NULL DEFAULT '',
    matched_condition VARCHAR(140) NOT NULL DEFAULT '',
    preventive_guidance TEXT NOT NULL DEFAULT '',
    expert_consultation_recommended BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_crop_health_user_id ON crop_health_records(user_id);

-- 13. irrigation_schedules
CREATE TABLE IF NOT EXISTS irrigation_schedules (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    field_id BIGINT NOT NULL REFERENCES agricultural_fields(id) ON DELETE CASCADE,
    crop_cycle_id BIGINT REFERENCES crop_cycles(id) ON DELETE SET NULL,
    title VARCHAR(140) NOT NULL,
    irrigation_method VARCHAR(64) NOT NULL DEFAULT 'Drip',
    scheduled_date DATE NOT NULL,
    scheduled_time VARCHAR(16) NOT NULL DEFAULT '06:00',
    duration_minutes INT NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
    planned_water_liters NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (planned_water_liters >= 0),
    reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reminder_minutes_before INT NOT NULL DEFAULT 30,
    recurrence VARCHAR(32) NOT NULL DEFAULT 'Once' CHECK (recurrence IN ('Once', 'Daily', 'Every 3 Days', 'Weekly')),
    status VARCHAR(32) NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Completed', 'Skipped', 'Cancelled')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_irrigation_schedules_user_date ON irrigation_schedules(user_id, scheduled_date);

-- 14. irrigation_logs
CREATE TABLE IF NOT EXISTS irrigation_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    schedule_id BIGINT REFERENCES irrigation_schedules(id) ON DELETE SET NULL,
    field_id BIGINT NOT NULL REFERENCES agricultural_fields(id) ON DELETE CASCADE,
    crop_cycle_id BIGINT REFERENCES crop_cycles(id) ON DELETE SET NULL,
    irrigated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
    water_used_liters NUMERIC(12, 2) NOT NULL CHECK (water_used_liters >= 0),
    irrigation_method VARCHAR(64) NOT NULL DEFAULT 'Drip',
    soil_moisture_before NUMERIC(5, 2),
    soil_moisture_after NUMERIC(5, 2),
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_irrigation_logs_user_id ON irrigation_logs(user_id);

-- 15. weather_records
CREATE TABLE IF NOT EXISTS weather_records (
    id BIGSERIAL PRIMARY KEY,
    location_name VARCHAR(160) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    temperature_c NUMERIC(5, 2) NOT NULL,
    humidity_pct NUMERIC(5, 2) NOT NULL,
    rainfall_probability_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
    rainfall_mm NUMERIC(7, 2) NOT NULL DEFAULT 0,
    wind_speed_kmh NUMERIC(6, 2) NOT NULL DEFAULT 0,
    weather_condition VARCHAR(100) NOT NULL,
    weather_code INT NOT NULL DEFAULT 0,
    forecast_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    alerts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    advisories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    source_provider VARCHAR(64) NOT NULL DEFAULT 'Open-Meteo API',
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_weather_location_fetched ON weather_records(location_name, fetched_at DESC);

-- 16. market_prices
CREATE TABLE IF NOT EXISTS market_prices (
    id BIGSERIAL PRIMARY KEY,
    crop_name VARCHAR(100) NOT NULL,
    variety VARCHAR(80) NOT NULL DEFAULT 'Standard',
    market_location VARCHAR(140) NOT NULL,
    state VARCHAR(80) NOT NULL DEFAULT 'Telangana',
    min_price_per_quintal NUMERIC(10, 2) NOT NULL CHECK (min_price_per_quintal >= 0),
    max_price_per_quintal NUMERIC(10, 2) NOT NULL CHECK (max_price_per_quintal >= min_price_per_quintal),
    modal_price_per_quintal NUMERIC(10, 2) NOT NULL CHECK (modal_price_per_quintal >= 0),
    price_date DATE NOT NULL DEFAULT CURRENT_DATE,
    source_label VARCHAR(160) NOT NULL DEFAULT 'Admin Verified Market Record (Sample / Manual)',
    updated_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_market_prices_crop_date ON market_prices(crop_name, price_date DESC);

-- 17. expenses
CREATE TABLE IF NOT EXISTS expenses (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    field_id BIGINT REFERENCES agricultural_fields(id) ON DELETE SET NULL,
    crop_cycle_id BIGINT REFERENCES crop_cycles(id) ON DELETE SET NULL,
    category VARCHAR(48) NOT NULL CHECK (category IN ('Seeds', 'Agricultural Supplies', 'Labour', 'Transportation', 'Machinery', 'Irrigation', 'Electricity', 'Other')),
    title VARCHAR(160) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    season VARCHAR(40) NOT NULL DEFAULT 'Kharif',
    payment_method VARCHAR(40) NOT NULL DEFAULT 'Cash',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, expense_date DESC);

-- 18. harvest_records
CREATE TABLE IF NOT EXISTS harvest_records (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    crop_cycle_id BIGINT REFERENCES crop_cycles(id) ON DELETE SET NULL,
    field_id BIGINT REFERENCES agricultural_fields(id) ON DELETE SET NULL,
    crop_name VARCHAR(100) NOT NULL,
    harvest_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_quintals NUMERIC(10, 2) NOT NULL CHECK (quantity_quintals >= 0),
    quality_grade VARCHAR(32) NOT NULL DEFAULT 'Grade A',
    storage_location VARCHAR(120) NOT NULL DEFAULT 'On-Farm Storage',
    moisture_pct NUMERIC(5, 2) NOT NULL DEFAULT 12.0,
    season VARCHAR(40) NOT NULL DEFAULT 'Kharif',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_harvest_user_date ON harvest_records(user_id, harvest_date DESC);

-- 19. income_records
CREATE TABLE IF NOT EXISTS income_records (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    crop_cycle_id BIGINT REFERENCES crop_cycles(id) ON DELETE SET NULL,
    harvest_id BIGINT REFERENCES harvest_records(id) ON DELETE SET NULL,
    crop_name VARCHAR(100) NOT NULL,
    quantity_sold_quintals NUMERIC(10, 2) NOT NULL CHECK (quantity_sold_quintals >= 0),
    price_per_quintal NUMERIC(10, 2) NOT NULL CHECK (price_per_quintal >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    buyer_name VARCHAR(140) NOT NULL DEFAULT 'Local Mandi',
    sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
    season VARCHAR(40) NOT NULL DEFAULT 'Kharif',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_income_user_date ON income_records(user_id, sale_date DESC);

-- 20. government_schemes
CREATE TABLE IF NOT EXISTS government_schemes (
    id BIGSERIAL PRIMARY KEY,
    scheme_name VARCHAR(200) NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'Subsidy & Support',
    description TEXT NOT NULL,
    eligibility_criteria TEXT NOT NULL,
    required_documents TEXT NOT NULL,
    application_process TEXT NOT NULL,
    official_website VARCHAR(300) NOT NULL,
    last_verified_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(32) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Archived')),
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_schemes_status ON government_schemes(status);

-- 21. announcements
CREATE TABLE IF NOT EXISTS announcements (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(48) NOT NULL DEFAULT 'General' CHECK (category IN ('General', 'Advisory', 'Weather Alert', 'Market Update', 'Scheme Notice')),
    priority VARCHAR(24) NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Low', 'Normal', 'High', 'Urgent')),
    target_role VARCHAR(24) NOT NULL DEFAULT 'all' CHECK (target_role IN ('all', 'farmer', 'admin')),
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    published_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(48) NOT NULL CHECK (type IN ('irrigation', 'harvest', 'weather', 'market', 'announcement', 'activity', 'system')),
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(200) NOT NULL DEFAULT '',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);

-- 23. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    user_email VARCHAR(160) NOT NULL DEFAULT '',
    user_role VARCHAR(32) NOT NULL DEFAULT '',
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- 24. system_settings
CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    updated_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
