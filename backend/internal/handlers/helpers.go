package handlers

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AppHandler struct {
	DB          *pgxpool.Pool
	JWTSecret   string
	JWTExpiryHr int
	UploadDir   string
	MaxUploadMB int64
}

func parsePagination(c *gin.Context) (page int, limit int, offset int) {
	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil || page < 1 {
		page = 1
	}
	limit, err = strconv.Atoi(c.DefaultQuery("limit", "20"))
	if err != nil || limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}
	offset = (page - 1) * limit
	return page, limit, offset
}

func parseIDParam(c *gin.Context, name string) (int64, bool) {
	raw := c.Param(name)
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID parameter: " + name})
		return 0, false
	}
	return id, true
}

func cleanSearch(c *gin.Context) string {
	return strings.TrimSpace(c.Query("search"))
}
