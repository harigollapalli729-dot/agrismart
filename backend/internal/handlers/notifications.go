package handlers

import (
	"net/http"

	"agrismart/backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

func (h *AppHandler) ListNotifications(c *gin.Context) {
	userID := middleware.GetUserID(c)
	ctx := c.Request.Context()

	rows, err := h.DB.Query(ctx, `
		SELECT id, type, title, message, link, is_read, created_at
		FROM notifications
		WHERE user_id=$1
		ORDER BY created_at DESC LIMIT 50
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch notifications"})
		return
	}
	defer rows.Close()

	var items []map[string]any
	unread := 0
	for rows.Next() {
		var id int64
		var t, title, msg, link string
		var read bool
		var ts any
		if err := rows.Scan(&id, &t, &title, &msg, &link, &read, &ts); err == nil {
			if !read {
				unread++
			}
			items = append(items, map[string]any{
				"id": id, "type": t, "title": title, "message": msg, "link": link, "is_read": read, "created_at": ts,
			})
		}
	}

	annRows, _ := h.DB.Query(ctx, `
		SELECT id, title, content, category, priority, target_role, created_at
		FROM announcements
		WHERE is_published=TRUE AND (expires_at IS NULL OR expires_at > NOW())
		ORDER BY created_at DESC LIMIT 20
	`)
	var announcements []map[string]any
	if annRows != nil {
		defer annRows.Close()
		for annRows.Next() {
			var id int64
			var title, content, cat, prio, target string
			var ts any
			if err := annRows.Scan(&id, &title, &content, &cat, &prio, &target, &ts); err == nil {
				announcements = append(announcements, map[string]any{
					"id": id, "title": title, "content": content, "category": cat, "priority": prio, "target_role": target, "created_at": ts,
				})
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"unread_count":  unread,
		"notifications": items,
		"announcements": announcements,
	})
}

func (h *AppHandler) MarkNotificationRead(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	_, _ = h.DB.Exec(c.Request.Context(), `UPDATE notifications SET is_read=TRUE WHERE id=$1 AND user_id=$2`, id, userID)
	c.JSON(http.StatusOK, gin.H{"message": "Notification marked as read"})
}

func (h *AppHandler) MarkAllNotificationsRead(c *gin.Context) {
	userID := middleware.GetUserID(c)
	_, _ = h.DB.Exec(c.Request.Context(), `UPDATE notifications SET is_read=TRUE WHERE user_id=$1`, userID)
	c.JSON(http.StatusOK, gin.H{"message": "All notifications marked as read"})
}

func (h *AppHandler) CreateAnnouncement(c *gin.Context) {
	adminID := middleware.GetUserID(c)
	var req struct {
		Title      string `json:"title" binding:"required"`
		Content    string `json:"content" binding:"required"`
		Category   string `json:"category"`
		Priority   string `json:"priority"`
		TargetRole string `json:"target_role"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Category == "" {
		req.Category = "General"
	}
	if req.Priority == "" {
		req.Priority = "Normal"
	}
	if req.TargetRole == "" {
		req.TargetRole = "all"
	}

	ctx := c.Request.Context()
	var id int64
	err := h.DB.QueryRow(ctx, `
		INSERT INTO announcements (title, content, category, priority, target_role, published_by, expires_at)
		VALUES ($1,$2,$3,$4,$5,$6, NOW() + INTERVAL '30 days') RETURNING id
	`, req.Title, req.Content, req.Category, req.Priority, req.TargetRole, adminID).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Fan out in-app notifications to matching active users
	_, _ = h.DB.Exec(ctx, `
		INSERT INTO notifications (user_id, type, title, message, link)
		SELECT u.id, 'announcement', $1, $2, '/farmer/notifications'
		FROM users u JOIN roles r ON r.id=u.role_id
		WHERE u.is_active=TRUE AND ($3 = 'all' OR r.name = $3)
	`, req.Title, req.Content, req.TargetRole)

	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Announcement published and notifications dispatched"})
}

func (h *AppHandler) DeleteAnnouncement(c *gin.Context) {
	id, ok := parseIDParam(c, "id")
	if !ok {
		return
	}
	tag, err := h.DB.Exec(c.Request.Context(), `DELETE FROM announcements WHERE id=$1`, id)
	if err != nil || tag.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Announcement not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Announcement deleted"})
}
