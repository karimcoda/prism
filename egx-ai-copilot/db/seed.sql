-- =====================================================================
-- EGX AI Copilot — Seed data for local development
-- Sectors + a handful of real EGX tickers matching the mockups, with
-- enough financial/score data to exercise the MVP API end-to-end.
-- =====================================================================

INSERT INTO sectors (name_ar, name_en) VALUES
    ('الصناعات الهندسية', 'Engineering Industries'),
    ('الأسمدة', 'Fertilizers'),
    ('البنوك', 'Banks'),
    ('الحديد والصلب', 'Iron & Steel'),
    ('العقارات', 'Real Estate'),
    ('الصناعات الكهربائية', 'Electrical Industries')
ON CONFLICT DO NOTHING;

INSERT INTO companies (ticker, name_ar, name_en, sector_id, summary_ar, listed_date)
SELECT 'MPCI', 'الصناعات الهندسية المصرية', 'Middle East Portacabin Co.',
       (SELECT id FROM sectors WHERE name_ar = 'الصناعات الهندسية'),
       'شركة تعمل في تصنيع المعدات الهندسية للقطاع الصناعي، ومدرجة في EGX منذ أكثر من 15 عامًا.',
       '2008-03-01'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE ticker = 'MPCI');

INSERT INTO companies (ticker, name_ar, name_en, sector_id, summary_ar, listed_date)
SELECT 'EGAL', 'مصر للألومنيوم', 'Egypt Aluminium',
       (SELECT id FROM sectors WHERE name_ar = 'الأسمدة'),
       'شركة رائدة في إنتاج الألومنيوم، بسيولة مرتفعة ونمو ثابت في الأرباح.',
       '1998-06-15'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE ticker = 'EGAL');

INSERT INTO companies (ticker, name_ar, name_en, sector_id, summary_ar, listed_date)
SELECT 'COMI', 'البنك التجاري الدولي', 'Commercial International Bank',
       (SELECT id FROM sectors WHERE name_ar = 'البنوك'),
       'أكبر بنك خاص في مصر من حيث الأصول، مدرج في EGX منذ عقود.',
       '1993-01-01'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE ticker = 'COMI');

INSERT INTO companies (ticker, name_ar, name_en, sector_id, summary_ar, listed_date)
SELECT 'EZDK', 'الحديد والصلب المصرية (عز الدخيلة)', 'Ezz Dekhela Steel',
       (SELECT id FROM sectors WHERE name_ar = 'الحديد والصلب'),
       'من أكبر منتجي الصلب في مصر، متأثرة بأسعار الحديد العالمية.',
       '1997-11-20'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE ticker = 'EZDK');

INSERT INTO companies (ticker, name_ar, name_en, sector_id, summary_ar, listed_date)
SELECT 'TMGH', 'طلعت مصطفى القابضة', 'Talaat Moustafa Group',
       (SELECT id FROM sectors WHERE name_ar = 'العقارات'),
       'واحدة من أكبر شركات التطوير العقاري في مصر.',
       '2007-05-10'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE ticker = 'TMGH');

INSERT INTO companies (ticker, name_ar, name_en, sector_id, summary_ar, listed_date)
SELECT 'SWDY', 'السويدي إليكتريك', 'Elsewedy Electric',
       (SELECT id FROM sectors WHERE name_ar = 'الصناعات الكهربائية'),
       'شركة صناعية وتصديرية كبرى في قطاع الكابلات والحلول الكهربائية.',
       '2011-05-22'
WHERE NOT EXISTS (SELECT 1 FROM companies WHERE ticker = 'SWDY');

-- ===== Market indices (latest snapshot) =====
INSERT INTO market_indices (index_code, ts, value, change_pct) VALUES
    ('EGX30', now(), 24832.0, 1.4),
    ('EGX70', now(), 6140.0, 0.6),
    ('EGX100', now(), 4981.0, -0.2);

-- ===== Price history (last close, minimal single point per ticker) =====
INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
SELECT id, now(), 94.0, 96.2, 93.5, 95.0, 1250000 FROM companies WHERE ticker = 'MPCI';
INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
SELECT id, now(), 59.0, 61.5, 58.7, 60.8, 2100000 FROM companies WHERE ticker = 'EGAL';
INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
SELECT id, now(), 61.5, 62.4, 60.9, 61.0, 3400000 FROM companies WHERE ticker = 'COMI';
INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
SELECT id, now(), 22.9, 23.4, 22.6, 22.7, 1800000 FROM companies WHERE ticker = 'EZDK';
INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
SELECT id, now(), 33.2, 33.6, 32.4, 32.6, 950000 FROM companies WHERE ticker = 'TMGH';
INSERT INTO price_history (company_id, ts, open, high, low, close, volume)
SELECT id, now(), 78.0, 81.2, 77.5, 80.9, 1400000 FROM companies WHERE ticker = 'SWDY';

-- ===== Financial statements + ratios (latest annual period, MPCI matches
-- the worked example in 09-Smart-Score-Formulas.md) =====
WITH mpci AS (
    INSERT INTO financial_statements (company_id, period_type, period_end, revenue, net_profit,
        operating_profit, total_debt, total_equity, operating_cash_flow, free_cash_flow)
    SELECT id, 'annual', '2025-12-31', 1200000000, 288000000, 320000000,
           90000000, 300000000, 331200000, 250000000
    FROM companies WHERE ticker = 'MPCI'
    RETURNING id
)
INSERT INTO financial_ratios (financial_statement_id, pe_ratio, roe, debt_to_equity, profit_margin, revenue_growth_yoy)
SELECT id, 11.2, 0.24, 0.30, 0.24, 0.22 FROM mpci;

WITH egal AS (
    INSERT INTO financial_statements (company_id, period_type, period_end, revenue, net_profit,
        operating_profit, total_debt, total_equity, operating_cash_flow, free_cash_flow)
    SELECT id, 'annual', '2025-12-31', 2400000000, 480000000, 520000000,
           150000000, 500000000, 552000000, 420000000
    FROM companies WHERE ticker = 'EGAL'
    RETURNING id
)
INSERT INTO financial_ratios (financial_statement_id, pe_ratio, roe, debt_to_equity, profit_margin, revenue_growth_yoy)
SELECT id, 9.8, 0.28, 0.20, 0.20, 0.28 FROM egal;

WITH comi AS (
    INSERT INTO financial_statements (company_id, period_type, period_end, revenue, net_profit,
        operating_profit, total_debt, total_equity, operating_cash_flow, free_cash_flow)
    SELECT id, 'annual', '2025-12-31', 5200000000, 1100000000, 1250000000,
           4200000000, 950000000, 1150000000, 900000000
    FROM companies WHERE ticker = 'COMI'
    RETURNING id
)
INSERT INTO financial_ratios (financial_statement_id, pe_ratio, roe, debt_to_equity, profit_margin, revenue_growth_yoy)
SELECT id, 8.5, 0.19, 4.4, 0.21, 0.15 FROM comi;

WITH ezdk AS (
    INSERT INTO financial_statements (company_id, period_type, period_end, revenue, net_profit,
        operating_profit, total_debt, total_equity, operating_cash_flow, free_cash_flow)
    SELECT id, 'annual', '2025-12-31', 3100000000, 93000000, 140000000,
           1100000000, 700000000, 80000000, -30000000
    FROM companies WHERE ticker = 'EZDK'
    RETURNING id
)
INSERT INTO financial_ratios (financial_statement_id, pe_ratio, roe, debt_to_equity, profit_margin, revenue_growth_yoy)
SELECT id, 15.1, 0.07, 1.57, 0.03, 0.04 FROM ezdk;

WITH tmgh AS (
    INSERT INTO financial_statements (company_id, period_type, period_end, revenue, net_profit,
        operating_profit, total_debt, total_equity, operating_cash_flow, free_cash_flow)
    SELECT id, 'annual', '2025-12-31', 6800000000, 950000000, 1100000000,
           3500000000, 4200000000, 700000000, 200000000
    FROM companies WHERE ticker = 'TMGH'
    RETURNING id
)
INSERT INTO financial_ratios (financial_statement_id, pe_ratio, roe, debt_to_equity, profit_margin, revenue_growth_yoy)
SELECT id, 13.8, 0.10, 0.83, 0.14, 0.09 FROM tmgh;

WITH swdy AS (
    INSERT INTO financial_statements (company_id, period_type, period_end, revenue, net_profit,
        operating_profit, total_debt, total_equity, operating_cash_flow, free_cash_flow)
    SELECT id, 'annual', '2025-12-31', 9800000000, 1150000000, 1300000000,
           1800000000, 2100000000, 1250000000, 1050000000
    FROM companies WHERE ticker = 'SWDY'
    RETURNING id
)
INSERT INTO financial_ratios (financial_statement_id, pe_ratio, roe, debt_to_equity, profit_margin, revenue_growth_yoy)
SELECT id, 10.4, 0.22, 0.30, 0.31, 0.31 FROM swdy;

-- ===== Company health scores =====
INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
SELECT id, 9, 9, 9, 9 FROM companies WHERE ticker = 'MPCI';
INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
SELECT id, 9, 9, 10, 9 FROM companies WHERE ticker = 'EGAL';
INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
SELECT id, 8, 3, 8, 7 FROM companies WHERE ticker = 'COMI';
INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
SELECT id, 3, 5, 4, 4 FROM companies WHERE ticker = 'EZDK';
INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
SELECT id, 7, 6, 6, 6 FROM companies WHERE ticker = 'TMGH';
INSERT INTO company_health_scores (company_id, profitability_score, debt_score, cash_flow_score, growth_score)
SELECT id, 10, 9, 10, 10 FROM companies WHERE ticker = 'SWDY';

-- ===== Valuations =====
INSERT INTO valuations (company_id, current_price, fair_value, valuation_gap_pct, method, assumptions_ar)
SELECT id, 95.0, 118.0, 24.2, 'blended', 'مبني على مضاعف أرباح متوسط القطاع مقارنة بنمو الإيرادات الحالي.' FROM companies WHERE ticker = 'MPCI';
INSERT INTO valuations (company_id, current_price, fair_value, valuation_gap_pct, method, assumptions_ar)
SELECT id, 60.8, 74.0, 21.7, 'blended', 'مبني على مضاعف أرباح متوسط القطاع.' FROM companies WHERE ticker = 'EGAL';
INSERT INTO valuations (company_id, current_price, fair_value, valuation_gap_pct, method, assumptions_ar)
SELECT id, 61.0, 66.0, 8.2, 'peer_multiple', 'مقارنة بمضاعفات البنوك المدرجة المماثلة.' FROM companies WHERE ticker = 'COMI';
INSERT INTO valuations (company_id, current_price, fair_value, valuation_gap_pct, method, assumptions_ar)
SELECT id, 22.7, 21.0, -7.5, 'peer_multiple', 'ضغط أسعار الحديد العالمية على الهامش المتوقع.' FROM companies WHERE ticker = 'EZDK';
INSERT INTO valuations (company_id, current_price, fair_value, valuation_gap_pct, method, assumptions_ar)
SELECT id, 32.6, 35.0, 7.4, 'dcf', 'تدفقات نقدية مخصومة بافتراض استمرار وتيرة التسليمات الحالية.' FROM companies WHERE ticker = 'TMGH';
INSERT INTO valuations (company_id, current_price, fair_value, valuation_gap_pct, method, assumptions_ar)
SELECT id, 80.9, 98.0, 21.1, 'blended', 'نمو تصدير قوي مقارنة بمضاعف القطاع.' FROM companies WHERE ticker = 'SWDY';

-- ===== Technical indicators =====
INSERT INTO technical_indicators (company_id, trend, support_level, resistance_level, momentum_probability)
SELECT id, 'uptrend', 90.0, 105.0, 75.0 FROM companies WHERE ticker = 'MPCI';
INSERT INTO technical_indicators (company_id, trend, support_level, resistance_level, momentum_probability)
SELECT id, 'uptrend', 57.0, 64.0, 70.0 FROM companies WHERE ticker = 'EGAL';
INSERT INTO technical_indicators (company_id, trend, support_level, resistance_level, momentum_probability)
SELECT id, 'sideways', 58.0, 64.0, 50.0 FROM companies WHERE ticker = 'COMI';
INSERT INTO technical_indicators (company_id, trend, support_level, resistance_level, momentum_probability)
SELECT id, 'downtrend', 20.5, 24.5, 40.0 FROM companies WHERE ticker = 'EZDK';
INSERT INTO technical_indicators (company_id, trend, support_level, resistance_level, momentum_probability)
SELECT id, 'sideways', 30.0, 35.5, 55.0 FROM companies WHERE ticker = 'TMGH';
INSERT INTO technical_indicators (company_id, trend, support_level, resistance_level, momentum_probability)
SELECT id, 'uptrend', 75.0, 86.0, 80.0 FROM companies WHERE ticker = 'SWDY';

-- ===== News (a couple of items per ticker) =====
WITH n1 AS (
    INSERT INTO news_articles (source_name, source_url, published_at, original_text, summary_ar, sentiment, impact_level)
    VALUES ('Enterprise', 'https://enterprise.press/example-mpci', now() - interval '2 days',
            'MPCI announced new manufacturing expansions targeting the African market.',
            'الشركة أعلنت عن توسعات تصنيعية جديدة تستهدف السوق الإفريقي.', 'positive', 'medium')
    RETURNING id
)
INSERT INTO news_stock_links (news_id, company_id, relevance_score)
SELECT n1.id, companies.id, 0.95 FROM n1, companies WHERE companies.ticker = 'MPCI';

WITH n2 AS (
    INSERT INTO news_articles (source_name, source_url, published_at, original_text, summary_ar, sentiment, impact_level)
    VALUES ('إفصاح رسمي', 'https://egx.com.eg/example-mpci', now() - interval '5 days',
            'Q3 disclosure: revenue above analyst expectations.',
            'إفصاح عن نتائج الربع الثالث — إيرادات أعلى من توقعات المحللين.', 'positive', 'high')
    RETURNING id
)
INSERT INTO news_stock_links (news_id, company_id, relevance_score)
SELECT n2.id, companies.id, 0.9 FROM n2, companies WHERE companies.ticker = 'MPCI';

WITH n3 AS (
    INSERT INTO news_articles (source_name, source_url, published_at, original_text, summary_ar, sentiment, impact_level)
    VALUES ('إفصاح رسمي', 'https://egx.com.eg/example-egal', now() - interval '3 days',
            'EGAL announced a cash dividend distribution to shareholders.',
            'إعلان توزيعات أرباح نقدية للمساهمين.', 'positive', 'medium')
    RETURNING id
)
INSERT INTO news_stock_links (news_id, company_id, relevance_score)
SELECT n3.id, companies.id, 0.92 FROM n3, companies WHERE companies.ticker = 'EGAL';

WITH n4 AS (
    INSERT INTO news_articles (source_name, source_url, published_at, original_text, summary_ar, sentiment, impact_level)
    VALUES ('Mubasher', 'https://mubasher.info/example-ezdk', now() - interval '1 days',
            'Global steel prices decline, pressuring EZDK margins.',
            'تراجع أسعار الحديد عالميًا قد يضغط على الهوامش.', 'negative', 'medium')
    RETURNING id
)
INSERT INTO news_stock_links (news_id, company_id, relevance_score)
SELECT n4.id, companies.id, 0.88 FROM n4, companies WHERE companies.ticker = 'EZDK';

-- ===== Smart scores (computed once here as a seed; the API recomputes
-- fresh scores from the engine, this just gives Home/Screener something
-- to rank on immediately after a fresh `docker compose up`) =====
INSERT INTO smart_scores (company_id, score, financial_component, management_component,
    valuation_component, technical_component, news_component, sentiment_component, explanation_ar)
SELECT id, 87.2, 90, 87, 90, 90, 83, 75,
    'السهم يتمتع بأساسيات قوية، وتقييم جذاب، ونمو جيد، لكن توجد مخاطر متوسطة بسبب تباطؤ القطاع.'
FROM companies WHERE ticker = 'MPCI';

INSERT INTO smart_scores (company_id, score, financial_component, management_component,
    valuation_component, technical_component, news_component, sentiment_component, explanation_ar)
SELECT id, 91.0, 92, 85, 88, 85, 80, 78,
    'أرباح تنمو باستمرار، سيولة مرتفعة، واتجاه فني صاعد يدعم الاستمرارية.'
FROM companies WHERE ticker = 'EGAL';

INSERT INTO smart_scores (company_id, score, financial_component, management_component,
    valuation_component, technical_component, news_component, sentiment_component, explanation_ar)
SELECT id, 82.0, 78, 75, 70, 55, 60, 65,
    'أساسيات مصرفية قوية ونمو ثابت في الأرباح، مع تقييم قريب من العادل حاليًا.'
FROM companies WHERE ticker = 'COMI';

INSERT INTO smart_scores (company_id, score, financial_component, management_component,
    valuation_component, technical_component, news_component, sentiment_component, explanation_ar)
SELECT id, 58.0, 40, 55, 30, 20, 35, 40,
    'ضغط على الهوامش بسبب تراجع أسعار الحديد عالميًا، مع تباطؤ في مؤشرات النمو.'
FROM companies WHERE ticker = 'EZDK';

INSERT INTO smart_scores (company_id, score, financial_component, management_component,
    valuation_component, technical_component, news_component, sentiment_component, explanation_ar)
SELECT id, 71.0, 65, 60, 60, 55, 55, 58,
    'محفظة مشروعات عقارية قوية، مع تقييم قريب من القيمة العادلة حاليًا.'
FROM companies WHERE ticker = 'TMGH';

INSERT INTO smart_scores (company_id, score, financial_component, management_component,
    valuation_component, technical_component, news_component, sentiment_component, explanation_ar)
SELECT id, 82.0, 88, 80, 85, 90, 70, 72,
    'نمو تصدير قوي ومخاطر منخفضة نسبيًا مقارنة بباقي القطاع الصناعي.'
FROM companies WHERE ticker = 'SWDY';
