package main

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"agrismart/backend/internal/config"
	"agrismart/backend/internal/database"
	"agrismart/backend/internal/handlers"
)

func setupTestServer(t *testing.T) (http.Handler, func()) {
	t.Helper()
	_ = os.Setenv("DOTENV", "1")
	cfg := config.Load()
	if cfg.DatabaseURL == "" {
		t.Skip("DATABASE_URL not set")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	pool, err := database.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("db connect failed: %v", err)
	}
	if err := database.RunMigrations(ctx, pool, "../../migrations"); err != nil {
		pool.Close()
		t.Fatalf("migrations failed: %v", err)
	}
	_ = database.SeedDemoData(ctx, pool)

	h := &handlers.AppHandler{
		DB:          pool,
		JWTSecret:   cfg.JWTSecret,
		JWTExpiryHr: 24,
		UploadDir:   "../../uploads",
		MaxUploadMB: 5,
	}
	return SetupRouter(h, cfg), pool.Close
}

func TestAPIEndpointsAuthRBACAndCRUD(t *testing.T) {
	router, cleanup := setupTestServer(t)
	defer cleanup()

	// 1. Health Check -> 200
	req := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("health expected 200, got %d: %s", w.Code, w.Body.String())
	}

	// 2. Unauthenticated protected route -> 401
	req = httptest.NewRequest(http.MethodGet, "/api/v1/fields", nil)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated fields expected 401, got %d", w.Code)
	}

	// 3. Unknown route -> 404
	req = httptest.NewRequest(http.MethodGet, "/api/v1/nonexistent-route", nil)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusNotFound {
		t.Fatalf("unknown route expected 404, got %d", w.Code)
	}

	// 4. Farmer Login -> 200 + JWT
	loginBody, _ := json.Marshal(map[string]string{
		"email":    "ravi.farmer@agrismart.in",
		"password": "Farmer@123",
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", bytes.NewReader(loginBody))
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("farmer login expected 200, got %d: %s", w.Code, w.Body.String())
	}
	var loginResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &loginResp)
	if loginResp.Token == "" {
		t.Fatalf("expected non-empty JWT token")
	}

	// 5. RBAC: Farmer accessing admin route -> 403
	req = httptest.NewRequest(http.MethodGet, "/api/v1/admin/dashboard", nil)
	req.Header.Set("Authorization", "Bearer "+loginResp.Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusForbidden {
		t.Fatalf("farmer accessing admin expected 403, got %d", w.Code)
	}

	// 6. Input Validation: Create field with invalid area -> 400
	badField, _ := json.Marshal(map[string]any{
		"field_name":        "Bad",
		"location":          "Test",
		"land_area_acres":   -5,
		"soil_type":         "Alluvial",
		"irrigation_source": "Borewell",
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/fields", bytes.NewReader(badField))
	req.Header.Set("Authorization", "Bearer "+loginResp.Token)
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusBadRequest {
		t.Fatalf("invalid field expected 400, got %d", w.Code)
	}

	// 7. Create + Delete Field CRUD against Neon PostgreSQL -> 201 then 200
	goodField, _ := json.Marshal(map[string]any{
		"field_name":        "Integration Test Plot",
		"location":          "Warangal Test",
		"land_area_acres":   3.25,
		"soil_type":         "Loamy",
		"irrigation_source": "Drip",
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/fields", bytes.NewReader(goodField))
	req.Header.Set("Authorization", "Bearer "+loginResp.Token)
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("create field expected 201, got %d: %s", w.Code, w.Body.String())
	}
	var created struct {
		ID int64 `json:"id"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &created)

	req = httptest.NewRequest(http.MethodDelete, "/api/v1/fields/"+itoa(created.ID), nil)
	req.Header.Set("Authorization", "Bearer "+loginResp.Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("delete field expected 200, got %d", w.Code)
	}

	// 8. Rule-based Recommendation Endpoint -> 200
	recBody, _ := json.Marshal(map[string]any{
		"soil_type":          "Black",
		"soil_ph":            7.2,
		"temperature_c":      29,
		"rainfall_mm":        850,
		"humidity_pct":       62,
		"season":             "Kharif",
		"water_availability": "Moderate",
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/recommendations/evaluate", bytes.NewReader(recBody))
	req.Header.Set("Authorization", "Bearer "+loginResp.Token)
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("recommendation expected 200, got %d: %s", w.Code, w.Body.String())
	}

	// 9. Admin Login & Admin Dashboard -> 200
	adminLogin, _ := json.Marshal(map[string]string{
		"email":    "admin@agrismart.in",
		"password": "Admin@123",
	})
	req = httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", bytes.NewReader(adminLogin))
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("admin login expected 200, got %d", w.Code)
	}
	var adminResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(w.Body.Bytes(), &adminResp)

	req = httptest.NewRequest(http.MethodGet, "/api/v1/admin/dashboard", nil)
	req.Header.Set("Authorization", "Bearer "+adminResp.Token)
	w = httptest.NewRecorder()
	router.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("admin dashboard expected 200, got %d", w.Code)
	}
}

func itoa(v int64) string {
	b, _ := json.Marshal(v)
	return string(b)
}
