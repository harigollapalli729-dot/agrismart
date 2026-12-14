package handlers

import (
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) ListCropMaster(c *gin.Context) {
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT id, name, telugu_name, category, season, duration_days, water_requirement,
		       ideal_soil_types, ideal_ph_min, ideal_ph_max, ideal_temp_min, ideal_temp_max,
		       ideal_rainfall_min, ideal_rainfall_max, expected_yield_per_acre, yield_unit, growing_guide, is_active
		FROM crop_master ORDER BY name ASC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch crop catalog"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var name, teName, cat, season, water, soils, unit, guide string
		var dur int
		var phMin, phMax, tMin, tMax, rMin, rMax, expYield float64
		var active bool
		if err := rows.Scan(&id, &name, &teName, &cat, &season, &dur, &water, &soils, &phMin, &phMax, &tMin, &tMax, &rMin, &rMax, &expYield, &unit, &guide, &active); err == nil {
			items = append(items, map[string]any{
				"id": id, "name": name, "telugu_name": teName, "category": cat, "season": season,
				"duration_days": dur, "water_requirement": water, "ideal_soil_types": soils,
				"ideal_ph_min": phMin, "ideal_ph_max": phMax, "ideal_temp_min": tMin, "ideal_temp_max": tMax,
				"ideal_rainfall_min": rMin, "ideal_rainfall_max": rMax,
				"expected_yield_per_acre": expYield, "yield_unit": unit, "growing_guide": guide, "is_active": active,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) UpsertCropMaster(c *gin.Context) {
	var req struct {
		ID                   *int64  `json:"id"`
		Name                 string  `json:"name" binding:"required"`
		TeluguName           string  `json:"telugu_name"`
		Category             string  `json:"category" binding:"required"`
		Season               string  `json:"season" binding:"required"`
		DurationDays         int     `json:"duration_days" binding:"required,gt=0"`
		WaterRequirement     string  `json:"water_requirement" binding:"required"`
		IdealSoilTypes       string  `json:"ideal_soil_types"`
		IdealPHMin           float64 `json:"ideal_ph_min"`
		IdealPHMax           float64 `json:"ideal_ph_max"`
		IdealTempMin         float64 `json:"ideal_temp_min"`
		IdealTempMax         float64 `json:"ideal_temp_max"`
		IdealRainfallMin     float64 `json:"ideal_rainfall_min"`
		IdealRainfallMax     float64 `json:"ideal_rainfall_max"`
		ExpectedYieldPerAcre float64 `json:"expected_yield_per_acre"`
		YieldUnit            string  `json:"yield_unit"`
		GrowingGuide         string  `json:"growing_guide"`
		IsActive             *bool   `json:"is_active"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	active := true
	if req.IsActive != nil {
		active = *req.IsActive
	}
	if req.YieldUnit == "" {
		req.YieldUnit = "Quintals"
	}

	ctx := c.Request.Context()
	if req.ID != nil && *req.ID > 0 {
		_, err := h.DB.Exec(ctx, `
			UPDATE crop_master SET name=$1, telugu_name=$2, category=$3, season=$4, duration_days=$5,
			water_requirement=$6, ideal_soil_types=$7, ideal_ph_min=$8, ideal_ph_max=$9,
			ideal_temp_min=$10, ideal_temp_max=$11, ideal_rainfall_min=$12, ideal_rainfall_max=$13,
			expected_yield_per_acre=$14, yield_unit=$15, growing_guide=$16, is_active=$17, updated_at=NOW()
			WHERE id=$18
		`, req.Name, req.TeluguName, req.Category, req.Season, req.DurationDays, req.WaterRequirement,
			req.IdealSoilTypes, req.IdealPHMin, req.IdealPHMax, req.IdealTempMin, req.IdealTempMax,
			req.IdealRainfallMin, req.IdealRainfallMax, req.ExpectedYieldPerAcre, req.YieldUnit, req.GrowingGuide, active, *req.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"id": *req.ID, "message": "Crop master updated"})
		return
	}

	var id int64
	err := h.DB.QueryRow(ctx, `
		INSERT INTO crop_master (name, telugu_name, category, season, duration_days, water_requirement, ideal_soil_types, ideal_ph_min, ideal_ph_max, ideal_temp_min, ideal_temp_max, ideal_rainfall_min, ideal_rainfall_max, expected_yield_per_acre, yield_unit, growing_guide, is_active)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
		RETURNING id
	`, req.Name, req.TeluguName, req.Category, req.Season, req.DurationDays, req.WaterRequirement,
		req.IdealSoilTypes, req.IdealPHMin, req.IdealPHMax, req.IdealTempMin, req.IdealTempMax,
		req.IdealRainfallMin, req.IdealRainfallMax, req.ExpectedYieldPerAcre, req.YieldUnit, req.GrowingGuide, active).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Crop added to catalog"})
}

func (h *AppHandler) ListCropCycles(c *gin.Context) {
	userID := middleware.GetUserID(c)
	page, limit, offset := parsePagination(c)
	search := cleanSearch(c)
	status := c.Query("status")
	ctx := c.Request.Context()

	var total int
	_ = h.DB.QueryRow(ctx, `
		SELECT COUNT(*) FROM crop_cycles c
		JOIN agricultural_fields f ON f.id = c.field_id
		WHERE c.user_id=$1
		  AND ($2 = '' OR LOWER(c.crop_name) LIKE '%' || LOWER($2) || '%' OR LOWER(f.field_name) LIKE '%' || LOWER($2) || '%')
		  AND ($3 = '' OR c.cultivation_status = $3)
	`, userID, search, status).Scan(&total)

	rows, err := h.DB.Query(ctx, `
		SELECT c.id, c.field_id, f.field_name, c.crop_id, c.crop_name, c.crop_category, c.season,
		       c.sowing_date::text, c.expected_harvest_date::text, COALESCE(c.actual_harvest_date::text, ''),
		       c.growth_stage, c.cultivated_area_acres, c.expected_yield_quintals, c.actual_yield_quintals,
		       c.cultivation_status, c.image_url, c.farmer_notes, c.created_at
		FROM crop_cycles c
		JOIN agricultural_fields f ON f.id = c.field_id
		WHERE c.user_id=$1
		  AND ($2 = '' OR LOWER(c.crop_name) LIKE '%' || LOWER($2) || '%' OR LOWER(f.field_name) LIKE '%' || LOWER($2) || '%')
		  AND ($3 = '' OR c.cultivation_status = $3)
		ORDER BY c.sowing_date DESC, c.id DESC
		LIMIT $4 OFFSET $5
	`, userID, search, status, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch crop cycles"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id, fieldID int64
		var cropID *int64
		var fieldName, cropName, cat, season, sowDate, expDate, actDate, stage, st, img, notes string
		var area, expY, actY float64
		var createdAt any
		if err := rows.Scan(&id, &fieldID, &fieldName, &cropID, &cropName, &cat, &season, &sowDate, &expDate, &actDate, &stage, &area, &expY, &actY, &st, &img, &notes, &createdAt); err == nil {
			items = append(items, map[string]any{
				"id": id, "field_id": fieldID, "field_name": fieldName, "crop_id": cropID,
				"crop_name": cropName, "crop_category": cat, "season": season,
				"sowing_date": sowDate, "expected_harvest_date": expDate, "actual_harvest_date": actDate,
				"growth_stage": stage, "cultivated_area_acres": area,
				"expected_yield_quintals": expY, "actual_yield_quintals": actY,
				"cultivation_status": st, "image_url": img, "farmer_notes": notes, "created_at": createdAt,
			})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"items":      items,
		"pagination": gin.H{"page": page, "limit": limit, "total": total},
	})
}

type cropCycleRequest struct {
	FieldID               int64   `json:"field_id" binding:"required"`
	CropID                *int64  `json:"crop_id"`
	CropName              string  `json:"crop_name" binding:"required"`
	CropCategory          string  `json:"crop_category" binding:"required"`
	Season                string  `json:"season"`
	SowingDate            string  `json:"sowing_date" binding:"required"`
	ExpectedHarvestDate   string  `json:"expected_harvest_date" binding:"required"`
	ActualHarvestDate     string  `json:"actual_harvest_date"`
	GrowthStage           string  `json:"growth_stage"`
	CultivatedAreaAcres   float64 `json:"cultivated_area_acres" binding:"required,gt=0"`
	ExpectedYieldQuintals float64 `json:"expected_yield_quintals"`
	ActualYieldQuintals   float64 `json:"actual_yield_quintals"`
	CultivationStatus     string  `json:"cultivation_status"`
	ImageURL              string  `json:"image_url"`
	FarmerNotes           string  `json:"farmer_notes"`
}

func (h *AppHandler) CreateCropCycle(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req cropCycleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Season == "" {
		req.Season = "Kharif"
	}
	if req.GrowthStage == "" {
		req.GrowthStage = "Seedling"
	}
	if req.CultivationStatus == "" {
		req.CultivationStatus = "Growing"
	}

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO crop_cycles (
			user_id, field_id, crop_id, crop_name, crop_category, season,
			sowing_date, expected_harvest_date, growth_stage, cultivated_area_acres,
			expected_yield_quintals, actual_yield_quintals, cultivation_status, image_url, farmer_notes
		)
		SELECT $1, f.id, $3, $4, $5, $6, $7::date, $8::date, $9, $10, $11, $12, $13, $14, $15
		FROM agricultural_fields f WHERE f.id=$2 AND f.user_id=$1
		RETURNING id
	`, userID, req.FieldID, req.CropID, req.CropName, req.CropCategory, req.Season,
		req.SowingDate, req.ExpectedHarvestDate, req.GrowthStage, req.CultivatedAreaAcres,
		req.ExpectedYieldQuintals, req.ActualYieldQuintals, req.CultivationStatus, req.ImageURL, req.FarmerNotes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to create crop cycle: " + err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Crop cultivation record created"})
}

func (h *AppHandler) UpdateCropCycle(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req cropCycleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var actDatePtr *string
	if req.ActualHarvestDate != "" {
		actDatePtr = &req.ActualHarvestDate
	}

	tag, err := h.DB.Exec(c.Request.Context(), `
		UPDATE crop_cycles
		SET field_id=$1, crop_name=$2, crop_category=$3, season=$4,
		    sowing_date=$5::date, expected_harvest_date=$6::date, actual_harvest_date=$7::date,
		    growth_stage=$8, cultivated_area_acres=$9, expected_yield_quintals=$10,
		    actual_yield_quintals=$11, cultivation_status=$12, image_url=$13, farmer_notes=$14, updated_at=NOW()
		WHERE id=$15 AND user_id=$16
	`, req.FieldID, req.CropName, req.CropCategory, req.Season, req.SowingDate, req.ExpectedHarvestDate, actDatePtr,
		req.GrowthStage, req.CultivatedAreaAcres, req.ExpectedYieldQuintals, req.ActualYieldQuintals,
		req.CultivationStatus, req.ImageURL, req.FarmerNotes, id, userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Crop cycle not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Crop cycle updated"})
}

func (h *AppHandler) DeleteCropCycle(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM crop_cycles WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete crop cycle"})
		return
	}
	if tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Crop cycle not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Crop cycle deleted"})
}
