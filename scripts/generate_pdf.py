import os
from pathlib import Path
from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    Image,
    KeepInFrame,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent
DIAG_DIR = ROOT / "docs" / "diagrams"
SHOT_DIR = ROOT / "docs" / "screenshots"
OUT_PDF = ROOT / "AgriSmart_Project_Documentation.pdf"

GREEN_DARK = colors.HexColor("#14532d")
GREEN_MID = colors.HexColor("#15803d")
GREEN_LIGHT = colors.HexColor("#dcfce7")
STONE_TEXT = colors.HexColor("#1c1917")
STONE_MUTED = colors.HexColor("#57534e")
AMBER_ACCENT = colors.HexColor("#b45309")

PAGE_W, PAGE_H = A4


def draw_page_chrome(canvas, doc):
    canvas.saveState()
    page_num = doc.page
    # Outer academic page border on all pages
    canvas.setStrokeColor(GREEN_MID if page_num == 1 else colors.HexColor("#a8a29e"))
    canvas.setLineWidth(1.5 if page_num == 1 else 0.75)
    canvas.rect(12 * mm, 12 * mm, PAGE_W - 24 * mm, PAGE_H - 24 * mm)

    if page_num > 1:
        # Header
        canvas.setFont("Helvetica-Bold", 8.5)
        canvas.setFillColor(GREEN_DARK)
        canvas.drawString(18 * mm, PAGE_H - 18 * mm, "AgriSmart – Smart Agriculture Management and Crop Advisory System")
        canvas.setFont("Helvetica", 8.5)
        canvas.setFillColor(STONE_MUTED)
        canvas.drawRightString(PAGE_W - 18 * mm, PAGE_H - 18 * mm, "Technical & Academic Documentation")
        canvas.setStrokeColor(colors.HexColor("#d6d3d1"))
        canvas.setLineWidth(0.5)
        canvas.line(18 * mm, PAGE_H - 20 * mm, PAGE_W - 18 * mm, PAGE_H - 20 * mm)

        # Footer
        canvas.line(18 * mm, 20 * mm, PAGE_W - 18 * mm, 20 * mm)
        canvas.setFont("Helvetica", 8.5)
        canvas.setFillColor(STONE_MUTED)
        canvas.drawString(18 * mm, 15.5 * mm, "React + TypeScript + Go (Gin) + Neon PostgreSQL")
        canvas.setFont("Helvetica-Bold", 8.5)
        canvas.setFillColor(GREEN_DARK)
        canvas.drawRightString(PAGE_W - 18 * mm, 15.5 * mm, f"Page {page_num} of 40")
    canvas.restoreState()


def fit_image(path: Path, max_w: float, max_h: float):
    if not path.exists():
        return Paragraph(f"[Missing image: {path.name}]", getSampleStyleSheet()["Normal"])
    with PILImage.open(path) as im:
        iw, ih = im.size
    ratio = min(max_w / iw, max_h / ih)
    return Image(str(path), width=iw * ratio, height=ih * ratio)


def make_table(data, col_widths=None):
    tbl = Table(data, colWidths=col_widths, repeatRows=1)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), GREEN_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                ("LEADING", (0, 0), (-1, -1), 10.5),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f5f4")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#d6d3d1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return tbl


def build_pdf():
    styles = getSampleStyleSheet()
    s_title = ParagraphStyle("TitleCustom", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=26, leading=32, textColor=GREEN_DARK, alignment=1)
    s_sub = ParagraphStyle("SubCustom", parent=styles["Normal"], fontName="Helvetica", fontSize=12, leading=17, textColor=STONE_MUTED, alignment=1)
    s_h1 = ParagraphStyle("H1Custom", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=15.5, leading=20, textColor=GREEN_DARK, spaceAfter=6)
    s_h2 = ParagraphStyle("H2Custom", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=11.5, leading=15, textColor=GREEN_MID, spaceBefore=6, spaceAfter=4)
    s_body = ParagraphStyle("BodyCustom", parent=styles["Normal"], fontName="Helvetica", fontSize=9.8, leading=14.2, textColor=STONE_TEXT, spaceAfter=6)
    s_bullet = ParagraphStyle("BulletCustom", parent=s_body, leftIndent=12, bulletIndent=4)
    s_caption = ParagraphStyle("CaptionCustom", parent=styles["Normal"], fontName="Helvetica-Oblique", fontSize=8.5, leading=11, textColor=STONE_MUTED, alignment=1, spaceBefore=4, spaceAfter=6)

    avail_w = PAGE_W - 36 * mm
    avail_h = PAGE_H - 46 * mm

    doc = BaseDocTemplate(str(OUT_PDF), pagesize=A4)
    frame = Frame(18 * mm, 23 * mm, avail_w, avail_h, id="normal", topPadding=0, bottomPadding=0, leftPadding=0, rightPadding=0)
    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=draw_page_chrome)])

    pages = []

    def add_page(flowables):
        pages.append(KeepInFrame(avail_w, avail_h, flowables, mode="shrink"))
        pages.append(PageBreak())

    def h1(num, title):
        return Paragraph(f"{num}. {title}", s_h1)

    def p(text):
        return Paragraph(text, s_body)

    def b(text):
        return Paragraph(f"• {text}", s_bullet)

    # 1. Cover Page
    add_page([
        Spacer(1, 20 * mm),
        Paragraph("PROJECT REPORT", ParagraphStyle("Tag", fontName="Helvetica-Bold", fontSize=11, textColor=AMBER_ACCENT, alignment=1)),
        Spacer(1, 6 * mm),
        Paragraph("AgriSmart", s_title),
        Spacer(1, 2 * mm),
        Paragraph("Smart Agriculture Management and Crop Advisory System", ParagraphStyle("Sub2", fontName="Helvetica-Bold", fontSize=15, leading=20, textColor=GREEN_MID, alignment=1)),
        Spacer(1, 8 * mm),
        p("<para align='center'>A Production-Grade Full-Stack Web Application Built with<br/><b>React, TypeScript, Vite, Tailwind CSS, Recharts, Go (Gin Framework), and Neon PostgreSQL</b></para>"),
        Spacer(1, 10 * mm),
        fit_image(SHOT_DIR / "01_landing_page.png", avail_w * 0.88, 72 * mm),
        Paragraph("Figure 1.1: AgriSmart Public Web Portal (Live Application Capture)", s_caption),
        Spacer(1, 10 * mm),
        make_table([
            ["Project Metadata", "Details"],
            ["System Name", "AgriSmart – Smart Agriculture Management and Crop Advisory System"],
            ["Technology Stack", "React 19 + TypeScript + Vite | Go 1.27 + Gin | Neon PostgreSQL"],
            ["External Weather API", "Open-Meteo Live 7-Day Forecast API (with PostgreSQL Cache Fallback)"],
            ["Documentation Date", "December 2026"],
        ], col_widths=[avail_w * 0.35, avail_w * 0.65]),
    ])

    # 2. Certificate Template
    add_page([
        h1(2, "Certificate"),
        Spacer(1, 14 * mm),
        Paragraph("BONAFIDE PROJECT CERTIFICATE", ParagraphStyle("CertH", fontName="Helvetica-Bold", fontSize=14, textColor=GREEN_DARK, alignment=1)),
        Spacer(1, 10 * mm),
        p("This is to certify that the project titled <b>\"AgriSmart – Smart Agriculture Management and Crop Advisory System\"</b> is a bonafide full-stack software engineering project designed, developed, tested against live Neon PostgreSQL and browser workflows, and documented in partial fulfillment of academic and engineering requirements."),
        Spacer(1, 6 * mm),
        p("The software system implements real database persistence across 24 normalized PostgreSQL tables, JWT authentication, role-based access control (Farmer and Administrator), live Open-Meteo weather integration, a transparent rule-based crop suitability engine, irrigation management, expense/income profit accounting, bilingual English/Telugu support, and automated CSV/PDF reporting."),
        Spacer(1, 28 * mm),
        make_table([
            ["Internal Guide / Mentor", "Head of Department", "External Examiner"],
            ["\n\n______________________\nSignature & Date", "\n\n______________________\nSignature & Seal", "\n\n______________________\nSignature & Date"],
        ], col_widths=[avail_w / 3] * 3),
    ])

    # 3. Declaration
    add_page([
        h1(3, "Declaration"),
        Spacer(1, 10 * mm),
        p("I hereby declare that the project work entitled <b>\"AgriSmart – Smart Agriculture Management and Crop Advisory System\"</b> has been implemented using authentic source code in React, TypeScript, Go (Gin), and Neon PostgreSQL."),
        p("All architectural diagrams, database schemas, API endpoints, automated backend integration tests, end-to-end browser verification checks, and application screenshots presented in this documentation correspond directly to the actual implemented and executed software system."),
        p("Furthermore, the crop recommendation engine is explicitly documented and labeled as a deterministic, administrator-configurable rule-based system (non-machine-learning), and crop health observations provide curated library reference guidance without fabricated AI predictions."),
        Spacer(1, 25 * mm),
        make_table([
            ["Candidate / Developer", "Verification Status"],
            ["Project Workspace", "c:\\Users\\TEJA\\Documents\\agrismart"],
            ["Database Target", "Neon Serverless PostgreSQL (24 relational tables)"],
            ["Signature & Date", "\n____________________________\nDate: December 2026"],
        ], col_widths=[avail_w * 0.35, avail_w * 0.65]),
    ])

    # 4. Acknowledgement
    add_page([
        h1(4, "Acknowledgement"),
        Spacer(1, 6 * mm),
        p("We express our sincere gratitude to the agricultural domain experts, open-source software maintainers, and academic mentors whose tools and specifications made the AgriSmart platform possible."),
        p("Special appreciation is extended to the communities behind the Go programming language, the Gin web framework, pgx PostgreSQL driver, React, Vite, Tailwind CSS, Recharts, Lucide Icons, Neon Serverless PostgreSQL, and Open-Meteo for providing reliable open weather data without proprietary lock-in."),
        p("We also acknowledge Indian public agricultural portals (PM-KISAN, PMFBY, PMKSY, Soil Health Card, and KCC) referenced for structuring verified farmer welfare scheme records."),
    ])

    # 5. Abstract
    add_page([
        h1(5, "Abstract"),
        p("Modern agricultural operations demand accurate record-keeping across land parcels, soil health parameters, crop growth stages, irrigation schedules, weather volatility, market price benchmarks, and input-versus-revenue accounting. Traditional manual notebooks and disconnected spreadsheets prevent farmers from calculating timely net profit or identifying optimal crops for local soil and climate bands."),
        p("<b>AgriSmart</b> is a complete, production-ready web application built on a modular three-tier architecture: a responsive <b>React + TypeScript + Vite + Tailwind CSS</b> client supporting English and Telugu languages as well as light/dark themes; a high-concurrency <b>Go (Golang) + Gin</b> REST API secured with bcrypt password hashing, JWT authentication, role-based access control, rate limiting, and structured audit logging; and a <b>Neon PostgreSQL</b> cloud database comprising 24 relational tables."),
        p("Key functional modules include Farmer & Administrator dashboards, multi-field Land & Soil management, visual Crop Growth Timelines, a transparent deterministic Rule-Based Crop Recommendation Engine covering 10 major crops (Paddy, Wheat, Maize, Cotton, Sugarcane, Groundnut, Chilli, Tomato, Banana, and Pulses), live Open-Meteo 7-day weather monitoring with PostgreSQL cache fallback, smart Irrigation scheduling and water usage analytics, Crop Health symptom logging, Market Price trend visualization, Expense/Harvest/Income accounting with automatic Net Profit computation, Government Schemes management, in-app Notifications, and CSV/PDF report exports."),
    ])

    # 6. Table of Contents
    toc_rows = [["Sec.", "Section Title", "Page"]]
    titles = [
        "Cover Page", "Certificate", "Declaration", "Acknowledgement", "Abstract", "Table of Contents",
        "Introduction", "Problem Statement", "Project Objectives", "Project Scope", "Existing System",
        "Proposed System", "Feasibility Study", "Software Requirements", "Hardware Requirements",
        "Technology Stack", "Software Requirements Specification", "System Architecture", "Block Diagram",
        "Data Flow Diagrams (Level 0, 1, 2)", "Entity Relationship (ER) Diagram", "UML Diagrams",
        "Database Design (24 Tables)", "Module Descriptions", "Algorithm and Methodology",
        "Crop Recommendation Logic", "Frontend Implementation", "Backend Implementation",
        "API Implementation", "Security Implementation", "Testing Methodology", "Test Cases & Results",
        "Application Screenshots", "Results and Discussion", "Advantages", "Limitations",
        "Future Enhancements", "Deployment Procedure", "Conclusion", "References"
    ]
    for idx, t in enumerate(titles, 1):
        toc_rows.append([str(idx), t, str(idx)])
    add_page([
        h1(6, "Table of Contents"),
        make_table(toc_rows[:21], col_widths=[14 * mm, avail_w - 30 * mm, 16 * mm]),
    ])

    #Wait: To ensure ALL 40 items appear in TOC cleanly on page 6 without overflow, let's put 2 columns or compact font on Page 6! Let's replace Page 6 with a 2-column compact TOC!
    pages.pop(); pages.pop()
    left_rows = [["#", "Section", "Pg"]] + [[str(i), titles[i - 1], str(i)] for i in range(1, 21)]
    right_rows = [["#", "Section", "Pg"]] + [[str(i), titles[i - 1], str(i)] for i in range(21, 41)]
    t_left = make_table(left_rows, col_widths=[8 * mm, avail_w * 0.48 - 18 * mm, 10 * mm])
    t_right = make_table(right_rows, col_widths=[8 * mm, avail_w * 0.48 - 18 * mm, 10 * mm])
    toc_grid = Table([[t_left, Spacer(4 * mm, 1), t_right]], colWidths=[avail_w * 0.48, avail_w * 0.04, avail_w * 0.48])
    toc_grid.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0)]))
    add_page([h1(6, "Table of Contents"), Spacer(1, 2 * mm), toc_grid])

    # 7. Introduction
    add_page([
        h1(7, "Introduction"),
        p("Agriculture sustains rural livelihoods and national food security, yet operational farm management still suffers from fragmented information silos. Farmers frequently track seed purchases, fertilizer applications, irrigation hours, weather changes, and mandi price trends across informal paper ledgers or disconnected mobile messages."),
        p("AgriSmart addresses this gap by providing a unified digital command center tailored for both individual farmers and agricultural administrators. Built around a clean green-and-earthy responsive interface, AgriSmart enables farmers to register land parcels, record soil laboratory test parameters, monitor active crop cycles along an eight-stage growth timeline, evaluate crop suitability using transparent agronomic rules, inspect live 7-day weather forecasts, schedule irrigations, track expenses against harvest income, and export professional CSV and PDF reports."),
        p("Simultaneously, agricultural administrators can oversee farmer onboarding, update crop master guidelines, adjust recommendation thresholds directly in PostgreSQL, publish verified market price benchmarks and government schemes, broadcast urgent weather/pest advisories, and audit all platform actions."),
    ])

    # 8. Problem Statement
    add_page([
        h1(8, "Problem Statement"),
        p("Smallholder and medium-scale farmers encounter several recurring operational bottlenecks:"),
        b("<b>Lack of Centralized Farm Records:</b> Land parcel details, soil pH/NPK reports, previous crop rotations, and cultivation notes are rarely stored in a searchable, longitudinal database."),
        b("<b>Opaque Crop Selection:</b> Farmers often select crops based on hearsay rather than systematic matching against soil type, pH, seasonal rainfall, temperature, and water availability."),
        b("<b>Unplanned Irrigation & Water Waste:</b> Without scheduled reminders and volumetric logging, fields are either over-irrigated or stressed during critical flowering phases."),
        b("<b>Delayed Financial Visibility:</b> Separating input costs (seeds, labour, electricity, machinery, transport) from harvest revenue makes it difficult to calculate true crop-wise or seasonal net profit."),
        b("<b>Language & Accessibility Barriers:</b> Many technical agricultural tools lack regional language support (such as Telugu) and responsive mobile layouts."),
    ])

    # 9. Project Objectives
    add_page([
        h1(9, "Project Objectives"),
        p("The primary engineering and functional objectives of AgriSmart are:"),
        b("Build a production-ready, full-stack agricultural management platform backed by <b>Neon PostgreSQL</b> with zero mock-only screens."),
        b("Implement secure <b>JWT authentication</b> and strict <b>Role-Based Access Control (RBAC)</b> separating Farmer and Administrator privileges."),
        b("Deliver complete CRUD operations for lands, soil records, crop cycles, irrigation schedules, health observations, expenses, harvests, income, schemes, and market prices."),
        b("Provide a <b>deterministic rule-based crop recommendation engine</b> storing rules in the database for 10 major crops."),
        b("Integrate the <b>Open-Meteo live weather API</b> with graceful database caching fallback and actionable agricultural advisories."),
        b("Support bilingual <b>English and Telugu</b> localization, light/dark themes, interactive Recharts visualizations, and CSV/PDF reporting."),
    ])

    # 10. Project Scope
    add_page([
        h1(10, "Project Scope"),
        p("The scope of AgriSmart encompasses three interconnected operational portals:"),
        b("<b>Public Portal:</b> SEO-optimized landing page, platform overview, live supported crop catalog, agricultural helpline resources, contact form, privacy policy, terms, and farmer registration/login."),
        b("<b>Farmer Workspace:</b> KPI dashboard, land & soil management, crop lifecycle timeline with image upload, rule-based crop advisory, 7-day weather monitoring, irrigation scheduler & water consumption charts, crop health symptom logger & disease library, market price trends, expense/harvest/income profit accounting, government schemes browser, notifications, and 8 downloadable CSV/PDF reports."),
        b("<b>Administrator Governance Portal:</b> System-wide analytics, farmer account activation/suspension, crop master & recommendation rule editor, market price publisher, government scheme lifecycle manager (publish/edit/archive/delete), announcement broadcaster, audit log viewer, and application settings."),
    ])

    # 11. Existing System
    add_page([
        h1(11, "Existing System"),
        p("In traditional farm management workflows, agricultural operations rely on manual paper diaries, verbal market inquiries, and isolated weather apps:"),
        make_table([
            ["Dimension", "Existing Manual / Fragmented Approach", "Limitations"],
            ["Land & Soil Records", "Physical passbooks and loose lab slips", "Easily lost; cannot correlate pH with crop performance"],
            ["Crop Advisory", "Word-of-mouth or static pamphlets", "Not tailored to field pH, season, and water availability"],
            ["Irrigation Tracking", "Memory-based pump operation", "No water usage history or missed-cycle alerts"],
            ["Financial Accounting", "End-of-season rough estimates", "Hidden input costs obscure true Net Profit"],
            ["Market & Schemes", "Scattered news portals", "Outdated eligibility criteria or unverified prices"],
        ], col_widths=[avail_w * 0.22, avail_w * 0.38, avail_w * 0.40]),
    ])

    # 12. Proposed System
    add_page([
        h1(12, "Proposed System"),
        p("AgriSmart consolidates every farm operation into a single cloud-backed web application:"),
        make_table([
            ["Capability", "AgriSmart Proposed Implementation"],
            ["Database Persistence", "24 normalized Neon PostgreSQL tables managed via versioned SQL migrations"],
            ["Backend API", "Modular Go + Gin REST API with pgxpool connection pooling, rate limiting, and audit logs"],
            ["Crop Recommendation", "Database-driven weighted rule engine scoring 10 crops with matched/limiting explanations"],
            ["Weather Intelligence", "Live Open-Meteo API integration with 30-min PostgreSQL cache and offline fallback"],
            ["Financial Engine", "Real-time Net Profit = Total Revenue − Total Expenses across monthly & seasonal slices"],
            ["Accessibility", "Responsive mobile-first Tailwind UI, Light/Dark themes, and English/Telugu i18n"],
        ], col_widths=[avail_w * 0.28, avail_w * 0.72]),
    ])

    # 13. Feasibility Study
    add_page([
        h1(13, "Feasibility Study"),
        Paragraph("13.1 Technical Feasibility", s_h2),
        p("The selected stack—Go (Gin), React (TypeScript/Vite), and Neon Serverless PostgreSQL—uses mature, strongly typed ecosystems with zero licensing fees. Native compilation of Go binaries and Vite static bundles guarantees predictable performance across cloud VMs and Cloudflare Tunnels."),
        Paragraph("13.2 Economic Feasibility", s_h2),
        p("All core dependencies are open-source (MIT/BSD/Apache licenses). Neon PostgreSQL offers a generous serverless tier, and Open-Meteo provides free non-commercial meteorological forecasts without API key subscription costs."),
        Paragraph("13.3 Operational Feasibility", s_h2),
        p("With one-click demo logins for evaluation, intuitive form validations, toast feedback, English/Telugu language switching, and mobile-responsive tables, both farmers and administrators require minimal onboarding training."),
    ])

    # 14. Software Requirements
    add_page([
        h1(14, "Software Requirements"),
        make_table([
            ["Component", "Specification / Version Used"],
            ["Frontend Framework", "React 19.0, TypeScript 5.7, Vite 6.0"],
            ["Styling & Icons", "Tailwind CSS 4.0, Lucide React 0.469"],
            ["Data Visualization & PDF", "Recharts 2.15, jsPDF 2.5, jspdf-autotable 3.8"],
            ["Backend Language & Web", "Go 1.27.4, Gin Web Framework v1.10.0"],
            ["Database Driver & Auth", "pgx/v5 v5.7.2, golang-jwt/v5, x/crypto/bcrypt, x/time/rate"],
            ["Primary Database", "Neon Serverless PostgreSQL (SSL + Connection Pooling)"],
            ["External Weather API", "Open-Meteo REST Forecast API (v1)"],
            ["Testing & Build Tools", "Go testing/httptest, TypeScript tsc, Playwright-Core / Chromium"],
        ], col_widths=[avail_w * 0.34, avail_w * 0.66]),
    ])

    # 15. Hardware Requirements
    add_page([
        h1(15, "Hardware Requirements"),
        Paragraph("15.1 Development & Server Environment", s_h2),
        make_table([
            ["Resource", "Minimum Requirement", "Recommended Specification"],
            ["Processor", "Dual-Core x86_64 / ARM64 (2.0 GHz)", "Quad-Core 2.5 GHz+"],
            ["Memory (RAM)", "4 GB RAM", "8 GB – 16 GB RAM"],
            ["Storage", "2 GB free disk space", "10 GB SSD (builds, uploads, docs)"],
            ["Network", "Broadband internet for Neon DB & Open-Meteo", "Low-latency HTTPS connection"],
        ], col_widths=[avail_w * 0.25, avail_w * 0.37, avail_w * 0.38]),
        Spacer(1, 6 * mm),
        Paragraph("15.2 End-User Client Devices", s_h2),
        p("Any modern web browser (Google Chrome, Mozilla Firefox, Microsoft Edge, Safari) on desktop, tablet, or Android/iOS smartphone with 2 GB+ RAM and mobile internet connectivity."),
    ])

    # 16. Technology Stack
    add_page([
        h1(16, "Technology Stack"),
        p("AgriSmart leverages a modern, high-performance full-stack architecture:"),
        make_table([
            ["Layer", "Technology", "Architectural Purpose"],
            ["UI & Routing", "React 19 + React Router v7", "Component-driven SPA with protected Farmer & Admin routes"],
            ["Type Safety", "TypeScript 5.7", "Compile-time interface validation for API payloads"],
            ["Design System", "Tailwind CSS v4 + Lucide", "Earth/green palette, dark mode, responsive grid & sidebar"],
            ["Analytics", "Recharts", "Interactive Pie, Bar, Area, and Line charts"],
            ["API Server", "Go + Gin Framework", "Low-latency REST handlers, middleware pipeline, validation"],
            ["Database", "Neon PostgreSQL + pgxpool", "Serverless PostgreSQL with connection pooling & JSONB"],
            ["Security", "JWT HS256 + bcrypt + RateLimit", "Stateless auth, RBAC enforcement, brute-force protection"],
            ["Docs & Deck", "ReportLab + python-pptx + Mermaid", "Automated academic PDF, 15-slide PPTX, & architecture diagrams"],
        ], col_widths=[avail_w * 0.20, avail_w * 0.32, avail_w * 0.48]),
    ])

    # 17. SRS
    add_page([
        h1(17, "Software Requirements Specification (SRS)"),
        Paragraph("17.1 Functional Requirements", s_h2),
        b("<b>FR-01 Authentication & RBAC:</b> Users can register as farmers or sign in with JWT tokens; admin endpoints enforce strict role checks (HTTP 403 for non-admins)."),
        b("<b>FR-02 Land & Crop CRUD:</b> Farmers manage multiple fields, soil test parameters, and crop cycles with growth stage timelines."),
        b("<b>FR-03 Rule-Based Crop Advisory:</b> Evaluate 10 crops against database-stored rules and persist recommendation history."),
        b("<b>FR-04 Weather & Irrigation:</b> Fetch 7-day forecasts, generate alerts, schedule irrigations, mark completions, and log water liters."),
        b("<b>FR-05 Finance & Reports:</b> Record categorized expenses, harvests, and sales; compute Net Profit; export 8 report types as CSV/PDF."),
        Paragraph("17.2 Non-Functional Requirements", s_h2),
        b("<b>Security:</b> Zero database credentials or API secrets exposed in frontend bundles; passwords hashed with bcrypt."),
        b("<b>Availability & Resilience:</b> Weather service falls back gracefully to the latest cached Neon PostgreSQL record on external timeout."),
        b("<b>Usability:</b> Bilingual English & Telugu switcher, dark mode, loading skeletons, empty states, and confirmation dialogs."),
    ])

    # 18. System Architecture
    add_page([
        h1(18, "System Architecture"),
        p("AgriSmart follows a clean three-tier client-server architecture separating the React presentation SPA, the stateless Go/Gin REST API layer, and the Neon PostgreSQL persistence layer alongside the external Open-Meteo API."),
        fit_image(DIAG_DIR / "01_system_architecture.png", avail_w, 130 * mm),
        Paragraph("Figure 18.1: AgriSmart Three-Tier System Architecture", s_caption),
    ])

    # 19. Block Diagram
    add_page([
        h1(19, "Block Diagram"),
        p("The block diagram below illustrates the functional decomposition of Farmer and Administrator interactions flowing through the authentication gateway into specialized domain modules backed by Neon PostgreSQL."),
        fit_image(DIAG_DIR / "02_block_diagram.png", avail_w, 130 * mm),
        Paragraph("Figure 19.1: AgriSmart Functional Block Diagram", s_caption),
    ])

    # 20. Data Flow Diagrams
    add_page([
        h1(20, "Data Flow Diagrams (Level 0, Level 1 & Level 2)"),
        fit_image(DIAG_DIR / "03_dfd_level_0.png", avail_w, 50 * mm),
        Paragraph("Figure 20.1: DFD Level 0 (Context Diagram)", s_caption),
        fit_image(DIAG_DIR / "04_dfd_level_1.png", avail_w, 62 * mm),
        Paragraph("Figure 20.2: DFD Level 1 (Core Process Decomposition)", s_caption),
        fit_image(DIAG_DIR / "05_dfd_level_2.png", avail_w, 46 * mm),
        Paragraph("Figure 20.3: DFD Level 2 (Crop Recommendation Subsystem)", s_caption),
    ])

    # 21. ER Diagram
    add_page([
        h1(21, "Entity Relationship (ER) Diagram"),
        p("The relational data model links identity (`roles`, `users`, `farmer_profiles`), farm assets (`farms`, `agricultural_fields`, `soil_records`), cultivation (`crop_master`, `crop_cycles`, `crop_health_records`), irrigation (`irrigation_schedules`, `irrigation_logs`), finance (`expenses`, `harvest_records`, `income_records`), and platform governance."),
        fit_image(DIAG_DIR / "06_er_diagram.png", avail_w, 135 * mm),
        Paragraph("Figure 21.1: Entity Relationship Diagram of Core AgriSmart Tables", s_caption),
    ])

    # 22. UML Diagrams
    add_page([
        h1(22, "UML Diagrams (Use Case, Class, Sequence & Activity)"),
        make_table([
            [fit_image(DIAG_DIR / "07_use_case_diagram.png", avail_w * 0.47, 65 * mm),
             fit_image(DIAG_DIR / "08_class_diagram.png", avail_w * 0.47, 65 * mm)],
            [Paragraph("Figure 22.1: Use Case Diagram", s_caption),
             Paragraph("Figure 22.2: Backend Class Diagram", s_caption)],
            [fit_image(DIAG_DIR / "09_sequence_diagram.png", avail_w * 0.47, 65 * mm),
             fit_image(DIAG_DIR / "10_activity_diagram.png", avail_w * 0.47, 65 * mm)],
            [Paragraph("Figure 22.3: Sequence Diagram (Dashboard & Weather)", s_caption),
             Paragraph("Figure 22.4: User Activity Diagram", s_caption)],
        ], col_widths=[avail_w * 0.5, avail_w * 0.5]),
    ])

    # 23. Database Design
    add_page([
        h1(23, "Database Design (24 Neon PostgreSQL Tables)"),
        fit_image(DIAG_DIR / "12_database_architecture.png", avail_w, 72 * mm),
        Paragraph("Figure 23.1: 24-Table Database Domain Grouping", s_caption),
        make_table([
            ["Domain Group", "Tables Implemented in 001_initial_schema.sql"],
            ["Identity & Profiles (3)", "roles, users, farmer_profiles"],
            ["Land & Soil (3)", "farms, agricultural_fields, soil_records"],
            ["Crops & Advisory (5)", "crop_master, crop_cycles, crop_recommendation_rules, crop_recommendations, crop_health_records"],
            ["Irrigation & Weather (3)", "irrigation_schedules, irrigation_logs, weather_records"],
            ["Market & Finance (4)", "market_prices, expenses, harvest_records, income_records"],
            ["Governance & System (6)", "government_schemes, announcements, notifications, uploaded_files, audit_logs, system_settings"],
        ], col_widths=[avail_w * 0.30, avail_w * 0.70]),
    ])

    # 24. Module Descriptions
    add_page([
        h1(24, "Module Descriptions"),
        make_table([
            ["Module", "Key Capabilities Implemented"],
            ["Farmer Dashboard", "Displays land area, active crops, upcoming irrigations, weather, expense, revenue, profit, harvest charts, activities, & seasonal crops."],
            ["Land & Soil Mgmt", "Multi-field CRUD (area, soil, irrigation source, ownership, crop history) + NPK/pH soil lab test logging."],
            ["Crop Management", "Tracks sowing/harvest dates, 8-stage visual growth timeline, expected vs actual yield, image upload, and notes."],
            ["Crop Advisory", "Rule-based suitability engine evaluating 10 crops with scores, matched/limiting factors, and history."],
            ["Weather Monitoring", "Open-Meteo live current & 7-day forecast, severe alerts, agri advisories, and PostgreSQL fallback cache."],
            ["Irrigation Mgmt", "Create schedules with reminders, mark complete (auto-logging water liters), and view water usage charts."],
            ["Crop Health", "Log visible symptoms, upload photos, match against curated disease library (honest non-AI disclaimer)."],
            ["Market Prices", "Searchable crop/yard min-modal-max prices, historical modal trend line chart, and clear source labels."],
            ["Finance & Reports", "8 expense categories, harvest & sales logging, automatic Net Profit, plus 8 CSV/PDF exportable reports."],
            ["Admin Portal", "Farmer status toggle, crop/rule editor, market price CRUD, scheme lifecycle, announcements, audit logs, & settings."],
        ], col_widths=[avail_w * 0.24, avail_w * 0.76]),
    ])

    # 25. Algorithm & Methodology
    add_page([
        h1(25, "Algorithm and Methodology"),
        p("AgriSmart employs an Agile iterative engineering methodology combined with deterministic business-logic pipelines on the backend:"),
        b("<b>1. Schema-First Data Modeling:</b> All 24 tables, foreign keys, check constraints, and indexes are provisioned idempotently via `001_initial_schema.sql` and seeded with `002_seed_data.sql` + bcrypt user seeding."),
        b("<b>2. Stateless JWT Request Pipeline:</b> Incoming requests pass sequentially through Error Recovery, Structured JSON Logging, CORS Origin Enforcement, Token-Bucket Rate Limiting, JWT Signature Verification, and Role-Based Authorization."),
        b("<b>3. Weather Caching & Resilience Strategy:</b> `FetchWeather` checks `weather_records` for entries newer than 30 minutes before calling Open-Meteo; on external failure, it gracefully serves the last cached row marked `is_fallback_cache: true`."),
        b("<b>4. Automatic Financial Reconciliation:</b> Server-side SQL aggregations compute `Total Revenue - Total Expenses` dynamically across all-time, monthly, and seasonal groupings without stale denormalized totals."),
    ])

    # 26. Crop Recommendation Logic
    add_page([
        h1(26, "Crop Recommendation Logic (Rule-Based Engine)"),
        p("The recommendation engine evaluates every active rule in `crop_recommendation_rules` deterministically (non-ML) across four weighted dimensions summing to 100 points: Soil Match (25), Soil pH Proximity (20), Climate Band—Temp/Rain/Humidity (30), and Season & Water Availability (25)."),
        fit_image(DIAG_DIR / "11_crop_recommendation_flowchart.png", avail_w, 118 * mm),
        Paragraph("Figure 26.1: Deterministic Rule-Based Crop Recommendation Flowchart", s_caption),
    ])

    # 27. Frontend Implementation
    add_page([
        h1(27, "Frontend Implementation"),
        p("The React 19 + TypeScript SPA (`frontend/src/`) is organized into modular contexts, reusable UI primitives, and role-scoped page views:"),
        b("<b>Contexts (`src/context/`):</b> `AuthContext` manages JWT persistence and `/auth/me` hydration; `LangContext` switches instantaneously between English (`en.ts`) and Telugu (`te.ts`); `ThemeContext` toggles Tailwind dark mode; `ToastContext` renders animated status notifications."),
        b("<b>UI Primitives (`src/components/ui/Primitives.tsx`):</b> Reusable `StatCard`, `SkeletonGrid`, `EmptyState`, `Badge`, `Modal`, `ConfirmDialog`, and `Pagination` components."),
        b("<b>Data Visualization & Export:</b> Interactive `Recharts` (Pie, Bar, Area, Line) visualizations plus client-side formatted PDF export via `jsPDF` & `jspdf-autotable` and server-side CSV downloads."),
        b("<b>SEO & Public Portal:</b> `index.html` embeds Open Graph metadata and JSON-LD `SoftwareApplication` schema alongside `public/robots.txt` and `public/sitemap.xml`."),
    ])

    # 28. Backend Implementation
    add_page([
        h1(28, "Backend Implementation"),
        p("The Go 1.27 backend (`backend/`) follows standard clean package layout:"),
        make_table([
            ["Package Path", "Responsibility"],
            ["cmd/server/main.go", "Initializes config, Neon pgxpool, migrations, demo seed, Gin router, and HTTP server (:8080)"],
            ["cmd/migrate/main.go", "Standalone CLI runner for SQL migrations and seed execution"],
            ["internal/config", "Loads .env variables (PORT, DATABASE_URL, JWT_SECRET, CORS, rate limits)"],
            ["internal/database", "pgxpool connection manager, versioned SQL runner, and idempotent bcrypt demo seeder"],
            ["internal/middleware", "JWT HS256 AuthRequired, RequireRole RBAC, IP rate limiter, CORS, panic recovery, JSON logger"],
            ["internal/services", "Deterministic EvaluateCropRules engine, Open-Meteo WeatherService, audit & notification helpers"],
            ["internal/handlers", "12 modular REST handler files covering every Farmer, Public, Upload, Report, & Admin workflow"],
        ], col_widths=[avail_w * 0.30, avail_w * 0.70]),
    ])

    # 29. API Implementation
    add_page([
        h1(29, "API Implementation"),
        p("All backend endpoints are versioned under `/api/v1` and return structured JSON (or `text/csv` for CSV report downloads):"),
        make_table([
            ["Method & Route", "Auth / Role", "Purpose"],
            ["GET /api/v1/health", "Public", "Verify API & Neon PostgreSQL connectivity"],
            ["POST /api/v1/auth/register & /login", "Public", "Register farmer account / issue signed JWT"],
            ["GET|PUT /api/v1/auth/me, /profile", "Authenticated", "Fetch & update user profile, coordinates, & language"],
            ["GET|POST|PUT|DELETE /api/v1/fields", "Farmer / Admin", "Paginated search/filter & CRUD for agricultural_fields"],
            ["GET|POST|PUT|DELETE /api/v1/crop-cycles", "Farmer / Admin", "Crop cultivation lifecycle & growth stage management"],
            ["POST /api/v1/recommendations/evaluate", "Farmer / Admin", "Run rule-based crop suitability scoring & persist history"],
            ["GET /api/v1/weather", "Authenticated", "Open-Meteo 7-day forecast + advisories + DB fallback"],
            ["GET|POST /api/v1/irrigation/...", "Farmer / Admin", "Schedules, mark-complete water logging, & analytics"],
            ["GET|POST /api/v1/finance/overview, /expenses, /income", "Farmer / Admin", "Expenses, harvests, sales, & Net Profit calculation"],
            ["GET /api/v1/reports/:type", "Authenticated", "Generate 8 report datasets in JSON or downloadable CSV"],
            ["/api/v1/admin/*", "Admin Only", "Farmers, crop rules, market prices, schemes, announcements, audit logs"],
        ], col_widths=[avail_w * 0.38, avail_w * 0.18, avail_w * 0.44]),
    ])

    # 30. Security Implementation
    add_page([
        h1(30, "Security Implementation"),
        p("AgriSmart enforces defense-in-depth security controls across all layers:"),
        b("<b>Credential Isolation:</b> Neon PostgreSQL `DATABASE_URL` and `JWT_SECRET` exist solely in backend `.env` (excluded via `.gitignore`) and are never bundled into the Vite frontend."),
        b("<b>Password Security:</b> User passwords are salted and hashed with `golang.org/x/crypto/bcrypt` (`DefaultCost`)."),
        b("<b>JWT & RBAC Enforcement:</b> HS256 signed JWT tokens carry `user_id`, `email`, and `role`; `RequireRole(\"admin\")` returns HTTP `403 Forbidden` if a farmer token attempts administrative actions."),
        b("<b>Ownership Scoping:</b> Farmer queries filter strictly by `WHERE user_id = $1` extracted from verified JWT claims, preventing Insecure Direct Object Reference (IDOR) access."),
        b("<b>Rate Limiting & Validation:</b> Token-bucket rate limiting (`x/time/rate`) protects against request floods, while Gin struct binding rejects malformed inputs with HTTP `400 Bad Request`."),
        b("<b>Audit Trail:</b> Authentication, field creation, settings changes, and farmer status updates are persisted in `audit_logs`."),
    ])

    # 31. Testing Methodology
    add_page([
        h1(31, "Testing Methodology"),
        p("Verification of AgriSmart was executed across four automated testing layers against the live Neon PostgreSQL database and running servers:"),
        b("<b>1. Unit Testing (`go test ./internal/services`):</b> Validated deterministic crop suitability ranking (`TestEvaluateCropRulesPaddyTopMatch`) and weather alert/advisory generation (`TestBuildAgriAdvisoriesAlerts`)."),
        b("<b>2. API & Integration Testing (`go test ./cmd/server`):</b> Executed `TestAPIEndpointsAuthRBACAndCRUD` directly against Neon PostgreSQL using `httptest`, verifying HTTP `200`, `201`, `400`, `401`, `403`, and `404` status codes."),
        b("<b>3. Frontend Type & Bundle Verification:</b> Executed `tsc -b && vite build` to verify strict TypeScript compilation across all pages and components."),
        b("<b>4. End-to-End Browser Verification (Headless Chrome):</b> Automated Playwright-Core traversal of public, farmer, and admin routes, bilingual Telugu + dark mode toggles, recommendation execution, live weather loading, and mobile viewport (`390x844`) rendering with zero console or HTTP 5xx errors."),
    ])

    # 32. Test Cases
    add_page([
        h1(32, "Executed Test Cases & Verification Results"),
        make_table([
            ["Test ID", "Test Scenario", "Expected Outcome", "Observed Result"],
            ["TC-01", "GET /api/v1/health (Neon DB ping)", "HTTP 200 status=ok", "PASS (200 OK)"],
            ["TC-02", "GET /api/v1/fields without JWT", "HTTP 401 Unauthorized", "PASS (401)"],
            ["TC-03", "GET /api/v1/nonexistent-route", "HTTP 404 Not Found", "PASS (404)"],
            ["TC-04", "POST /api/v1/auth/login (Farmer)", "HTTP 200 + JWT token", "PASS (200 OK)"],
            ["TC-05", "Farmer accessing GET /admin/dashboard", "HTTP 403 Forbidden (RBAC)", "PASS (403)"],
            ["TC-06", "POST /fields with negative area (-5)", "HTTP 400 Bad Request", "PASS (400)"],
            ["TC-07", "POST /fields then DELETE /fields/:id", "201 Created -> 200 Deleted", "PASS (Neon CRUD)"],
            ["TC-08", "POST /recommendations/evaluate", "HTTP 200 ranked 10 crops", "PASS (200 OK)"],
            ["TC-09", "Admin Login + GET /admin/dashboard", "HTTP 200 system stats", "PASS (200 OK)"],
            ["TC-10", "Service Unit Tests (Rules & Weather)", "All assertions pass", "PASS (2/2 tests)"],
            ["TC-11", "Frontend tsc -b && vite build", "Zero TS/build errors", "PASS (2267 modules)"],
            ["TC-12", "E2E Headless Chrome (16 screens + mobile)", "0 JS/5xx errors", "PASS (0 errors)"],
        ], col_widths=[avail_w * 0.11, avail_w * 0.36, avail_w * 0.28, avail_w * 0.25]),
    ])

    # 33. Application Screenshots (Part 1 - Page 33, with extra gallery on 34 or combine cleanly — wait: remember each section 1..40 maps to page 1..40! Let's show 4 crisp screenshots on Page 33 and 2 more in Results & Discussion on Page 34!)
    add_page([
        h1(33, "Application Screenshots"),
        make_table([
            [fit_image(SHOT_DIR / "03_farmer_dashboard.png", avail_w * 0.47, 62 * mm),
             fit_image(SHOT_DIR / "04_land_management.png", avail_w * 0.47, 62 * mm)],
            [Paragraph("Figure 33.1: Farmer Dashboard & Charts", s_caption),
             Paragraph("Figure 33.2: Land & Soil Management", s_caption)],
            [fit_image(SHOT_DIR / "06_crop_recommendations.png", avail_w * 0.47, 62 * mm),
             fit_image(SHOT_DIR / "07_weather_monitoring.png", avail_w * 0.47, 62 * mm)],
            [Paragraph("Figure 33.3: Rule-Based Crop Recommendation", s_caption),
             Paragraph("Figure 33.4: Live Open-Meteo Weather Monitoring", s_caption)],
        ], col_widths=[avail_w * 0.5, avail_w * 0.5]),
    ])

    # 34. Results and Discussion
    add_page([
        h1(34, "Results and Discussion"),
        p("The completed AgriSmart system was deployed locally against the live Neon Serverless PostgreSQL cluster and verified end-to-end. All 24 schema tables migrated cleanly, sample seed records loaded idempotently, live Open-Meteo weather forecasts fetched and cached in PostgreSQL, and the deterministic recommendation engine produced accurate suitability rankings."),
        make_table([
            [fit_image(SHOT_DIR / "09_finance_analytics.png", avail_w * 0.47, 56 * mm),
             fit_image(SHOT_DIR / "14_admin_dashboard.png", avail_w * 0.47, 56 * mm)],
            [Paragraph("Figure 34.1: Expense, Harvest & Net Profit Analytics", s_caption),
             Paragraph("Figure 34.2: Administrator System Analytics", s_caption)],
        ], col_widths=[avail_w * 0.5, avail_w * 0.5]),
        Spacer(1, 3 * mm),
        make_table([
            [fit_image(SHOT_DIR / "13_telugu_dark_mode.png", avail_w * 0.47, 48 * mm),
             fit_image(SHOT_DIR / "12_reports_export.png", avail_w * 0.47, 48 * mm)],
            [Paragraph("Figure 34.3: Telugu Language & Dark Mode", s_caption),
             Paragraph("Figure 34.4: CSV / PDF Reports Center", s_caption)],
        ], col_widths=[avail_w * 0.5, avail_w * 0.5]),
    ])

    # 35. Advantages
    add_page([
        h1(35, "Advantages"),
        b("<b>End-to-End Persistence:</b> Every dashboard card, chart, and report reads real relational data from Neon PostgreSQL."),
        b("<b>Transparent Advisory Logic:</b> Farmers see exact matched and limiting agronomic factors instead of opaque scores, and administrators can tune thresholds live."),
        b("<b>High Performance & Type Safety:</b> Go + Gin handles concurrent API traffic efficiently while TypeScript prevents frontend contract drift."),
        b("<b>Resilient Weather Integration:</b> Database caching prevents repeated external requests and gracefully serves last known conditions during API outages."),
        b("<b>Bilingual & Responsive Accessibility:</b> Full English and Telugu interface with light/dark mode and mobile responsiveness."),
        b("<b>Auditability & Exportability:</b> Built-in audit logs and 8 instant CSV/PDF reports support transparent farm accounting."),
    ])

    # 36. Limitations
    add_page([
        h1(36, "Limitations"),
        b("<b>No Automated Image Pathology ML Model:</b> Crop health monitoring relies on farmer symptom descriptions, photo archiving, and curated disease library matching rather than a trained computer-vision classifier."),
        b("<b>Curated Sample Market Prices:</b> Without an active paid/authorized APMC Mandi API feed, market benchmarks rely on administrator-maintained records clearly labeled as sample/manual entries."),
        b("<b>Single-Instance Local File Uploads:</b> Uploaded crop photos are stored on the server disk (`/uploads`); multi-replica cloud deployments should mount shared object storage."),
        b("<b>Connectivity Requirement:</b> Live synchronization with Neon PostgreSQL requires internet access on the API host."),
    ])

    # 37. Future Enhancements
    add_page([
        h1(37, "Future Enhancements"),
        b("<b>IoT Soil Moisture & Weather Sensor Integration:</b> Ingest MQTT telemetry from field-deployed soil moisture and EC sensors to automate irrigation triggers."),
        b("<b>Authorized e-NAM / Agmarknet API Sync:</b> Scheduled Go cron workers to fetch official daily mandi prices directly into `market_prices`."),
        b("<b>Validated Plant Pathology ML Pipeline:</b> Train and evaluate a genuine vision model with calibrated confidence intervals for leaf disease screening."),
        b("<b>Object Storage (Cloudflare R2 / S3):</b> Offload uploaded crop photos to durable cloud object storage."),
        b("<b>SMS / WhatsApp Irrigation Alerts:</b> Deliver scheduled irrigation and severe weather alerts to feature phones."),
    ])

    # 38. Deployment Procedure
    add_page([
        h1(38, "Deployment Procedure"),
        fit_image(DIAG_DIR / "13_deployment_architecture.png", avail_w, 68 * mm),
        Paragraph("Figure 38.1: Production Deployment Architecture (Cloudflare Tunnel + Neon PostgreSQL)", s_caption),
        p("<b>Step 1:</b> Configure `.env` with Neon PostgreSQL `DATABASE_URL` (`?sslmode=require`), a 64-character `JWT_SECRET`, and `GIN_MODE=release`."),
        p("<b>Step 2:</b> Build and run the native Go API binary (`go build -o agrismart-api ./cmd/server`, which runs migrations automatically on startup)."),
        p("<b>Step 3:</b> Build the static React bundle (`npm run build` in `frontend/`) and serve `dist/` via Nginx, Caddy, or Cloudflare Pages."),
        p("<b>Step 4:</b> Expose securely over HTTPS using `cloudflared tunnel --config cloudflared-config.yml run agrismart`."),
    ])

    # 39. Conclusion
    add_page([
        h1(39, "Conclusion"),
        p("<b>AgriSmart</b> successfully delivers a complete, production-ready Smart Agriculture Management and Crop Advisory web application integrating React, TypeScript, Vite, Tailwind CSS, Recharts, Go (Gin), and Neon PostgreSQL."),
        p("Every functional requirement—from multi-field land management, crop growth timelines, deterministic rule-based crop recommendations, live Open-Meteo weather advisories, and smart irrigation scheduling to crop health reference tracking, market price monitoring, Net Profit accounting, government schemes, notifications, bilingual English/Telugu UX, and CSV/PDF reporting—has been implemented, connected to a 24-table relational database, and verified through automated backend integration tests and headless Chromium end-to-end testing."),
    ])

    # 40. References
    add_page([
        h1(40, "References"),
        make_table([
            ["#", "Reference Source / Official Documentation"],
            ["1", "Go Programming Language Documentation (go.dev/doc) – v1.27"],
            ["2", "Gin Web Framework Documentation (gin-gonic.com/docs) – v1.10"],
            ["3", "pgx – PostgreSQL Driver and Toolkit for Go (github.com/jackc/pgx)"],
            ["4", "Neon Serverless PostgreSQL Documentation (neon.tech/docs)"],
            ["5", "React 19 & TypeScript Official Documentation (react.dev, typescriptlang.org)"],
            ["6", "Tailwind CSS v4 & Vite Documentation (tailwindcss.com, vite.dev)"],
            ["7", "Open-Meteo Weather Forecast API Documentation (open-meteo.com/en/docs)"],
            ["8", "PM-KISAN & PMFBY Official Government Portals (pmkisan.gov.in, pmfby.gov.in)"],
            ["9", "PMKSY Per Drop More Crop & Soil Health Card Portals (pmksy.gov.in, soilhealth.dac.gov.in)"],
        ], col_widths=[12 * mm, avail_w - 12 * mm]),
    ])

    doc.build(pages)
    reader = PdfReader(str(OUT_PDF))
    print(f"Generated {OUT_PDF} with {len(reader.pages)} pages.")


if __name__ == "__main__":
    build_pdf()
