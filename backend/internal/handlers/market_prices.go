package handlers

import (
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) ListMarketPrices(c *gin.Context) {
	search := cleanSearch(c)
	crop := c.Query("crop")
	ctx := c.Request.Context()

	rows, err := h.DB.Query(ctx, `
		SELECT id, crop_name, variety, market_location, state, min_price_per_quintal,
		       max_price_per_quintal, modal_price_per_quintal, price_date::text, source_label, updated_at
		FROM market_prices
		WHERE ($1 = '' OR LOWER(crop_name) LIKE '%' || LOWER($1) || '%' OR LOWER(market_location) LIKE '%' || LOWER($1) || '%')
		  AND ($2 = '' OR LOWER(crop_name) = LOWER($2))
		ORDER BY price_date DESC, crop_name ASC
	`, search, crop)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch market prices"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	for rows.Next() {
		var id int64
		var cname, variety, loc, state, pdate, src string
		var minP, maxP, modP float64
		var updatedAt any
		if err := rows.Scan(&id, &cname, &variety, &loc, &state, &minP, &maxP, &modP, &pdate, &src, &updatedAt); err == nil {
			items = append(items, map[string]any{
				"id": id, "crop_name": cname, "variety": variety, "market_location": loc,
				"state": state, "min_price_per_quintal": minP, "max_price_per_quintal": maxP,
				"modal_price_per_quintal": modP, "price_date": pdate, "source_label": src, "updated_at": updatedAt,
			})
		}
	}

	// Historical trend aggregation
	trendRows, _ := h.DB.Query(ctx, `
		SELECT crop_name, price_date::text, ROUND(AVG(modal_price_per_quintal)::numeric, 2)
		FROM market_prices
		GROUP BY crop_name, price_date
		ORDER BY price_date ASC
	`)
	var trends []map[string]any
	if trendRows != nil {
		defer trendRows.Close()
		for trendRows.Next() {
			var cname, pdate string
			var avgP float64
			if err := trendRows.Scan(&cname, &pdate, &avgP); err == nil {
				trends = append(trends, map[string]any{"crop_name": cname, "price_date": pdate, "modal_price": avgP})
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"items":  items,
		"trends": trends,
		"notice": "Market price records display their recorded data source; sample/admin-entered benchmarks should be cross-checked with your local APMC mandi.",
	})
}

func (h *AppHandler) CreateMarketPrice(c *gin.Context) {
	adminID := middleware.GetUserID(c)
	var req struct {
		CropName           string  `json:"crop_name" binding:"required"`
		Variety            string  `json:"variety"`
		MarketLocation     string  `json:"market_location" binding:"required"`
		State              string  `json:"state"`
		MinPricePerQuintal float64 `json:"min_price_per_quintal" binding:"gte=0"`
		MaxPricePerQuintal float64 `json:"max_price_per_quintal" binding:"gte=0"`
		ModalPricePerQuint float64 `json:"modal_price_per_quintal" binding:"gte=0"`
		PriceDate          string  `json:"price_date"`
		SourceLabel        string  `json:"source_label"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.MaxPricePerQuintal < req.MinPricePerQuintal {
		c.JSON(http.StatusBadRequest, gin.H{"error": "max_price_per_quintal must be >= min_price_per_quintal"})
		return
	}
	if req.Variety == "" {
		req.Variety = "Standard"
	}
	if req.State == "" {
		req.State = "Telangana"
	}
	if req.SourceLabel == "" {
		req.SourceLabel = "Admin Manual Entry"
	}

	var id int64
	var err error
	if req.PriceDate == "" {
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO market_prices (crop_name, variety, market_location, state, min_price_per_quintal, max_price_per_quintal, modal_price_per_quintal, source_label, updated_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id
		`, req.CropName, req.Variety, req.MarketLocation, req.State, req.MinPricePerQuintal, req.MaxPricePerQuintal, req.ModalPricePerQuint, req.SourceLabel, adminID).Scan(&id)
	} else {
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO market_prices (crop_name, variety, market_location, state, min_price_per_quintal, max_price_per_quintal, modal_price_per_quintal, price_date, source_label, updated_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8::date,$9,$10) RETURNING id
		`, req.CropName, req.Variety, req.MarketLocation, req.State, req.MinPricePerQuintal, req.MaxPricePerQuintal, req.ModalPricePerQuint, req.PriceDate, req.SourceLabel, adminID).Scan(&id)
	}
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Market price record added"})
}

func (h *AppHandler) UpdateMarketPrice(c *gin.Context) {
	adminID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	var req struct {
		CropName           string  `json:"crop_name" binding:"required"`
		Variety            string  `json:"variety"`
		MarketLocation     string  `json:"market_location" binding:"required"`
		State              string  `json:"state"`
		MinPricePerQuintal float64 `json:"min_price_per_quintal" binding:"gte=0"`
		MaxPricePerQuintal float64 `json:"max_price_per_quintal" binding:"gte=0"`
		ModalPricePerQuint float64 `json:"modal_price_per_quintal" binding:"gte=0"`
		SourceLabel        string  `json:"source_label"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `
		UPDATE market_prices
		SET crop_name=$1, variety=$2, market_location=$3, state=$4,
		    min_price_per_quintal=$5, max_price_per_quintal=$6, modal_price_per_quintal=$7,
		    source_label=$8, updated_by=$9, updated_at=NOW()
		WHERE id=$10
	`, req.CropName, req.Variety, req.MarketLocation, req.State, req.MinPricePerQuintal, req.MaxPricePerQuintal, req.ModalPricePerQuint, req.SourceLabel, adminID, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Market price record not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Market price updated"})
}

func (h *AppHandler) DeleteMarketPrice(c *gin.Context) {
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM market_prices WHERE id=$1`, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Market price record not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Market price record deleted"})
}
