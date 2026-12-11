# POSHAN AI

**AI-Powered Smart Nutrition Intelligence & Personalized Meal Planning for Anganwadi Children**
*Healthy Food. Healthy Growth. Brighter Future.*

POSHAN AI complements India's POSHAN Tracker by helping Anganwadi workers and parents in Karnataka monitor child growth against WHO Child Growth Standards, plan affordable local meals, analyze meal photographs, ask nutrition questions in Kannada and English, and engage children with educational nutrition games.

---

## Architecture & Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide Icons, Motion
- **Backend**: Node.js, Express (`server.ts`), Zod input validation, Firebase ID token verification, `express-rate-limit`
- **Database & Auth**: Firebase Authentication (Google Sign-In + Email/Password), Cloud Firestore (14 structured collections), Firebase Storage, Hardened Firestore & Storage Security Rules
- **AI (Server-Side Only)**: `@google/genai` (`gemini-4-hydrogen`) for grounded meal planning, Gemini Vision food photo analysis, and POSHAN Mitra Kannada/English conversational support
- **Browser APIs**: Web Speech API (`SpeechRecognition` + `speechSynthesis`) with automatic text-input fallback

---

## Core Modules
1. **Child Registry & Consent Management**: DOB-based automatic age calculation, allergies/dietary restrictions, guardian consent tracking, search/sort/filter.
2. **AI-Powered Local Meal Planner**: Grounded in Karnataka's ICMR-NIN food reference database (ragi, green gram, toor dal, palak, drumstick leaves, banana, milk, egg). Enforces exclusive breastfeeding educational guidance for infants under 6 months and allergy exclusion.
3. **Child Growth Monitoring**: Validated WHO Child Growth Standards (0–60 months) LMS Z-score computation (WFA, HFA, WFH), duplicate measurement checks, offline local queue sync, and explicit 5+ year reference safeguard (never uses BMI alone).
4. **Affordable Karnataka Food Recommender**: Daily/weekly budget basket recommendations, illustrative Karnataka prices editable locally, and Protein-per-₹10 comparison charts.
5. **POSHAN Mitra (ನಿಮ್ಮ ಪೌಷ್ಟಿಕ ಆಹಾರ ಸಹಾಯಕ)**: Bilingual Kannada & English conversational assistant with voice input/output and non-diagnostic safety guardrails.
6. **Food Image Nutrition Analyzer**: Upload or capture meal photos, identify visible food items/categories, highlight missing food groups, and display mandatory approximation disclaimers.
7. **Malnutrition Screening Alerts & Follow-Ups**: Deterministic WHO Z-score screening flags (`new` -> `reviewed` -> `referred` -> `follow_up_scheduled` -> `resolved`) with PHC referral tracking.
8. **Gamified Nutrition Learning Centre**: Five interactive games (Everyday vs Occasional, Fruit & Veg Finder, Food Group Matching, Build a Balanced Plate, Nutrition Quiz) with stars, points, badges, and levels.

---

## Setup & Configuration

### 1. Environment Variables
- `GEMINI_API_KEY`: Set in AI Studio **Settings > Secrets** (accessed exclusively on the Express backend, never in browser code).
- `firebase-applet-config.json`: Provisioned via AI Studio Firebase integration.

### 2. Enabling Email/Password Sign-In (Firebase Console)
Google Sign-In works immediately. To enable Email/Password registration and password reset:
1. Open the [Firebase Console](https://console.firebase.google.com/) for your project (`ecstatic-bit-pc70r`).
2. Go to **Authentication > Sign-in method**.
3. Enable **Email/Password** and save.
4. Also ensure **Firebase Storage** is initialized in **Storage > Get Started** if you want uploaded food photos stored in Cloud Storage alongside Firestore analysis records.

### 3. Running Locally / Building
```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Production bundle into dist/
```

---

## Server API Endpoints (Protected via Firebase Bearer Token)
- `GET /api/health` — Server status check
- `POST /api/ai/meal-plan` — Zod-validated grounded Karnataka meal plan generation
- `POST /api/ai/analyze-food` — Gemini Vision meal image analysis
- `POST /api/ai/mitra` — Bilingual Kannada/English nutrition Q&A

---

## Security & Privacy Highlights
- Self-registration via client SDK can only create `role: "parent"` documents; worker/admin roles require Administrator assignment.
- All Firestore reads/writes enforce email verification (`email_verified == true`), centre-scoped worker rules, parent ownership checks, and consent validation for food photo records.
- No Gemini API keys or service secrets are exposed in client-side source files.
