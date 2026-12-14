package handlers

import (
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) FinanceOverview(c *gin.Context) {
	userID := middleware.GetUserID(c)
	ctx := c.Request.Context()

	var totalExp, totalRev float64
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(amount),0) FROM expenses WHERE user_id=$1`, userID).Scan(&totalExp)
	_ = h.DB.QueryRow(ctx, `SELECT COALESCE(SUM(total_amount),0) FROM income_records WHERE user_id=$1`, userID).Scan(&totalRev)

	// Expenses list
	expRows, _ := h.DB.Query(ctx, `
		SELECT e.id, e.field_id, COALESCE(f.field_name,''), e.crop_cycle_id, COALESCE(cc.crop_name,''),
		       e.category, e.title, e.amount, e.expense_date::text, e.season, e.payment_method, e.notes
		FROM expenses e
		LEFT JOIN agricultural_fields f ON f.id = e.field_id
		LEFT JOIN crop_cycles cc ON cc.id = e.crop_cycle_id
		WHERE e.user_id=$1
		ORDER BY e.expense_date DESC, e.id DESC
	`, userID)
	var expenses []map[string]any
	if expRows != nil {
		defer expRows.Close()
		for expRows.Next() {
			var id int64
			var fid, ccid *int64
			var fname, cname, cat, title, edate, season, pm, notes string
			var amt float64
			if err := expRows.Scan(&id, &fid, &fname, &ccid, &cname, &cat, &title, &amt, &edate, &season, &pm, &notes); err == nil {
				expenses = append(expenses, map[string]any{
					"id": id, "field_id": fid, "field_name": fname, "crop_cycle_id": ccid,
					"crop_name": cname, "category": cat, "title": title, "amount": amt,
					"expense_date": edate, "season": season, "payment_method": pm, "notes": notes,
				})
			}
		}
	}

	// Income list
	incRows, _ := h.DB.Query(ctx, `
		SELECT id, crop_cycle_id, harvest_id, crop_name, quantity_sold_quintals,
		       price_per_quintal, total_amount, buyer_name, sale_date::text, season, notes
		FROM income_records
		WHERE user_id=$1
		ORDER BY sale_date DESC, id DESC
	`, userID)
	var income []map[string]any
	if incRows != nil {
		defer incRows.Close()
		for incRows.Next() {
			var id int64
			var ccid, hid *int64
			var cname, buyer, sdate, season, notes string
			var qty, ppq, total float64
			if err := incRows.Scan(&id, &ccid, &hid, &cname, &qty, &ppq, &total, &buyer, &sdate, &season, &notes); err == nil {
				income = append(income, map[string]any{
					"id": id, "crop_cycle_id": ccid, "harvest_id": hid, "crop_name": cname,
					"quantity_sold_quintals": qty, "price_per_quintal": ppq, "total_amount": total,
					"buyer_name": buyer, "sale_date": sdate, "season": season, "notes": notes,
				})
			}
		}
	}

	// Harvest list
	harvRows, _ := h.DB.Query(ctx, `
		SELECT h.id, h.crop_cycle_id, h.field_id, COALESCE(f.field_name,''), h.crop_name,
		       h.harvest_date::text, h.quantity_quintals, h.quality_grade, h.storage_location,
		       h.moisture_pct, h.season, h.notes
		FROM harvest_records h
		LEFT JOIN agricultural_fields f ON f.id = h.field_id
		WHERE h.user_id=$1
		ORDER BY h.harvest_date DESC, h.id DESC
	`, userID)
	var harvests []map[string]any
	if harvRows != nil {
		defer harvRows.Close()
		for harvRows.Next() {
			var id int64
			var ccid, fid *int64
			var fname, cname, hdate, grade, store, season, notes string
			var qty, moist float64
			if err := harvRows.Scan(&id, &ccid, &fid, &fname, &cname, &hdate, &qty, &grade, &store, &moist, &season, &notes); err == nil {
				harvests = append(harvests, map[string]any{
					"id": id, "crop_cycle_id": ccid, "field_id": fid, "field_name": fname,
					"crop_name": cname, "harvest_date": hdate, "quantity_quintals": qty,
					"quality_grade": grade, "storage_location": store, "moisture_pct": moist,
					"season": season, "notes": notes,
				})
			}
		}
	}

	// Monthly summary (last 6 months)
	monthlyRows, _ := h.DB.Query(ctx, `
		SELECT m, COALESCE(SUM(rev),0), COALESCE(SUM(exp),0) FROM (
			SELECT TO_CHAR(sale_date, 'YYYY-MM') AS m, total_amount AS rev, 0::numeric AS exp FROM income_records WHERE user_id=$1
			UNION ALL
			SELECT TO_CHAR(expense_date, 'YYYY-MM') AS m, 0::numeric AS rev, amount AS exp FROM expenses WHERE user_id=$1
		) s GROUP BY m ORDER BY m ASC
	`, userID)
	var monthly []map[string]any
	if monthlyRows != nil {
		defer monthlyRows.Close()
		for monthlyRows.Next() {
			var month string
			var rev, exp float64
			if err := monthlyRows.Scan(&month, &rev, &exp); err == nil {
				monthly = append(monthly, map[string]any{
					"month": month, "revenue": rev, "expenses": exp, "net_profit": rev - exp,
				})
			}
		}
	}

	// Seasonal summary
	seasonalRows, _ := h.DB.Query(ctx, `
		SELECT season, COALESCE(SUM(rev),0), COALESCE(SUM(exp),0) FROM (
			SELECT season, total_amount AS rev, 0::numeric AS exp FROM income_records WHERE user_id=$1
			UNION ALL
			SELECT season, 0::numeric AS rev, amount AS exp FROM expenses WHERE user_id=$1
		) s GROUP BY season ORDER BY season ASC
	`, userID)
	var seasonal []map[string]any
	if seasonalRows != nil {
		defer seasonalRows.Close()
		for seasonalRows.Next() {
			var season string
			var rev, exp float64
			if err := seasonalRows.Scan(&season, &rev, &exp); err == nil {
				seasonal = append(seasonal, map[string]any{
					"season": season, "revenue": rev, "expenses": exp, "net_profit": rev - exp,
				})
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"summary": gin.H{
			"total_expenses": totalExp,
			"total_revenue":  totalRev,
			"net_profit":     totalRev - totalExp,
		},
		"expenses": expenses,
		"income":   income,
		"harvests": harvests,
		"monthly":  monthly,
		"seasonal": seasonal,
	})
}

func (h *AppHandler) CreateExpense(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		FieldID       *int64  `json:"field_id"`
		CropCycleID   *int64  `json:"crop_cycle_id"`
		Category      string  `json:"category" binding:"required"`
		Title         string  `json:"title" binding:"required"`
		Amount        float64 `json:"amount" binding:"required,gt=0"`
		ExpenseDate   string  `json:"expense_date" binding:"required"`
		Season        string  `json:"season"`
		PaymentMethod string  `json:"payment_method"`
		Notes         string  `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Season == "" {
		req.Season = "Kharif"
	}
	if req.PaymentMethod == "" {
		req.PaymentMethod = "Cash"
	}

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO expenses (user_id, field_id, crop_cycle_id, category, title, amount, expense_date, season, payment_method, notes)
		VALUES ($1,$2,$3,$4,$5,$6,$7::date,$8,$9,$10) RETURNING id
	`, userID, req.FieldID, req.CropCycleID, req.Category, req.Title, req.Amount, req.ExpenseDate, req.Season, req.PaymentMethod, req.Notes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Expense recorded"})
}

func (h *AppHandler) DeleteExpense(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM expenses WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Expense not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Expense deleted"})
}

func (h *AppHandler) CreateIncome(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		CropCycleID          *int64  `json:"crop_cycle_id"`
		HarvestID            *int64  `json:"harvest_id"`
		CropName             string  `json:"crop_name" binding:"required"`
		QuantitySoldQuintals float64 `json:"quantity_sold_quintals" binding:"required,gt=0"`
		PricePerQuintal      float64 `json:"price_per_quintal" binding:"required,gt=0"`
		BuyerName            string  `json:"buyer_name"`
		SaleDate             string  `json:"sale_date" binding:"required"`
		Season               string  `json:"season"`
		Notes                string  `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.BuyerName == "" {
		req.BuyerName = "Local Mandi"
	}
	if req.Season == "" {
		req.Season = "Kharif"
	}
	totalAmount := req.QuantitySoldQuintals * req.PricePerQuintal

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO income_records (user_id, crop_cycle_id, harvest_id, crop_name, quantity_sold_quintals, price_per_quintal, total_amount, buyer_name, sale_date, season, notes)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10,$11) RETURNING id
	`, userID, req.CropCycleID, req.HarvestID, req.CropName, req.QuantitySoldQuintals, req.PricePerQuintal, totalAmount, req.BuyerName, req.SaleDate, req.Season, req.Notes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "total_amount": totalAmount, "message": "Income recorded"})
}

func (h *AppHandler) DeleteIncome(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM income_records WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Income record not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Income record deleted"})
}

func (h *AppHandler) CreateHarvest(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		CropCycleID      *int64  `json:"crop_cycle_id"`
		FieldID          *int64  `json:"field_id"`
		CropName         string  `json:"crop_name" binding:"required"`
		HarvestDate      string  `json:"harvest_date" binding:"required"`
		QuantityQuintals float64 `json:"quantity_quintals" binding:"required,gt=0"`
		QualityGrade     string  `json:"quality_grade"`
		StorageLocation  string  `json:"storage_location"`
		MoisturePct      float64 `json:"moisture_pct"`
		Season           string  `json:"season"`
		Notes            string  `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.QualityGrade == "" {
		req.QualityGrade = "Grade A"
	}
	if req.StorageLocation == "" {
		req.StorageLocation = "On-Farm Storage"
	}
	if req.Season == "" {
		req.Season = "Kharif"
	}

	var id int64
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO harvest_records (user_id, crop_cycle_id, field_id, crop_name, harvest_date, quantity_quintals, quality_grade, storage_location, moisture_pct, season, notes)
		VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8,$9,$10,$11) RETURNING id
	`, userID, req.CropCycleID, req.FieldID, req.CropName, req.HarvestDate, req.QuantityQuintals, req.QualityGrade, req.StorageLocation, req.MoisturePct, req.Season, req.Notes).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Harvest record added"})
}
