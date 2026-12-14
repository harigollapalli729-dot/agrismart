package database

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

// SeedDemoData idempotently creates demo admin & farmer accounts and sample operational data
// clearly labeled as initial demonstration data.
func SeedDemoData(ctx context.Context, pool *pgxpool.Pool) error {
	var adminRoleID, farmerRoleID int
	if err := pool.QueryRow(ctx, `SELECT id FROM roles WHERE name='admin'`).Scan(&adminRoleID); err != nil {
		return fmt.Errorf("lookup admin role: %w", err)
	}
	if err := pool.QueryRow(ctx, `SELECT id FROM roles WHERE name='farmer'`).Scan(&farmerRoleID); err != nil {
		return fmt.Errorf("lookup farmer role: %w", err)
	}

	adminHash, err := bcrypt.GenerateFromPassword([]byte("Admin@123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	farmerHash, err := bcrypt.GenerateFromPassword([]byte("Farmer@123"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	adminID, err := ensureUser(ctx, pool, adminRoleID, "Dr. Anitha Rao", "admin@agrismart.in", "+91-9000010001", string(adminHash), "en")
	if err != nil {
		return err
	}
	farmer1ID, err := ensureUser(ctx, pool, farmerRoleID, "Ravi Kumar Reddy", "ravi.farmer@agrismart.in", "+91-9848012345", string(farmerHash), "en")
	if err != nil {
		return err
	}
	farmer2ID, err := ensureUser(ctx, pool, farmerRoleID, "Lakshmi Narayana", "lakshmi.farmer@agrismart.in", "+91-9848054321", string(farmerHash), "te")
	if err != nil {
		return err
	}

	// Ensure farmer profiles
	if _, err := pool.Exec(ctx, `
		INSERT INTO farmer_profiles (user_id, village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude)
		VALUES
		($1, 'Narsampet', 'Narsampet', 'Warangal', 'Telangana', 12, 'Paddy, Cotton, Chilli', 'Irrigated & Dryland', 17.9281, 79.8950),
		($2, 'Jagtial', 'Jagtial', 'Jagtial', 'Telangana', 9, 'Maize, Groundnut, Tomato', 'Drip & Canal Irrigated', 18.7895, 78.9120)
		ON CONFLICT (user_id) DO NOTHING
	`, farmer1ID, farmer2ID); err != nil {
		return fmt.Errorf("seed farmer_profiles: %w", err)
	}

	var fieldCount int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM agricultural_fields WHERE user_id=$1`, farmer1ID).Scan(&fieldCount); err != nil {
		return fmt.Errorf("count fields: %w", err)
	}
	if fieldCount > 0 {
		return nil
	}

	// Farms
	var farm1ID, farm2ID int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO farms (user_id, name, location, total_area_acres, latitude, longitude, notes)
		VALUES ($1, 'Green Valley Farm (Sample)', 'Narsampet, Warangal', 11.50, 17.9281, 79.8950, 'Primary multi-crop family farm')
		RETURNING id
	`, farmer1ID).Scan(&farm1ID); err != nil {
		return fmt.Errorf("seed farm1: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO farms (user_id, name, location, total_area_acres, latitude, longitude, notes)
		VALUES ($1, 'Sri Sai Agro Fields (Sample)', 'Jagtial, Telangana', 6.50, 18.7895, 78.9120, 'Drip-irrigated horticulture & maize')
		RETURNING id
	`, farmer2ID).Scan(&farm2ID); err != nil {
		return fmt.Errorf("seed farm2: %w", err)
	}

	// Agricultural fields
	var f1, f2, f3, f4 int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO agricultural_fields (user_id, farm_id, field_name, location, land_area_acres, soil_type, irrigation_source, cultivation_status, previous_crop_history, ownership_type, latitude, longitude)
		VALUES ($1, $2, 'East Canal Block', 'Narsampet North', 5.00, 'Alluvial', 'Canal & Borewell', 'Active', 'Paddy (Rabi 2025), Green Gram (Summer)', 'Owned', 17.9310, 79.8980)
		RETURNING id
	`, farmer1ID, farm1ID).Scan(&f1); err != nil {
		return fmt.Errorf("seed f1: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO agricultural_fields (user_id, farm_id, field_name, location, land_area_acres, soil_type, irrigation_source, cultivation_status, previous_crop_history, ownership_type, latitude, longitude)
		VALUES ($1, $2, 'Black Soil Plot B', 'Narsampet West', 4.00, 'Black', 'Drip Borewell', 'Active', 'Cotton (Kharif 2025)', 'Owned', 17.9250, 79.8910)
		RETURNING id
	`, farmer1ID, farm1ID).Scan(&f2); err != nil {
		return fmt.Errorf("seed f2: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO agricultural_fields (user_id, farm_id, field_name, location, land_area_acres, soil_type, irrigation_source, cultivation_status, previous_crop_history, ownership_type, latitude, longitude)
		VALUES ($1, $2, 'Red Ridge Orchard', 'Narsampet South', 2.50, 'Red', 'Drip Irrigation', 'Preparation', 'Groundnut (2025)', 'Leased', 17.9210, 79.8940)
		RETURNING id
	`, farmer1ID, farm1ID).Scan(&f3); err != nil {
		return fmt.Errorf("seed f3: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO agricultural_fields (user_id, farm_id, field_name, location, land_area_acres, soil_type, irrigation_source, cultivation_status, previous_crop_history, ownership_type, latitude, longitude)
		VALUES ($1, $2, 'Jagtial Drip Sector 1', 'Jagtial East', 3.50, 'Loamy', 'Drip Irrigation', 'Active', 'Maize (2025)', 'Owned', 18.7895, 78.9120)
		RETURNING id
	`, farmer2ID, farm2ID).Scan(&f4); err != nil {
		return fmt.Errorf("seed f4: %w", err)
	}

	// Soil records
	if _, err := pool.Exec(ctx, `
		INSERT INTO soil_records (user_id, field_id, soil_type, ph_level, nitrogen_kg_ha, phosphorus_kg_ha, potassium_kg_ha, organic_carbon_pct, moisture_pct, tested_at, lab_notes)
		VALUES
		($1, $3, 'Alluvial', 6.60, 265, 42, 290, 0.72, 34.5, CURRENT_DATE - INTERVAL '30 days', 'Balanced NPK; suitable for Paddy & Maize'),
		($1, $4, 'Black', 7.30, 210, 36, 340, 0.65, 28.0, CURRENT_DATE - INTERVAL '25 days', 'High clay moisture retention; ideal for Cotton & Chilli'),
		($1, $5, 'Red', 6.30, 195, 32, 240, 0.58, 22.0, CURRENT_DATE - INTERVAL '18 days', 'Well-drained red loam; apply gypsum for Groundnut'),
		($2, $6, 'Loamy', 6.80, 245, 48, 310, 0.78, 31.0, CURRENT_DATE - INTERVAL '15 days', 'Rich organic matter; suitable for Tomato & Maize')
	`, farmer1ID, farmer2ID, f1, f2, f3, f4); err != nil {
		return fmt.Errorf("seed soil_records: %w", err)
	}

	var paddyID, cottonID, maizeID, groundnutID int64
	_ = pool.QueryRow(ctx, `SELECT id FROM crop_master WHERE name='Paddy'`).Scan(&paddyID)
	_ = pool.QueryRow(ctx, `SELECT id FROM crop_master WHERE name='Cotton'`).Scan(&cottonID)
	_ = pool.QueryRow(ctx, `SELECT id FROM crop_master WHERE name='Maize'`).Scan(&maizeID)
	_ = pool.QueryRow(ctx, `SELECT id FROM crop_master WHERE name='Groundnut'`).Scan(&groundnutID)

	var cc1, cc2, cc3, cc4 int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO crop_cycles (user_id, field_id, crop_id, crop_name, crop_category, season, sowing_date, expected_harvest_date, growth_stage, cultivated_area_acres, expected_yield_quintals, actual_yield_quintals, cultivation_status, farmer_notes)
		VALUES ($1, $2, $3, 'Paddy', 'Cereal', 'Kharif', CURRENT_DATE - INTERVAL '65 days', CURRENT_DATE + INTERVAL '60 days', 'Flowering', 5.00, 130.0, 0, 'Growing', 'Sona Masoori transplanted on schedule; panicle initiation healthy.')
		RETURNING id
	`, farmer1ID, f1, paddyID).Scan(&cc1); err != nil {
		return fmt.Errorf("seed cc1: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO crop_cycles (user_id, field_id, crop_id, crop_name, crop_category, season, sowing_date, expected_harvest_date, growth_stage, cultivated_area_acres, expected_yield_quintals, actual_yield_quintals, cultivation_status, farmer_notes)
		VALUES ($1, $2, $3, 'Cotton', 'Cash Crop', 'Kharif', CURRENT_DATE - INTERVAL '95 days', CURRENT_DATE + INTERVAL '55 days', 'Fruiting / Grain Filling', 4.00, 48.0, 0, 'Growing', 'Boll formation active; pheromone traps installed.')
		RETURNING id
	`, farmer1ID, f2, cottonID).Scan(&cc2); err != nil {
		return fmt.Errorf("seed cc2: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO crop_cycles (user_id, field_id, crop_id, crop_name, crop_category, season, sowing_date, expected_harvest_date, actual_harvest_date, growth_stage, cultivated_area_acres, expected_yield_quintals, actual_yield_quintals, cultivation_status, farmer_notes)
		VALUES ($1, $2, $3, 'Groundnut', 'Oilseed', 'Rabi', CURRENT_DATE - INTERVAL '140 days', CURRENT_DATE - INTERVAL '25 days', CURRENT_DATE - INTERVAL '22 days', 'Harvested', 2.50, 27.5, 29.0, 'Harvested', 'Harvested with good pod filling; sold at Warangal Mandi.')
		RETURNING id
	`, farmer1ID, f3, groundnutID).Scan(&cc3); err != nil {
		return fmt.Errorf("seed cc3: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO crop_cycles (user_id, field_id, crop_id, crop_name, crop_category, season, sowing_date, expected_harvest_date, growth_stage, cultivated_area_acres, expected_yield_quintals, actual_yield_quintals, cultivation_status, farmer_notes)
		VALUES ($1, $2, $3, 'Maize', 'Cereal', 'Kharif', CURRENT_DATE - INTERVAL '48 days', CURRENT_DATE + INTERVAL '52 days', 'Vegetative', 3.50, 84.0, 0, 'Growing', 'Uniform stand; drip fertigation running twice weekly.')
		RETURNING id
	`, farmer2ID, f4, maizeID).Scan(&cc4); err != nil {
		return fmt.Errorf("seed cc4: %w", err)
	}

	var sch1, sch2 int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO irrigation_schedules (user_id, field_id, crop_cycle_id, title, irrigation_method, scheduled_date, scheduled_time, duration_minutes, planned_water_liters, reminder_enabled, reminder_minutes_before, recurrence, status, notes)
		VALUES ($1, $2, $3, 'Paddy Flowering Phase Irrigation', 'Canal Flood', CURRENT_DATE + INTERVAL '1 day', '06:00', 120, 45000, TRUE, 30, 'Every 3 Days', 'Scheduled', 'Maintain 3 cm water depth during flowering')
		RETURNING id
	`, farmer1ID, f1, cc1).Scan(&sch1); err != nil {
		return fmt.Errorf("seed sch1: %w", err)
	}

	if err := pool.QueryRow(ctx, `
		INSERT INTO irrigation_schedules (user_id, field_id, crop_cycle_id, title, irrigation_method, scheduled_date, scheduled_time, duration_minutes, planned_water_liters, reminder_enabled, reminder_minutes_before, recurrence, status, notes)
		VALUES ($1, $2, $3, 'Cotton Boll Drip Cycle', 'Drip', CURRENT_DATE + INTERVAL '2 days', '06:30', 90, 18000, TRUE, 45, 'Every 3 Days', 'Scheduled', 'Run soluble potash along with drip')
		RETURNING id
	`, farmer1ID, f2, cc2).Scan(&sch2); err != nil {
		return fmt.Errorf("seed sch2: %w", err)
	}

	if _, err := pool.Exec(ctx, `
		INSERT INTO irrigation_schedules (user_id, field_id, crop_cycle_id, title, irrigation_method, scheduled_date, scheduled_time, duration_minutes, planned_water_liters, reminder_enabled, reminder_minutes_before, recurrence, status, notes)
		VALUES ($1, $2, $3, 'Paddy Tillering Cycle', 'Canal Flood', CURRENT_DATE - INTERVAL '4 days', '06:00', 110, 42000, TRUE, 30, 'Once', 'Completed', 'Completed on schedule')
	`, farmer1ID, f1, cc1); err != nil {
		return fmt.Errorf("seed sch3: %w", err)
	}

	if _, err := pool.Exec(ctx, `
		INSERT INTO irrigation_logs (user_id, schedule_id, field_id, crop_cycle_id, irrigated_at, duration_minutes, water_used_liters, irrigation_method, soil_moisture_before, soil_moisture_after, notes)
		VALUES
		($1, $3, $5, $7, NOW() - INTERVAL '10 days', 115, 43500, 'Canal Flood', 24.0, 41.0, 'Optimal field saturation achieved'),
		($1, $4, $6, $8, NOW() - INTERVAL '6 days', 90, 17800, 'Drip', 21.5, 34.0, 'Drip pressure 1.4 bar uniform'),
		($1, $3, $5, $7, NOW() - INTERVAL '4 days', 110, 42000, 'Canal Flood', 25.5, 42.0, 'Completed morning cycle'),
		($2, NULL, $9, $10, NOW() - INTERVAL '3 days', 75, 14200, 'Drip', 22.0, 33.5, 'Maize vegetative drip irrigation')
	`, farmer1ID, farmer2ID, sch1, sch2, f1, f2, cc1, cc2, f4, cc4); err != nil {
		return fmt.Errorf("seed irrigation_logs: %w", err)
	}

	if _, err := pool.Exec(ctx, `
		INSERT INTO crop_health_records (user_id, crop_cycle_id, crop_name, health_status, observed_symptoms, affected_part, severity, matched_condition, preventive_guidance, expert_consultation_recommended, recorded_date, notes)
		VALUES
		($1, $2, 'Paddy', 'Mild Issue', 'Yellowing at leaf tips on 10% border plants', 'Leaves', 'Low', 'Early Nitrogen / Zinc Deficiency', 'Apply foliar zinc sulphate 0.5% spray and verify drainage; monitor for 5 days.', FALSE, CURRENT_DATE - INTERVAL '5 days', 'Isolated to eastern bund'),
		($1, $3, 'Cotton', 'Monitoring', 'Slight curling on upper leaves with tiny whiteflies observed', 'Leaves', 'Medium', 'Sucking Pest Stress (Whitefly / Aphids)', 'Install yellow sticky traps (10/acre) and spray neem oil 1500 ppm; consult agronomist if threshold exceeds 6 adults/leaf.', TRUE, CURRENT_DATE - INTERVAL '2 days', 'Monitoring closely after neem spray')
	`, farmer1ID, cc1, cc2); err != nil {
		return fmt.Errorf("seed crop_health_records: %w", err)
	}

	var h1 int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO harvest_records (user_id, crop_cycle_id, field_id, crop_name, harvest_date, quantity_quintals, quality_grade, storage_location, moisture_pct, season, notes)
		VALUES ($1, $2, $3, 'Groundnut', CURRENT_DATE - INTERVAL '22 days', 29.0, 'Grade A', 'Narsampet Godown', 9.5, 'Rabi', 'Sun-dried for 4 days; clean kernel recovery 71%')
		RETURNING id
	`, farmer1ID, cc3, f3).Scan(&h1); err != nil {
		return fmt.Errorf("seed harvest_records: %w", err)
	}

	if _, err := pool.Exec(ctx, `
		INSERT INTO expenses (user_id, field_id, crop_cycle_id, category, title, amount, expense_date, season, payment_method, notes)
		VALUES
		($1, $2, $5, 'Seeds', 'Sona Masoori Certified Paddy Seed (150 kg)', 6800.00, CURRENT_DATE - INTERVAL '66 days', 'Kharif', 'UPI', 'Purchased from Telangana Seeds Corp'),
		($1, $2, $5, 'Labour', 'Paddy Transplanting Labour (12 workers)', 14400.00, CURRENT_DATE - INTERVAL '62 days', 'Kharif', 'Cash', '2-day transplanting work'),
		($1, $2, $5, 'Agricultural Supplies', 'DAP, Urea & Zinc Sulphate Basal Dose', 9500.00, CURRENT_DATE - INTERVAL '55 days', 'Kharif', 'UPI', 'As per Soil Health Card'),
		($1, $3, $6, 'Seeds', 'Bt Cotton Hybrid Seed Packets', 8400.00, CURRENT_DATE - INTERVAL '96 days', 'Kharif', 'Card', '10 packets for 4 acres'),
		($1, $3, $6, 'Irrigation', 'Drip Lateral Maintenance & Filters', 5200.00, CURRENT_DATE - INTERVAL '80 days', 'Kharif', 'UPI', 'Replaced 2 screen filters'),
		($1, $3, $6, 'Machinery', 'Inter-cultivation Tractor & Rotavator', 6400.00, CURRENT_DATE - INTERVAL '50 days', 'Kharif', 'Cash', 'Weed control pass'),
		($1, $4, $7, 'Seeds', 'Groundnut K-6 Seed Pods', 11200.00, CURRENT_DATE - INTERVAL '142 days', 'Rabi', 'UPI', 'Treated with Trichoderma'),
		($1, $4, $7, 'Labour', 'Groundnut Harvesting & Stripping', 13500.00, CURRENT_DATE - INTERVAL '23 days', 'Rabi', 'Cash', 'Completed in 3 days'),
		($1, $4, $7, 'Transportation', 'Mandi Transport (29 Quintals)', 3600.00, CURRENT_DATE - INTERVAL '18 days', 'Rabi', 'UPI', 'Mini truck to Warangal Mandi'),
		($1, $2, $5, 'Electricity', 'Borewell Pump Power & Starter Repair', 2400.00, CURRENT_DATE - INTERVAL '12 days', 'Kharif', 'UPI', 'Monthly farm service')
	`, farmer1ID, f1, f2, f3, cc1, cc2, cc3); err != nil {
		return fmt.Errorf("seed expenses: %w", err)
	}

	if _, err := pool.Exec(ctx, `
		INSERT INTO income_records (user_id, crop_cycle_id, harvest_id, crop_name, quantity_sold_quintals, price_per_quintal, total_amount, buyer_name, sale_date, season, notes)
		VALUES
		($1, $2, $3, 'Groundnut', 29.0, 6320.00, 183280.00, 'Warangal Agricultural Market Committee', CURRENT_DATE - INTERVAL '18 days', 'Rabi', 'Sample harvest sale record — Grade A bold pods'),
		($1, NULL, NULL, 'Paddy', 22.0, 2410.00, 53020.00, 'Primary Cooperative Society', CURRENT_DATE - INTERVAL '45 days', 'Rabi', 'Previous season remaining stock sale')
	`, farmer1ID, cc3, h1); err != nil {
		return fmt.Errorf("seed income_records: %w", err)
	}

	recJSON, _ := json.Marshal([]map[string]any{
		{"crop_name": "Paddy", "score": 93.5, "suitability": "Highly Suitable", "reason": "Alluvial soil, pH 6.6, and high water availability strongly match Paddy rules."},
		{"crop_name": "Maize", "score": 84.0, "suitability": "Suitable", "reason": "Temperature and pH fit Maize requirements; moderate-to-high water works well."},
		{"crop_name": "Sugarcane", "score": 78.5, "suitability": "Moderately Suitable", "reason": "Alluvial soil and water support Sugarcane, though annual duration needs year-round moisture."},
	})
	_, _ = pool.Exec(ctx, `
		INSERT INTO crop_recommendations (user_id, field_id, soil_type, soil_ph, temperature_c, rainfall_mm, humidity_pct, season, water_availability, method_label, results_json, top_crop, top_score)
		VALUES ($1, $2, 'Alluvial', 6.6, 29.0, 1150, 74, 'Kharif', 'High', 'Rule-Based Suitability Engine (Deterministic)', $3::jsonb, 'Paddy', 93.5)
	`, farmer1ID, f1, string(recJSON))

	_, _ = pool.Exec(ctx, `
		INSERT INTO announcements (title, content, category, priority, target_role, is_published, published_by, expires_at)
		VALUES
		('Kharif Paddy & Cotton Advisory', 'Maintain field bunds ahead of forecasted evening showers and avoid spraying pesticides when wind speed exceeds 15 km/h.', 'Advisory', 'High', 'farmer', TRUE, $1, NOW() + INTERVAL '30 days'),
		('PM-KISAN e-KYC Verification Reminder', 'Farmers who have not completed Aadhaar-linked e-KYC are advised to verify details on pmkisan.gov.in before the upcoming installment cycle.', 'Scheme Notice', 'Normal', 'all', TRUE, $1, NOW() + INTERVAL '45 days'),
		('Weekly Market Price Digest Updated', 'Sample mandi price benchmarks for Warangal, Adilabad, and Guntur yards have been updated by the AgriSmart administration team.', 'Market Update', 'Normal', 'farmer', TRUE, $1, NOW() + INTERVAL '14 days')
	`, adminID)

	_, _ = pool.Exec(ctx, `
		INSERT INTO notifications (user_id, type, title, message, link, is_read)
		VALUES
		($1, 'irrigation', 'Upcoming Irrigation Reminder', 'Paddy Flowering Phase Irrigation is scheduled for tomorrow at 06:00 AM on East Canal Block.', '/farmer/irrigation', FALSE),
		($1, 'harvest', 'Harvest Readiness Check', 'Cotton on Black Soil Plot B is in Fruiting / Grain Filling stage — monitor boll opening in coming weeks.', '/farmer/crops', FALSE),
		($1, 'market', 'Chilli & Cotton Prices Updated', 'New sample mandi price records added for Warangal and Adilabad yards.', '/farmer/market-prices', FALSE),
		($1, 'announcement', 'Kharif Paddy & Cotton Advisory', 'Avoid spraying pesticides when wind speed exceeds 15 km/h.', '/farmer/notifications', TRUE)
	`, farmer1ID)

	_, _ = pool.Exec(ctx, `
		INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details, ip_address)
		VALUES
		($1, 'admin@agrismart.in', 'admin', 'SYSTEM_SEED', 'database', 'initial', 'Initial demonstration seed data loaded into Neon PostgreSQL', '127.0.0.1'),
		($1, 'admin@agrismart.in', 'admin', 'PUBLISH_ANNOUNCEMENT', 'announcements', '1', 'Published Kharif Paddy & Cotton Advisory', '127.0.0.1')
	`, adminID)

	_ = time.Now()
	return nil
}

func ensureUser(ctx context.Context, pool *pgxpool.Pool, roleID int, fullName, email, phone, hash, lang string) (int64, error) {
	var id int64
	err := pool.QueryRow(ctx, `SELECT id FROM users WHERE email=$1`, email).Scan(&id)
	if err == nil {
		return id, nil
	}
	err = pool.QueryRow(ctx, `
		INSERT INTO users (role_id, full_name, email, phone, password_hash, preferred_language)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id
	`, roleID, fullName, email, phone, hash, lang).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("ensureUser %s: %w", email, err)
	}
	return id, nil
}
