package handlers

import (
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) ListSchemes(c *gin.Context) {
	status := c.DefaultQuery("status", "Active")
	search := cleanSearch(c)
	rows, err := h.DB.Query(c.Request.Context(), `
		SELECT id, scheme_name, category, description, eligibility_criteria,
		       required_documents, application_process, official_website,
		       last_verified_date::text, status, updated_at
		FROM government_schemes
		WHERE ($1 = 'all' OR status = $1)
		  AND ($2 = '' OR LOWER(scheme_name) LIKE '%' || LOWER($2) || '%' OR LOWER(category) LIKE '%' || LOWER($2) || '%')
		ORDER BY id DESC
	`, status, search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch government schemes"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var name, cat, descr, elig, docs, proc, web, verDate, st string
		var updatedAt any
		if err := rows.Scan(&id, &name, &cat, &descr, &elig, &docs, &proc, &web, &verDate, &st, &updatedAt); err == nil {
			items = append(items, map[string]any{
				"id": id, "scheme_name": name, "category": cat, "description": descr,
				"eligibility_criteria": elig, "required_documents": docs,
				"application_process": proc, "official_website": web,
				"last_verified_date": verDate, "status": st, "updated_at": updatedAt,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"items": items})
}

func (h *AppHandler) CreateScheme(c *gin.Context) {
	adminID := middleware.GetUserID(c)
	var req struct {
		SchemeName          string `json:"scheme_name" binding:"required"`
		Category            string `json:"category" binding:"required"`
		Description         string `json:"description" binding:"required"`
		EligibilityCriteria string `json:"eligibility_criteria" binding:"required"`
		RequiredDocuments   string `json:"required_documents" binding:"required"`
		ApplicationProcess  string `json:"application_process" binding:"required"`
		OfficialWebsite     string `json:"official_website" binding:"required"`
		LastVerifiedDate    string `json:"last_verified_date"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var id int64
	var err error
	if req.LastVerifiedDate == "" {
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO government_schemes (scheme_name, category, description, eligibility_criteria, required_documents, application_process, official_website, created_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id
		`, req.SchemeName, req.Category, req.Description, req.EligibilityCriteria, req.RequiredDocuments, req.ApplicationProcess, req.OfficialWebsite, adminID).Scan(&id)
	} else {
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO government_schemes (scheme_name, category, description, eligibility_criteria, required_documents, application_process, official_website, last_verified_date, created_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9) RETURNING id
		`, req.SchemeName, req.Category, req.Description, req.EligibilityCriteria, req.RequiredDocuments, req.ApplicationProcess, req.OfficialWebsite, req.LastVerifiedDate, adminID).Scan(&id)
	}
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Government scheme published"})
}

func (h *AppHandler) UpdateScheme(c *gin.Context) {
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req struct {
		SchemeName          string `json:"scheme_name" binding:"required"`
		Category            string `json:"category" binding:"required"`
		Description         string `json:"description" binding:"required"`
		EligibilityCriteria string `json:"eligibility_criteria" binding:"required"`
		RequiredDocuments   string `json:"required_documents" binding:"required"`
		ApplicationProcess  string `json:"application_process" binding:"required"`
		OfficialWebsite     string `json:"official_website" binding:"required"`
		Status              string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Status == "" {
		req.Status = "Active"
	}

	tag, err := h.DB.Exec(c.Request.Context(), `
		UPDATE government_schemes
		SET scheme_name=$1, category=$2, description=$3, eligibility_criteria=$4,
		    required_documents=$5, application_process=$6, official_website=$7,
		    status=$8, last_verified_date=CURRENT_DATE, updated_at=NOW()
		WHERE id=$9
	`, req.SchemeName, req.Category, req.Description, req.EligibilityCriteria, req.RequiredDocuments, req.ApplicationProcess, req.OfficialWebsite, req.Status, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Scheme not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Scheme updated"})
}

func (h *AppHandler) ArchiveScheme(c *gin.Context) {
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `UPDATE government_schemes SET status='Archived', updated_at=NOW() WHERE id=$1`, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Scheme not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Scheme archived"})
}

func (h *AppHandler) DeleteScheme(c *gin.Context) {
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM government_schemes WHERE id=$1`, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Scheme not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Scheme deleted"})
}
