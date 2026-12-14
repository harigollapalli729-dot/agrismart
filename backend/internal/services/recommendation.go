package services

import (
	"fmt"
	"math"
	"sort"
	"strings"
)

type RecommendationInput struct {
	SoilType          string  `json:"soil_type" binding:"required"`
	SoilPH            float64 `json:"soil_ph" binding:"required,gte=0,lte=14"`
	TemperatureC      float64 `json:"temperature_c" binding:"required,gte=-10,lte=60"`
	RainfallMM        float64 `json:"rainfall_mm" binding:"required,gte=0,lte=6000"`
	HumidityPct       float64 `json:"humidity_pct" binding:"required,gte=0,lte=100"`
	Season            string  `json:"season" binding:"required"`
	WaterAvailability string  `json:"water_availability" binding:"required"`
	FieldID           *int64  `json:"field_id"`
}

type RecommendationRule struct {
	ID                      int64   `json:"id"`
	CropID                  *int64  `json:"crop_id"`
	CropName                string  `json:"crop_name"`
	SoilTypes               string  `json:"soil_types"`
	PHMin                   float64 `json:"ph_min"`
	PHMax                   float64 `json:"ph_max"`
	TempMin                 float64 `json:"temp_min"`
	TempMax                 float64 `json:"temp_max"`
	RainfallMin             float64 `json:"rainfall_min"`
	RainfallMax             float64 `json:"rainfall_max"`
	HumidityMin             float64 `json:"humidity_min"`
	HumidityMax             float64 `json:"humidity_max"`
	Seasons                 string  `json:"seasons"`
	WaterAvailabilityLevels string  `json:"water_availability_levels"`
	WeightSoil              int     `json:"weight_soil"`
	WeightPH                int     `json:"weight_ph"`
	WeightClimate           int     `json:"weight_climate"`
	WeightSeasonWater       int     `json:"weight_season_water"`
	GrowingRequirements     string  `json:"growing_requirements"`
	AdvisoryNote            string  `json:"advisory_note"`
	IsActive                bool    `json:"is_active"`
}

type CropScoreResult struct {
	CropName            string   `json:"crop_name"`
	Score               float64  `json:"score"`
	Suitability         string   `json:"suitability"`
	MatchedFactors      []string `json:"matched_factors"`
	LimitingFactors     []string `json:"limiting_factors"`
	Explanation         string   `json:"explanation"`
	GrowingRequirements string   `json:"growing_requirements"`
	MethodLabel         string   `json:"method_label"`
}

func EvaluateCropRules(in RecommendationInput, rules []RecommendationRule) []CropScoreResult {
	results := make([]CropScoreResult, 0, len(rules))

	for _, r := range rules {
		if !r.IsActive {
			continue
		}

		totalWeight := float64(r.WeightSoil + r.WeightPH + r.WeightClimate + r.WeightSeasonWater)
		if totalWeight <= 0 {
			totalWeight = 100
		}

		var matched []string
		var limiting []string

		// 1. Soil Type match
		soilRatio := 0.25
		if containsCSVItem(r.SoilTypes, in.SoilType) {
			soilRatio = 1.0
			matched = append(matched, fmt.Sprintf("Soil type (%s) matches preferred soils (%s)", in.SoilType, r.SoilTypes))
		} else {
			limiting = append(limiting, fmt.Sprintf("Preferred soils are %s (provided: %s)", r.SoilTypes, in.SoilType))
		}
		soilPoints := soilRatio * float64(r.WeightSoil)

		// 2. Soil pH range
		phRatio := rangeScore(in.SoilPH, r.PHMin, r.PHMax, 1.5)
		if in.SoilPH >= r.PHMin && in.SoilPH <= r.PHMax {
			matched = append(matched, fmt.Sprintf("Soil pH %.1f is within optimal range %.1f–%.1f", in.SoilPH, r.PHMin, r.PHMax))
		} else {
			limiting = append(limiting, fmt.Sprintf("Soil pH %.1f is outside optimal %.1f–%.1f", in.SoilPH, r.PHMin, r.PHMax))
		}
		phPoints := phRatio * float64(r.WeightPH)

		// 3. Climate (Temperature, Rainfall, Humidity)
		tempRatio := rangeScore(in.TemperatureC, r.TempMin, r.TempMax, 8.0)
		rainRatio := rangeScore(in.RainfallMM, r.RainfallMin, r.RainfallMax, 450.0)
		humRatio := rangeScore(in.HumidityPct, r.HumidityMin, r.HumidityMax, 25.0)
		climateRatio := (tempRatio*0.4 + rainRatio*0.4 + humRatio*0.2)
		climatePoints := climateRatio * float64(r.WeightClimate)

		if tempRatio >= 0.85 {
			matched = append(matched, fmt.Sprintf("Temperature %.1f°C fits %.0f–%.0f°C band", in.TemperatureC, r.TempMin, r.TempMax))
		} else {
			limiting = append(limiting, fmt.Sprintf("Temperature %.1f°C deviates from %.0f–%.0f°C", in.TemperatureC, r.TempMin, r.TempMax))
		}
		if rainRatio >= 0.85 {
			matched = append(matched, fmt.Sprintf("Rainfall %.0f mm aligns with %.0f–%.0f mm requirement", in.RainfallMM, r.RainfallMin, r.RainfallMax))
		} else {
			limiting = append(limiting, fmt.Sprintf("Rainfall %.0f mm differs from %.0f–%.0f mm optimal range", in.RainfallMM, r.RainfallMin, r.RainfallMax))
		}

		// 4. Season + Water Availability
		seasonMatch := containsCSVItem(r.Seasons, in.Season)
		waterMatch := containsCSVItem(r.WaterAvailabilityLevels, in.WaterAvailability)
		swRatio := 0.15
		if seasonMatch && waterMatch {
			swRatio = 1.0
			matched = append(matched, fmt.Sprintf("%s season and %s water availability match rule criteria", in.Season, in.WaterAvailability))
		} else if seasonMatch {
			swRatio = 0.55
			matched = append(matched, fmt.Sprintf("%s season is compatible", in.Season))
			limiting = append(limiting, fmt.Sprintf("Water availability (%s) is sub-optimal; expected %s", in.WaterAvailability, r.WaterAvailabilityLevels))
		} else if waterMatch {
			swRatio = 0.45
			limiting = append(limiting, fmt.Sprintf("%s season is outside typical %s window", in.Season, r.Seasons))
		} else {
			limiting = append(limiting, fmt.Sprintf("Both season (%s) and water (%s) deviate from rule (%s / %s)", in.Season, in.WaterAvailability, r.Seasons, r.WaterAvailabilityLevels))
		}
		swPoints := swRatio * float64(r.WeightSeasonWater)

		rawScore := ((soilPoints + phPoints + climatePoints + swPoints) / totalWeight) * 100.0
		score := math.Round(rawScore*10) / 10

		suitability := "Not Recommended"
		switch {
		case score >= 82:
			suitability = "Highly Suitable"
		case score >= 65:
			suitability = "Suitable"
		case score >= 48:
			suitability = "Moderately Suitable"
		}

		explanation := fmt.Sprintf(
			"Rule-based score %.1f/100 (%s). Matched %d rule criteria; %d limiting factors.",
			score, suitability, len(matched), len(limiting),
		)

		results = append(results, CropScoreResult{
			CropName:            r.CropName,
			Score:               score,
			Suitability:         suitability,
			MatchedFactors:      matched,
			LimitingFactors:     limiting,
			Explanation:         explanation,
			GrowingRequirements: r.GrowingRequirements,
			MethodLabel:         "Rule-Based Suitability Engine (Deterministic — Non-ML)",
		})
	}

	sort.Slice(results, func(i, j int) bool {
		return results[i].Score > results[j].Score
	})
	return results
}

func rangeScore(val, minV, maxV, tolerance float64) float64 {
	if val >= minV && val <= maxV {
		return 1.0
	}
	var dist float64
	if val < minV {
		dist = minV - val
	} else {
		dist = val - maxV
	}
	if tolerance <= 0 {
		return 0
	}
	ratio := 1.0 - (dist / tolerance)
	if ratio < 0 {
		return 0
	}
	return ratio
}

func containsCSVItem(csv, target string) bool {
	targetNorm := strings.TrimSpace(strings.ToLower(target))
	for _, part := range strings.Split(csv, ",") {
		if strings.TrimSpace(strings.ToLower(part)) == targetNorm {
			return true
		}
	}
	return false
}
