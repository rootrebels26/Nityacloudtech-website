# Environment Variables Reference (No Secrets Committed)

## 1. Backend (`backend/.env`)
| Variable | Required in Prod | Purpose |
|---|---|---|
| `APP_ENV` | Yes (`production`) | Enables strict startup config validation & HSTS |
| `SECRET_KEY` | Yes | JWT signing + Fernet encryption key derivation |
| `DATABASE_URL` | Yes | MySQL connection string (`mysql+pymysql://...`) |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` | Recommended (`5` / `5`) | Bounds MySQL connections for KVM 1 |
| `ALLOWED_ORIGINS` | Yes | Explicit CORS origins (never `*`) |
| `FRONTEND_URL` | Yes | Base URL for password-reset links |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | For live payments | Razorpay order creation & signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | For live webhooks | Razorpay `X-Razorpay-Signature` verification |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USERNAME` / `SMTP_PASSWORD` / `SMTP_FROM` | For live emails | Password reset & transactional emails |
| `AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL` | For AI Resume/Interview | AI service provider configuration |
| `GROQ_API_KEY` / `GEMINI_API_KEY` | Optional | Free-tier homepage chatbot provider |
| `UPLOAD_DIR` | Yes | Private/syllabus upload storage path |

## 2. Frontend (`nitya-cloud-tech/.env.local`)
| Variable | Required in Prod | Purpose |
|---|---|---|
| `BACKEND_URL` | Yes | Internal FastAPI base URL (`http://127.0.0.1:8000`) |
| `ADMIN_SESSION_SECRET` / `OTP_SECRET` | Yes (24+ chars) | Admin cookie signing & recorded-course OTP HMAC |
| `DATABASE_URL` | If using legacy Next API routes | MySQL connection string |
