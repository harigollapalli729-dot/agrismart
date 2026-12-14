package handlers

import (
	"fmt"
	"net/http"

	"agrismart/backend/internal/middleware"
	"agrismart/backend/internal/services"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) AdminListFarmers(c *gin.Context) {
	search := cleanSearch(c)
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT u.id, u.full_name, u.email, u.phone, u.preferred_language, u.is_active,
		       u.last_login_at, u.created_at,
		       COALESCE(fp.district,''), COALESCE(fp.state,''), COALESCE(fp.primary_crops,''),
		       (SELECT COUNT(*) FROM agricultural_fields af WHERE af.user_id=u.id),
		       (SELECT COALESCE(SUM(land_area_acres),0) FROM agricultural_fields af WHERE af.user_id=u.id)
		FROM users u
		JOIN roles r ON r.id = u.role_id
		LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
		WHERE r.name = 'farmer'
		  AND ($1 = '' OR LOWER(u.full_name) LIKE '%' || LOWER($1) || '%' OR LOWER(u.email) LIKE '%' || LOWER($1) || '%')
		ORDER BY u.created_at DESC
	`, search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch farmers"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var name, email, phone, lang, dist, state, crops string
		var active bool
		var lastLogin, createdAt any
		var fieldCount int
		var totalArea float64
		if err := rows.Scan(&id, &name, &email, &phone, &lang, &active, &lastLogin, &createdAt, &dist, &state, &crops, &fieldCount, &totalArea); err == nil {
			items = append(items, map[string]any{
				"id": id, "full_name": name, "email": email, "phone": phone,
				"preferred_language": lang, "is_active": active, "last_login_at": lastLogin,
				"created_at": createdAt, "district": dist, "state": state,
				"primary_crops": crops, "field_count": fieldCount, "total_area_acres": totalArea,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) AdminToggleFarmerStatus(c *gin.Context) {
	adminID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req struct {
		IsActive bool `json:"is_active"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `UPDATE users SET is_active=$1, updated_at=NOW() WHERE id=$2`, req.IsActive, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Farmer account not found"})
		return
	}
	services.RecordAudit(c.Request.Context(), h.DB, &adminID, middleware.GetUserEmail(c), "admin",
		"TOGGLE_FARMER_STATUS", "users", fmt.Sprintf("%d", id), fmt.Sprintf("Set is_active=%v", req.IsActive), c.ClientIP())
	c.JSON(http.StatusOK, gin.H{"message": "Farmer status updated"})
}

func (h *AppHandler) AdminGetSettings(c *gin.Context) {
	rows, err := h.DB.Query(c.Request.Context(), `SELECT setting_key, setting_value, description, updated_at FROM system_settings ORDER BY setting_key`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch settings"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var k, v, d string
		var ts any
		if err := rows.Scan(&k, &v, &d, &ts); err == nil {
			items = append(items, map[string]any{"setting_key": k, "setting_value": v, "description": d, "updated_at": ts})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) AdminUpdateSetting(c *gin.Context) {
	adminID := middleware.GetUserID(c)
	var req struct {
		SettingKey   string `json:"setting_key" binding:"required"`
		SettingValue string `json:"setting_value" binding:"required"`
		Description  string `json:"description"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	_, err := h.DB.Exec(c.Request.Context(), `
		INSERT INTO system_settings (setting_key, setting_value, description, updated_by, updated_at)
		VALUES ($1,$2,$3,$4,NOW())
		ON CONFLICT (setting_key) DO UPDATE SET
			setting_value=EXCLUDED.setting_value,
			description=CASE WHEN EXCLUDED.description <> '' THEN EXCLUDED.description ELSE system_settings.description END,
			updated_by=EXCLUDED.updated_by, updated_at=NOW()
	`, req.SettingKey, req.SettingValue, req.Description, adminID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	services.RecordAudit(c.Request.Context(), h.DB, &adminID, middleware.GetUserEmail(c), "admin",
		"UPDATE_SETTING", "system_settings", req.SettingKey, "Updated setting "+req.SettingKey, c.ClientIP())
	c.JSON(http.StatusOK, gin.H{"message": "Setting updated"})
}

func (h *AppHandler) AdminAuditLogs(c *gin.Context) {
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT id, user_id, user_email, user_role, action, entity_type, entity_id, details, ip_address, created_at
		FROM audit_logs ORDER BY created_at DESC LIMIT 100
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load audit logs"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var uid *int64
		var email, role, action, etype, eid, details, ip string
		var ts any
		if err := rows.Scan(&id, &uid, &email, &role, &action, &etype, &eid, &details, &ip, &ts); err == nil {
			items = append(items, map[string]any{
				"id": id, "user_id": uid, "user_email": email, "user_role": role,
				"action": action, "entity_type": etype, "entity_id": eid,
				"details": details, "ip_address": ip, "created_at": ts,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}
