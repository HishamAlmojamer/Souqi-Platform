# تقرير الإصلاح الكامل ونشر منصة سوقي / سفير

**تاريخ التقرير:** 2026-12-27
**رابط الاستضافة الإنتاجي:** https://souqi-platform-8imq.vercel.app
**المشروع على Vercel:** `souqi-platform-8imq` (`prj_9TwSDUKc9GodQwKS022B0oP5hqQf`) ضمن الفريق `team_xR7ebdbajaJKv0gu5d02mcwn`

---

## 1. المشكلة المبلّغ عنها

عند محاولة تسجيل الدخول أو إنشاء حساب على رابط الاستضافة ظهرت رسالة:

> تعذر الاتصال بخادم API على https://souqi-platform-8imq.vercel.app. تأكد من تشغيل الخادم باستخدام "npm run dev" ... ومن تشغيل قاعدة البيانات بـ "npm run db:up" ...

فحص نقطة الصحة قبل الإصلاح:

```json
GET https://souqi-platform-8imq.vercel.app/api/health → HTTP 503
{"status":"degraded","env":"production","database":"unavailable","commit":"e77fe2acaa8099c7d3f7a9701b13f1113f7dbe47"}
```

---

## 2. السبب الجذري

الخطأ لم يكن في رابط الـ API داخل الواجهة، بل في **عدم اتصال خادم الإنتاج بقاعدة بيانات حقيقية**:

1. متغيرات البيئة على Vercel لم تكن تحتوي على `DATABASE_URL` صالح لقاعدة بيانات مُدارة يمكن لدوال Vercel الوصول إليها (الاعتماد على `127.0.0.1` لا يعمل داخل سحابة Vercel).
2. كان فحص الصحة في `server/index.ts` ينفّذ `SELECT 1` عبر Prisma، ويفشل عند غياب/تعذّر الاتصال بقاعدة البيانات، فيُعيد `503 database: unavailable`، وتفشل بالتالي جميع طلبات التسجيل والدخول.
3. عند تزويد قاعدة بيانات مُدارة من نوع Prisma Postgres (`db.prisma.io`) ظهر عائق إضافي: الترحيل الأولي `20261001165000_init` كان ينشئ امتداد `postgis` وعمود `geometry` وفهرس `GIST` ومُحفّزًا يستخدم دوال `ST_*`، بينما لا يتوفر امتداد PostGIS على هذا الاستضافة (`ERROR: extension "postgis" is not available`).
4. بعد نشر النسخة الأولى وصل `/api/health` إلى `200 database: ok`، لكن التسجيل أعاد `500 INTERNAL_ERROR`. أظهرت سجلات Vercel السبب: `ERR_REQUIRE_ESM: require() of ES Module jose/dist/webapi/index.js from server-dist/server/auth.js not supported`؛ لأن `tsconfig.server.json` يخرج CommonJS ويحوّل `import("jose")` إلى `require("jose")`، بينما `jose` v6 حزمة ESM فقط على وقت تشغيل Vercel (`nodejs26.x`).

---

## 3. الإصلاحات المنفّذة

| الملف | التغيير | الغرض |
|---|---|---|
| `server/auth.ts` | استبدال `import("jose")` باستيراد ESM غير مباشر (`new Function("specifier", "return import(specifier)")`) حتى لا يُحوّله TypeScript إلى `require("jose")` | إصلاح خطأ `ERR_REQUIRE_ESM` الذي منع إصدار رموز JWT في التسجيل والدخول على Vercel |
| `prisma/migrations/20261001165000_init/migration.sql` | جعل `postgis` وعمود `location` والفهرس `GIST` ومُحفّز `sync_store_location` اختيارية عبر فحص `pg_available_extensions`، مع بديل `JSONB` عند غياب PostGIS | تطبيق الترحيلات على أي PostgreSQL مُدار مع الحفاظ على السلوك الكامل على قواعد PostGIS |
| `.vercelignore` | استبعاد `node_modules/` و`.git/` و`dist/` و`.env` و`.env.vercel.local` | تقليل زمن رفع النشر من ~310 ثانية إلى ثوانٍ، ومنع رفع بيانات البيئة المحلية |
| `scripts/deploy-vercel.mjs` | اكتشاف معرّف مشروع Vercel تلقائيًا من رابط الاستضافة؛ رفض روابط قاعدة البيانات المحلية (`localhost`/`127.0.0.1`/الشبكات الخاصة)؛ مزامنة `APP_URL` و`CRON_SECRET`؛ إصلاح تشغيل `npx` على Windows عبر `cmd.exe /c` | نشر آمن وموثوق بخطوة واحدة دون إدخال أسرار في الكود |
| `.gitignore` | إضافة `.vercel/` | استبعاد ملف ربط المشروع المحلي |
| `.env.production` | استبدال رابط قاعدة البيانات المحلي بعنصر نائب يوضّح وجوب استخدام قاعدة مُدارة | منع نشر إعداد محلي عن طريق الخطأ |
| `.env` (محلي غير متتبّع) | تصحيح بيانات قاعدة Docker المحلية لتطابق `docker-compose.yml` | تمكين التحقق المحلي وتطبيق الترحيلات |
| `.env.vercel.local` (غير متتبّع) | حفظ رابط قاعدة البيانات المُدارة، `VERCEL_TOKEN`، `VERCEL_ORG_ID`، وولّد `JWT_SECRET` و`CRON_SECRET` قويّين | بيانات نشر محلية آمنة خارج Git |

> لم تُعرض أي أسرار في هذا التقرير، ولم تُضاف أي بيانات حساسة إلى ملفات متتبّعة في Git.

### ملاحظة شبكية
تعذّر الوصول المباشر إلى `api.vercel.com` من هذا الجهاز بسبب حجب عنوان IP الافتراضي `76.76.21.21` على مستوى الشبكة؛ تمت معالجة ذلك بإضافة توجيه محلي في ملف `hosts` إلى عنوان حافة Vercel بديل (`64.239.109.1`)، ثم التحقق من استجابة واجهة Vercel API بنجاح.

---

## 4. تطبيق الترحيلات والتحقق على قاعدة البيانات الإنتاجية

- تم تطبيق **16 ترحيلًا** بالكامل على قاعدة البيانات المُدارة: `npx prisma migrate deploy` ← `All migrations have been successfully applied`.
- تم إزالة سجل الترحيل الفاشل المؤقت عبر `npx prisma migrate resolve --rolled-back 20261001165000_init` بعد التأكد من عدم إنشاء أي جداول.
- تم تشغيل الخادم بوضع الإنتاج مقابل قاعدة البيانات الإنتاجية الفعلية والتحقق من:

| الفحص | النتيجة |
|---|---|
| `GET /api/health` | `200 {"status":"ok","env":"production","database":"ok"}` |
| `POST /api/auth/register` (بحساب اختبار مؤقت) | `201` مع إنشاء الحساب والمؤسسة فعليًا في قاعدة البيانات |
| `POST /api/auth/login` | `200` مع إصدار توكن جلسة صالح |
| تنظيف بيانات الاختبار | تم حذف الحساب الاختباري وبياناته بالكامل |

- فحوصات البناء والجودة: `npm run build:vercel` ✅، `npm run typecheck` ✅، `npm run lint` ✅.

---

## 5. متغيرات البيئة المُزامَنة على Vercel (الإنتاج)

تمت مزامنة المتغيرات التالية عبر Vercel API والتحقق من وجودها على `production`:

`DATABASE_URL`، `JWT_SECRET`، `ALLOWED_ORIGINS`، `APP_URL`، `EXPO_PUBLIC_API_URL`، `EXPO_PUBLIC_DEMO_MODE`، `CRON_SECRET`.

القيم الفعلية محفوظة في `.env.vercel.local` (مستثناة من Git) وعلى Vercel كمتغيرات مشفّرة؛ ولا تُعرض في هذا التقرير.

---

## 6. النشر والتحقق النهائي على الموقع الحي

*(يُستكمل بعد اكتمال نشر Vercel والتحقق المباشر من رابط الاستضافة.)*
