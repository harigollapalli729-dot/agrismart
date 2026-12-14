package handlers

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) HealthCheck(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 5*time.Second)
	defer cancel()

	dbStatus := "connected"
	if err := h.DB.Ping(ctx); err != nil {
		dbStatus = "unreachable"
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"status":    "degraded",
			"database":  dbStatus,
			"timestamp": time.Now().UTC(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":    "ok",
		"service":   "AgriSmart API",
		"database":  dbStatus,
		"timestamp": time.Now().UTC(),
	})
}

func (h *AppHandler) PublicOverview(c *gin.Context) {
	ctx := c.Request.Context()
	rows, err := h.DB.Query(ctx, `
		SELECT id, name, telugu_name, category, season, duration_days, water_requirement,
		       ideal_soil_types, expected_yield_per_acre, yield_unit, growing_guide
		FROM crop_master
		WHERE is_active = TRUE
		ORDER BY id ASC
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load crop catalog"})
		return
	}
	defer rows.Close()

	var crops []map[string]any
	for rows.Next() {
		var id int64
		var name, teName, cat, season, water, soils, unit, guide string
		var dur int
		var expYield float64
		if err := rows.Scan(&id, &name, &teName, &cat, &season, &dur, &water, &soils, &expYield, &unit, &guide); err == nil {
			crops = append(crops, map[string]any{
				"id":                      id,
				"name":                    name,
				"telugu_name":             teName,
				"category":                cat,
				"season":                  season,
				"duration_days":           dur,
				"water_requirement":       water,
				"ideal_soil_types":        soils,
				"expected_yield_per_acre": expYield,
				"yield_unit":              unit,
				"growing_guide":           guide,
			})
		}
	}

	var farmerCount, schemeCount, cropCount int
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='farmer'`).Scan(&farmerCount)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM government_schemes WHERE status='Active'`).Scan(&schemeCount)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM crop_master WHERE is_active=TRUE`).Scan(&cropCount)

	c.JSON(http.StatusOK, gin.H{
		"crops": crops,
		"stats": gin.H{
			"registered_farmers": farmerCount,
			"active_schemes":     schemeCount,
			"supported_crops":    cropCount,
		},
	})
}
