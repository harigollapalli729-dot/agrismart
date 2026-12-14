package handlers

import (
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) ListIrrigation(c *gin.Context) {
	userID := middleware.GetUserID(c)
	ctx := c.Request.Context()

	schRows, err := h.DB.Query(ctx, `
		SELECT s.id, s.field_id, f.field_name, s.crop_cycle_id, COALESCE(cc.crop_name,''),
		       s.title, s.irrigation_method, s.scheduled_date::text, s.scheduled_time,
		       s.duration_minutes, s.planned_water_liters, s.reminder_enabled,
		       s.reminder_minutes_before, s.recurrence, s.status, s.notes
		FROM irrigation_schedules s
		JOIN agricultural_fields f ON f.id = s.field_id
		LEFT JOIN crop_cycles cc ON cc.id = s.crop_cycle_id
		WHERE s.user_id=$1
		ORDER BY s.scheduled_date DESC, s.scheduled_time ASC
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch irrigation schedules"})
		return
	}
	defer schRows.Close()

	var schedules []map[string]any
	for schRows.Next() {
		var id, fid int64
		var ccID *int64
		var fname, cname, title, method, sDate, sTime, recur, st, notes string
		var dur, remMin int
		var liters float64
		var rem bool
		if err := schRows.Scan(&id, &fid, &fname, &ccID, &cname, &title, &method, &sDate, &sTime, &dur, &liters, &rem, &remMin, &recur, &st, &notes); err == nil {
			schedules = append(schedules, map[string]any{
				"id": id, "field_id": fid, "field_name": fname, "crop_cycle_id": ccID,
				"crop_name": cname, "title": title, "irrigation_method": method,
				"scheduled_date": sDate, "scheduled_time": sTime, "duration_minutes": dur,
				"planned_water_liters": liters, "reminder_enabled": rem,
				"reminder_minutes_before": remMin, "recurrence": recur, "status": st, "notes": notes,
			})
		}
	}

	logRows, err := h.DB.Query(ctx, `
		SELECT l.id, l.field_id, f.field_name, l.irrigated_at, l.duration_minutes,
		       l.water_used_liters, l.irrigation_method, COALESCE(l.soil_moisture_before,0),
		       COALESCE(l.soil_moisture_after,0), l.notes
		FROM irrigation_logs l
		JOIN agricultural_fields f ON f.id = l.field_id
		WHERE l.user_id=$1
		ORDER BY l.irrigated_at DESC LIMIT 50
	`, userID)
	var logs []map[string]any
	if err == nil {
		defer logRows.Close()
		for logRows.Next() {
			var id, fid int64
			var fname, method, notes string
			var dur int
			var liters, mb, ma float64
			var ts any
			if err := logRows.Scan(&id, &fid, &fname, &ts, &dur, &liters, &method, &mb, &ma, &notes); err == nil {
				logs = append(logs, map[string]any{
					"id": id, "field_id": fid, "field_name": fname, "irrigated_at": ts,
					"duration_minutes": dur, "water_used_liters": liters, "irrigation_method": method,
					"soil_moisture_before": mb, "soil_moisture_after": ma, "notes": notes,
				})
			}
		}
	}

	// Water consumption analytics by method & field
	analyticsRows, _ := h.DB.Query(ctx, `
		SELECT f.field_name, COALESCE(SUM(l.water_used_liters),0), COUNT(*)
		FROM irrigation_logs l
		JOIN agricultural_fields f ON f.id = l.field_id
		WHERE l.user_id=$1
		GROUP BY f.field_name
	`, userID)
	var waterByField []map[string]any
	if analyticsRows != nil {
		defer analyticsRows.Close()
		for analyticsRows.Next() {
			var fname string
			var liters float64
			var cnt int
			if err := analyticsRows.Scan(&fname, &liters, &cnt); err == nil {
				waterByField = append(waterByField, map[string]any{"field_name": fname, "total_liters": liters, "sessions": cnt})
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"schedules":      schedules,
		"logs":           logs,
		"water_by_field": waterByField,
	})
}

func (h *AppHandler) CreateIrrigationSchedule(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		FieldID               int64   `json:"field_id" binding:"required"`
		CropCycleID           *int64  `json:"crop_cycle_id"`
		Title                 string  `json:"title" binding:"required"`
		IrrigationMethod      string  `json:"irrigation_method" binding:"required"`
		ScheduledDate         string  `json:"scheduled_date" binding:"required"`
		ScheduledTime         string  `json:"scheduled_time"`
		DurationMinutes       int     `json:"duration_minutes" binding:"required,gt=0"`
		PlannedWaterLiters    float64 `json:"planned_water_liters" binding:"gte=0"`
		ReminderEnabled       bool    `json:"reminder_enabled"`
		ReminderMinutesBefore int     `json:"reminder_minutes_before"`
		Recurrence            string  `json:"recurrence"`
		Notes                 string  `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.ScheduledTime == "" {
		req.ScheduledTime = "06:00"
	}
	if req.Recurrence == "" {
		req.Recurrence = "Once"
	}

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO irrigation_schedules (
			user_id, field_id, crop_cycle_id, title, irrigation_method,
			scheduled_date, scheduled_time, duration_minutes, planned_water_liters,
			reminder_enabled, reminder_minutes_before, recurrence, notes
		)
		SELECT $1, f.id, $3, $4, $5, $6::date, $7, $8, $9, $10, $11, $12, $13
		FROM agricultural_fields f WHERE f.id=$2 AND f.user_id=$1
		RETURNING id
	`, userID, req.FieldID, req.CropCycleID, req.Title, req.IrrigationMethod,
		req.ScheduledDate, req.ScheduledTime, req.DurationMinutes, req.PlannedWaterLiters,
		req.ReminderEnabled, req.ReminderMinutesBefore, req.Recurrence, req.Notes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to create schedule: " + err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Irrigation schedule created"})
}

func (h *AppHandler) CompleteIrrigationSchedule(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req struct {
		ActualWaterLiters  float64 `json:"actual_water_liters"`
		DurationMinutes    int     `json:"duration_minutes"`
		SoilMoistureBefore float64 `json:"soil_moisture_before"`
		SoilMoistureAfter  float64 `json:"soil_moisture_after"`
		Notes              string  `json:"notes"`
	}
	_ = c.ShouldBindJSON(&req)

	ctx := c.Request.Context()
	var fieldID int64
	var cropCycleID *int64
	var method string
	var dur int
	var planned float64
	err := h.DB.QueryRow(ctx, `
		UPDATE irrigation_schedules
		SET status='Completed', updated_at=NOW()
		WHERE id=$1 AND user_id=$2
		RETURNING field_id, crop_cycle_id, irrigation_method, duration_minutes, planned_water_liters
	`, id, userID).Scan(&fieldID, &cropCycleID, &method, &dur, &planned)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Irrigation schedule not found"})
		return
	}

	if req.ActualWaterLiters > 0 {
		planned = req.ActualWaterLiters
	}
	if req.DurationMinutes > 0 {
		dur = req.DurationMinutes
	}

	_, _ = h.DB.Exec(ctx, `
		INSERT INTO irrigation_logs (user_id, schedule_id, field_id, crop_cycle_id, duration_minutes, water_used_liters, irrigation_method, soil_moisture_before, soil_moisture_after, notes)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
	`, userID, id, fieldID, cropCycleID, dur, planned, method, req.SoilMoistureBefore, req.SoilMoistureAfter, req.Notes)

	c.JSON(http.StatusOK, gin.H{"message": "Irrigation marked as completed and logged"})
}

func (h *AppHandler) DeleteIrrigationSchedule(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM irrigation_schedules WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Irrigation schedule not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Irrigation schedule deleted"})
}
