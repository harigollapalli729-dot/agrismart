package config

import (
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port              string
	GinMode           string
	DatabaseURL       string
	JWTSecret         string
	JWTExpiryHours    int
	AllowedOrigins    []string
	UploadDir         string
	MaxUploadMB       int64
	WeatherProvider   string
	OpenWeatherAPIKey string
	RateLimitRPS      float64
	RateLimitBurst    int
	AutoSeed          bool
}

func Load() *Config {
	// Load .env from current dir or parent dirs if present
	_ = godotenv.Load(".env")
	_ = godotenv.Load("../.env")
	_ = godotenv.Load("../../.env")
	_ = godotenv.Load("../../../.env")

	expiry, err := strconv.Atoi(getEnv("JWT_EXPIRY_HOURS", "72"))
	if err != nil || expiry <= 0 {
		expiry = 72
	}

	maxUpload, err := strconv.ParseInt(getEnv("MAX_UPLOAD_MB", "10"), 10, 64)
	if err != nil || maxUpload <= 0 {
		maxUpload = 10
	}

	rps, err := strconv.ParseFloat(getEnv("RATE_LIMIT_RPS", "30"), 64)
	if err != nil || rps <= 0 {
		rps = 30
	}

	burst, err := strconv.Atoi(getEnv("RATE_LIMIT_BURST", "60"))
	if err != nil || burst <= 0 {
		burst = 60
	}

	originsRaw := getEnv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
	var origins []string
	for _, o := range strings.Split(originsRaw, ",") {
		o = strings.TrimSpace(o)
		if o != "" {
			origins = append(origins, o)
		}
	}

	return &Config{
		Port:              getEnv("PORT", "8080"),
		GinMode:           getEnv("GIN_MODE", "debug"),
		DatabaseURL:       getEnv("DATABASE_URL", ""),
		JWTSecret:         getEnv("JWT_SECRET", "dev_fallback_secret_replace_me"),
		JWTExpiryHours:    expiry,
		AllowedOrigins:    origins,
		UploadDir:         getEnv("UPLOAD_DIR", "./uploads"),
		MaxUploadMB:       maxUpload,
		WeatherProvider:   getEnv("WEATHER_PROVIDER", "open-meteo"),
		OpenWeatherAPIKey: getEnv("OPENWEATHER_API_KEY", ""),
		RateLimitRPS:      rps,
		RateLimitBurst:    burst,
		AutoSeed:          strings.ToLower(getEnv("AUTO_SEED", "true")) == "true",
	}
}

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
