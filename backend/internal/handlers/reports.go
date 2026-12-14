package handlers

import (
	"bytes"
	"encoding/csv"
	"fmt"
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) GenerateReport(c *gin.Context) {
	reportType := c.Param("type")
	format := c.DefaultQuery("format", "json")
	userID := middleware.GetUserID(c)
	role := middleware.GetUserRole(c)
	scopeAll := role == "admin" && c.Query("scope") != "self"
	ctx := c.Request.Context()

	var columns []string
	var rowsData [][]string
	var title string

	switch reportType {
	case "crop_production":
		title = "Crop Production Report"
		columns = []string{"ID", "Crop", "Category", "Season", "Field", "Area (Acres)", "Sowing Date", "Expected Harvest", "Stage", "Status", "Expected Yield (Q)", "Actual Yield (Q)"}
		q := `SELECT cc.id, cc.crop_name, cc.crop_category, cc.season, f.field_name, cc.cultivated_area_acres, cc.sowing_date::text, cc.expected_harvest_date::text, cc.growth_stage, cc.cultivation_status, cc.expected_yield_quintals, cc.actual_yield_quintals FROM crop_cycles cc JOIN agricultural_fields f ON f.id=cc.field_id`
		var args []any
		if !scopeAll {
			q += ` WHERE cc.user_id=$1`
			args = append(args, userID)
		}
		q += ` ORDER BY cc.sowing_date DESC`
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var id int64
				var crop, cat, season, field, sow, expD, stage, st string
				var area, ey, ay float64
				if err := r.Scan(&id, &crop, &cat, &season, &field, &area, &sow, &expD, &stage, &st, &ey, &ay); err == nil {
					rowsData = append(rowsData, []string{fmt.Sprintf("%d", id), crop, cat, season, field, fmt.Sprintf("%.2f", area), sow, expD, stage, st, fmt.Sprintf("%.2f", ey), fmt.Sprintf("%.2f", ay)})
				}
			}
		}

	case "expenses":
		title = "Agricultural Expense Report"
		columns = []string{"ID", "Date", "Title", "Category", "Season", "Payment Method", "Amount (INR)"}
		q := `SELECT id, expense_date::text, title, category, season, payment_method, amount FROM expenses`
		var args []any
		if !scopeAll {
			q += ` WHERE user_id=$1`
			args = append(args, userID)
		}
		q += ` ORDER BY expense_date DESC`
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var id int64
				var dt, t, cat, sea, pm string
				var amt float64
				if err := r.Scan(&id, &dt, &t, &cat, &sea, &pm, &amt); err == nil {
					rowsData = append(rowsData, []string{fmt.Sprintf("%d", id), dt, t, cat, sea, pm, fmt.Sprintf("%.2f", amt)})
				}
			}
		}

	case "revenue":
		title = "Agricultural Revenue Report"
		columns = []string{"ID", "Sale Date", "Crop", "Quantity (Q)", "Price/Quintal (INR)", "Total Revenue (INR)", "Buyer", "Season"}
		q := `SELECT id, sale_date::text, crop_name, quantity_sold_quintals, price_per_quintal, total_amount, buyer_name, season FROM income_records`
		var args []any
		if !scopeAll {
			q += ` WHERE user_id=$1`
			args = append(args, userID)
		}
		q += ` ORDER BY sale_date DESC`
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var id int64
				var dt, crop, buyer, sea string
				var qty, ppq, tot float64
				if err := r.Scan(&id, &dt, &crop, &qty, &ppq, &tot, &buyer, &sea); err == nil {
					rowsData = append(rowsData, []string{fmt.Sprintf("%d", id), dt, crop, fmt.Sprintf("%.2f", qty), fmt.Sprintf("%.2f", ppq), fmt.Sprintf("%.2f", tot), buyer, sea})
				}
			}
		}

	case "profit_loss":
		title = "Profit & Loss Report"
		columns = []string{"Season", "Total Revenue (INR)", "Total Expenses (INR)", "Net Profit (INR)"}
		q := `
			SELECT season, COALESCE(SUM(rev),0), COALESCE(SUM(exp),0) FROM (
				SELECT season, total_amount AS rev, 0::numeric AS exp FROM income_records ` + whereUser(scopeAll) + `
				UNION ALL
				SELECT season, 0::numeric AS rev, amount AS exp FROM expenses ` + whereUser(scopeAll) + `
			) t GROUP BY season ORDER BY season`
		var args []any
		if !scopeAll {
			args = append(args, userID)
		}
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var sea string
				var rev, exp float64
				if err := r.Scan(&sea, &rev, &exp); err == nil {
					rowsData = append(rowsData, []string{sea, fmt.Sprintf("%.2f", rev), fmt.Sprintf("%.2f", exp), fmt.Sprintf("%.2f", rev-exp)})
				}
			}
		}

	case "land_utilization":
		title = "Land Utilization Report"
		columns = []string{"ID", "Field Name", "Location", "Area (Acres)", "Soil Type", "Irrigation Source", "Status", "Ownership"}
		q := `SELECT id, field_name, location, land_area_acres, soil_type, irrigation_source, cultivation_status, ownership_type FROM agricultural_fields`
		var args []any
		if !scopeAll {
			q += ` WHERE user_id=$1`
			args = append(args, userID)
		}
		q += ` ORDER BY id DESC`
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var id int64
				var fn, loc, soil, irr, st, own string
				var area float64
				if err := r.Scan(&id, &fn, &loc, &area, &soil, &irr, &st, &own); err == nil {
					rowsData = append(rowsData, []string{fmt.Sprintf("%d", id), fn, loc, fmt.Sprintf("%.2f", area), soil, irr, st, own})
				}
			}
		}

	case "irrigation":
		title = "Irrigation & Water Usage Report"
		columns = []string{"Log ID", "Field", "Method", "Duration (Min)", "Water Used (Liters)", "Date"}
		q := `SELECT l.id, f.field_name, l.irrigation_method, l.duration_minutes, l.water_used_liters, l.irrigated_at::date::text FROM irrigation_logs l JOIN agricultural_fields f ON f.id=l.field_id`
		var args []any
		if !scopeAll {
			q += ` WHERE l.user_id=$1`
			args = append(args, userID)
		}
		q += ` ORDER BY l.irrigated_at DESC`
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var id int64
				var fn, m, dt string
				var dur int
				var lit float64
				if err := r.Scan(&id, &fn, &m, &dur, &lit, &dt); err == nil {
					rowsData = append(rowsData, []string{fmt.Sprintf("%d", id), fn, m, fmt.Sprintf("%d", dur), fmt.Sprintf("%.1f", lit), dt})
				}
			}
		}

	case "harvest":
		title = "Harvest Report"
		columns = []string{"ID", "Crop", "Harvest Date", "Quantity (Q)", "Grade", "Storage", "Moisture (%)", "Season"}
		q := `SELECT id, crop_name, harvest_date::text, quantity_quintals, quality_grade, storage_location, moisture_pct, season FROM harvest_records`
		var args []any
		if !scopeAll {
			q += ` WHERE user_id=$1`
			args = append(args, userID)
		}
		q += ` ORDER BY harvest_date DESC`
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var id int64
				var crop, dt, gr, st, sea string
				var qty, m float64
				if err := r.Scan(&id, &crop, &dt, &qty, &gr, &st, &m, &sea); err == nil {
					rowsData = append(rowsData, []string{fmt.Sprintf("%d", id), crop, dt, fmt.Sprintf("%.2f", qty), gr, st, fmt.Sprintf("%.1f", m), sea})
				}
			}
		}

	case "seasonal_performance":
		title = "Seasonal Performance Report"
		columns = []string{"Season", "Crop Cycles", "Cultivated Area (Acres)", "Harvested (Q)", "Total Expenses (INR)", "Total Revenue (INR)"}
		q := `
			WITH seasons AS (
				SELECT DISTINCT season FROM crop_cycles ` + whereUser(scopeAll) + `
				UNION SELECT DISTINCT season FROM expenses ` + whereUser(scopeAll) + `
				UNION SELECT DISTINCT season FROM income_records ` + whereUser(scopeAll) + `
			)
			SELECT s.season,
			       COALESCE((SELECT COUNT(*) FROM crop_cycles c WHERE c.season=s.season` + andUser("c", scopeAll) + `),0),
			       COALESCE((SELECT SUM(cultivated_area_acres) FROM crop_cycles c WHERE c.season=s.season` + andUser("c", scopeAll) + `),0),
			       COALESCE((SELECT SUM(quantity_quintals) FROM harvest_records h WHERE h.season=s.season` + andUser("h", scopeAll) + `),0),
			       COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.season=s.season` + andUser("e", scopeAll) + `),0),
			       COALESCE((SELECT SUM(total_amount) FROM income_records i WHERE i.season=s.season` + andUser("i", scopeAll) + `),0)
			FROM seasons s ORDER BY s.season
		`
		var args []any
		if !scopeAll {
			args = append(args, userID)
		}
		r, err := h.DB.Query(ctx, q, args...)
		if err == nil {
			defer r.Close()
			for r.Next() {
				var sea string
				var cnt int
				var area, harv, exp, rev float64
				if err := r.Scan(&sea, &cnt, &area, &harv, &exp, &rev); err == nil {
					rowsData = append(rowsData, []string{sea, fmt.Sprintf("%d", cnt), fmt.Sprintf("%.2f", area), fmt.Sprintf("%.2f", harv), fmt.Sprintf("%.2f", exp), fmt.Sprintf("%.2f", rev)})
				}
			}
		}

	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Unsupported report type: " + reportType})
		return
	}

	if format == "csv" {
		var buf bytes.Buffer
		w := csv.NewWriter(&buf)
		_ = w.Write(columns)
		for _, row := range rowsData {
			_ = w.Write(row)
		}
		w.Flush()
		c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=agrismart_%s_report.csv", reportType))
		c.Data(http.StatusOK, "text/csv; charset=utf-8", buf.Bytes())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"report_type": reportType,
		"title":       title,
		"columns":     columns,
		"rows":        rowsData,
		"row_count":   len(rowsData),
	})
}

func whereUser(scopeAll bool) string {
	if scopeAll {
		return ""
	}
	return "WHERE user_id=$1"
}

func andUser(alias string, scopeAll bool) string {
	if scopeAll {
		return ""
	}
	return " AND " + alias + ".user_id=$1"
}
