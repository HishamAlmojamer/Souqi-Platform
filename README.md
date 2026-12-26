# سفير

تطبيق Expo جوّال عربي RTL لمنصة توريد وتصنيع بين الشركات (B2B) مع لوحة إدارة وخادم Express.

## البنية الحالية

- الشاشات والمسارات في `src/app/` باستخدام Expo Router.
- جلسة المستخدم والصلاحيات محفوظة محليًا عبر AsyncStorage، مع تجديد تلقائي لرموز الوصول.
- مخطط PostgreSQL في `prisma/schema.prisma` يغطي 56 نموذجًا: الحسابات والمؤسسات وطلبات العروض والعروض وأوامر الشراء والتصنيع والجملة والتمويل والإشعارات وسجلات الأمان.
- تحقق Zod لمدخلات API على الخادم، وReact Query لجلب بيانات الواجهة.
- مدير المنصة يراجع الحسابات والمؤسسات والاعتمادات والقطاعات وسجل التدقيق من `/admin`.

## تصور منصة التصنيع B2B

توجد مواصفات معمارية مستقلة لمنصة ويب متعددة القطاعات تربط المشترين بالمصانع في [docs/b2b-manufacturing-platform.md](docs/b2b-manufacturing-platform.md). الخادم الحالي يغطي المصادقة والصلاحيات وإدارة المنصة ووحدات التصنيع والجملة والتمويل والمساعد الذكي، بينما الوثيقة تصور معماري أوسع. الدفع يعمل في وضع تجريبي (DEMO) أو Stripe sandbox فقط؛ لا يوجد وضع إنتاج حقيقي أو تحقق مصانع خارجي.

خطة المنتج والتنفيذ ولوحات التحكم المستقبلية موثقة في [docs/safeer-platform-development-plan.md](docs/safeer-platform-development-plan.md). يتضمن PDF تصورات مستقبلية للوحات، وليست صورًا من التطبيق الحالي. لإعادة توليد الصور والملف شغّل `node scripts/generate-platform-mockups.mjs` ثم `node scripts/generate-platform-plan-pdf.mjs`؛ يتطلب ذلك Google Chrome مثبتًا.

التحليل الشامل والخطة التنفيذية مع الجدول الزمني المنسّق (10 أسابيع / 8 مراحل / 5 بوابات حسم) متوفران في [docs/EXECUTIVE_IMPLEMENTATION_PLAN_AR.md](docs/EXECUTIVE_IMPLEMENTATION_PLAN_AR.md) وملف PDF المقابل `docs/Safeer_Executive_Implementation_Plan_AR.pdf`. لإعادة توليد PDF بعد تعديل المصدر شغّل `node scripts/generate-executive-plan-pdf.mjs`.

## التشغيل

يتطلب Node.js وnpm:

على Windows، شغّل `start-platform.bat` لتهيئة الاعتماديات عند الحاجة ثم تشغيل نسخة الويب.

للتطوير المحلي الكامل، شغّل أمرًا واحدًا يبدأ خادم API والواجهة معًا:

```bash
npm run dev
```

يفتح هذا الأمر الواجهة على `http://localhost:8081` وخادم API على `http://localhost:4100`. إذا شغّلت الواجهة وحدها بـ `npm run web` فستظهر رسالة «تعذّر الاتصال بخادم API على http://localhost:4100» عند استخدام المساعد أو أي شاشة تحتاج بيانات؛ الحل هو تشغيل `npm run api:dev` في طرفية ثانية أو استخدام `npm run dev`.

أو شغّل الأوامر يدويًا:

```bash
npm install
npm run typecheck
npm run web
```

لفتح خيارات Expo الأخرى أو استخدام Expo Go، شغّل `npm start` ثم امسح رمز QR أو اختر محاكي Android مهيأ.

## النشر على Vercel

ملف `vercel.json` في جذر المشروع يضبط البناء والمسارات:

- أمر البناء: `npm run build:vercel` (يمسح كاش Metro ويمرّر `--clear` إلى `expo export -p web` لضمان حزمة JavaScript جديدة تتضمّن `EXPO_PUBLIC_API_URL` الصحيح)
- مجلد الإخراج: `dist`
- إعادة كتابة كل مسارات الواجهة إلى `index.html` حتى تعمل روابط Expo Router المباشرة مثل `/dashboard` و`/admin`.
- تُضمَّن دالة Vercel `api/index.ts` الخادم المترجم من `server-dist/` وتتصل بـ PostgreSQL عبر `DATABASE_URL`؛ لا يوجد تخزين في الذاكرة في مسار النشر.

يضبط `.env.production` المتغير `EXPO_PUBLIC_API_URL=https://souqi-platform-8imq.vercel.app`، لذا لا حاجة إلى `localhost` أو إعداد CORS إضافي للواجهة المنشورة.

عند ربط المشروع بـ Vercel:

1. تأكد أن `Root Directory` يشير إلى جذر المشروع الذي يحتوي على `package.json` و`app.json`.
2. اترك `Framework Preset` على `Other`؛ الإعدادات موجودة في `vercel.json`.
3. بعد تعديل `vercel.json` أو ملفات `api/`، أعد النشر (Redeploy) وليس فقط إعادة البناء من الكاش.
4. تستبعد إعادة الكتابة مسارات `api/` و`_expo/` و`assets/` حتى تصل طلبات الواجهة والدوال إلى وجهتها الصحيحة.
5. للتحقق، افتح `/api/health`؛ يجب أن يعيد JSON، وتأكد أن hash حزمة JavaScript في `index.html` تغيّر عن النسخة القديمة `entry-a5281059f316960a847686dc72aa0593.js`. نقطة `/api/v1/health` تعيد نفس الاستجابة كنسخة موثّقة من API.
6. المسارات غير الموجودة تعرض شاشة 404 مخصصة (`src/app/+not-found.tsx`) داخل التطبيق بدل صفحة فارغة، بفضل إعادة كتابة SPA.

دالة `api/index.ts` تستورد الخادم المترجم من `server-dist/server/index.js` وتشغّل Express داخل Vercel. يجب ضبط `DATABASE_URL` و`JWT_SECRET` و`ALLOWED_ORIGINS` في إعدادات المشروع على Vercel قبل النشر، وتطبيق الهجرات على قاعدة البيانات الإنتاجية بأمر `npm run db:migrate`. لا يوجد تخزين في الذاكرة ولا بيانات وهمية في الإنتاج: التحويل إلى `src/state/localWorkspace.ts` لا يعمل إلا عند ضبط `EXPO_PUBLIC_DEMO_MODE=true` في بيئة التطوير.

للنشر الآلي من جهازك: أنشئ ملف `.env.vercel.local` (مستثنى من Git) يحتوي على `VERCEL_TOKEN` و`VERCEL_ORG_ID` و`VERCEL_PROJECT_ID` و`PRODUCTION_DATABASE_URL` و`VERCEL_APP_URL`، ثم شغّل `npm run deploy:vercel`. يطبّق السكربت الهجرات على قاعدة الإنتاج، يزامن متغيرات البيئة المشفّرة على Vercel، ينشر الإنتاج، ويتحقق من `/api/health` دون طباعة أي أسرار.

لتشغيل المنصة محليًا استخدم `start-platform.bat` أو `npm run dev` (يشغّل قاعدة البيانات وخادم API وواجهة الويب معًا)؛ تشغيل `npm run web` وحده يترك المنصة بدون خادم API وتظهر رسالة «تعذر الاتصال بخادم API».

إذا ظهر `404 NOT_FOUND` مع معرّف مثل `bom1::...` فهذا يعني أن Vercel لم يجد ملف `index.html` الناتج، غالبًا بسبب ضبط مجلد إخراج خاطئ أو غياب إعادة كتابة SPA؛ تحقق من خطوات البناء في لوحة Vercel ثم أعد النشر.

## API والمصادقة وقاعدة البيانات

يوجد خادم تطوير Express في `server/index.ts`، ومخطط PostgreSQL في Prisma. حسابات منصة B2B محفوظة في `platform_accounts`. كلمات المرور تُجزّأ بـ bcrypt. رموز الوصول JWT تنتهي بعد 15 دقيقة، ورموز التحديد تُخزّن كـ hash في `refresh_tokens` وتدور لمدة 30 يومًا. الجلسة محفوظة محليًا عبر AsyncStorage، ويتم تجديد الرمز تلقائيًا عند انتهائه.

1. ثبّت Docker Desktop وابدأه، أو جهّز PostgreSQL 16. صورة Compose الحالية متوافقة.
2. انسخ `.env.example` إلى `.env` وغيّر `JWT_SECRET` إلى قيمة خاصة عشوائية لا تقل عن 32 حرفًا. كلمة مرور Compose المضمنة للتطوير المحلي فقط.
3. شغّل `npm run db:up` وانتظر جاهزية الحاوية. منفذ PostgreSQL داخل الحاوية هو `5432`، وهو معروض على المضيف بالمنفذ `15433` لتجنب التعارض مع أي PostgreSQL محلي، لذلك يجب أن يكون `DATABASE_URL` في `.env` على `127.0.0.1:15433`؛ استخدم `127.0.0.1` بدل `localhost` على Windows لتجنب محاولة IPv6.
4. شغّل `npm run db:generate` ثم `npm run db:migrate` لتطبيق الهجرات من دون إعادة ضبط أو حذف بيانات.
5. شغّل الخادم عبر `npm run api:dev` وتحقق من `http://localhost:4100/api/health`؛ المنفذ `4100` مستخدم في `API_PORT` و`EXPO_PUBLIC_API_URL` لأن `4000` قد يكون محجوزًا على Windows.
6. لإنشاء أول مدير منصة، أضف `ADMIN_EMAIL` و`ADMIN_PASSWORD` (12 حرفًا على الأقل) إلى `.env` ثم شغّل `npm run seed:admin`. لا تُبقِ كلمة مرور المدير في الإنتاج؛ غيّرها بعد أول دخول.
7. شغّل واجهة Expo Web باستخدام `npm run web`.

نقاط المصادقة: `POST /api/auth/register`، و`POST /api/auth/login`، و`POST /api/auth/refresh`، و`POST /api/auth/logout`، و`GET /api/auth/me` مع `Authorization: Bearer <token>`. يعرض `/api/auth/me` الدور والصلاحيات وعضويات المؤسسة. نقطة `GET /api/permissions` تعرض دليل الصلاحيات، ونقاط `/api/admin/*` مخصصة لمدير المنصة وتشمل الحسابات والمؤسسات والأعضاء والاعتماد والقطاعات وسجل التدقيق. افحص صحة اتصال DB من نقطة `/api/health`. التسجيل والدخول لا يبدآن قبل تطبيق الهجرات.

كل مسارات المجال متاحة الآن بنسختين: `/api/*` للتوافق مع التطبيقات الحالية، و`/api/v1/*` كواجهة عامة مفضّلة؛ كلتاهما تستخدمان نفس المعالجات والتحقق وحدود المعدل. نقطة `GET /api/integrations/status` (بعد المصادقة) توضح وضع كل تكامل خارجي: `demo` أو `sandbox` أو `live` أو `internal`. المحادثات بين الأطراف تعمل عبر REST مع استطلاع قصير (8 ثوانٍ لقوائم المحادثات و4 ثوانٍ للرسائل)، ولا يوجد نقل WebSocket حاليًا.

## بناء التطبيق الجوال عبر EAS

ملف `eas.json` يوفّر أربعة بروفايلات: `base` للإعدادات المشتركة (Node 22.23.3 و`EXPO_PUBLIC_API_URL`)، و`development` و`preview` للتوزيع الداخلي، و`production` للنشر. لا توجد مجلدات `ios/` أو `android/` في المستودع؛ يُولّدها EAS تلقائيًا، ولا تُعدّل يدويًا.

```bash
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile production --platform ios
```

غيّر `EXPO_PUBLIC_API_URL` في البروفايل حسب البيئة، وأبقِ `EXPO_PUBLIC_DEMO_MODE=false` في الإنتاج. قبل البناء الأول سجّل الدخول بـ `npx eas-cli@latest login`؛ لم يُنفّذ أي بناء EAS من هذا المستودع حتى الآن.

## الاختبارات

- `npm run typecheck`: فحص أنواع TypeScript لكل المشروع.
- `npm test`: اختبارات المجال والتحقق والصلاحيات والانتقالات (لا تحتاج قاعدة بيانات).
- `npm run test:api`: اختبارات تكامل حقيقية عبر HTTP تغطي المصادقة وتدوير رموز التحديد وعزل المؤسسات (IDOR) ودورة طلب العرض والعرض والترسية. تتطلب قاعدة بيانات اختبار منفصلة في `API_TEST_DATABASE_URL`، ويجب أن يحتوي اسم قاعدة البيانات على `test` وإلا يرفض الاختبار العمل. طبّق الهجرات عليها أولًا بأمر `DATABASE_URL=... npx prisma migrate deploy`.

يشغّل GitHub Actions في `.github/workflows/ci.yml` فحص الأنواع والاختبارات والهجرات على قاعدة PostgreSQL مؤقتة، ثم `expo lint`.

للتشغيل على هاتف فعلي، وجّه `EXPO_PUBLIC_API_URL` إلى عنوان LAN للحاسوب بدل `localhost`، وأضف أصل Expo إلى `ALLOWED_ORIGINS` ثم أعد تشغيل Expo. لا تستخدم القيم الافتراضية أو إعدادات التطوير في الإنتاج؛ يلزم تخزين أسرار، HTTPS، ومراجعة مدة الجلسات وصلاحيات المديرين قبل النشر العام.

تدفقات التوريد والعروض وأوامر الشراء والمراحل ما زالت تجريبية؛ الخادم يوفر المصادقة والصلاحيات وإدارة المنصة وتخزين البيانات، والدفع متاح بوضع DEMO أو Stripe sandbox فقط. الواجهة تدعم أربع لغات (العربية والإنجليزية والصينية والفرنسية)، بينما `preferredLocale` في قاعدة البيانات يقبل `ar|en` فقط. خط Cairo المضمّن لا يغطي الحروف الصينية، فتعتمد الصينية على خط النظام الاحتياطي.
