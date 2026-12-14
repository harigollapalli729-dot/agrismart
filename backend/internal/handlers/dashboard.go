package handlers

import (
	"net/http"
	"time"

	"agrismart/backend/internal/middleware"
	"agrismart/backend/internal/services"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) FarmerDashboard(c *gin.Context) {
	userID := middleware.GetUserID(c)
	ctx := c.Request.Context()

	var totalArea float64
	var fieldCount int
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(land_area_acres), 0), COUNT(*) FROM agricultural_fields WHERE user_id=$1`, userID).Scan(&totalArea, &fieldCount)

	var activeCrops int
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM crop_cycles WHERE user_id=$1 AND cultivation_status='Growing'`, userID).Scan(&activeCrops)

	var totalExpenses, totalRevenue, totalHarvestQuintals float64
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE user_id=$1`, userID).Scan(&totalExpenses)
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(total_amount), 0) FROM income_records WHERE user_id=$1`, userID).Scan(&totalRevenue)
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(quantity_quintals), 0) FROM harvest_records WHERE user_id=$1`, userID).Scan(&totalHarvestQuintals)

	// Upcoming irrigation
	irrRows, _ := h.DB.Query(ctx, `
		SELECT s.id, s.title, f.field_name, s.irrigation_method, s.scheduled_date::text, s.scheduled_time, s.planned_water_liters, s.status
		FROM irrigation_schedules s
		JOIN agricultural_fields f ON f.id = s.field_id
		WHERE s.user_id=$1 AND s.status='Scheduled'
		ORDER BY s.scheduled_date ASC, s.scheduled_time ASC
		LIMIT 5
	`, userID)
	var upcomingIrrigation []map[string]any
	if irrRows != nil {
		defer irrRows.Close()
		for irrRows.Next() {
			var id int64
			var title, fieldName, method, sDate, sTime, status string
			var liters float64
			if err := irrRows.Scan(&id, &title, &fieldName, &method, &sDate, &sTime, &liters, &status); err == nil {
				upcomingIrrigation = append(upcomingIrrigation, map[string]any{
					"id":                   id,
					"title":                title,
					"field_name":           fieldName,
					"irrigation_method":    method,
					"scheduled_date":       sDate,
					"scheduled_time":       sTime,
					"planned_water_liters": liters,
					"status":               status,
				})
			}
		}
	}

	// Expense by category for chart
	expRows, _ := h.DB.Query(ctx, `
		SELECT category, COALESCE(SUM(amount), 0)
		FROM expenses WHERE user_id=$1
		GROUP BY category ORDER BY SUM(amount) DESC
	`, userID)
	var expenseBreakdown []map[string]any
	if expRows != nil {
		defer expRows.Close()
		for expRows.Next() {
			var cat string
			var amt float64
			if err := expRows.Scan(&cat, &amt); err == nil {
				expenseBreakdown = append(expenseBreakdown, map[string]any{"category": cat, "amount": amt})
			}
		}
	}

	// Harvest stats by crop
	harvRows, _ := h.DB.Query(ctx, `
		SELECT crop_name, COALESCE(SUM(quantity_quintals), 0)
		FROM harvest_records WHERE user_id=$1
		GROUP BY crop_name
	`, userID)
	var harvestStats []map[string]any
	if harvRows != nil {
		defer harvRows.Close()
		for harvRows.Next() {
			var crop string
			var qty float64
			if err := harvRows.Scan(&crop, &qty); err == nil {
				harvestStats = append(harvestStats, map[string]any{"crop": crop, "quantity_quintals": qty})
			}
		}
	}

	// Recent activities (union of recent expenses, crop cycles, irrigation logs)
	actRows, _ := h.DB.Query(ctx, `
		SELECT activity_type, title, detail, occurred_at FROM (
			SELECT 'Crop' AS activity_type, crop_name || ' (' || growth_stage || ')' AS title, 'Field cycle status: ' || cultivation_status AS detail, created_at AS occurred_at
			FROM crop_cycles WHERE user_id=$1
			UNION ALL
			SELECT 'Irrigation' AS activity_type, irrigation_method || ' Irrigation' AS title, ROUND(water_used_liters::numeric,0)::text || ' L applied' AS detail, irrigated_at AS occurred_at
			FROM irrigation_logs WHERE user_id=$1
			UNION ALL
			SELECT 'Expense' AS activity_type, title, category || ' - INR ' || ROUND(amount::numeric,2)::text AS detail, created_at AS occurred_at
			FROM expenses WHERE user_id=$1
		) t
		ORDER BY occurred_at DESC
		LIMIT 6
	`, userID)
	var recentActivities []map[string]any
	if actRows != nil {
		defer actRows.Close()
		for actRows.Next() {
			var aType, title, detail string
			var ts time.Time
			if err := actRows.Scan(&aType, &title, &detail, &ts); err == nil {
				recentActivities = append(recentActivities, map[string]any{
					"type":        aType,
					"title":       title,
					"detail":      detail,
					"occurred_at": ts,
				})
			}
		}
	}

	// Seasonal recommendations (top 4 active crops matching current Kharif/Rabi)
	recRows, _ := h.DB.Query(ctx, `
		SELECT name, category, season, duration_days, expected_yield_per_acre, yield_unit
		FROM crop_master WHERE is_active=TRUE ORDER BY id ASC LIMIT 4
	`)
	var seasonalCrops []map[string]any
	if recRows != nil {
		defer recRows.Close()
		for recRows.Next() {
			var name, cat, season, unit string
			var dur int
			var yld float64
			if err := recRows.Scan(&name, &cat, &season, &dur, &yld, &unit); err == nil {
				seasonalCrops = append(seasonalCrops, map[string]any{
					"name":                    name,
					"category":                cat,
					"season":                  season,
					"duration_days":           dur,
					"expected_yield_per_acre": yld,
					"yield_unit":              unit,
				})
			}
		}
	}

	// Weather summary for farmer's profile location
	var lat, lon float64
	var district string
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(NULLIF(district,''),'Hyderabad'), latitude, longitude FROM farmer_profiles WHERE user_id=$1`, userID).Scan(&district, &lat, &lon)
	if lat == 0 && lon == 0 {
		lat, lon = 17.3850, 78.4867
		district = "Hyderabad"
	}
	weather, _ := services.FetchWeather(ctx, h.DB, district, lat, lon, false)

	c.JSON(http.StatusOK, gin.H{
		"summary": gin.H{
			"total_land_acres":       totalArea,
			"total_fields":           fieldCount,
			"active_crops":           activeCrops,
			"upcoming_irrigations":   len(upcomingIrrigation),
			"total_expenditure":      totalExpenses,
			"total_revenue":          totalRevenue,
			"estimated_profit":       totalRevenue - totalExpenses,
			"total_harvest_quintals": totalHarvestQuintals,
		},
		"upcoming_irrigation_list": upcomingIrrigation,
		"expense_breakdown":        expenseBreakdown,
		"harvest_statistics":       harvestStats,
		"recent_activities":        recentActivities,
		"seasonal_recommendations": seasonalCrops,
		"weather":                  weather,
	})
}

func (h *AppHandler) AdminDashboard(c *gin.Context) {
	ctx := c.Request.Context()

	var totalFarmers, activeFarmers, totalFields, activeCycles, totalSchemes, totalRules int
	var totalArea, totalExpenses, totalRevenue float64

	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='farmer'`).Scan(&totalFarmers)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name='farmer' AND u.is_active=TRUE`).Scan(&activeFarmers)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*), COALESCE(SUM(land_area_acres),0) FROM agricultural_fields`).Scan(&totalFields, &totalArea)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM crop_cycles WHERE cultivation_status='Growing'`).Scan(&activeCycles)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM government_schemes WHERE status='Active'`).Scan(&totalSchemes)
	_ = h.DB.QueryRow(ctx, `SELECT COUNT(*) FROM crop_recommendation_rules WHERE is_active=TRUE`).Scan(&totalRules)
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(amount),0) FROM expenses`).Scan(&totalExpenses)
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(total_amount),0) FROM income_records`).Scan(&totalRevenue)

	cropDistRows, _ := h.DB.Query(ctx, `
		SELECT crop_name, COUNT(*), COALESCE(SUM(cultivated_area_acres),0)
		FROM crop_cycles GROUP BY crop_name ORDER BY COUNT(*) DESC
	`)
	var cropDist []map[string]any
	if cropDistRows != nil {
		defer cropDistRows.Close()
		for cropDistRows.Next() {
			var name string
			var cnt int
			var area float64
			if err := cropDistRows.Scan(&name, &cnt, &area); err == nil {
				cropDist = append(cropDist, map[string]any{"crop_name": name, "cycles": cnt, "area_acres": area})
			}
		}
	}

	auditRows, _ := h.DB.Query(ctx, `
		SELECT id, user_email, user_role, action, entity_type, details, created_at
		FROM audit_logs ORDER BY created_at DESC LIMIT 8
	`)
	var recentAudits []map[string]any
	if auditRows != nil {
		defer auditRows.Close()
		for auditRows.Next() {
			var id int64
			var email, role, action, entity, details string
			var ts time.Time
			if err := auditRows.Scan(&id, &email, &role, &action, &entity, &details, &ts); err == nil {
				recentAudits = append(recentAudits, map[string]any{
					"id": id, "user_email": email, "user_role": role,
					"action": action, "entity_type": entity, "details": details, "created_at": ts,
				})
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"stats": gin.H{
			"total_farmers":     totalFarmers,
			"active_farmers":    activeFarmers,
			"total_fields":      totalFields,
			"total_land_acres":  totalArea,
			"active_crop_cycles": activeCycles,
			"active_schemes":    totalSchemes,
			"active_rules":      totalRules,
			"system_expenses":   totalExpenses,
			"system_revenue":    totalRevenue,
		},
		"crop_distribution": cropDist,
		"recent_audit_logs": recentAudits,
	})
}
