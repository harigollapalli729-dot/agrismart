package main

import (
	"context"
	"log"
	"time"

	"agrismart/backend/internal/config"
	"agrismart/backend/internal/database"
)

func main() {
	cfg := config.Load()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Connect error: %v", err)
	}
	defer pool.Close()

	if err := database.RunMigrations(ctx, pool, "./migrations"); err != nil {
		log.Fatalf("Migration error: %v", err)
	}
	if err := database.SeedDemoData(ctx, pool); err != nil {
		log.Fatalf("Seed error: %v", err)
	}
	log.Println("Migrations and demo seed completed successfully.")
}
