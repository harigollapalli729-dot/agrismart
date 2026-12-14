package handlers

import (
	"fmt"
	"net/http"

	"agrismart/backend/internal/middleware"
	"agrismart/backend/internal/services"

	"github.com/gin-gonic/gin"
)

type fieldRequest struct {
	FarmID              *int64  `json:"farm_id"`
	FieldName           string  `json:"field_name" binding:"required,min=2,max=140"`
	Location            string  `json:"location" binding:"required,min=2,max=200"`
	LandAreaAcres       float64 `json:"land_area_acres" binding:"required,gt=0"`
	SoilType            string  `json:"soil_type" binding:"required"`
	IrrigationSource    string  `json:"irrigation_source" binding:"required"`
	CultivationStatus   string  `json:"cultivation_status"`
	PreviousCropHistory string  `json:"previous_crop_history"`
	OwnershipType       string  `json:"ownership_type"`
	Latitude            float64 `json:"latitude"`
	Longitude           float64 `json:"longitude"`
}

func (h *AppHandler) ListFields(c *gin.Context) {
	userID := middleware.GetUserID(c)
	page, limit, offset := parsePagination(c)
	search := cleanSearch(c)
	status := c.Query("status")
	ctx := c.Request.Context()

	var total int
	_ = h.DB.QueryRow(ctx, `
		SELECT COUNT(*) FROM agricultural_fields
		WHERE user_id=$1
		  AND ($2 = '' OR LOWER(field_name) LIKE '%' || LOWER($2) || '%' OR LOWER(location) LIKE '%' || LOWER($2) || '%' OR LOWER(soil_type) LIKE '%' || LOWER($2) || '%')
		  AND ($3 = '' OR cultivation_status = $3)
	`, userID, search, status).Scan(&total)

	rows, err := h.DB.Query(ctx, `
		SELECT id, farm_id, field_name, location, land_area_acres, soil_type, irrigation_source,
		       cultivation_status, previous_crop_history, ownership_type, latitude, longitude, created_at
		FROM agricultural_fields
		WHERE user_id=$1
		  AND ($2 = '' OR LOWER(field_name) LIKE '%' || LOWER($2) || '%' OR LOWER(location) LIKE '%' || LOWER($2) || '%' OR LOWER(soil_type) LIKE '%' || LOWER($2) || '%')
		  AND ($3 = '' OR cultivation_status = $3)
		ORDER BY created_at DESC
		LIMIT $4 OFFSET $5
	`, userID, search, status, limit, offset)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch fields"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var farmID *int64
		var name, loc, soil, irr, st, prev, own string
		var area, lat, lon float64
		var createdAt any
		if err := rows.Scan(&id, &farmID, &name, &loc, &area, &soil, &irr, &st, &prev, &own, &lat, &lon, &createdAt); err == nil {
			items = append(items, map[string]any{
				"id":                    id,
				"farm_id":               farmID,
				"field_name":            name,
				"location":              loc,
				"land_area_acres":       area,
				"soil_type":             soil,
				"irrigation_source":     irr,
				"cultivation_status":    st,
				"previous_crop_history": prev,
				"ownership_type":        own,
				"latitude":              lat,
				"longitude":             lon,
				"created_at":            createdAt,
			})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"items": items,
		"pagination": gin.H{
			"page":  page,
			"limit": limit,
			"total": total,
		},
	})
}

func (h *AppHandler) CreateField(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req fieldRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.CultivationStatus == "" {
		req.CultivationStatus = "Active"
	}
	if req.OwnershipType == "" {
		req.OwnershipType = "Owned"
	}
	if req.Latitude == 0 && req.Longitude == 0 {
		req.Latitude, req.Longitude = 17.3850, 78.4867
	}

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO agricultural_fields (
			user_id, farm_id, field_name, location, land_area_acres, soil_type,
			irrigation_source, cultivation_status, previous_crop_history, ownership_type, latitude, longitude
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
		RETURNING id
	`, userID, req.FarmID, req.FieldName, req.Location, req.LandAreaAcres, req.SoilType,
		req.IrrigationSource, req.CultivationStatus, req.PreviousCropHistory, req.OwnershipType, req.Latitude, req.Longitude).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Could not save field: " + err.Error()})
		return
	}

	services.RecordAudit(c.Request.Context(), h.DB, &userID, middleware.GetUserEmail(c), middleware.GetUserRole(c),
		"CREATE_FIELD", "agricultural_fields", fmt.Sprintf("%d", id), "Added field "+req.FieldName, c.ClientIP())

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Field created successfully"})
}

func (h *AppHandler) UpdateField(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req fieldRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.CultivationStatus == "" {
		req.CultivationStatus = "Active"
	}
	if req.OwnershipType == "" {
		req.OwnershipType = "Owned"
	}

	tag, err := h.DB.Exec(c.Request.Context(), `
		UPDATE agricultural_fields
		SET field_name=$1, location=$2, land_area_acres=$3, soil_type=$4,
		    irrigation_source=$5, cultivation_status=$6, previous_crop_history=$7,
		    ownership_type=$8, updated_at=NOW()
		WHERE id=$9 AND user_id=$10
	`, req.FieldName, req.Location, req.LandAreaAcres, req.SoilType, req.IrrigationSource,
		req.CultivationStatus, req.PreviousCropHistory, req.OwnershipType, id, userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Field not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Field updated successfully"})
}

func (h *AppHandler) DeleteField(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM agricultural_fields WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete field"})
		return
	}
	if tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Field not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Field deleted successfully"})
}

func (h *AppHandler) ListSoilRecords(c *gin.Context) {
	userID := middleware.GetUserID(c)
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT s.id, s.field_id, f.field_name, s.soil_type, s.ph_level, s.nitrogen_kg_ha,
		       s.phosphorus_kg_ha, s.potassium_kg_ha, s.organic_carbon_pct, s.moisture_pct, s.tested_at::text, s.lab_notes
		FROM soil_records s
		JOIN agricultural_fields f ON f.id = s.field_id
		WHERE s.user_id=$1
		ORDER BY s.tested_at DESC
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to load soil records"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id, fid int64
		var fname, stype, tdate, notes string
		var ph, n, p, k, oc, moist float64
		if err := rows.Scan(&id, &fid, &fname, &stype, &ph, &n, &p, &k, &oc, &moist, &tdate, &notes); err == nil {
			items = append(items, map[string]any{
				"id": id, "field_id": fid, "field_name": fname, "soil_type": stype,
				"ph_level": ph, "nitrogen_kg_ha": n, "phosphorus_kg_ha": p,
				"potassium_kg_ha": k, "organic_carbon_pct": oc, "moisture_pct": moist,
				"tested_at": tdate, "lab_notes": notes,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) CreateSoilRecord(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		FieldID          int64   `json:"field_id" binding:"required"`
		SoilType         string  `json:"soil_type" binding:"required"`
		PHLevel          float64 `json:"ph_level" binding:"required,gte=0,lte=14"`
		NitrogenKgHa     float64 `json:"nitrogen_kg_ha"`
		PhosphorusKgHa   float64 `json:"phosphorus_kg_ha"`
		PotassiumKgHa    float64 `json:"potassium_kg_ha"`
		OrganicCarbonPct float64 `json:"organic_carbon_pct"`
		MoisturePct      float64 `json:"moisture_pct"`
		TestedAt         string  `json:"tested_at"`
		LabNotes         string  `json:"lab_notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.TestedAt == "" {
		req.TestedAt = "CURRENT_DATE"
	}

	var id int64
	var err error
	if req.TestedAt == "CURRENT_DATE" {
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO soil_records (user_id, field_id, soil_type, ph_level, nitrogen_kg_ha, phosphorus_kg_ha, potassium_kg_ha, organic_carbon_pct, moisture_pct, lab_notes)
			SELECT $1, id, $3, $4, $5, $6, $7, $8, $9, $10 FROM agricultural_fields WHERE id=$2 AND user_id=$1
			RETURNING id
		`, userID, req.FieldID, req.SoilType, req.PHLevel, req.NitrogenKgHa, req.PhosphorusKgHa, req.PotassiumKgHa, req.OrganicCarbonPct, req.MoisturePct, req.LabNotes).Scan(&id)
	} else {
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO soil_records (user_id, field_id, soil_type, ph_level, nitrogen_kg_ha, phosphorus_kg_ha, potassium_kg_ha, organic_carbon_pct, moisture_pct, tested_at, lab_notes)
			SELECT $1, id, $3, $4, $5, $6, $7, $8, $9, $10::date, $11 FROM agricultural_fields WHERE id=$2 AND user_id=$1
			RETURNING id
		`, userID, req.FieldID, req.SoilType, req.PHLevel, req.NitrogenKgHa, req.PhosphorusKgHa, req.PotassiumKgHa, req.OrganicCarbonPct, req.MoisturePct, req.TestedAt, req.LabNotes).Scan(&id)
	}
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to record soil sample (verify field ownership)"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Soil record added"})
}
