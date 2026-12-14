from pathlib import Path
from PIL import Image as PILImage
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
DIAG_DIR = ROOT / "docs" / "diagrams"
SHOT_DIR = ROOT / "docs" / "screenshots"
OUT_PPTX = ROOT / "AgriSmart_Project_Presentation.pptx"

GREEN_DARK = RGBColor(20, 83, 45)      # #14532d
GREEN_MID = RGBColor(21, 128, 61)      # #15803d
GREEN_LIGHT = RGBColor(236, 253, 245)  # #ecfdf5
AMBER = RGBColor(217, 119, 6)          # #d97706
STONE_BG = RGBColor(250, 250, 249)     # #fafaf9
STONE_TEXT = RGBColor(28, 25, 23)      # #1c1917
STONE_MUTED = RGBColor(87, 83, 78)     # #57534e
WHITE = RGBColor(255, 255, 255)


def set_bg(slide, color=STONE_BG):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, title, subtitle=""):
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(1.05))
    bar.fill.solid()
    bar.fill.fore_color.rgb = GREEN_DARK
    bar.line.fill.background()

    accent = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(1.05), Inches(13.333), Inches(0.06))
    accent.fill.solid()
    accent.fill.fore_color.rgb = AMBER
    accent.line.fill.background()

    tb = slide.shapes.add_textbox(Inches(0.6), Inches(0.16), Inches(11.5), Inches(0.8))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = title
    p.font.name = "Calibri"
    p.font.size = Pt(26)
    p.font.bold = True
    p.font.color.rgb = WHITE
    if subtitle:
        p2 = tf.add_paragraph()
        p2.text = subtitle
        p2.font.name = "Calibri"
        p2.font.size = Pt(12)
        p2.font.color.rgb = RGBColor(187, 247, 208)


def add_footer(slide, num):
    tb = slide.shapes.add_textbox(Inches(0.6), Inches(7.1), Inches(12.1), Inches(0.3))
    tf = tb.text_frame
    p = tf.paragraphs[0]
    p.text = f"AgriSmart – Smart Agriculture Management & Crop Advisory System   |   Slide {num} / 15"
    p.font.size = Pt(10)
    p.font.color.rgb = STONE_MUTED
    p.alignment = PP_ALIGN.RIGHT


def add_card(slide, left, top, width, height, title, bullets, fill_color=WHITE, border_color=RGBColor(214, 211, 209)):
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    card.fill.solid()
    card.fill.fore_color.rgb = fill_color
    card.line.color.rgb = border_color
    card.line.width = Pt(1)

    tb = slide.shapes.add_textbox(Inches(left + 0.2), Inches(top + 0.15), Inches(width - 0.4), Inches(height - 0.3))
    tf = tb.text_frame
    tf.word_wrap = True
    p0 = tf.paragraphs[0]
    p0.text = title
    p0.font.size = Pt(15)
    p0.font.bold = True
    p0.font.color.rgb = GREEN_DARK
    p0.space_after = Pt(6)

    for b in bullets:
        p = tf.add_paragraph()
        p.text = f"• {b}"
        p.font.size = Pt(12.5)
        p.font.color.rgb = STONE_TEXT
        p.space_after = Pt(5)


def add_image_fit(slide, img_path: Path, left, top, max_w, max_h):
    if not img_path.exists():
        return
    with PILImage.open(img_path) as im:
        iw, ih = im.size
    ratio = min(max_w / iw, max_h / ih)
    w = iw * ratio
    h = ih * ratio
    x = left + (max_w - w) / 2
    y = top + (max_h - h) / 2
    slide.shapes.add_picture(str(img_path), Inches(x), Inches(y), width=Inches(w), height=Inches(h))


def build_pptx():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # Slide 1: Project Title
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, GREEN_DARK)
    stripe = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(6.9), Inches(13.333), Inches(0.6))
    stripe.fill.solid()
    stripe.fill.fore_color.rgb = AMBER
    stripe.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(0.8), Inches(1.3), Inches(7.2), Inches(4.8))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = "AGRI-TECH FULL-STACK PLATFORM"
    p.font.size = Pt(13)
    p.font.bold = True
    p.font.color.rgb = RGBColor(253, 224, 71)

    p2 = tf.add_paragraph()
    p2.text = "AgriSmart"
    p2.font.size = Pt(52)
    p2.font.bold = True
    p2.font.color.rgb = WHITE

    p3 = tf.add_paragraph()
    p3.text = "Smart Agriculture Management & Crop Advisory System"
    p3.font.size = Pt(22)
    p3.font.color.rgb = RGBColor(187, 247, 208)
    p3.space_after = Pt(18)

    p4 = tf.add_paragraph()
    p4.text = "React + TypeScript + Vite  |  Go (Gin)  |  Neon PostgreSQL  |  Open-Meteo\nBilingual English & Telugu  •  RBAC Security  •  PDF/CSV Analytics"
    p4.font.size = Pt(14)
    p4.font.color.rgb = WHITE
    add_image_fit(s1, SHOT_DIR / "01_landing_page.png", 8.1, 1.4, 4.7, 4.5)

    # Slide 2: Abstract
    s2 = prs.slides.add_slide(blank)
    set_bg(s2)
    add_header(s2, "2. Abstract", "End-to-End Digital Agriculture Management")
    add_card(s2, 0.6, 1.4, 12.1, 2.5, "Executive Summary", [
        "AgriSmart is a production-ready web application helping farmers manage fields, crop lifecycles, irrigation schedules, weather risks, expenses, harvest yields, and net profits.",
        "Built with React 19 + TypeScript + Tailwind CSS + Recharts on the frontend, Go (Gin) REST API on the backend, and a 24-table Neon Serverless PostgreSQL database.",
        "Includes a transparent rule-based crop suitability engine, live Open-Meteo 7-day weather monitoring with cached fallback, bilingual English/Telugu UI, and automated CSV/PDF exports."
    ], GREEN_LIGHT, GREEN_MID)
    add_card(s2, 0.6, 4.2, 3.8, 2.6, "24 Tables", ["Normalized Neon PostgreSQL schema with constraints, indexes & seed data."])
    add_card(s2, 4.75, 4.2, 3.8, 2.6, "10 Supported Crops", ["Paddy, Wheat, Maize, Cotton, Sugarcane, Groundnut, Chilli, Tomato, Banana & Pulses."])
    add_card(s2, 8.9, 4.2, 3.8, 2.6, "Dual Role Portals", ["Dedicated Farmer Operations Portal & Administrator Governance Portal."])
    add_footer(s2, 2)

    # Slide 3: Introduction
    s3 = prs.slides.add_slide(blank)
    set_bg(s3)
    add_header(s3, "3. Introduction", "Bridging Field Operations & Data-Driven Advisories")
    add_card(s3, 0.6, 1.4, 5.9, 5.4, "Why Digital Farm Management?", [
        "Agricultural productivity depends on timely coordination of soil health, sowing windows, irrigation volumes, pest observation, and market timing.",
        "Farmers traditionally rely on scattered paper logs that make seasonal profit analysis and multi-field comparisons difficult.",
        "AgriSmart digitizes every farm activity into one cohesive, mobile-friendly workspace backed by cloud persistence."
    ])
    add_card(s3, 6.8, 1.4, 5.9, 5.4, "Core Capabilities", [
        "Multi-field Land & Soil lab tracking (pH, N-P-K, moisture).",
        "Visual 8-stage Crop Growth Timeline with photo uploads.",
        "Live Open-Meteo 7-day weather & severe condition alerts.",
        "Irrigation reminders, completions & water usage charts.",
        "Real-time Net Profit = Total Revenue − Total Expenses.",
        "Government schemes directory & Telugu localization."
    ], GREEN_LIGHT, GREEN_MID)
    add_footer(s3, 3)

    # Slide 4: Problem Statement
    s4 = prs.slides.add_slide(blank)
    set_bg(s4)
    add_header(s4, "4. Problem Statement", "Key Challenges Faced by Farmers & Extension Teams")
    add_card(s4, 0.6, 1.4, 5.9, 2.5, "1. Fragmented Farm & Soil Records", [
        "Field ownership, irrigation sources, and soil test results are rarely linked to active crop cycles."
    ])
    add_card(s4, 6.8, 1.4, 5.9, 2.5, "2. Guesswork in Crop Selection", [
        "Lack of structured evaluation against soil pH, seasonal rainfall, temperature, and water availability."
    ])
    add_card(s4, 0.6, 4.2, 5.9, 2.5, "3. Unmonitored Water & Input Costs", [
        "Missing irrigation schedules and untracked seed/labour/electricity expenses erode farm profitability."
    ])
    add_card(s4, 6.8, 4.2, 5.9, 2.5, "4. Accessibility & Transparency Gaps", [
        "Regional language barriers (Telugu) and lack of verifiable market price sources & scheme checklists."
    ])
    add_footer(s4, 4)

    # Slide 5: Existing System
    s5 = prs.slides.add_slide(blank)
    set_bg(s5)
    add_header(s5, "5. Existing System", "Limitations of Manual & Disconnected Approaches")
    add_card(s5, 0.6, 1.4, 12.1, 5.4, "Comparison of Legacy Workflows", [
        "Paper Notebooks: High risk of loss, impossible to aggregate seasonal P&L or generate PDF/CSV reports.",
        "Generic Weather Apps: Show city temperatures without agricultural advisories or cached offline fallback.",
        "Static Advisory Pamphlets: Do not adapt when soil pH, rainfall, or water availability changes.",
        "No Role Governance: Extension administrators lack a unified dashboard to publish verified schemes, mandi benchmarks, and urgent alerts directly to farmers."
    ])
    add_footer(s5, 5)

    # Slide 6: Proposed System
    s6 = prs.slides.add_slide(blank)
    set_bg(s6)
    add_header(s6, "6. Proposed System", "AgriSmart Unified Full-Stack Solution")
    add_card(s6, 0.6, 1.4, 5.9, 5.4, "Farmer Empowerment", [
        "Single dashboard for land area, active crops, upcoming irrigations, weather, expenditure, revenue, and net profit.",
        "Deterministic rule-based crop suitability scoring with clear matched & limiting factors.",
        "Curated crop health disease library with symptom photo archiving (honest non-AI disclaimer).",
        "One-click CSV and formatted PDF export across 8 operational reports."
    ], GREEN_LIGHT, GREEN_MID)
    add_card(s6, 6.8, 1.4, 5.9, 5.4, "Admin Governance & Engineering", [
        "JWT + bcrypt authentication with strict RBAC (Farmer vs Admin).",
        "Live editing of recommendation thresholds & weights in Neon PostgreSQL.",
        "Publish & archive government schemes, mandi price benchmarks, and broadcast alerts.",
        "Complete audit log trail and dynamic system settings."
    ])
    add_footer(s6, 6)

    # Slide 7: Project Objectives
    s7 = prs.slides.add_slide(blank)
    set_bg(s7)
    add_header(s7, "7. Project Objectives", "Measurable Engineering & Functional Goals")
    add_card(s7, 0.6, 1.4, 6.0, 5.4, "Technical Objectives", [
        "Implement 24 relational Neon PostgreSQL tables with migrations & seed data.",
        "Build modular Go + Gin REST APIs with rate limiting, pooling, and audit logs.",
        "Enforce zero credential exposure in the React + TypeScript frontend.",
        "Verify every module via unit tests, API integration tests, and headless Chrome E2E."
    ])
    add_card(s7, 6.8, 1.4, 5.9, 5.4, "User Experience Objectives", [
        "Deliver an earthy green UI with collapsible sidebar and responsive mobile layout.",
        "Support instant Light / Dark theme switching and English / Telugu localization.",
        "Visualize farm financials, harvest yields, weather, and water usage via Recharts."
    ])
    add_footer(s7, 7)

    # Slide 8: Technology Stack
    s8 = prs.slides.add_slide(blank)
    set_bg(s8)
    add_header(s8, "8. Technology Stack", "Modern Full-Stack Architecture Choices")
    add_card(s8, 0.6, 1.4, 3.8, 5.4, "Frontend Layer", [
        "React 19 + TypeScript",
        "Vite 6 Build Tool",
        "Tailwind CSS v4",
        "Recharts Analytics",
        "Lucide Icons",
        "jsPDF + AutoTable",
        "EN / TE i18n Context"
    ], GREEN_LIGHT, GREEN_MID)
    add_card(s8, 4.75, 1.4, 3.8, 5.4, "Backend Layer", [
        "Go 1.27 (Golang)",
        "Gin Web Framework",
        "pgx/v5 pgxpool",
        "JWT HS256 Auth",
        "bcrypt Password Hash",
        "Token-Bucket Rate Limit",
        "Structured JSON Logs"
    ])
    add_card(s8, 8.9, 1.4, 3.8, 5.4, "Data & Infra Layer", [
        "Neon Serverless PostgreSQL",
        "24 Normalized Tables",
        "Open-Meteo Weather API",
        "Native Go Binary & Vite",
        "Cloudflare Tunnel Ready",
        "ReportLab & python-pptx"
    ])
    add_footer(s8, 8)

    # Slide 9: System Architecture
    s9 = prs.slides.add_slide(blank)
    set_bg(s9)
    add_header(s9, "9. System Architecture", "Three-Tier Client, Go/Gin API & Neon PostgreSQL")
    add_image_fit(s9, DIAG_DIR / "01_system_architecture.png", 0.6, 1.3, 12.1, 5.6)
    add_footer(s9, 9)

    # Slide 10: Block Diagram
    s10 = prs.slides.add_slide(blank)
    set_bg(s10)
    add_header(s10, "10. Block Diagram", "Modular Subsystem Decomposition")
    add_image_fit(s10, DIAG_DIR / "02_block_diagram.png", 0.6, 1.3, 12.1, 5.6)
    add_footer(s10, 10)

    # Slide 11: Core Modules
    s11 = prs.slides.add_slide(blank)
    set_bg(s11)
    add_header(s11, "11. Core Modules", "12 Operational Modules Connected End-to-End")
    modules = [
        ("Farmer & Admin Dashboards", ["Live KPIs, Recharts graphs, recent activities"]),
        ("Land & Soil Management", ["Multi-field CRUD, ownership, NPK & pH logs"]),
        ("Crop Lifecycle & Health", ["8-stage growth timeline, symptom library"]),
        ("Weather & Irrigation", ["Open-Meteo 7-day forecast, schedules & liters"]),
        ("Market & Govt Schemes", ["Mandi min/modal/max trends, scheme portal"]),
        ("Finance & 8 Reports", ["Net Profit calculation, CSV & PDF exports"]),
    ]
    for i, (mtitle, mdesc) in enumerate(modules):
        col = i % 3
        row = i // 3
        add_card(s11, 0.6 + col * 4.15, 1.4 + row * 2.75, 3.9, 2.45, mtitle, mdesc, GREEN_LIGHT if i % 2 == 0 else WHITE, GREEN_MID)
    add_footer(s11, 11)

    # Slide 12: Crop Recommendation Methodology
    s12 = prs.slides.add_slide(blank)
    set_bg(s12)
    add_header(s12, "12. Crop Recommendation Methodology", "Deterministic Weighted Rule Engine (Non-ML)")
    add_image_fit(s12, DIAG_DIR / "11_crop_recommendation_flowchart.png", 0.5, 1.3, 6.8, 5.6)
    add_card(s12, 7.5, 1.4, 5.2, 5.4, "Transparent Scoring Weights (100%)", [
        "Soil Type Compatibility: 25 points",
        "Soil pH Band Proximity: 20 points",
        "Climate (Temp 40%, Rain 40%, Humidity 20%): 30 points",
        "Season & Water Availability: 25 points",
        "Thresholds stored in PostgreSQL (`crop_recommendation_rules`) and editable by Admin.",
        "Outputs ranked scores (0–100), suitability tier, matched factors, and limiting factors."
    ], GREEN_LIGHT, GREEN_MID)
    add_footer(s12, 12)

    # Slide 13: Application Screenshots
    s13 = prs.slides.add_slide(blank)
    set_bg(s13)
    add_header(s13, "13. Application Screenshots", "Captured Live from Running React + Go + Neon Stack")
    add_image_fit(s13, SHOT_DIR / "03_farmer_dashboard.png", 0.5, 1.35, 6.0, 2.7)
    add_image_fit(s13, SHOT_DIR / "06_crop_recommendations.png", 6.8, 1.35, 6.0, 2.7)
    add_image_fit(s13, SHOT_DIR / "07_weather_monitoring.png", 0.5, 4.2, 6.0, 2.7)
    add_image_fit(s13, SHOT_DIR / "14_admin_dashboard.png", 6.8, 4.2, 6.0, 2.7)
    add_footer(s13, 13)

    # Slide 14: Results and Future Enhancements
    s14 = prs.slides.add_slide(blank)
    set_bg(s14)
    add_header(s14, "14. Results & Future Enhancements", "Verified Execution Metrics & Roadmap")
    chart_data = CategoryChartData()
    chart_data.categories = ["API Integration", "Unit Tests", "E2E Screens", "DB Tables"]
    chart_data.add_series("Verified Count", (9, 2, 16, 24))
    chart_frame = s14.shapes.add_chart(
        XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.6), Inches(1.45), Inches(6.0), Inches(5.3), chart_data
    )
    chart_frame.chart.has_legend = False
    chart_frame.chart.chart_title.text_frame.text = "Verified Implementation & Test Coverage"

    add_card(s14, 6.9, 1.45, 5.8, 5.3, "Verified Results & Roadmap", [
        "All 24 Neon PostgreSQL tables migrated & seeded cleanly.",
        "100% pass on Go unit/integration tests (200/201/400/401/403/404).",
        "0 console or HTTP 5xx errors across 16 live Chrome screens + mobile.",
        "Future: IoT soil sensor MQTT telemetry, e-NAM live market API sync, Cloudflare R2 media storage, & SMS irrigation alerts."
    ], GREEN_LIGHT, GREEN_MID)
    add_footer(s14, 14)

    # Slide 15: Conclusion
    s15 = prs.slides.add_slide(blank)
    set_bg(s15, GREEN_DARK)
    tb = s15.shapes.add_textbox(Inches(1.0), Inches(1.8), Inches(11.3), Inches(3.8))
    tf = tb.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = "15. Conclusion"
    p.font.size = Pt(36)
    p.font.bold = True
    p.font.color.rgb = RGBColor(253, 224, 71)
    p.space_after = Pt(16)

    p2 = tf.add_paragraph()
    p2.text = (
        "AgriSmart delivers a complete, verified, production-ready Smart Agriculture Management and Crop Advisory platform. "
        "By combining React, TypeScript, Go (Gin), Neon PostgreSQL, Open-Meteo weather intelligence, bilingual English/Telugu support, "
        "and transparent rule-based agronomy, AgriSmart empowers farmers and administrators with actionable agricultural insights."
    )
    p2.font.size = Pt(20)
    p2.font.color.rgb = WHITE
    p2.space_after = Pt(24)

    p3 = tf.add_paragraph()
    p3.text = "Thank You  •  Questions & Live Demo"
    p3.font.size = Pt(18)
    p3.font.bold = True
    p3.font.color.rgb = RGBColor(187, 247, 208)

    prs.save(str(OUT_PPTX))
    print(f"Generated {OUT_PPTX} with {len(prs.slides)} slides.")


if __name__ == "__main__":
    build_pptx()
