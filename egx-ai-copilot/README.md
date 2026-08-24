# EGX AI Copilot — MVP

تحليل استثماري بالذكاء الاصطناعي للبورصة المصرية. هذا المجلد يعيش داخل
repo مكتبة PrismJS (`karimcoda/prism`) كمشروع فرعي مستقل تمامًا — من غير
أي علاقة بمحتوى PrismJS نفسه.

هذه أول نسخة MVP، مبنية بالترتيب الموصى به في مستند الـ Kickoff:
1. قاعدة البيانات (`db/schema.sql` + `db/seed.sql`)
2. API أساسي (المرحلة الأولى بس من `08-API-Endpoints.md`)
3. مصدر بيانات واحد (EODHD، مع fallback لبيانات Mock للتطوير المحلي)
4. Smart Score محسوب بالكود (`09-Smart-Score-Formulas.md`)، مش بالذكاء الاصطناعي
5. الذكاء الاصطناعي مربوط بس على شرح Smart Score (Prompt رقم 1 من `10-LLM-Prompts.md`)
6. واجهة Home + Stock Page بصريًا زي `17-Full-App-Mockup.html` وألوان `12-Design-Tokens.md`

## البنية

```
egx-ai-copilot/
  db/                  schema.sql + seed.sql
  apps/api/            Node.js + TypeScript + Express backend
  apps/web/            Next.js + Tailwind frontend (App Router, RTL)
  docker-compose.yml   Postgres (TimescaleDB) + Redis للتشغيل الفعلي
```

## التشغيل محليًا

### 1. قاعدة البيانات + Redis

الطريقة الموصى بها (فيها TimescaleDB جاهزة):

```bash
docker compose up -d
```

لو مفيش Docker متاح، أي Postgres 16 + Redis محليين شغالين كفاية —
`db/schema.sql` مكتوب عشان يشتغل بدون TimescaleDB لو الـ extension مش
موجودة (هيشتغل كجدول Postgres عادي بدل hypertable).

```bash
psql -U egx -d egx_ai_copilot -f db/schema.sql
psql -U egx -d egx_ai_copilot -f db/seed.sql
```

### 2. الـ API

```bash
cd apps/api
cp .env.example .env   # عدّل DATABASE_URL/REDIS_URL حسب البورتات عندك
npm install
npm run dev             # http://localhost:4000
```

بدون `ANTHROPIC_API_KEY`، شرح Smart Score بيرجع لنص مبني على نفس
الأرقام المحسوبة (Fallback deterministic) بدل ما يفشل — راجع
`src/ai/claude.ts`. بدون `EODHD_API_KEY`، مزود بيانات السوق بيرجع
لـ Mock provider بيعمل درفت بسيط على آخر سعر معروف في قاعدة البيانات.

### 3. الواجهة

```bash
cd apps/web
npm install
npm run dev             # http://localhost:3000
```

## إيه اللي شغال دلوقتي

- **Auth:** register/login/refresh + `/users/me` وتفضيلاته
- **Market:** المؤشرات، أهم الفرص اليوم، الملخص الصباحي (مبني على بيانات حقيقية بدون LLM)
- **Companies:** `GET /companies/{ticker}` بيحسب Smart Score حي (أو يرجّع آخر نسخة لو لسه فريش)، القوائم المالية، التقييم، التحليل الفني، الأخبار
- **Screener:** فلترة رقمية (`pe_max`, `roe_min`, `growth_min`, `sector`)
- **Portfolio / Watchlist:** إضافة/تعديل/حذف
- **News:** فيد عام
- **Home + Stock Page:** الواجهة الكاملة بصريًا، SSR بالكامل (الـ Frontend ملوش أي منطق تحليلي — بيستهلك API بس)

## إيه اللي لسه مبنيش (Phase 2/3 — عمدًا)

Chat/RAG Assistant، Alerts، Disclosure Center، Stock DNA، Timeline،
Rules Engine الكامل (نطاقات في جدول بدل كود)، Scenario Engine،
Investment Journal، Admin Panel. راجع `04-Product-Blueprint.md` قسم 12
لخارطة الطريق الكاملة.

## ⚠️ قبل أي نشر فعلي

نفس تحذيرات مستند الـ Kickoff الأصلي:
1. لازم اشتراك فعلي حقيقي في مزود بيانات (EODHD أو غيره) — مفيش كود هيحل النقطة دي
2. لازم استشارة قانونية قبل نشر أي شاشة بتدي Score أو تحليل للجمهور العام (راجع `05-Compliant-Wording-Guide.md` و `03-Software-Architecture.md` قسم 12)
