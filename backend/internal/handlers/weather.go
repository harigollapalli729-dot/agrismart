package handlers

import (
	"net/http"
	"strconv"

	"agrismart/backend/internal/middleware"
	"agrismart/backend/internal/services"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) GetWeather(c *gin.Context) {
	userID := middleware.GetUserID(c)
	ctx := c.Request.Context()

	location := c.Query("location")
	latStr := c.Query("lat")
	lonStr := c.Query("lon")
	forceRefresh := c.Query("refresh") == "true"

	var lat, lon float64
	if latStr != "" && lonStr != "" {
		lat, _ = strconv.ParseFloat(latStr, 64)
		lon, _ = strconv.ParseFloat(lonStr, 64)
	}
	if location == "" || (lat == 0 && lon == 0) {
		var pLoc string
		var pLat, pLon float64
		_ = h.DB.QueryRow(ctx, `
			SELECT COALESCE(NULLIF(district,''), 'Warangal'), latitude, longitude
			FROM farmer_profiles WHERE user_id=$1
		`, userID).Scan(&pLoc, &pLat, &pLon)
		if location == "" {
			location = pLoc
		}
		if lat == 0 && lon == 0 {
			lat, lon = pLat, pLon
		}
	}
	if location == "" {
		location = "Hyderabad"
	}
	if lat == 0 && lon == 0 {
		lat, lon = 17.3850, 78.4867
	}

	weather, err := services.FetchWeather(ctx, h.DB, location, lat, lon, forceRefresh)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, weather)
}
