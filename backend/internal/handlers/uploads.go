package handlers

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) UploadFile(c *gin.Context) {
	userID := middleware.GetUserID(c)
	entityType := c.DefaultPostForm("entity_type", "general")

	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File is required under form field 'file'"})
		return
	}

	maxBytes := h.MaxUploadMB * 1024 * 1024
	if file.Size > maxBytes {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("File exceeds maximum %d MB limit", h.MaxUploadMB)})
		return
	}

	ext := strings.ToLower(filepath.Ext(file.Filename))
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif":
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Only image files (.jpg, .jpeg, .png, .webp, .gif) are allowed"})
		return
	}

	if err := os.MkdirAll(h.UploadDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Upload directory unavailable"})
		return
	}

	storedName := fmt.Sprintf("%d_%d%s", userID, time.Now().UnixNano(), ext)
	dst := filepath.Join(h.UploadDir, storedName)
	if err := c.SaveUploadedFile(file, dst); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to store file"})
		return
	}

	relURL := "/uploads/" + storedName
	mimeType := file.Header.Get("Content-Type")
	if mimeType == "" {
		mimeType = "image/" + strings.TrimPrefix(ext, ".")
	}

	var fileID int64
	_ = h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO uploaded_files (user_id, original_name, stored_name, mime_type, size_bytes, relative_path, entity_type)
		VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id
	`, userID, file.Filename, storedName, mimeType, file.Size, relURL, entityType).Scan(&fileID)

	c.JSON(http.StatusCreated, gin.H{
		"id":            fileID,
		"url":           relURL,
		"original_name": file.Filename,
		"size_bytes":    file.Size,
	})
}
