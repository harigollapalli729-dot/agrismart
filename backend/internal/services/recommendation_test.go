package services

import (
	"testing"
)

func TestEvaluateCropRulesPaddyTopMatch(t *testing.T) {
	rules := []RecommendationRule{
		{
			CropName:                "Paddy",
			SoilTypes:               "Alluvial,Clay,Loamy",
			PHMin:                   5.5,
			PHMax:                   7.0,
			TempMin:                 22,
			TempMax:                 35,
			RainfallMin:             1000,
			RainfallMax:             2200,
			HumidityMin:             65,
			HumidityMax:             95,
			Seasons:                 "Kharif,Rabi",
			WaterAvailabilityLevels: "High,Moderate",
			WeightSoil:              25,
			WeightPH:                20,
			WeightClimate:           30,
			WeightSeasonWater:       25,
			GrowingRequirements:     "Maintain standing water",
			IsActive:                true,
		},
		{
			CropName:                "Wheat",
			SoilTypes:               "Loamy,Clay Loam",
			PHMin:                   6.0,
			PHMax:                   7.5,
			TempMin:                 14,
			TempMax:                 26,
			RainfallMin:             350,
			RainfallMax:             800,
			HumidityMin:             40,
			HumidityMax:             70,
			Seasons:                 "Rabi",
			WaterAvailabilityLevels: "Moderate,High",
			WeightSoil:              25,
			WeightPH:                20,
			WeightClimate:           30,
			WeightSeasonWater:       25,
			GrowingRequirements:     "Cool winter climate",
			IsActive:                true,
		},
	}

	in := RecommendationInput{
		SoilType:          "Alluvial",
		SoilPH:            6.5,
		TemperatureC:      29,
		RainfallMM:        1400,
		HumidityPct:       80,
		Season:            "Kharif",
		WaterAvailability: "High",
	}

	results := EvaluateCropRules(in, rules)
	if len(results) != 2 {
		t.Fatalf("expected 2 results, got %d", len(results))
	}
	if results[0].CropName != "Paddy" {
		t.Fatalf("expected Paddy as top match, got %s", results[0].CropName)
	}
	if results[0].Score < 95 {
		t.Fatalf("expected high suitability score for Paddy, got %.1f", results[0].Score)
	}
	if results[0].Suitability != "Highly Suitable" {
		t.Fatalf("expected Highly Suitable, got %s", results[0].Suitability)
	}
}

func TestBuildAgriAdvisoriesAlerts(t *testing.T) {
	alerts, advisories := BuildAgriAdvisories(40.0, 82.0, 75.0, 28.0, []WeatherDayForecast{
		{Date: "2026-12-03", RainProbabilityPct: 80},
		{Date: "2026-12-04", RainProbabilityPct: 70},
		{Date: "2026-12-05", RainProbabilityPct: 65},
	})
	if len(alerts) < 3 {
		t.Fatalf("expected heat, rain, and wind alerts, got %v", alerts)
	}
	if len(advisories) < 3 {
		t.Fatalf("expected multiple advisories, got %v", advisories)
	}
}
