# 🚀 tech.performance — Enterprise Multi-Tenant AI Backend (v1)

> **منصة خدمة العملاء والدعم الذكي للشركات والمتاجر المصرية**  
> مصممة للصيدليات، المطاعم (ربط Foodics)، متاجر الألعاب (دفع إنستاباي وفودافون كاش)، ومتاجر التجزئة.

---

## 🌟 نظرة عامة على المشروع (Project Overview)

تم بناء هذا الـ Backend المخصص في المجلد:  
`D:\tech-performance-onboarding-v1-backend`  
ليتصل مباشرة وبشكل متكامل 100% مع واجهة الفرونت إند (Frontend) الموجودة في:  
`D:\tech-performance-onboarding-v9`

---

## 🔒 معايير الأمان والحماية المطبقة (Enterprise Security Standards)

تم الاهتمام بأعلى معايير الحماية لضمان أمان النظام وبيانات العملاء:

1. **تشفير كلمات المرور (Salted PBKDF2-SHA256):**
   - لا يتم حفظ أي كلمة مرور نصية نهائياً. يتم استخدام 120,000 جولة تشفير مع Salt عشوائي فريد لكل مستخدم لمنع هجمات Rainbow Tables.
2. **تشفير المفاتيح الحساسة بـ AES-256 (Fernet Symmetric Encryption):**
   - يتم تشفير مفاتيح الربط الخارجي (مثل API Tokens ونظام Foodics) باستخدام مفتاح تشفير 256-bit في ملف البيئة.
3. **حماية تامة من حقن قواعد البيانات (SQL Injection Prevention):**
   - جميع استعلامات قاعدة البيانات تستخدم Parameterized Queries (`?`) عبر طبقة الـ Database، مما يمنع أي محاولة لاختراق البيانات.
4. **عزل بيانات المشتركين (Strict Multi-Tenant Isolation):**
   - كل استعلام لمخزون أو أوردرات أو محادثات معزول برقم النشاط التجاري `tenant_id` الخاص به، ولا يمكن لأي تاجر رؤية بيانات غيره.
5. **توثيق وصلاحيات بالـ JWT (JSON Web Tokens):**
   - استخدام رموز مشفرة بمفتاح `SECRET_KEY` السري ومحددة بوقت انتهاء صلاحية.
   - فصل كامل بين صلاحية الأدمن العام (`super_admin`) وصلاحية التاجر العادي (`client`).
6. **مكافحة الهجمات السريعة (Rate Limiting):**
   - حماية مسارات الدخول والشات من هجمات التخمين ورفض الخدمة (DDoS / Brute Force).

---

## 🗄️ إمكانية رؤية قاعدة البيانات بالعين (Visual Database Access)

بناءً على طلبك، تم إتاحة خيارين لرؤية قاعدة البيانات بشكل بصري كجداول:

### الخيار الأول: فحص فوري داخل Visual Studio Code (محلياً)
قاعدة البيانات المحلية موجودة في:  
`data/tech_performance.db`  
- لرؤيتها بالعين في VS Code:
  1. افتح VS Code.
  2. افتح قائمة الإضافات (Extensions) وابحث عن: `SQLite Viewer` أو `Database Client`.
  3. اضغط كليك يمين على ملف `data/tech_performance.db` واختر **Open with SQLite Viewer**.
  4. ستفتح لك شاشة مرئية تشبه الإكسيل ترى فيها كل الجداول: `users`, `tenants`, `inventory`, `orders`, `chat_logs`.
- أو يمكنك فتح الملف ببرنامج **DB Browser for SQLite** مجاناً.

### الخيار الثاني: Supabase (سحابي مرئي على الإنترنت)
1. افتح حساب مجاني على [Supabase](https://supabase.com).
2. أنشئ مشروع جديد وانسخ رابط الـ URL ومفتاح الـ `anon key`.
3. الصقهما في ملف `.env`:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_KEY=your-anon-key
   ```
4. يمكنك حينها رؤية وإدارة وتعديل كل الجداول من لوحة تحكم موقع Supabase مباشرة.

---

## 🛠️ كيفية تشغيل المشروع في Visual Studio Code (Step-by-Step)

### 1. فتح المشروع:
افتح VS Code واختر:  
`File` ➡️ `Open Folder` ➡️ `D:\tech-performance-onboarding-v1-backend`

### 2. التشغيل بضغطة زر واحدة (1-Click Run):
اضغط مرتين على ملف:
```cmd
run.bat
```
أو افتح الـ Terminal في VS Code واكتب:
```bash
.\.venv\Scripts\uvicorn.exe app.main:app --reload
```

### 3. فتح وثائق الـ API التفاعلية (Swagger UI):
بعد تشغيل السيرفر، افتح المتصفح على:
- رابط السيرفر: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- التوثيق التفاعلي للـ API: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

---

## 📡 نقاط الاتصال المتاحة (API Endpoints Contract)

مطابقة بالكامل لما يتوقعه الفرونت إند في `d:\tech-performance-onboarding-v9`:

| المسار (Endpoint) | الطريقة (Method) | الوصف (Description) | الحماية (Auth) |
|---|---|---|---|
| `/api/auth/register` | `POST` | تسجيل حساب جديد (`email`, `password`). حسابات الأدمن تأخذ دور `super_admin` تلقائياً | مفتوح |
| `/api/auth/login` | `POST` | تسجيل الدخول وإرجاع JWT Token والدور | مفتوح (محمي بـ Rate Limit) |
| `/api/auth/me` | `GET` | فحص الملف الشخصي الحالي والنشاط التابع له | Bearer Token |
| `/api/onboarding/setup` | `POST` | إعداد نشاط التاجر واختيار المجال وتهيأة المخزون التلقائي | Bearer Token (أو تجريبي) |
| `/api/inventory` | `GET` | جلب قائمة المنتجات التابعة للتاجر فقط | Bearer Token |
| `/api/inventory/upload` | `POST` | رفع ملف إكسيل (.xlsx) أو CSV لتحديث المخزون والبدائل | Bearer Token |
| `/api/inventory/toggle` | `POST` | تبديل حالة توفر المنتج (`in_stock` ↔ `out_of_stock`) | Bearer Token |
| `/api/chat` | `POST` | المحادثة مع الذكاء الاصطناعي (Gemini + محرك الرد المصري) | مفتوح للويدجت |
| `/api/admin/overview` | `GET` | لوحة تحكم الأدمن العام: قائمة التجار، الدخل المتوقع، والرسائل | مقيد بـ `super_admin` |
| `/api/admin/orders` | `GET` | سجل الطلبات المسجلة تلقائياً من أرقام الهواتف المصرية | مصرح للمسجلين |
| `/api/admin/stats` | `GET` | إحصائيات المبيعات والأوردرات الأسبوعية والشهرية | مصرح للمسجلين |
| `/static/js/widget.js` | `GET` | كود ويدجت الشات القابل للتضمين في أي موقع خارجي | متاح عام |

---

## 🤖 مميزات الذكاء الاصطناعي والمجالات المدعومة

- **الصيدليات (Pharmacies):**
  - فحص توفر الدواء، وإذا كان ناقصاً (`out_of_stock`)، يقترح فوراً البديل المتاح بنفس المادة الفعالة وسعره (مثل: بنادول إكسترا ناقص ➡️ البديل أدول 500 ملغ).
- **المطاعم (Restaurants):**
  - محاكاة ربط نظام Foodics، عرض أطباق المنيو، مواعيد التوصيل، واستقبال العناوين والأرقام.
- **متاجر الألعاب والبطاقات الرقمية (Gaming Stores):**
  - كروت شحن PlayStation وSteam وXbox فوري أونلاين، والدفع عبر إنستاباي (InstaPay) وفودافون كاش مع استلام رقم العميل.
- **الالتقاط التلقائي للأوردرات (Auto-Order Capture):**
  - بمجرد كتابة العميل لرقم هاتفه المصري (010, 011, 012, 015) مع طلب الشراء، يتم تسجيل الأوردر تلقائياً في جدول `orders`.

---

## 👥 حسابات الأدمن الافتراضية (Default Admin Accounts)

- **البريد الإلكتروني:** `admin@tech.performance`
- **كلمة المرور:** `Admin@123456`
- **الدور:** `super_admin` (لوحة تحكم المنصة الكاملة)

---

## 🧪 اختبار الـ Backend تلقائياً (Automated Testing)

لتشغيل فحص شامل لجميع المسارات والتأكد من توافقها 100%:
```bash
.\.venv\Scripts\python.exe test_api.py
```
سوف يقوم باختبار جميع الوظائف السبع تلقائياً وتأكيد نجاحها!
