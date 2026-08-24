-- =====================================================================
-- EGX AI Copilot — MVP Database Schema (PostgreSQL + TimescaleDB)
-- =====================================================================
-- Trimmed from the full 17-document schema to the MVP scope only, per
-- the recommended build order:
--   users, user_preferences, sectors, companies, price_history,
--   market_indices, financial_statements, financial_ratios,
--   smart_scores, company_health_scores, valuations,
--   technical_indicators, portfolios, portfolio_holdings, watchlists,
--   watchlist_items, news_articles, news_stock_links,
--   ai_output_audit_log.
-- Phase 2/3 tables (chat, alerts, journal, timeline, scenarios,
-- embeddings, disclosures, admin) are intentionally left out for now.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- TimescaleDB is the recommended production setup (see docker-compose.yml,
-- which uses the timescaledb-ha image) but is optional here: local/dev
-- Postgres without the extension falls back to a plain table.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'timescaledb') THEN
        CREATE EXTENSION IF NOT EXISTS timescaledb;
    END IF;
END $$;

-- =====================================================================
-- 1) المستخدمين والتفضيلات
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) UNIQUE,
    phone           VARCHAR(20) UNIQUE,
    password_hash   TEXT NOT NULL,
    display_name    VARCHAR(100),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    is_active       BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT chk_email_or_phone CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id                        UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    theme                          VARCHAR(10) NOT NULL DEFAULT 'dark',
    language                       VARCHAR(5)  NOT NULL DEFAULT 'ar',
    push_notifications_enabled     BOOLEAN NOT NULL DEFAULT true,
    email_notifications_enabled    BOOLEAN NOT NULL DEFAULT true,
    updated_at                     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- 2) الشركات وبيانات السوق
-- =====================================================================

CREATE TABLE IF NOT EXISTS sectors (
    id      SERIAL PRIMARY KEY,
    name_ar VARCHAR(100) NOT NULL,
    name_en VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS companies (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticker       VARCHAR(20) UNIQUE NOT NULL,
    name_ar      VARCHAR(255) NOT NULL,
    name_en      VARCHAR(255),
    sector_id    INT REFERENCES sectors(id),
    summary_ar   TEXT,
    listed_date  DATE,
    is_active    BOOLEAN NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_companies_sector ON companies(sector_id);
CREATE INDEX IF NOT EXISTS idx_companies_ticker  ON companies(ticker);

CREATE TABLE IF NOT EXISTS price_history (
    company_id  UUID NOT NULL REFERENCES companies(id),
    ts          TIMESTAMPTZ NOT NULL,
    open        NUMERIC(12,3),
    high        NUMERIC(12,3),
    low         NUMERIC(12,3),
    close       NUMERIC(12,3) NOT NULL,
    volume      BIGINT,
    PRIMARY KEY (company_id, ts)
);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') THEN
        PERFORM create_hypertable('price_history', 'ts', if_not_exists => TRUE);
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_price_company_ts ON price_history(company_id, ts DESC);

CREATE TABLE IF NOT EXISTS market_indices (
    id          SERIAL PRIMARY KEY,
    index_code  VARCHAR(20) NOT NULL,
    ts          TIMESTAMPTZ NOT NULL,
    value       NUMERIC(14,3) NOT NULL,
    change_pct  NUMERIC(6,3)
);
CREATE INDEX IF NOT EXISTS idx_indices_code_ts ON market_indices(index_code, ts DESC);

-- =====================================================================
-- 3) القوائم المالية والنسب
-- =====================================================================

CREATE TABLE IF NOT EXISTS financial_statements (
    id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id             UUID NOT NULL REFERENCES companies(id),
    period_type            VARCHAR(10) NOT NULL,
    period_end             DATE NOT NULL,
    revenue                NUMERIC(18,2),
    net_profit             NUMERIC(18,2),
    operating_profit       NUMERIC(18,2),
    total_debt             NUMERIC(18,2),
    total_equity           NUMERIC(18,2),
    operating_cash_flow    NUMERIC(18,2),
    free_cash_flow         NUMERIC(18,2),
    source_document_url    TEXT,
    ingested_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, period_type, period_end)
);
CREATE INDEX IF NOT EXISTS idx_financials_company_period
    ON financial_statements(company_id, period_end DESC);

CREATE TABLE IF NOT EXISTS financial_ratios (
    financial_statement_id UUID PRIMARY KEY REFERENCES financial_statements(id) ON DELETE CASCADE,
    pe_ratio                NUMERIC(8,2),
    roe                     NUMERIC(6,3),
    debt_to_equity          NUMERIC(6,3),
    profit_margin           NUMERIC(6,3),
    revenue_growth_yoy      NUMERIC(6,3),
    computed_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- 4) طبقة تحليل الذكاء الاصطناعي (Smart Score + مشتقاته)
-- =====================================================================

CREATE TABLE IF NOT EXISTS smart_scores (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id              UUID NOT NULL REFERENCES companies(id),
    score                   NUMERIC(5,2) NOT NULL CHECK (score BETWEEN 0 AND 100),
    financial_component     NUMERIC(5,2),
    management_component    NUMERIC(5,2),
    valuation_component     NUMERIC(5,2),
    technical_component     NUMERIC(5,2),
    news_component          NUMERIC(5,2),
    sentiment_component     NUMERIC(5,2),
    explanation_ar          TEXT,
    computed_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_smart_scores_company_time
    ON smart_scores(company_id, computed_at DESC);

CREATE TABLE IF NOT EXISTS company_health_scores (
    id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id           UUID NOT NULL REFERENCES companies(id),
    profitability_score  NUMERIC(3,1) CHECK (profitability_score BETWEEN 0 AND 10),
    debt_score           NUMERIC(3,1) CHECK (debt_score BETWEEN 0 AND 10),
    cash_flow_score      NUMERIC(3,1) CHECK (cash_flow_score BETWEEN 0 AND 10),
    growth_score         NUMERIC(3,1) CHECK (growth_score BETWEEN 0 AND 10),
    computed_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_health_company_time
    ON company_health_scores(company_id, computed_at DESC);

CREATE TABLE IF NOT EXISTS valuations (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id          UUID NOT NULL REFERENCES companies(id),
    current_price       NUMERIC(12,3),
    fair_value          NUMERIC(12,3),
    valuation_gap_pct   NUMERIC(6,2),
    method              VARCHAR(30),
    assumptions_ar      TEXT,
    computed_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS technical_indicators (
    id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id            UUID NOT NULL REFERENCES companies(id),
    trend                 VARCHAR(15),
    support_level         NUMERIC(12,3),
    resistance_level      NUMERIC(12,3),
    momentum_probability  NUMERIC(5,2),
    computed_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- 5) الأخبار
-- =====================================================================

CREATE TABLE IF NOT EXISTS news_articles (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_name   VARCHAR(100),
    source_url    TEXT,
    published_at  TIMESTAMPTZ,
    original_text TEXT,
    summary_ar    TEXT,
    sentiment     VARCHAR(10),
    impact_level  VARCHAR(10),
    ingested_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS news_stock_links (
    news_id          UUID REFERENCES news_articles(id) ON DELETE CASCADE,
    company_id       UUID REFERENCES companies(id),
    relevance_score  NUMERIC(4,3),
    PRIMARY KEY (news_id, company_id)
);

-- =====================================================================
-- 6) المحفظة وقوائم المتابعة
-- =====================================================================

CREATE TABLE IF NOT EXISTS portfolios (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES users(id),
    name        VARCHAR(100) NOT NULL DEFAULT 'محفظتي',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS portfolio_holdings (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    portfolio_id   UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    company_id     UUID NOT NULL REFERENCES companies(id),
    quantity       NUMERIC(14,4) NOT NULL,
    avg_cost       NUMERIC(12,3) NOT NULL,
    purchase_date  DATE,
    UNIQUE (portfolio_id, company_id)
);

CREATE TABLE IF NOT EXISTS watchlists (
    id       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id  UUID NOT NULL REFERENCES users(id),
    name     VARCHAR(100) NOT NULL DEFAULT 'المتابعة'
);

CREATE TABLE IF NOT EXISTS watchlist_items (
    watchlist_id  UUID REFERENCES watchlists(id) ON DELETE CASCADE,
    company_id    UUID REFERENCES companies(id),
    added_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (watchlist_id, company_id)
);

-- =====================================================================
-- 7) سجل مراجعة مخرجات الذكاء الاصطناعي (Audit)
-- مطلوب من أول Prompt يشتغل في الـ MVP (شرح Smart Score)
-- =====================================================================

CREATE TABLE IF NOT EXISTS ai_output_audit_log (
    id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    output_type        VARCHAR(30),
    reference_id       UUID,
    original_content    TEXT,
    corrected_content   TEXT,
    corrected_by        UUID REFERENCES users(id),
    corrected_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
