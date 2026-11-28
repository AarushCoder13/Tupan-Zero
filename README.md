<div align="center">

# ⚡ TUPAN ZERO
### AI-Powered 1-on-1 Educational Tutor & Studio Platform
**Tailored for Classes 8–12 · CBSE / NCERT & Maharashtra State Board (Balbharati)**

[![Next.js 15](https://img.shields.io/badge/Next.js-15.2.4-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_DB-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-2.5_Flash-8E75B2?style=for-the-badge&logo=google&logoColor=white)](https://aistudio.google.com/)
[![React Native](https://img.shields.io/badge/React_Native-Expo-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<br/>

<p align="center">
  <a href="#-key-features"><b>Key Features</b></a> •
  <a href="#-system-architecture"><b>Architecture</b></a> •
  <a href="#-curriculum-matrix"><b>Curriculum Matrix</b></a> •
  <a href="#-getting-started"><b>Getting Started</b></a> •
  <a href="#-database--backend-setup"><b>Database Setup</b></a> •
  <a href="#-license"><b>License</b></a>
</p>

---

</div>

## 📖 Overview

**Tupan Zero** is a production-grade, full-stack educational technology platform engineered to deliver a focused, distraction-free **1-on-1 AI tutoring experience** for high school and higher secondary students (Classes 8 through 12). 

Inspired by the clean pedagogical workflows of modern ed-tech pioneers (like Physics Wallah's Tuto 1-1 Tutor), Tupan Zero unifies:
1. **Rigorous Curriculum Alignment**: Exhaustive, textbook-accurate syllabi mapping both **CBSE / NCERT** and **Maharashtra State Board (MSBSHSE Balbharati)**.
2. **Context-Aware AI Master Teacher**: Powered by **Google Gemini 2.5 Flash** for interactive step-by-step doubt clearing, formula breakdowns, worked derivations, and Socratic hints.
3. **3D Pedagogical Video Studio**: Synchronized blackboard lesson playback with vector avatars, dynamic chalkboard equations, speech synthesis, and real-time concept checkpoint quizzes.
4. **Student-Only Single-Standing Architecture**: Zero administrative bloat, staff portals, or teacher distraction—engineered 100% for the learner.
5. **Cross-Platform Monorepo**: Synchronized **Next.js 15 Web Application** and **Expo / React Native Android Application**.

---

## ✨ Key Features

### 🎓 1. Student-Only Single Standing Hub
- **Distraction-Free Environment**: Exclusively dedicated to students. No teacher moderation views, school-admin dashboards, or commercial banners.
- **Mandatory Authentication Gate**: Full-screen entrance requiring student authentication before curriculum access.
- **Multi-Modal Auth**:
  - **Google One-Click Sign-In** via Supabase OAuth.
  - **Manual Email & Password** with verification, profile selection, and password reset.
  - **🚀 Instant Demo Mode**: 1-click sandbox login to preview all features without credentials.

### 🤖 2. 24/7 AI Master Teacher
- **Step-by-Step Problem Solving**: Resolves doubts in Physics, Chemistry, Mathematics, Biology, Accountancy, Economics, History, and more.
- **Multilingual Clarity**: Explain complex academic principles in **English**, **Hinglish**, **Marathi**, or **Hindi**.
- **Contextual Awareness**: The AI recognizes the exact chapter, topic, grade level, and education board the student is currently studying.
- **Voice Synthesis**: Read explanations aloud with integrated speech synthesis for auditory learners.

### 🏛️ 3. Dual-Board Curriculum Segregation
Seamlessly toggle or lock into specific academic boards:
- **CBSE / NCERT**: Full alignment with current NCERT rationalized syllabi for Classes 8–12.
- **Maharashtra State Board (MSBSHSE / Balbharati)**: Complete state-level textbooks and chapter sequence mapping.
- **Stream Diversification (Classes 11 & 12)**:
  - 🔬 **Science**: Physics, Chemistry, Mathematics, Biology.
  - 📊 **Commerce**: Accountancy, Economics, Business Studies, Mathematics.
  - 🎨 **Arts / Humanities**: History, Political Science, Geography, Economics, Psychology.

### 🎬 4. Interactive 3D Video Lecture Studio
- **Professor Tupan AI Avatar**: Animated teacher persona with synchronized speech, gestures, and blackboard drawing.
- **Chalkboard Synthesis**: Automatic extraction of core takeaways, formulas, diagrams, and Previous Year Questions (PYQs).
- **Embedded Concept Quizzes**: Interactive multiple-choice questions throughout lessons with instant score verification and step-by-step solutions.

### 📓 5. Personal Study Desk & Persistence
- **Live Markdown Scratchpad**: Real-time personal note-taking synced directly with Supabase.
- **One-Click Bookmarking**: Save high-yield lessons for rapid pre-exam revision.
- **Study Timers & Habit Streaks**: Active study session tracking to build consistent daily discipline.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Layer"]
        Web["Web Application\n(Next.js 15 App Router)"]
        Mobile["Mobile Application\n(Expo React Native)"]
    end

    subgraph Auth ["Authentication Gate"]
        Login["Student Login Page"]
        OAuth["Google OAuth"]
        EmailAuth["Email / Password Auth"]
        DemoAuth["Instant Demo Mode"]
    end

    subgraph CoreEngine ["Tupan Zero Core"]
        Catalog["Bilingual Course Catalog\n(CBSE & Balbharati)"]
        AITutor["AI Master Teacher Engine"]
        VideoStudio["3D Lecture Studio"]
        LMS["Notes, Bookmarks & Quizzes"]
    end

    subgraph Backend ["Cloud Infrastructure"]
        SupabaseAuth["Supabase Auth (JWT)"]
        SupabaseDB[("PostgreSQL Database\n(RLS Protected)")]
        GeminiAPI["Google Gemini 2.5 Flash API"]
    end

    Web --> Login
    Mobile --> Login
    Login --> OAuth & EmailAuth & DemoAuth
    OAuth & EmailAuth --> SupabaseAuth
    SupabaseAuth --> SupabaseDB
    
    Login --> CoreEngine
    CoreEngine --> Catalog & AITutor & VideoStudio & LMS
    AITutor --> GeminiAPI
    LMS --> SupabaseDB
```

---

## 📚 Curriculum Matrix

| Class Tier | Supported Boards | Available Streams / Core Subjects | Special Features |
| :--- | :--- | :--- | :--- |
| **Class 8th** | CBSE, Maharashtra State Board | Science, Mathematics, Social Science, English | Foundational animations & visual diagrams |
| **Class 9th** | CBSE, Maharashtra State Board | Science, Mathematics, Social Science, English | NCERT In-Text solutions & Balbharati exercises |
| **Class 10th** | CBSE, Maharashtra State Board | Science, Mathematics, Social Science, English | Board Exam PYQs, sample papers & formula sheets |
| **Class 11th** | CBSE, Maharashtra State Board | **Science**, **Commerce**, **Arts** | Stream specialization, derivations & ledger balancing |
| **Class 12th** | CBSE, Maharashtra State Board | **Science**, **Commerce**, **Arts** | Senior board exam mastery, revision notes & mocks |

---

## 📂 Monorepo Structure

```text
tupan-zero/
├── apps/
│   ├── web/                           # Next.js 15 Production Web Application
│   │   ├── app/
│   │   │   ├── api/                   # Serverless routes (account, tutor, video)
│   │   │   ├── auth/callback/         # Supabase OAuth redirect handler
│   │   │   ├── layout.tsx             # Root layout with fonts & metadata
│   │   │   └── page.tsx               # Single-standing student hub & gate
│   │   ├── components/
│   │   │   ├── StudentLoginPage.tsx   # Premium login gate (Google, Email, Demo)
│   │   │   ├── AiTeacherVideoPlayer.tsx # Animated video lesson player
│   │   │   ├── AccountSettingsModal.tsx # Board/Class switching & profile
│   │   │   └── ContentReportModal.tsx # Feedback & doubt report system
│   │   └── lib/                       # Course catalogs, video types, Supabase client
│   │
│   └── mobile/                        # Expo / React Native Android App
│       ├── app/
│       │   └── index.tsx              # Pure mobile student dashboard
│       └── package.json
│
├── supabase/
│   ├── migrations/                    # Database migrations (001 to 005)
│   └── COMPLETE_DATABASE_SETUP.sql    # 1-Click consolidated database schema
│
└── package.json                       # Workspace root scripts
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: `v18.18.0` or later (`v20+` recommended)
- **npm**: `v9+` or **pnpm** / **yarn**
- **Git**

### 1. Clone the Repository
```bash
git clone https://github.com/YOUR_USERNAME/tupan-zero.git
cd tupan-zero
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a file named `.env.local` inside `apps/web/`:

```bash
cp apps/web/.env.example apps/web/.env.local
```

Fill in your API credentials:
```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Google Gemini AI Key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
```

*(Refer to [`apps/web/.env.example`](apps/web/.env.example) for detailed Google OAuth setup instructions).*

### 4. Run the Development Server
```bash
# Start the web application
npm run dev:web

# Or start the mobile application
npm run dev:mobile
```

Open [http://localhost:3000](http://localhost:3000) in your browser to experience **Tupan Zero**.

---

## 🗄️ Database & Backend Setup

Tupan Zero uses Supabase (PostgreSQL with Row Level Security) for persistent student data.

1. Open your [Supabase Dashboard](https://supabase.com/dashboard) and go to **SQL Editor**.
2. Click **+ New query**.
3. Open [`supabase/COMPLETE_DATABASE_SETUP.sql`](supabase/COMPLETE_DATABASE_SETUP.sql), copy its entire contents, paste it into the editor, and click **Run**.
4. The following tables and policies will be created automatically:
   - `profiles`: Student details (name, grade, board, preferred language, stream).
   - `student_bookmarks`: High-yield bookmarked lessons.
   - `student_personal_notes`: Personal study journal and formula scratchpads.
   - `learning_progress`: Topic completion statuses and quiz scores.
   - `cached_lessons`: Cached AI explanations for instant sub-second retrieval.

---

## 🔒 Security & Privacy

- **Row Level Security (RLS)**: Enforced across all student tables. Students can only read and mutate their own learning records.
- **Parental & Student Consent**: Integrated consent checkpoint during account onboarding adhering to student data privacy practices.
- **Safe Account Deletion**: Self-service GDPR/COPPA-compliant data deletion directly from student account settings.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
1. Fork the Project.
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`).
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the Branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.

<br/>

<div align="center">
  <sub>Built with ❤️ for curious student learners everywhere.</sub>
</div>
