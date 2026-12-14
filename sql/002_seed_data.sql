-- AgriSmart Reference & Sample Seed Data
-- Note: Market price records and sample farming records are clearly labeled as initial demonstration data.

INSERT INTO roles (name, description) VALUES
    ('farmer', 'Registered farmer managing lands, crops, irrigation, finances, and reports'),
    ('admin', 'System administrator managing farmers, crops, advisory rules, market prices, schemes, and settings')
ON CONFLICT (name) DO NOTHING;

-- 10 Core Crops in crop_master (Paddy, Wheat, Maize, Cotton, Sugarcane, Groundnut, Chilli, Tomato, Banana, Pulses)
INSERT INTO crop_master (
    name, telugu_name, category, season, duration_days, water_requirement,
    ideal_soil_types, ideal_ph_min, ideal_ph_max, ideal_temp_min, ideal_temp_max,
    ideal_rainfall_min, ideal_rainfall_max, expected_yield_per_acre, yield_unit, growing_guide
) VALUES
    ('Paddy', 'వరి (Paddy)', 'Cereal', 'Kharif', 130, 'High', 'Alluvial,Clay,Loamy', 5.5, 7.0, 22, 35, 1000, 2200, 26.0, 'Quintals', 'Maintain 2-5 cm standing water during active vegetative phase; transplant 21-day seedlings; apply split nitrogen doses at basal, tillering, and panicle initiation.'),
    ('Wheat', 'గోధుమ (Wheat)', 'Cereal', 'Rabi', 120, 'Medium', 'Loamy,Clay Loam,Alluvial', 6.0, 7.5, 14, 26, 350, 800, 20.0, 'Quintals', 'Sow in November with proper row spacing (20 cm); schedule critical irrigations at Crown Root Initiation (21 DAS), tillering, flowering, and grain filling.'),
    ('Maize', 'మొక్కజొన్న (Maize)', 'Cereal', 'Kharif', 105, 'Medium', 'Loamy,Sandy Loam,Red', 5.8, 7.2, 20, 34, 500, 1100, 24.0, 'Quintals', 'Ensure well-drained ridges and furrows; avoid waterlogging during seedling stage; top-dress nitrogen at knee-high and tasseling stages.'),
    ('Cotton', 'పత్తి (Cotton)', 'Cash Crop', 'Kharif', 165, 'Medium', 'Black,Clay Loam,Loamy', 6.0, 8.0, 22, 38, 600, 1200, 12.0, 'Quintals', 'Deep black soil preferred; monitor bollworm and sucking pests weekly; avoid excess nitrogen to prevent rank vegetative growth.'),
    ('Sugarcane', 'చెరకు (Sugarcane)', 'Cash Crop', 'Annual', 330, 'High', 'Loamy,Alluvial,Black', 6.0, 7.8, 22, 38, 1100, 2000, 420.0, 'Quintals', 'Use healthy 2-3 budded setts treated with fungicide; apply trash mulching and drip fertigation for optimal cane girth and sucrose recovery.'),
    ('Groundnut', 'వేరుశనగ (Groundnut)', 'Oilseed', 'Kharif', 110, 'Low', 'Sandy Loam,Red,Loamy', 5.8, 7.0, 22, 34, 450, 900, 11.0, 'Quintals', 'Apply gypsum at 400 kg/ha during pegging stage for well-filled pods; ensure friable topsoil free of crusting.'),
    ('Chilli', 'మిరప (Chilli)', 'Spice', 'Kharif', 150, 'Medium', 'Black,Red Loam,Loamy', 6.0, 7.5, 20, 34, 600, 1100, 18.0, 'Quintals', 'Transplant 35-40 day seedlings on raised beds with mulching; monitor thrips and mites; provide regular balanced potash during fruiting.'),
    ('Tomato', 'టమోటా (Tomato)', 'Vegetable', 'Rabi', 95, 'Medium', 'Sandy Loam,Red,Loamy', 6.0, 7.2, 18, 30, 400, 850, 110.0, 'Quintals', 'Stake indeterminate hybrids; use drip irrigation to prevent foliar blight; harvest at breaker-to-red ripe stage based on market distance.'),
    ('Banana', 'అరటి (Banana)', 'Fruit', 'Annual', 320, 'High', 'Alluvial,Loamy,Clay Loam', 6.0, 7.5, 22, 36, 1200, 2200, 280.0, 'Quintals', 'Plant tissue-culture suckers at 1.8m x 1.8m; desucker regularly; provide windbreaks and high potassium fertigation during bunch emergence.'),
    ('Pulses', 'పప్పుధాన్యాలు (Red Gram / Green Gram)', 'Pulses', 'Rabi', 95, 'Low', 'Red,Sandy Loam,Black', 6.0, 7.5, 20, 34, 350, 750, 7.5, 'Quintals', 'Treat seeds with Rhizobium culture before sowing; avoid excessive irrigation at flowering to minimize flower drop.')
ON CONFLICT (name) DO NOTHING;

-- Rule-based Crop Recommendation Rules (Editable by Admin)
INSERT INTO crop_recommendation_rules (
    crop_id, crop_name, soil_types, ph_min, ph_max, temp_min, temp_max,
    rainfall_min, rainfall_max, humidity_min, humidity_max, seasons, water_availability_levels,
    weight_soil, weight_ph, weight_climate, weight_season_water, growing_requirements, advisory_note
)
SELECT cm.id, cm.name,
    CASE cm.name
        WHEN 'Paddy' THEN 'Alluvial,Clay,Loamy'
        WHEN 'Wheat' THEN 'Loamy,Clay Loam,Alluvial'
        WHEN 'Maize' THEN 'Loamy,Sandy Loam,Red'
        WHEN 'Cotton' THEN 'Black,Clay Loam,Loamy'
        WHEN 'Sugarcane' THEN 'Loamy,Alluvial,Black'
        WHEN 'Groundnut' THEN 'Sandy Loam,Red,Loamy'
        WHEN 'Chilli' THEN 'Black,Red,Loamy'
        WHEN 'Tomato' THEN 'Sandy Loam,Red,Loamy'
        WHEN 'Banana' THEN 'Alluvial,Loamy,Clay Loam'
        ELSE 'Red,Sandy Loam,Black,Loamy'
    END,
    cm.ideal_ph_min, cm.ideal_ph_max, cm.ideal_temp_min, cm.ideal_temp_max,
    cm.ideal_rainfall_min, cm.ideal_rainfall_max,
    CASE cm.name
        WHEN 'Paddy' THEN 65 WHEN 'Banana' THEN 60 WHEN 'Sugarcane' THEN 55
        WHEN 'Wheat' THEN 40 WHEN 'Groundnut' THEN 35 WHEN 'Pulses' THEN 35
        ELSE 45
    END,
    CASE cm.name
        WHEN 'Paddy' THEN 95 WHEN 'Banana' THEN 90 WHEN 'Sugarcane' THEN 85
        ELSE 80
    END,
    CASE cm.name
        WHEN 'Paddy' THEN 'Kharif,Rabi'
        WHEN 'Wheat' THEN 'Rabi'
        WHEN 'Maize' THEN 'Kharif,Rabi,Zaid'
        WHEN 'Cotton' THEN 'Kharif'
        WHEN 'Sugarcane' THEN 'Annual,Kharif'
        WHEN 'Groundnut' THEN 'Kharif,Rabi,Zaid'
        WHEN 'Chilli' THEN 'Kharif,Rabi'
        WHEN 'Tomato' THEN 'Rabi,Kharif,Zaid'
        WHEN 'Banana' THEN 'Annual,Kharif'
        ELSE 'Kharif,Rabi,Zaid'
    END,
    CASE cm.water_requirement
        WHEN 'High' THEN 'High,Moderate'
        WHEN 'Medium' THEN 'Moderate,High'
        ELSE 'Low,Moderate,High'
    END,
    25, 20, 30, 25,
    cm.growing_guide,
    'Deterministic rule-based evaluation across soil compatibility, pH range, climate bands, season, and water availability.'
FROM crop_master cm
WHERE NOT EXISTS (
    SELECT 1 FROM crop_recommendation_rules r WHERE r.crop_name = cm.name
);

-- Initial Market Prices (Clearly labeled as Sample / Admin Verified Data)
INSERT INTO market_prices (crop_name, variety, market_location, state, min_price_per_quintal, max_price_per_quintal, modal_price_per_quintal, price_date, source_label)
SELECT * FROM (VALUES
    ('Paddy', 'Sona Masoori', 'Warangal Mandi', 'Telangana', 2280.00, 2540.00, 2410.00, CURRENT_DATE - INTERVAL '14 days', 'Admin Curated Sample Market Record (Verify locally)'),
    ('Paddy', 'Sona Masoori', 'Warangal Mandi', 'Telangana', 2310.00, 2580.00, 2450.00, CURRENT_DATE - INTERVAL '7 days', 'Admin Curated Sample Market Record (Verify locally)'),
    ('Paddy', 'Sona Masoori', 'Warangal Mandi', 'Telangana', 2340.00, 2620.00, 2490.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Cotton', 'Long Staple', 'Adilabad Market Yard', 'Telangana', 6750.00, 7350.00, 7080.00, CURRENT_DATE - INTERVAL '7 days', 'Admin Curated Sample Market Record (Verify locally)'),
    ('Cotton', 'Long Staple', 'Adilabad Market Yard', 'Telangana', 6820.00, 7480.00, 7150.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Maize', 'Yellow Hybrid', 'Karimnagar Mandi', 'Telangana', 2020.00, 2290.00, 2160.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Chilli', 'Teja Variety', 'Guntur Mirchi Yard', 'Andhra Pradesh', 15200.00, 18900.00, 17100.00, CURRENT_DATE - INTERVAL '7 days', 'Admin Curated Sample Market Record (Verify locally)'),
    ('Chilli', 'Teja Variety', 'Guntur Mirchi Yard', 'Andhra Pradesh', 15600.00, 19400.00, 17650.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Groundnut', 'Pod Bold', 'Mahabubnagar Mandi', 'Telangana', 5900.00, 6650.00, 6320.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Tomato', 'Hybrid Local', 'Bowenpally Market', 'Telangana', 1450.00, 2200.00, 1850.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Wheat', 'Sharbati', 'Nizamabad Mandi', 'Telangana', 2480.00, 2820.00, 2650.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Pulses', 'Red Gram (Tur)', 'Tandur Mandi', 'Telangana', 7800.00, 8950.00, 8420.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Sugarcane', 'Co-86032', 'Medak Sugar Zone', 'Telangana', 315.00, 355.00, 340.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)'),
    ('Banana', 'Grand Naine', 'Khammam Fruit Market', 'Telangana', 1650.00, 2150.00, 1920.00, CURRENT_DATE, 'Admin Curated Sample Market Record (Verify locally)')
) AS v(crop_name, variety, market_location, state, min_p, max_p, modal_p, p_date, src)
WHERE NOT EXISTS (SELECT 1 FROM market_prices LIMIT 1);

-- Government Schemes
INSERT INTO government_schemes (scheme_name, category, description, eligibility_criteria, required_documents, application_process, official_website, last_verified_date, status)
SELECT * FROM (VALUES
    ('PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)', 'Income Support', 'Direct income support of INR 6,000 per year in three equal installments to eligible landholding farmer families.', 'Small and marginal landholding farmer families with cultivable land records.', 'Aadhaar Card, Land Passbook / RoR, Bank Account Details linked with Aadhaar.', 'Apply online at pmkisan.gov.in or via nearest Common Service Centre (CSC) / Mandal Agriculture Office.', 'https://pmkisan.gov.in', CURRENT_DATE, 'Active'),
    ('Pradhan Mantri Fasal Bima Yojana (PMFBY)', 'Crop Insurance', 'Comprehensive crop insurance coverage against non-preventable natural risks from pre-sowing to post-harvest.', 'All farmers including sharecroppers and tenant farmers growing notified crops in notified areas.', 'Aadhaar Card, Bank Passbook, Sowing Certificate, Land Ownership / Lease Agreement.', 'Enroll via pmfby.gov.in, participating banks, or authorized CSC centers before seasonal cut-off dates.', 'https://pmfby.gov.in', CURRENT_DATE, 'Active'),
    ('Per Drop More Crop (PMKSY Micro Irrigation)', 'Irrigation Subsidy', 'Financial assistance up to 55% for small/marginal farmers to install drip and sprinkler irrigation systems.', 'Farmers with verified cultivable land and dependable water source (borewell/canal/tank).', 'Land Record, Aadhaar Card, Bank Details, Quotation from empaneled micro-irrigation vendor.', 'Submit application through State Horticulture / Micro Irrigation Portal and await field inspection.', 'https://pmksy.gov.in', CURRENT_DATE, 'Active'),
    ('Soil Health Card Scheme', 'Soil Testing', 'Provides soil nutrient status (N, P, K, pH, OC, micronutrients) and crop-wise fertilizer dosage recommendations.', 'All agricultural landholders across India.', 'Aadhaar Card, Field Survey Number / Land Passbook.', 'Submit soil sample at Mandal Agriculture Office or Soil Testing Lab; download card online.', 'https://soilhealth.dac.gov.in', CURRENT_DATE, 'Active'),
    ('Kisan Credit Card (KCC)', 'Agricultural Credit', 'Timely and affordable short-term credit for crop cultivation, post-harvest expenses, and farm maintenance.', 'Individual/joint owner-cultivators, tenant farmers, oral lessees, and SHGs.', 'Application Form, Identity Proof, Address Proof, Land Records.', 'Apply at nearest Regional Rural Bank, Cooperative Bank, or Commercial Bank branch.', 'https://www.myscheme.gov.in/schemes/kcc', CURRENT_DATE, 'Active')
) AS s(name, cat, descr, elig, docs, proc, web, ver_date, st)
WHERE NOT EXISTS (SELECT 1 FROM government_schemes LIMIT 1);

-- System Settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
    ('site_name', 'AgriSmart', 'Application display name'),
    ('default_language', 'en', 'Default UI language (en or te)'),
    ('weather_provider', 'open-meteo', 'Active weather data provider'),
    ('weather_cache_minutes', '30', 'Minutes to cache weather responses in weather_records'),
    ('market_data_notice', 'Market prices include admin-curated sample records; verify with local mandi before trading.', 'Transparency notice shown on market prices page'),
    ('recommendation_engine_mode', 'rule-based-v1', 'Deterministic weighted rule-based suitability engine (non-ML)')
ON CONFLICT (setting_key) DO NOTHING;
