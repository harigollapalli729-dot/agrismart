package handlers

import (
	"net/http"
	"strings"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

type diseaseLibraryEntry struct {
	ID              string `json:"id"`
	Crop            string `json:"crop"`
	ConditionName   string `json:"condition_name"`
	Category        string `json:"category"`
	TypicalSymptoms string `json:"typical_symptoms"`
	PreventiveGuide string `json:"preventive_guidance"`
	ConsultExpert   bool   `json:"consult_expert"`
}

var diseaseLibrary = []diseaseLibraryEntry{
	{ID: "paddy-blast", Crop: "Paddy", ConditionName: "Rice Blast (Magnaporthe oryzae)", Category: "Fungal", TypicalSymptoms: "Spindle-shaped grey-centered lesions with brown margins on leaves and neck nodes.", PreventiveGuide: "Avoid excess nitrogen, maintain proper water levels, use resistant varieties, and consult local KVK agronomist for targeted fungicide.", ConsultExpert: true},
	{ID: "paddy-zinc", Crop: "Paddy", ConditionName: "Zinc / Nitrogen Deficiency", Category: "Nutrient", TypicalSymptoms: "Rusty brown spots or uniform yellowing starting on older or border leaf tips.", PreventiveGuide: "Apply foliar zinc sulphate (0.5%) and verify soil test card recommendations.", ConsultExpert: false},
	{ID: "cotton-whitefly", Crop: "Cotton", ConditionName: "Sucking Pest Stress (Whitefly / Jassids)", Category: "Insect Pest", TypicalSymptoms: "Leaf curling, sticky honeydew, yellowing margins, visible tiny white insects under leaves.", PreventiveGuide: "Deploy yellow sticky traps, apply neem oil (1500 ppm) early, and consult an agricultural officer if population crosses ETL.", ConsultExpert: true},
	{ID: "tomato-blight", Crop: "Tomato", ConditionName: "Early / Late Blight", Category: "Fungal", TypicalSymptoms: "Concentric dark brown rings on lower leaves or water-soaked patches during high humidity.", PreventiveGuide: "Improve canopy airflow, use drip irrigation instead of overhead watering, remove infected foliage, and seek agronomist advice.", ConsultExpert: true},
	{ID: "chilli-thrips", Crop: "Chilli", ConditionName: "Chilli Leaf Curl (Thrips & Mites)", Category: "Pest / Viral Vector", TypicalSymptoms: "Upward or downward leaf curling, elongated petioles, stunted shoots.", PreventiveGuide: "Install blue sticky traps, maintain field sanitation, and consult horticulture extension officer.", ConsultExpert: true},
	{ID: "groundnut-tikka", Crop: "Groundnut", ConditionName: "Tikka Leaf Spot", Category: "Fungal", TypicalSymptoms: "Circular dark brown to black spots surrounded by yellow halos on leaflets.", PreventiveGuide: "Practice crop rotation, remove volunteer plants, and consult local agricultural officer for spray timing.", ConsultExpert: true},
}

func (h *AppHandler) ListHealthRecords(c *gin.Context) {
	userID := middleware.GetUserID(c)
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT id, crop_cycle_id, crop_name, health_status, observed_symptoms, affected_part,
		       severity, image_url, matched_condition, preventive_guidance,
		       expert_consultation_recommended, recorded_date::text, notes
		FROM crop_health_records
		WHERE user_id=$1
		ORDER BY recorded_date DESC, id DESC
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch crop health records"})
		return
	}
	defer rows.Close()

	var records []map[string]any
	for rows.Next() {
		var id int64
		var ccID *int64
		var cname, status, sym, part, sev, img, cond, guide, rdate, notes string
		var consult bool
		if err := rows.Scan(&id, &ccID, &cname, &status, &sym, &part, &sev, &img, &cond, &guide, &consult, &rdate, &notes); err == nil {
			records = append(records, map[string]any{
				"id": id, "crop_cycle_id": ccID, "crop_name": cname, "health_status": status,
				"observed_symptoms": sym, "affected_part": part, "severity": sev, "image_url": img,
				"matched_condition": cond, "preventive_guidance": guide,
				"expert_consultation_recommended": consult, "recorded_date": rdate, "notes": notes,
			})
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"records":         records,
		"disease_library": diseaseLibrary,
		"disclaimer":      "Symptom matching uses the curated agronomic reference library only. No automated AI image diagnosis is performed; please consult an agricultural officer for confirmed pathology.",
	})
}

func (h *AppHandler) CreateHealthRecord(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		CropCycleID      *int64 `json:"crop_cycle_id"`
		CropName         string `json:"crop_name" binding:"required"`
		HealthStatus     string `json:"health_status"`
		ObservedSymptoms string `json:"observed_symptoms" binding:"required"`
		AffectedPart     string `json:"affected_part"`
		Severity         string `json:"severity"`
		ImageURL         string `json:"image_url"`
		Notes            string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.HealthStatus == "" {
		req.HealthStatus = "Monitoring"
	}
	if req.AffectedPart == "" {
		req.AffectedPart = "Leaves"
	}
	if req.Severity == "" {
		req.Severity = "Medium"
	}

	matched := "General Field Observation (No automated AI diagnosis)"
	guidance := "Isolate affected plants, document progression with clear daylight photos, avoid unverified chemical sprays, and consult your Mandal Agriculture Officer."
	consult := req.Severity == "High" || req.Severity == "Critical"

	symLower := strings.ToLower(req.ObservedSymptoms)
	cropLower := strings.ToLower(req.CropName)
	for _, entry := range diseaseLibrary {
		if strings.ToLower(entry.Crop) == cropLower &&
			(strings.Contains(symLower, "spot") || strings.Contains(symLower, "curl") || strings.Contains(symLower, "yellow") || strings.Contains(symLower, "whitefly") || strings.Contains(symLower, "lesion")) {
			matched = entry.ConditionName + " (Reference Library Match)"
			guidance = entry.PreventiveGuide
			consult = entry.ConsultExpert || consult
			break
		}
	}

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO crop_health_records (
			user_id, crop_cycle_id, crop_name, health_status, observed_symptoms,
			affected_part, severity, image_url, matched_condition, preventive_guidance,
			expert_consultation_recommended, notes
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
		RETURNING id
	`, userID, req.CropCycleID, req.CropName, req.HealthStatus, req.ObservedSymptoms,
		req.AffectedPart, req.Severity, req.ImageURL, matched, guidance, consult, req.Notes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":                              id,
		"matched_condition":               matched,
		"preventive_guidance":             guidance,
		"expert_consultation_recommended": consult,
		"message":                         "Crop health observation recorded",
	})
}

func (h *AppHandler) DeleteHealthRecord(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM crop_health_records WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Health record not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Health record deleted"})
}
