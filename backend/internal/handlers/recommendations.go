package handlers

import (
	"encoding/json"
	"net/http"

	"agrismart/backend/internal/middleware"
	"agrismart/backend/internal/services"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) RunRecommendation(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req services.RecommendationInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx := c.Request.Context()
	rows, err := h.DB.Query(ctx, `
		SELECT id, crop_id, crop_name, soil_types, ph_min, ph_max, temp_min, temp_max,
		       rainfall_min, rainfall_max, humidity_min, humidity_max, seasons,
		       water_availability_levels, weight_soil, weight_ph, weight_climate,
		       weight_season_water, growing_requirements, advisory_note, is_active
		FROM crop_recommendation_rules
		WHERE is_active = TRUE
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load recommendation rules"})
		return
	}
	defer rows.Close()

	var rules []services.RecommendationRule
	for rows.Next() {
		var r services.RecommendationRule
		if err := rows.Scan(
			&r.ID, &r.CropID, &r.CropName, &r.SoilTypes, &r.PHMin, &r.PHMax, &r.TempMin, &r.TempMax,
			&r.RainfallMin, &r.RainfallMax, &r.HumidityMin, &r.HumidityMax, &r.Seasons,
			&r.WaterAvailabilityLevels, &r.WeightSoil, &r.WeightPH, &r.WeightClimate,
			&r.WeightSeasonWater, &r.GrowingRequirements, &r.AdvisoryNote, &r.IsActive,
		); err == nil {
			rules = append(rules, r)
		}
	}

	results := services.EvaluateCropRules(req, rules)
	topCrop := ""
	topScore := 0.0
	if len(results) > 0 {
		topCrop = results[0].CropName
		topScore = results[0].Score
	}

	resBytes, _ := json.Marshal(results)
	var recID int64
	_ = h.DB.QueryRow(ctx, `
		INSERT INTO crop_recommendations (
			user_id, field_id, soil_type, soil_ph, temperature_c, rainfall_mm,
			humidity_pct, season, water_availability, method_label, results_json, top_crop, top_score
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13)
		RETURNING id
	`, userID, req.FieldID, req.SoilType, req.SoilPH, req.TemperatureC, req.RainfallMM,
		req.HumidityPct, req.Season, req.WaterAvailability,
		"Rule-Based Suitability Engine (Deterministic — Non-ML)", string(resBytes), topCrop, topScore).Scan(&recID)

	c.JSON(http.StatusOK, gin.H{
		"recommendation_id": recID,
		"method":            "Rule-Based Suitability Engine (Deterministic — Non-ML)",
		"disclaimer":        "Recommendations are calculated deterministically from administrator-configured agronomic rules in the database, not a machine learning prediction.",
		"top_crop":          topCrop,
		"top_score":         topScore,
		"results":           results,
	})
}

func (h *AppHandler) ListRecommendationHistory(c *gin.Context) {
	userID := middleware.GetUserID(c)
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT id, field_id, soil_type, soil_ph, temperature_c, rainfall_mm, humidity_pct,
		       season, water_availability, method_label, top_crop, top_score, results_json, created_at
		FROM crop_recommendations
		WHERE user_id=$1
		ORDER BY created_at DESC LIMIT 20
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch recommendation history"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var fid *int64
		var soil, season, water, method, topCrop string
		var ph, temp, rain, hum, topScore float64
		var resBytes []byte
		var createdAt any
		if err := rows.Scan(&id, &fid, &soil, &ph, &temp, &rain, &hum, &season, &water, &method, &topCrop, &topScore, &resBytes, &createdAt); err == nil {
			var parsed any
			_ = json.Unmarshal(resBytes, &parsed)
			items = append(items, map[string]any{
				"id": id, "field_id": fid, "soil_type": soil, "soil_ph": ph,
				"temperature_c": temp, "rainfall_mm": rain, "humidity_pct": hum,
				"season": season, "water_availability": water, "method_label": method,
				"top_crop": topCrop, "top_score": topScore, "results": parsed, "created_at": createdAt,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) ListRecommendationRules(c *gin.Context) {
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT id, crop_id, crop_name, soil_types, ph_min, ph_max, temp_min, temp_max,
		       rainfall_min, rainfall_max, humidity_min, humidity_max, seasons,
		       water_availability_levels, weight_soil, weight_ph, weight_climate,
		       weight_season_water, growing_requirements, advisory_note, is_active
		FROM crop_recommendation_rules ORDER BY crop_name ASC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch rules"})
		return
	}
	defer rows.Close()

	var items []services.RecommendationRule
	for rows.Next() {
		var r services.RecommendationRule
		if err := rows.Scan(
			&r.ID, &r.CropID, &r.CropName, &r.SoilTypes, &r.PHMin, &r.PHMax, &r.TempMin, &r.TempMax,
			&r.RainfallMin, &r.RainfallMax, &r.HumidityMin, &r.HumidityMax, &r.Seasons,
			&r.WaterAvailabilityLevels, &r.WeightSoil, &r.WeightPH, &r.WeightClimate,
			&r.WeightSeasonWater, &r.GrowingRequirements, &r.AdvisoryNote, &r.IsActive,
		); err == nil {
			items = append(items, r)
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) UpdateRecommendationRule(c *gin.Context) {
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req services.RecommendationRule
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	tag, err := h.DB.Exec(c.Request.Context(), `
		UPDATE crop_recommendation_rules
		SET crop_name=$1, soil_types=$2, ph_min=$3, ph_max=$4, temp_min=$5, temp_max=$6,
		    rainfall_min=$7, rainfall_max=$8, humidity_min=$9, humidity_max=$10,
		    seasons=$11, water_availability_levels=$12, weight_soil=$13, weight_ph=$14,
		    weight_climate=$15, weight_season_water=$16, growing_requirements=$17,
		    advisory_note=$18, is_active=$19, updated_at=NOW()
		WHERE id=$20
	`, req.CropName, req.SoilTypes, req.PHMin, req.PHMax, req.TempMin, req.TempMax,
		req.RainfallMin, req.RainfallMax, req.HumidityMin, req.HumidityMax,
		req.Seasons, req.WaterAvailabilityLevels, req.WeightSoil, req.WeightPH,
		req.WeightClimate, req.WeightSeasonWater, req.GrowingRequirements,
		req.AdvisoryNote, req.IsActive, id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Rule not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Recommendation rule updated"})
}
