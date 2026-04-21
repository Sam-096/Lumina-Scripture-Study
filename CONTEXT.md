# Project Context

## Overview
Lumina Scripture Study is a production-grade Theology studies application. It is a React-based web application that leverages the Google Gemini API to provide deep theological insights, verse analysis, word studies, and historical context for biblical texts.

## Architecture & Technology Stack
- **Framework**: React 19 with Vite.
- **Language**: TypeScript (`types.ts` defines core domain models).
- **Styling**: Tailwind CSS (evident via utility classes in components like `App.tsx`) and Lucide React for icons.
- **AI Integration**: **Puter.js** (`window.puter.ai`) is used for text generation (Gemini) and text-to-speech APIs, replacing the previous `@google/genai` dependency to eliminate API key costs. The service logic is encapsulated in `services/geminiService.ts`.
- **State Management**: React `useState` and `useEffect`. Local storage (`lumina_word_history`) is used for caching word study history.

## Key Modules & Folder Structure
- `App.tsx`: Main application shell, handling state for selected books, chapters, verses, and languages. It orchestrates UI panels (VerseAnalysisPanel, WordStudyModal, HistorySidebar, AudioPlayer, etc.).
- `types.ts`: Defines interfaces for `ChapterData`, `VerseAnalysis`, `WordAnalysis`, `DeepBookMetadata`, etc.
- `constants.ts`: Contains static data like `BIBLE_BOOKS` and translation dictionaries for supported languages.
- `services/`: Contains API integration logic (e.g., `geminiService.ts`).
- `components/`: UI components (e.g., `VerseAnalysisPanel`, `WordStudyModal`, `HistorySidebar`, `AudioPlayer`, `LanguageSelector`, `MetadataModal`, `Loader`).
- `utils/`: Utility functions (directory exists, contents TBD).

## Commands
- `npm run dev`: Start the Vite development server (runs on `0.0.0.0:3000` via `vite.config.ts`).
- `npm run build`: Build the production bundle.
- `npm run preview`: Preview the production build locally.

## Constraints & Risks
- **External Dependency**: The application heavily relies on the Puter API (`https://js.puter.com/v2/`). Rate limiting (429) or transient errors are handled with retry logic in `geminiService.ts`.
- **Prompt Engineering Dependency**: Because Puter's Gemini API doesn't support strict JSON schemas via config variables, we heavily rely on prompt engineering to ensure responses are parsable JSON.
- **Performance**: Fetching deep verse or word analysis might be slow; loaders are implemented to manage user expectations. 

## Conventions
- **TypeScript**: Strict typing is used. Interfaces should be added to `types.ts` and reused across components.
- **Error Handling**: Catch blocks in API calls (e.g., in `App.tsx` and `geminiService.ts`) set error states that are then rendered in the UI with helpful messages.
- **UI Design**: Uses vibrant gradients, dark modes (`bg-slate-900`), and smooth transitions to provide a premium feel.
- **Path Aliases**: `@/` maps to the project root `.` (as per `vite.config.ts`).
