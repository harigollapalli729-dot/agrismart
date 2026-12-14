package services

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type WeatherDayForecast struct {
	Date               string  `json:"date"`
	TempMaxC           float64 `json:"temp_max_c"`
	TempMinC           float64 `json:"temp_min_c"`
	RainfallMM         float64 `json:"rainfall_mm"`
	RainProbabilityPct float64 `json:"rain_probability_pct"`
	WindSpeedMaxKmh    float64 `json:"wind_speed_max_kmh"`
	Condition          string  `json:"condition"`
	WeatherCode        int     `json:"weather_code"`
}

type WeatherResponse struct {
	LocationName           string               `json:"location_name"`
	Latitude               float64              `json:"latitude"`
	Longitude              float64              `json:"longitude"`
	TemperatureC           float64              `json:"temperature_c"`
	HumidityPct            float64              `json:"humidity_pct"`
	RainfallProbabilityPct float64              `json:"rainfall_probability_pct"`
	RainfallMM             float64              `json:"rainfall_mm"`
	WindSpeedKmh           float64              `json:"wind_speed_kmh"`
	WeatherCondition       string               `json:"weather_condition"`
	WeatherCode            int                  `json:"weather_code"`
	Forecast               []WeatherDayForecast `json:"forecast"`
	Alerts                 []string             `json:"alerts"`
	Advisories             []string             `json:"advisories"`
	SourceProvider         string               `json:"source_provider"`
	FetchedAt              time.Time            `json:"fetched_at"`
	IsFallbackCache        bool                 `json:"is_fallback_cache"`
	FetchError             string               `json:"fetch_error,omitempty"`
}

type openMeteoAPIResponse struct {
	Current struct {
		Time                 string  `json:"time"`
		Temperature2m        float64 `json:"temperature_2m"`
		RelativeHumidity2m   float64 `json:"relative_humidity_2m"`
		Precipitation        float64 `json:"precipitation"`
		WeatherCode          int     `json:"weather_code"`
		WindSpeed10m         float64 `json:"wind_speed_10m"`
	} `json:"current"`
	Daily struct {
		Time                     []string  `json:"time"`
		WeatherCode              []int     `json:"weather_code"`
		Temperature2mMax         []float64 `json:"temperature_2m_max"`
		Temperature2mMin         []float64 `json:"temperature_2m_min"`
		PrecipitationSum         []float64 `json:"precipitation_sum"`
		PrecipitationProbMax     []float64 `json:"precipitation_probability_max"`
		WindSpeed10mMax          []float64 `json:"wind_speed_10m_max"`
	} `json:"daily"`
}

func FetchWeather(ctx context.Context, pool *pgxpool.Pool, locationName string, lat, lon float64, forceRefresh bool) (*WeatherResponse, error) {
	if !forceRefresh {
		if cached, err := loadLatestWeatherCache(ctx, pool, locationName); err == nil {
			if time.Since(cached.FetchedAt) < 30*time.Minute {
				return cached, nil
			}
		}
	}

	url := fmt.Sprintf(
		"https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7",
		lat, lon,
	)

	client := &http.Client{Timeout: 8 * time.Second}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return fallbackOrError(ctx, pool, locationName, err)
	}

	resp, err := client.Do(req)
	if err != nil {
		return fallbackOrError(ctx, pool, locationName, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fallbackOrError(ctx, pool, locationName, fmt.Errorf("open-meteo status %d", resp.StatusCode))
	}

	var apiResp openMeteoAPIResponse
	if err := json.NewDecoder(resp.Body).Decode(&apiResp); err != nil {
		return fallbackOrError(ctx, pool, locationName, err)
	}

	var forecast []WeatherDayForecast
	for i := range apiResp.Daily.Time {
		day := WeatherDayForecast{
			Date: apiResp.Daily.Time[i],
		}
		if i < len(apiResp.Daily.Temperature2mMax) {
			day.TempMaxC = apiResp.Daily.Temperature2mMax[i]
		}
		if i < len(apiResp.Daily.Temperature2mMin) {
			day.TempMinC = apiResp.Daily.Temperature2mMin[i]
		}
		if i < len(apiResp.Daily.PrecipitationSum) {
			day.RainfallMM = apiResp.Daily.PrecipitationSum[i]
		}
		if i < len(apiResp.Daily.PrecipitationProbMax) {
			day.RainProbabilityPct = apiResp.Daily.PrecipitationProbMax[i]
		}
		if i < len(apiResp.Daily.WindSpeed10mMax) {
			day.WindSpeedMaxKmh = apiResp.Daily.WindSpeed10mMax[i]
		}
		if i < len(apiResp.Daily.WeatherCode) {
			day.WeatherCode = apiResp.Daily.WeatherCode[i]
			day.Condition = wmoCondition(day.WeatherCode)
		}
		forecast = append(forecast, day)
	}

	rainProb := 0.0
	if len(forecast) > 0 {
		rainProb = forecast[0].RainProbabilityPct
	}

	alerts, advisories := BuildAgriAdvisories(
		apiResp.Current.Temperature2m,
		apiResp.Current.RelativeHumidity2m,
		rainProb,
		apiResp.Current.WindSpeed10m,
		forecast,
	)

	now := time.Now().UTC()
	out := &WeatherResponse{
		LocationName:           locationName,
		Latitude:               lat,
		Longitude:              lon,
		TemperatureC:           apiResp.Current.Temperature2m,
		HumidityPct:            apiResp.Current.RelativeHumidity2m,
		RainfallProbabilityPct: rainProb,
		RainfallMM:             apiResp.Current.Precipitation,
		WindSpeedKmh:           apiResp.Current.WindSpeed10m,
		WeatherCondition:       wmoCondition(apiResp.Current.WeatherCode),
		WeatherCode:            apiResp.Current.WeatherCode,
		Forecast:               forecast,
		Alerts:                 alerts,
		Advisories:             advisories,
		SourceProvider:         "Open-Meteo Live Weather API",
		FetchedAt:              now,
		IsFallbackCache:        false,
	}

	fJSON, _ := json.Marshal(out.Forecast)
	aJSON, _ := json.Marshal(out.Alerts)
	advJSON, _ := json.Marshal(out.Advisories)
	_, _ = pool.Exec(ctx, `
		INSERT INTO weather_records (
			location_name, latitude, longitude, temperature_c, humidity_pct,
			rainfall_probability_pct, rainfall_mm, wind_speed_kmh, weather_condition,
			weather_code, forecast_json, alerts_json, advisories_json, source_provider, fetched_at
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14,$15)
	`, out.LocationName, out.Latitude, out.Longitude, out.TemperatureC, out.HumidityPct,
		out.RainfallProbabilityPct, out.RainfallMM, out.WindSpeedKmh, out.WeatherCondition,
		out.WeatherCode, string(fJSON), string(aJSON), string(advJSON), out.SourceProvider, out.FetchedAt)

	return out, nil
}

func fallbackOrError(ctx context.Context, pool *pgxpool.Pool, locationName string, fetchErr error) (*WeatherResponse, error) {
	cached, err := loadLatestWeatherCache(ctx, pool, locationName)
	if err == nil {
		cached.IsFallbackCache = true
		cached.FetchError = fmt.Sprintf("Live weather API unavailable (%v); displaying last cached record.", fetchErr)
		return cached, nil
	}
	return nil, fmt.Errorf("weather API failed (%v) and no cached weather record exists", fetchErr)
}

func loadLatestWeatherCache(ctx context.Context, pool *pgxpool.Pool, locationName string) (*WeatherResponse, error) {
	var out WeatherResponse
	var fBytes, aBytes, advBytes []byte
	err := pool.QueryRow(ctx, `
		SELECT location_name, latitude, longitude, temperature_c, humidity_pct,
		       rainfall_probability_pct, rainfall_mm, wind_speed_kmh, weather_condition,
		       weather_code, forecast_json, alerts_json, advisories_json, source_provider, fetched_at
		FROM weather_records
		WHERE LOWER(location_name) = LOWER($1)
		ORDER BY fetched_at DESC
		LIMIT 1
	`, locationName).Scan(
		&out.LocationName, &out.Latitude, &out.Longitude, &out.TemperatureC, &out.HumidityPct,
		&out.RainfallProbabilityPct, &out.RainfallMM, &out.WindSpeedKmh, &out.WeatherCondition,
		&out.WeatherCode, &fBytes, &aBytes, &advBytes, &out.SourceProvider, &out.FetchedAt,
	)
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal(fBytes, &out.Forecast)
	_ = json.Unmarshal(aBytes, &out.Alerts)
	_ = json.Unmarshal(advBytes, &out.Advisories)
	return &out, nil
}

func BuildAgriAdvisories(temp, humidity, rainProb, wind float64, forecast []WeatherDayForecast) ([]string, []string) {
	var alerts []string
	var advisories []string

	if temp >= 38 {
		alerts = append(alerts, fmt.Sprintf("Heat stress alert: %.1f°C detected — increase irrigation frequency for young seedlings.", temp))
	} else if temp <= 10 {
		alerts = append(alerts, fmt.Sprintf("Low temperature alert: %.1f°C — protect tender vegetable nurseries from cold stress.", temp))
	}

	if rainProb >= 70 {
		alerts = append(alerts, fmt.Sprintf("High rainfall probability (%.0f%%) — clear field drainage channels and postpone fertilizer top-dressing.", rainProb))
	}
	if wind >= 25 {
		alerts = append(alerts, fmt.Sprintf("Strong wind advisory (%.1f km/h) — avoid foliar spraying and support tall banana/sugarcane crops.", wind))
	}

	if len(alerts) == 0 {
		alerts = append(alerts, "No severe weather alerts active for your field coordinates.")
	}

	if rainProb >= 50 {
		advisories = append(advisories, "Consider skipping scheduled flood irrigation today if rainfall exceeds 10 mm.")
	} else {
		advisories = append(advisories, "Low rain probability — proceed with early-morning (05:30–08:30) or evening drip/furrow irrigation to reduce evaporation.")
	}
	if humidity >= 78 {
		advisories = append(advisories, "High relative humidity increases fungal blight/blast risk — inspect lower leaves on Paddy, Tomato, and Chilli.")
	}
	if wind < 15 && rainProb < 40 {
		advisories = append(advisories, "Calm wind and dry conditions are favorable for targeted foliar nutrient or neem oil spraying.")
	}

	rainyDays := 0
	for _, d := range forecast {
		if d.RainProbabilityPct >= 60 {
			rainyDays++
		}
	}
	if rainyDays >= 3 {
		advisories = append(advisories, fmt.Sprintf("%d of the next 7 days show ≥60%% rain probability — plan harvest & grain drying logistics accordingly.", rainyDays))
	}

	return alerts, advisories
}

func wmoCondition(code int) string {
	switch {
	case code == 0:
		return "Clear Sky"
	case code >= 1 && code <= 3:
		return "Partly Cloudy"
	case code == 45 || code == 48:
		return "Fog / Mist"
	case code >= 51 && code <= 57:
		return "Drizzle"
	case code >= 61 && code <= 67:
		return "Rain"
	case code >= 71 && code <= 77:
		return "Snow"
	case code >= 80 && code <= 82:
		return "Rain Showers"
	case code >= 95:
		return "Thunderstorm"
	default:
		return "Moderate Clouds"
	}
}
