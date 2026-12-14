package handlers

import (
	"fmt"
	"net/http"
	"strings"

	"agrismart/backend/internal/middleware"
	"agrismart/backend/internal/services"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type registerRequest struct {
	FullName          string  `json:"full_name" binding:"required,min=2,max=120"`
	Email             string  `json:"email" binding:"required,email"`
	Phone             string  `json:"phone"`
	Password          string  `json:"password" binding:"required,min=6,max=72"`
	PreferredLanguage string  `json:"preferred_language"`
	Village           string  `json:"village"`
	Mandal            string  `json:"mandal"`
	District          string  `json:"district"`
	State             string  `json:"state"`
	ExperienceYears   int     `json:"experience_years"`
	PrimaryCrops      string  `json:"primary_crops"`
	FarmingType       string  `json:"farming_type"`
	Latitude          float64 `json:"latitude"`
	Longitude         float64 `json:"longitude"`
}

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func (h *AppHandler) Register(c *gin.Context) {
	var req registerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid registration details: " + err.Error()})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	lang := req.PreferredLanguage
	if lang != "te" {
		lang = "en"
	}
	state := strings.TrimSpace(req.State)
	if state == "" {
		state = "Telangana"
	}
	lat, lon := req.Latitude, req.Longitude
	if lat == 0 && lon == 0 {
		lat, lon = 17.3850, 78.4867
	}

	ctx := c.Request.Context()
	var exists bool
	_ = h.DB.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE email=$1)`, email).Scan(&exists)
	if exists {
		c.JSON(http.StatusConflict, gin.H{"error": "An account with this email already exists"})
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to secure password"})
		return
	}

	var farmerRoleID int
	if err := h.DB.QueryRow(ctx, `SELECT id FROM roles WHERE name='farmer'`).Scan(&farmerRoleID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Role configuration missing"})
		return
	}

	var userID int64
	if err := h.DB.QueryRow(ctx, `
		INSERT INTO users (role_id, full_name, email, phone, password_hash, preferred_language)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id
	`, farmerRoleID, strings.TrimSpace(req.FullName), email, strings.TrimSpace(req.Phone), string(hash), lang).Scan(&userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create farmer account"})
		return
	}

	_, _ = h.DB.Exec(ctx, `
		INSERT INTO farmer_profiles (user_id, village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`, userID, req.Village, req.Mandal, req.District, state, req.ExperienceYears, req.PrimaryCrops, req.FarmingType, lat, lon)

	services.CreateNotification(ctx, h.DB, userID, "system", "Welcome to AgriSmart!", "Start by adding your agricultural fields and running a crop suitability check.", "/farmer/lands")
	services.RecordAudit(ctx, h.DB, &userID, email, "farmer", "REGISTER", "users", fmt.Sprintf("%d", userID), "New farmer registered", c.ClientIP())

	token, err := middleware.GenerateToken(userID, email, "farmer", h.JWTSecret, h.JWTExpiryHr)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate session token"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"token": token,
		"user": gin.H{
			"id":                 userID,
			"full_name":          strings.TrimSpace(req.FullName),
			"email":              email,
			"phone":              strings.TrimSpace(req.Phone),
			"role":               "farmer",
			"preferred_language": lang,
		},
	})
}

func (h *AppHandler) Login(c *gin.Context) {
	var req loginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email and password are required"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	ctx := c.Request.Context()

	var id int64
	var fullName, phone, hash, roleName, lang string
	var isActive bool

	err := h.DB.QueryRow(ctx, `
		SELECT u.id, u.full_name, u.phone, u.password_hash, r.name, u.preferred_language, u.is_active
		FROM users u
		JOIN roles r ON r.id = u.role_id
		WHERE u.email = $1
	`, email).Scan(&id, &fullName, &phone, &hash, &roleName, &lang, &isActive)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password"})
		return
	}

	if !isActive {
		c.JSON(http.StatusForbidden, gin.H{"error": "Your account is deactivated. Please contact an administrator."})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password"})
		return
	}

	_, _ = h.DB.Exec(ctx, `UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`, id)
	services.RecordAudit(ctx, h.DB, &id, email, roleName, "LOGIN", "users", fmt.Sprintf("%d", id), "User signed in", c.ClientIP())

	token, err := middleware.GenerateToken(id, email, roleName, h.JWTSecret, h.JWTExpiryHr)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user": gin.H{
			"id":                 id,
			"full_name":          fullName,
			"email":              email,
			"phone":              phone,
			"role":               roleName,
			"preferred_language": lang,
		},
	})
}

func (h *AppHandler) Me(c *gin.Context) {
	userID := middleware.GetUserID(c)
	ctx := c.Request.Context()

	var fullName, email, phone, roleName, lang string
	var isActive bool
	err := h.DB.QueryRow(ctx, `
		SELECT u.full_name, u.email, u.phone, r.name, u.preferred_language, u.is_active
		FROM users u
		JOIN roles r ON r.id = u.role_id
		WHERE u.id = $1
	`, userID).Scan(&fullName, &email, &phone, &roleName, &lang, &isActive)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	var village, mandal, district, state, primaryCrops, farmingType string
	var expYears int
	var lat, lon float64
	_ = h.DB.QueryRow(ctx, `
		SELECT village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude
		FROM farmer_profiles WHERE user_id = $1
	`, userID).Scan(&village, &mandal, &district, &state, &expYears, &primaryCrops, &farmingType, &lat, &lon)

	c.JSON(http.StatusOK, gin.H{
		"id":                 userID,
		"full_name":          fullName,
		"email":              email,
		"phone":              phone,
		"role":               roleName,
		"preferred_language": lang,
		"is_active":          isActive,
		"profile": gin.H{
			"village":          village,
			"mandal":           mandal,
			"district":         district,
			"state":            state,
			"experience_years": expYears,
			"primary_crops":    primaryCrops,
			"farming_type":     farmingType,
			"latitude":         lat,
			"longitude":        lon,
		},
	})
}

func (h *AppHandler) UpdateProfile(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		FullName          string  `json:"full_name" binding:"required,min=2"`
		Phone             string  `json:"phone"`
		PreferredLanguage string  `json:"preferred_language"`
		Village           string  `json:"village"`
		Mandal            string  `json:"mandal"`
		District          string  `json:"district"`
		State             string  `json:"state"`
		ExperienceYears   int     `json:"experience_years"`
		PrimaryCrops      string  `json:"primary_crops"`
		FarmingType       string  `json:"farming_type"`
		Latitude          float64 `json:"latitude"`
		Longitude         float64 `json:"longitude"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	lang := req.PreferredLanguage
	if lang != "te" {
		lang = "en"
	}

	ctx := c.Request.Context()
	_, err := h.DB.Exec(ctx, `
		UPDATE users SET full_name=$1, phone=$2, preferred_language=$3, updated_at=NOW() WHERE id=$4
	`, strings.TrimSpace(req.FullName), strings.TrimSpace(req.Phone), lang, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update user"})
		return
	}

	_, _ = h.DB.Exec(ctx, `
		INSERT INTO farmer_profiles (user_id, village, mandal, district, state, experience_years, primary_crops, farming_type, latitude, longitude)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		ON CONFLICT (user_id) DO UPDATE SET
			village=EXCLUDED.village, mandal=EXCLUDED.mandal, district=EXCLUDED.district,
			state=EXCLUDED.state, experience_years=EXCLUDED.experience_years,
			primary_crops=EXCLUDED.primary_crops, farming_type=EXCLUDED.farming_type,
			latitude=CASE WHEN EXCLUDED.latitude <> 0 THEN EXCLUDED.latitude ELSE farmer_profiles.latitude END,
			longitude=CASE WHEN EXCLUDED.longitude <> 0 THEN EXCLUDED.longitude ELSE farmer_profiles.longitude END,
			updated_at=NOW()
	`, userID, req.Village, req.Mandal, req.District, req.State, req.ExperienceYears, req.PrimaryCrops, req.FarmingType, req.Latitude, req.Longitude)

	c.JSON(http.StatusOK, gin.H{"message": "Profile updated successfully"})
}
