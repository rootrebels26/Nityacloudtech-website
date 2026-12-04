# DATABASE_DESIGN.md — Target schema

**Engine:** MySQL 8 (live) behind SQLAlchemy 2.x + Alembic, written dialect-neutral so PostgreSQL can be enabled with `DATABASE_URL` only (see `IMPLEMENTATION_PLAN.md §0 D-2`).
**Time:** all timestamps stored in **UTC**; business period keys and reporting cut-offs computed in **Asia/Kolkata**.

---

## 1. Non-negotiable principles

1. **Nothing legacy is dropped.** The eight existing tables stay and keep serving live traffic until their replacement is verified.
2. **Append-only usage ledger.** `usage_records` is never updated or deleted → monthly resets never lose history.
3. **Idempotency by unique constraint**, not by application hope: `payments.razorpay_payment_id`, `webhook_events.event_id`, `enrollments.order_item_id`, `coupon_redemptions.order_id`.
4. **No price, quota, or limit lives in code.** They live in `subscription_plans`, `courses`, `coupons`, `system_settings`.
5. **Secrets stay server-side.** WhatsApp links and private files live in columns/rows that only the API reads; they are never serialised to a public payload before entitlement.

---

## 2. Legacy tables (PRESERVED — do not alter destructively)

| Table | Current use | Plan |
| --- | --- | --- |
| `recorded_registration` | All enrollments (live/recorded/workshop) with `name,email,phone,college,courseSlug,courseTitle,paymentId,orderId,type,paymentStatus,createdAt` | **Read-only legacy archive.** New writes go to `orders`/`enrollments`. A compatibility view `v_legacy_enrollments` unions both so admin analytics and existing screens keep working |
| `recorded_access_otps` | OTP for recorded-course access | Kept; add `attempts`, `otp_hash`, `consumed_at` (additive columns only) |
| `coupons` | `code, workshop_slug, is_active, expiry_date` | Kept; superseded by the new `coupons` design; old rows imported |
| `workshop_registrations` | Workshop signups | Read-only archive after migration |
| `metastudent_leads` | Meta-ads leads | Kept, surfaced in admin CRM |
| `chatbot_leads` | Chatbot/lead CRM | Kept, surfaced in admin CRM |
| `contact` | Contact form | Kept, surfaced in admin CRM |
| `testimonials` | Reviews | Kept; add `is_approved`, `moderated_by` (additive) |

**Migration rule:** the import step (`scripts/import_legacy.py`) copies rows into the new tables, records the source id in a `legacy_*` column, and is **idempotent** (safe to re-run). No `DROP`, no `TRUNCATE`, no column renames against live tables.

---

## 3. Identity & access

### `roles`
`id` PK · `code` VARCHAR(32) UNIQUE (`SUPER_ADMIN`,`ADMIN`,`STAFF`,`USER`,`GUEST`) · `name` · `description` · `created_at`

### `permissions`
`id` PK · `code` VARCHAR(64) UNIQUE (`plans.write`, `courses.write`, `orders.read`, `refund.approve`, `settings.write`, `users.read`, `analytics.read`, `popups.write`, `ai.configure`) · `description`

### `role_permissions`
`role_id` FK→roles ON DELETE CASCADE · `permission_id` FK→permissions · **PK(role_id, permission_id)**

### `users`
| Column | Type | Constraints |
| --- | --- | --- |
| id | BIGINT UNSIGNED | PK, auto |
| email | VARCHAR(255) | **UNIQUE NOT NULL** (stored lower-cased) |
| full_name | VARCHAR(120) | NOT NULL |
| phone | VARCHAR(20) | NULL |
| password_hash | VARCHAR(255) | NOT NULL (bcrypt cost 12 / argon2id) |
| role_id | FK→roles | NOT NULL, default `USER` |
| is_active | BOOLEAN | default 1 |
| is_email_verified | BOOLEAN | default 0 |
| email_verified_at | DATETIME | NULL |
| last_login_at | DATETIME | NULL |
| failed_login_count | SMALLINT | default 0 |
| locked_until | DATETIME | NULL |
| created_at / updated_at / deleted_at | DATETIME | soft delete only |

Indexes: `UNIQUE(email)`, `idx(role_id)`, `idx(created_at)`.

### `refresh_tokens`
`id` PK · `user_id` FK · `token_hash` CHAR(64) **UNIQUE** · `family_id` CHAR(36) · `issued_at` · `expires_at` · `revoked_at` NULL · `replaced_by_id` FK self NULL · `ip` VARCHAR(45) · `user_agent` VARCHAR(255)
Rotation + reuse detection: presenting a revoked token revokes the whole `family_id`.

### `auth_throttle`
`id` PK · `scope` VARCHAR(32) (`login`,`otp_send`,`otp_verify`,`chatbot`,`ai_generate`) · `key_hash` CHAR(64) (ip+email hash, never raw) · `attempts` INT · `window_start` · `blocked_until` NULL · **UNIQUE(scope, key_hash)**

### `admin_activity_logs`
`id` PK · `actor_user_id` FK NULL · `action` VARCHAR(64) · `entity_type` VARCHAR(48) · `entity_id` VARCHAR(64) · `before_json` JSON · `after_json` JSON · `ip` · `user_agent` · `created_at`
Index: `(entity_type, entity_id)`, `(actor_user_id, created_at)`.

---

## 4. Products, plans and entitlements

### `products`
`id` PK · `code` VARCHAR(40) UNIQUE (`RESUME_BUILDER`, `INTERVIEW_COACH`, `COMBO`) · `name` · `description` · `is_enabled` BOOL · `is_paid` BOOL · `created_at` · `updated_at`

### `subscription_plans`
| Column | Type | Notes |
| --- | --- | --- |
| id | BIGINT PK | |
| slug | VARCHAR(60) | **UNIQUE** |
| name | VARCHAR(120) | e.g. "Resume Starter" |
| description | TEXT | |
| price_inr | DECIMAL(10,2) | admin-editable |
| promo_price_inr | DECIMAL(10,2) NULL | promotional pricing |
| currency | CHAR(3) | `INR` |
| billing_period | ENUM(`monthly`,`quarterly`,`yearly`,`lifetime`) | |
| validity_days | INT | |
| resume_limit | INT NULL | monthly resume generations (NULL = unlimited) |
| interview_minutes | INT NULL | monthly interview minutes (NULL = unlimited) |
| daily_interview_minutes | INT NULL | optional daily cap |
| reset_policy | ENUM(`monthly_cycle`,`none`) | |
| trial_enabled | BOOL | |
| trial_days | INT | |
| trial_resume_limit | INT NULL | |
| trial_interview_minutes | INT NULL | |
| features_json | JSON | bullet list rendered on pricing page |
| status | ENUM(`active`,`archived`) | archive instead of delete |
| sort_order | INT | |
| created_at / updated_at | DATETIME | |

Indexes: `UNIQUE(slug)`, `idx(status, sort_order)`.

### `plan_products`
`plan_id` FK · `product_id` FK · **PK(plan_id, product_id)**
This is how a **combined plan** (Resume + Interview) is expressed without duplicating columns.

### `plan_features`
`id` PK · `plan_id` FK · `key` VARCHAR(60) · `label` VARCHAR(120) · `value` VARCHAR(255) · `sort_order` INT · `UNIQUE(plan_id, key)`

### `subscriptions`
`id` PK · `user_id` FK · `plan_id` FK · `status` ENUM(`trial`,`active`,`past_due`,`cancelled`,`expired`) ·
`source` ENUM(`razorpay`,`admin_grant`,`trial`) · `started_at` · `current_period_start` · `current_period_end` ·
`trial_ends_at` NULL · `cancelled_at` NULL · `razorpay_payment_id` NULL · `created_at` / `updated_at`
Indexes: `idx(user_id, status)`, `idx(status, current_period_end)`, `idx(razorpay_payment_id) UNIQUE`.
Invariant enforced in the service layer + a guard index: at most **one non-terminal subscription per (user_id, product)**.

### `trials`
`id` PK · `user_id` FK · `product_code` VARCHAR(40) · `plan_id` FK · `started_at` · `ends_at` ·
`resumes_granted` · `minutes_granted` · `resumes_used` · `minutes_used` · `status` ENUM(`active`,`expired`,`converted`,`abandoned`)
**`UNIQUE(user_id, product_code)`** ⇒ a given account can never re-trial the same product (abuse prevention, brief §7F).

---

## 5. Usage accounting (the core of quota enforcement)

### `usage_records` — append-only ledger
| Column | Type | Notes |
| --- | --- | --- |
| id | BIGINT PK | |
| user_id | FK | |
| subscription_id | FK NULL | |
| product_code | VARCHAR(40) | |
| metric | ENUM(`resume_generated`,`resume_optimized`,`interview_minute`,`interview_session`) | |
| quantity | INT | minutes or count |
| period_key | CHAR(7) | `YYYY-MM` in **Asia/Kolkata** |
| reference_type | VARCHAR(40) NULL | `resume_document`, `interview_session` |
| reference_id | BIGINT NULL | |
| meta_json | JSON NULL | tokens/cost, never document content |
| created_at | DATETIME | |

Indexes: `(user_id, product_code, period_key)`, `(created_at)`, `(metric, created_at)`.

### `usage_counters` — fast read model
`id` PK · `user_id` · `product_code` · `period_key` CHAR(7) · `resumes_used` INT · `minutes_used` INT · `updated_at`
**`UNIQUE(user_id, product_code, period_key)`**, updated in the same transaction as the ledger insert.
`scripts/reconcile_usage.py` rebuilds counters from the ledger — the ledger always wins.

**Monthly reset:** no destructive update. A new `period_key` simply starts at zero, so history is preserved forever and reporting/legacy invoices remain accurate. A nightly job closes the period and can snapshot `daily_metrics`.

**Server-authoritative rule:** the client never sends usage. The API records usage after it has produced the result, inside the same transaction that validates the remaining allowance (`SELECT … FOR UPDATE` on the counter row).

---

## 6. Courses (replaces the TypeScript catalogues)

### `course_categories`
`id` PK · `slug` UNIQUE · `name` · `sort_order` · `is_active`

### `courses`
| Column | Type | Notes |
| --- | --- | --- |
| id | BIGINT PK | |
| slug | VARCHAR(80) | **UNIQUE** — must match existing URLs exactly (`microsoft-fabric-data-engineer`, `powerbi`, `sql`, …) |
| title / short_description / description | VARCHAR / TEXT | |
| type | ENUM(`live`,`recorded`,`workshop`) | maps to legacy `type` values |
| category_id | FK NULL | |
| instructor_name | VARCHAR(120) | |
| duration_label / level | VARCHAR(60) | e.g. "6 Weeks", "Intermediate" |
| price_inr / discounted_price_inr | DECIMAL(10,2) | **server-side authority for charging** |
| thumbnail_path | VARCHAR(255) | public asset path |
| syllabus_path | VARCHAR(255) NULL | **private** storage key, never a public URL |
| overview | TEXT | |
| curriculum_json / highlights_json / outcomes_json / internship_json / career_support_json | JSON | preserves current page structure 1:1 |
| whatsapp_link | VARCHAR(255) | **server-only** column |
| batch_whatsapp_link | VARCHAR(255) NULL | |
| zoom_meeting_link | VARCHAR(255) NULL | |
| start_date / end_date | DATE NULL | enables "upcoming sales" (brief §9) |
| enrollment_open | BOOL | |
| seats_total / seats_available | INT | |
| status | ENUM(`draft`,`published`,`archived`) | |
| seo_title / seo_description | VARCHAR(255) | per-page metadata |
| created_at / updated_at | DATETIME | |

Indexes: `UNIQUE(slug)`, `idx(type, status)`, `idx(start_date)`.

### `course_batches`
`id` PK · `course_id` FK · `name` · `start_date` · `end_date` · `seats_total` · `seats_available` · `whatsapp_link` · `status` ENUM(`planned`,`open`,`running`,`closed`) · `created_at`

### `course_materials`
`id` PK · `course_id` FK · `batch_id` FK NULL · `title` · `kind` ENUM(`syllabus`,`pdf`,`assignment`,`link`,`video`) · `storage_path` (private) · `external_url` NULL · `is_public` BOOL default 0 · `sort_order` · `created_at`

### `course_videos`
`id` PK · `course_id` FK · `title` · `vdocipher_video_id` VARCHAR(64) · `sort_order`
Replaces `recordedData.ts → videos[]` (currently only `microsoft-fabric` has one video).

---

## 7. Commerce — guest checkout preserved and made safe

### `guest_customers`
`id` PK · `email` VARCHAR(255) **UNIQUE** · `full_name` · `phone` · `college` NULL · `created_at` · `updated_at`
No password, no login required — this is how the brief's frictionless purchase stays frictionless.

### `orders`
| Column | Type | Notes |
| --- | --- | --- |
| id | BIGINT PK | |
| order_ref | VARCHAR(24) | **UNIQUE** — human reference, e.g. `NCT-20261129-8F3K2` |
| user_id | FK NULL | null for guests |
| guest_customer_id | FK NULL | |
| status | ENUM(`pending`,`paid`,`failed`,`cancelled`,`refunded`,`partially_refunded`) | |
| subtotal_inr / discount_inr / total_inr | DECIMAL(10,2) | computed **server-side** |
| currency | CHAR(3) | |
| coupon_id | FK NULL | |
| source | ENUM(`web_guest`,`web_user`,`admin`) | |
| notes | VARCHAR(255) | |
| created_at / paid_at / updated_at | DATETIME | |

Constraint: `CHECK (user_id IS NOT NULL OR guest_customer_id IS NOT NULL)`.
Indexes: `UNIQUE(order_ref)`, `idx(status, created_at)`, `idx(guest_customer_id)`, `idx(user_id)`.

### `order_items`
`id` PK · `order_id` FK · `item_type` ENUM(`course`,`plan`) · `course_id` NULL · `plan_id` NULL · `title_snapshot` · `unit_price_inr` · `quantity` · `line_total_inr`
`title_snapshot`/`unit_price_inr` are frozen at purchase time so later price edits never rewrite history.

### `payments`
`id` PK · `order_id` FK · `provider` VARCHAR(20)=`razorpay` · `razorpay_order_id` VARCHAR(64) **UNIQUE** ·
`razorpay_payment_id` VARCHAR(64) **UNIQUE NULL** · `razorpay_signature` VARCHAR(128) NULL · `amount_inr` DECIMAL ·
`status` ENUM(`created`,`authorized`,`captured`,`failed`,`refunded`) · `method` VARCHAR(32) NULL ·
`verified_at` DATETIME NULL · `raw_payload` JSON NULL (signature-verified payload only) · `created_at` · `updated_at`

### `webhook_events`
`id` PK · `provider` · `event_id` VARCHAR(128) **UNIQUE** · `event_type` · `payload` JSON · `signature_valid` BOOL ·
`processed_at` NULL · `processing_error` TEXT NULL · `received_at`
A duplicate delivery is detected by `event_id` before any side effect — this is what makes fulfilment exactly-once.

### `refunds`
`id` PK · `payment_id` FK · `razorpay_refund_id` VARCHAR(64) **UNIQUE** · `amount_inr` · `reason` · `status` ENUM(`pending`,`processed`,`failed`) · `created_by` FK NULL · `created_at`

### `invoices`
`id` PK · `invoice_no` VARCHAR(32) **UNIQUE** (`NCT/2026-27/000123`) · `order_id` FK · `user_id` NULL · `guest_customer_id` NULL · `issued_at` · `total_inr` · `tax_inr` · `pdf_path` · `status`

### `enrollments`
`id` PK · `order_id` FK · `order_item_id` FK **UNIQUE** · `course_id` FK · `batch_id` NULL · `user_id` NULL · `guest_customer_id` NULL · `status` ENUM(`active`,`revoked`,`completed`) · `enrolled_at` · `access_expires_at` NULL · `whatsapp_access_granted_at` NULL
`UNIQUE(order_item_id)` is the hard idempotency guarantee: a replayed webhook cannot create a second enrollment.

### `whatsapp_access`
`id` PK · `enrollment_id` FK **UNIQUE** · `course_id` · `batch_id` NULL · `link_ciphertext` TEXT · `granted_at` · `granted_by` FK NULL · `revoked_at` NULL
Links are **encrypted at rest** and released only by an entitled, verified endpoint — closing SEC-07.

---

## 8. Content, promotions and settings

### `coupons`
`id` PK · `code` VARCHAR(40) **UNIQUE** · `scope` ENUM(`all`,`course`,`plan`) · `course_id` NULL · `plan_id` NULL ·
`discount_type` ENUM(`percent`,`fixed`) · `discount_value` DECIMAL · `max_discount_inr` NULL · `min_order_inr` NULL ·
`starts_at` · `ends_at` · `usage_limit` NULL · `per_user_limit` INT default 1 · `used_count` INT default 0 ·
`is_active` BOOL · `created_at` · `updated_at`

### `coupon_redemptions`
`id` PK · `coupon_id` FK · `order_id` FK **UNIQUE** · `user_id` NULL · `email_hash` CHAR(64) · `redeemed_at`
`UNIQUE(order_id)` guarantees one redemption per order; `email_hash` counts guest redemptions without storing PII twice.

### `promotions`
`id` PK · `name` · `promotion_type` ENUM(`percentage`,`fixed`,`bundle`) · `scope` · `target_id` NULL · `value` ·
`starts_at` · `ends_at` · `is_active` · `created_at`

### `popups`
| Column | Type |
| --- | --- |
| id | PK |
| title / description | VARCHAR / TEXT |
| image_path | VARCHAR(255) NULL |
| button_text / button_url | VARCHAR(120) |
| target_audience | ENUM(`all`,`new_visitors`,`guests`,`logged_in`) |
| pages_json | JSON (path allow-list; `["*"]` = everywhere) |
| starts_at / ends_at | DATETIME |
| frequency | ENUM(`once_per_session`,`once_per_day`,`always`) |
| priority | INT (higher wins) |
| is_active | BOOL |
| created_at / updated_at | DATETIME |

Index: `idx(is_active, starts_at, ends_at, priority)`. The public endpoint filters `is_active=1 AND now() BETWEEN starts_at AND ends_at` — expired popups can never render.

### `announcements`
`id` PK · `title` · `message` · `kind` ENUM(`info`,`sale`,`launch`,`maintenance`) · `starts_at` · `ends_at` · `is_active` · `created_at`

### `system_settings`
`key` VARCHAR(80) **PK** · `value_json` JSON · `value_type` ENUM(`string`,`int`,`bool`,`json`) · `group` VARCHAR(40) · `is_secret` BOOL · `updated_by` FK NULL · `updated_at`
Seeded groups: `branding`, `contact`, `social`, `ai`, `payments`, `courses`, `popups`, `whatsapp`, `maintenance`, `email`.

---

## 9. Analytics read model

### `daily_metrics` (nightly + on-demand refresh)
`id` PK · `metric_date` DATE **UNIQUE** · `gross_revenue` DECIMAL · `net_revenue` DECIMAL · `refunds` DECIMAL ·
`orders_count` INT · `paid_orders` INT · `failed_payments` INT · `new_users` INT · `new_guest_customers` INT ·
`updated_at`

### `product_revenue_daily`
`id` PK · `metric_date` · `product_code` (`RESUME_BUILDER`/`INTERVIEW_COACH`/`COURSE:<slug>`/`COMBO`) · `revenue_inr` · `units` · **UNIQUE(metric_date, product_code)**

**Truth hierarchy:** `payments` + `orders` are the source of truth. Aggregates are derived and can always be rebuilt with `scripts/rebuild_metrics.py`. Forecasts are computed at read time from `courses.start_date` + scheduled promotions and are **always returned under a `forecast` key**, never mixed with actuals (brief §13).

---

## 10. Relationship summary

```
roles 1─n users 1─n subscriptions n─1 subscription_plans n─n products
                 users 1─n usage_records        (append-only)
                 users 1─n usage_counters       (per period)
                 users 1─n trials               (UNIQUE user+product)
users 1─n refresh_tokens
users 1─n admin_activity_logs
guest_customers 1─n orders 1─n order_items
                       orders 1─n payments 1─n refunds
                       orders 1─1 invoices
                       order_items 1─1 enrollments 1─1 whatsapp_access
course_categories 1─n courses 1─n course_batches
                       courses 1─n course_materials
                       courses 1─n course_videos
coupons 1─n orders ; coupons 1─n coupon_redemptions
popups / announcements : standalone, schedule-filtered
```

---

## 11. Migration strategy (zero data loss)

| Step | Action | Reversible |
| --- | --- | --- |
| 1 | Full `mysqldump` of the live database to `backups/` before anything | ✅ |
| 2 | Alembic revision `0001_baseline` — create all **new** tables only | ✅ `downgrade` drops new tables |
| 3 | Additive columns on `testimonials`, `recorded_access_otps` | ✅ |
| 4 | `scripts/import_legacy.py` — copy `recorded_registration` → `orders`/`payments`/`enrollments`/`guest_customers`, idempotent, records `legacy_*` mapping | ✅ re-runnable |
| 5 | Seed `courses` from `programData.ts` / `recordedData.ts` / `workshopData.ts` (script, values verified by diff) | ✅ |
| 6 | Create view `v_legacy_enrollments` (union) so admin + analytics see both worlds | ✅ |
| 7 | Switch read paths one route at a time, behind verification | ✅ feature flag |

**Dual-write period:** until Phase 7 sign-off, `/api/save_payment` keeps writing `recorded_registration` **and** the new tables, so the old pages and the new ERP both stay correct. The legacy write is removed only after the new path has been verified in production.

