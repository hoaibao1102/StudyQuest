export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "studyquest-theme-v1";
export const LAST_STUDY_STORAGE_KEY = "studyquest-last-study-v1";

export interface LastStudySession {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectColor: string;
  subjectIcon: string;
  tab: "mindmap" | "practice" | "chapter-drill" | "mistakes";
  chapterId?: string;
  chapterTitle?: string;
  updatedAt: number;
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(mode: ThemeMode): void {
  try {
    document.documentElement.dataset.theme = mode;
    localStorage.setItem(THEME_STORAGE_KEY, mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", mode === "dark" ? "#0c1222" : "#f4f7fb");
    }
  } catch {
    // ignore SSR / privacy mode
  }
}

export function loadLastStudySession(): LastStudySession | null {
  try {
    const raw = localStorage.getItem(LAST_STUDY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.subjectId === "string") {
      return parsed as LastStudySession;
    }
  } catch {}
  return null;
}

export function saveLastStudySession(session: LastStudySession): void {
  try {
    localStorage.setItem(LAST_STUDY_STORAGE_KEY, JSON.stringify(session));
  } catch {}
}
