package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"agrismart/backend/internal/config"
	"agrismart/backend/internal/database"
	"agrismart/backend/internal/handlers"
	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func main() {
	cfg := config.Load()
	gin.SetMode(cfg.GinMode)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer pool.Close()

	migrationsDir := findMigrationsDir()
	if err := database.RunMigrations(ctx, pool, migrationsDir); err != nil {
		log.Fatalf("Database migrations failed: %v", err)
	}

	if cfg.AutoSeed {
		if err := database.SeedDemoData(ctx, pool); err != nil {
			log.Printf("Warning: demo seed skipped/failed: %v", err)
		}
	}

	_ = os.MkdirAll(cfg.UploadDir, 0755)

	h := &handlers.AppHandler{
		DB:          pool,
		JWTSecret:   cfg.JWTSecret,
		JWTExpiryHr: cfg.JWTExpiryHours,
		UploadDir:   cfg.UploadDir,
		MaxUploadMB: cfg.MaxUploadMB,
	}

	r := SetupRouter(h, cfg)

	log.Printf("AgriSmart API listening on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}

func SetupRouter(h *handlers.AppHandler, cfg *config.Config) *gin.Engine {
	r := gin.New()
	r.Use(middleware.ErrorHandler())
	r.Use(middleware.StructuredLogger())
	r.Use(middleware.CORS(cfg.AllowedOrigins))
	r.Use(middleware.RateLimiter(cfg.RateLimitRPS, cfg.RateLimitBurst))

	r.Static("/uploads", cfg.UploadDir)

	api := r.Group("/api/v1")
	{
		// Public endpoints
		api.GET("/health", h.HealthCheck)
		api.GET("/public/overview", h.PublicOverview)
		api.GET("/public/crops", h.ListCropMaster)
		api.GET("/public/schemes", h.ListSchemes)
		api.GET("/public/market-prices", h.ListMarketPrices)

		// Auth
		api.POST("/auth/register", h.Register)
		api.POST("/auth/login", h.Login)

		// Protected endpoints (Any authenticated user: farmer or admin)
		authed := api.Group("")
		authed.Use(middleware.AuthRequired(cfg.JWTSecret))
		{
			authed.GET("/auth/me", h.Me)
			authed.PUT("/auth/profile", h.UpdateProfile)

			authed.POST("/uploads", h.UploadFile)
			authed.GET("/weather", h.GetWeather)
			authed.GET("/crops/master", h.ListCropMaster)
			authed.GET("/market-prices", h.ListMarketPrices)
			authed.GET("/schemes", h.ListSchemes)

			authed.GET("/notifications", h.ListNotifications)
			authed.PUT("/notifications/:id/read", h.MarkNotificationRead)
			authed.PUT("/notifications/read-all", h.MarkAllNotificationsRead)

			authed.GET("/reports/:type", h.GenerateReport)

			// Farmer operational routes (accessible to farmers and admins)
			farmer := authed.Group("")
			farmer.Use(middleware.RequireRole("farmer", "admin"))
			{
				farmer.GET("/dashboard/farmer", h.FarmerDashboard)

				// Lands & Soil
				farmer.GET("/fields", h.ListFields)
				farmer.POST("/fields", h.CreateField)
				farmer.PUT("/fields/:id", h.UpdateField)
				farmer.DELETE("/fields/:id", h.DeleteField)
				farmer.GET("/soil-records", h.ListSoilRecords)
				farmer.POST("/soil-records", h.CreateSoilRecord)

				// Crop Cycles
				farmer.GET("/crop-cycles", h.ListCropCycles)
				farmer.POST("/crop-cycles", h.CreateCropCycle)
				farmer.PUT("/crop-cycles/:id", h.UpdateCropCycle)
				farmer.DELETE("/crop-cycles/:id", h.DeleteCropCycle)

				// Rule-Based Crop Recommendations
				farmer.POST("/recommendations/evaluate", h.RunRecommendation)
				farmer.GET("/recommendations/history", h.ListRecommendationHistory)
				farmer.GET("/recommendations/rules", h.ListRecommendationRules)

				// Irrigation
				farmer.GET("/irrigation", h.ListIrrigation)
				farmer.POST("/irrigation/schedules", h.CreateIrrigationSchedule)
				farmer.POST("/irrigation/schedules/:id/complete", h.CompleteIrrigationSchedule)
				farmer.DELETE("/irrigation/schedules/:id", h.DeleteIrrigationSchedule)

				// Crop Health
				farmer.GET("/crop-health", h.ListHealthRecords)
				farmer.POST("/crop-health", h.CreateHealthRecord)
				farmer.DELETE("/crop-health/:id", h.DeleteHealthRecord)

				// Finance (Expenses, Harvests, Income)
				farmer.GET("/finance/overview", h.FinanceOverview)
				farmer.POST("/expenses", h.CreateExpense)
				farmer.DELETE("/expenses/:id", h.DeleteExpense)
				farmer.POST("/income", h.CreateIncome)
				farmer.DELETE("/income/:id", h.DeleteIncome)
				farmer.POST("/harvests", h.CreateHarvest)
			}

			// Admin-only routes
			admin := authed.Group("/admin")
			admin.Use(middleware.RequireRole("admin"))
			{
				admin.GET("/dashboard", h.AdminDashboard)
				admin.GET("/farmers", h.AdminListFarmers)
				admin.PATCH("/farmers/:id/status", h.AdminToggleFarmerStatus)

				admin.POST("/crops", h.UpsertCropMaster)
				admin.PUT("/recommendations/rules/:id", h.UpdateRecommendationRule)

				admin.POST("/market-prices", h.CreateMarketPrice)
				admin.PUT("/market-prices/:id", h.UpdateMarketPrice)
				admin.DELETE("/market-prices/:id", h.DeleteMarketPrice)

				admin.POST("/schemes", h.CreateScheme)
				admin.PUT("/schemes/:id", h.UpdateScheme)
				admin.POST("/schemes/:id/archive", h.ArchiveScheme)
				admin.DELETE("/schemes/:id", h.DeleteScheme)

				admin.POST("/announcements", h.CreateAnnouncement)
				admin.DELETE("/announcements/:id", h.DeleteAnnouncement)

				admin.GET("/settings", h.AdminGetSettings)
				admin.PUT("/settings", h.AdminUpdateSetting)
				admin.GET("/audit-logs", h.AdminAuditLogs)
			}
		}
	}

	r.NoRoute(func(c *gin.Context) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Endpoint not found"})
	})

	return r
}

func findMigrationsDir() string {
	candidates := []string{"./migrations", "./backend/migrations", "../migrations"}
	for _, p := range candidates {
		if info, err := os.Stat(p); err == nil && info.IsDir() {
			abs, _ := filepath.Abs(p)
			return abs
		}
	}
	return "./migrations"
}
