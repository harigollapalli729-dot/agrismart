package services

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"
)

func RecordAudit(ctx context.Context, pool *pgxpool.Pool, userID *int64, email, role, action, entityType, entityID, details, ip string) {
	_, _ = pool.Exec(ctx, `
		INSERT INTO audit_logs (user_id, user_email, user_role, action, entity_type, entity_id, details, ip_address)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, userID, email, role, action, entityType, entityID, details, ip)
}

func CreateNotification(ctx context.Context, pool *pgxpool.Pool, userID int64, notifType, title, message, link string) {
	_, _ = pool.Exec(ctx, `
		INSERT INTO notifications (user_id, type, title, message, link)
		VALUES ($1, $2, $3, $4, $5)
	`, userID, notifType, title, message, link)
}
