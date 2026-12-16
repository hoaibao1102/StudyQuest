import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  GitBranch,
  HelpCircle,
  Keyboard,
  Languages,
  Lightbulb,
  Maximize,
  Maximize2,
  Minimize,
  Minimize2,
  Network,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Scan,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  Target,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { Knowledge, SubjectData } from "../types";
import { extractKeyAnchors, type KeyAnchor } from "../lib/lesson";
import { getSimpleConceptExample } from "../lib/examples";
import { gradeAnswer } from "../lib/quiz";
import { sound } from "../lib/sound";
import {
  translateConceptSentence,
  translateConceptTitle,
  translateQuestionPrompt,
  type LanguageMode,
} from "../lib/translate";

type SelectedTarget = {
  item: Knowledge;
  kind: "concept" | "summary" | "trap" | "keywords";
  focusIndex?: number;
};

type MasteryStatus = "mastered" | "review";
type MasteryFilter = "all" | "review" | "mastered";
type LayoutMode = "balanced" | "tree";

interface SvgEdge {
  id: string;
  d: string;
  color: string;
  active: boolean;
  dimmed: boolean;
  isLeaf: boolean;
  start: { x: number; y: number };
  end: { x: number; y: number };
}

const BRANCH_COLORS = [
  "#38bdf8",
  "#a855f7",
  "#22c55e",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
];

const LAYOUT_KEY = "sq_mindmap_layout_v1";

function getMasteryKey(subjectId: string) {
  return `sq_mindmap_status_${subjectId}`;
}

function loadMasteryMap(subjectId: string): Record<string, MasteryStatus> {
  try {
    const raw = localStorage.getItem(getMasteryKey(subjectId));
    if (raw) return JSON.parse(raw) as Record<string, MasteryStatus>;
  } catch {
    // ignore
  }
  return {};
}

function saveMasteryMap(subjectId: string, map: Record<string, MasteryStatus>) {
  try {
    localStorage.setItem(getMasteryKey(subjectId), JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadLayoutMode(): LayoutMode {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (raw === "balanced" || raw === "tree") return raw;
  } catch {
    // ignore
  }
  return "balanced";
}

/** Làm sạch ký tự markdown thô (**bold**, `code`) để hiển thị tự nhiên */
function stripMarkdown(text: string): string {
  return text.replace(/\*\*/g, "").replace(/`/g, "").trim();
}

/** Rút gọn nhãn lá thông minh: ưu tiên tiêu đề trước dấu ":" hoặc cắt theo ranh giới từ */
function smartLeafLabel(text: string, max = 40): string {
  const trimmed = stripMarkdown(text);
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 4 && colonIdx <= 44) {
    return trimmed.slice(0, colonIdx).trim();
  }
  if (trimmed.length <= max) return trimmed;
  const slice = trimmed.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  const clean = lastSpace > 18 ? slice.slice(0, lastSpace) : slice;
  return `${clean.trimEnd()}…`;
}

function getAllLeafKeys(item: Knowledge, hasAnchorLeaf: boolean): string[] {
  const keys: string[] = [];
  item.summary.forEach((_, idx) => keys.push(`${item.id}:sum:${idx}`));
  item.traps.forEach((_, idx) => keys.push(`${item.id}:trap:${idx}`));
  if (hasAnchorLeaf) keys.push(`${item.id}:kw`);
  return keys;
}

export function ChapterMindmap({
  data,
  doneIds,
  onQuestionDone,
  onPracticeChapter,
  onPracticeConcept,
}: {
  data: SubjectData;
  doneIds: Set<string>;
  onQuestionDone?: (id: string, correct: boolean) => void;
  onPracticeChapter?: (chapterId: string) => void;
  onPracticeConcept?: (conceptId: string) => void;
}) {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    () => data.chapters[0]?.id ?? ""
  );
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(loadLayoutMode);
  const [focusMode, setFocusMode] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  // Search, Fullscreen, Hotkeys, Inspector Drawer
  const [searchQuery, setSearchQuery] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<"knowledge" | "quiz">("knowledge");
  const [langMode, setLangMode] = useState<LanguageMode>("bilingual");
  const [showHotkeys, setShowHotkeys] = useState(false);

  // Canvas Zoom & Pan (pure transform engine)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  const dragStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const animTimerRef = useRef<number | null>(null);

  // Mastery tracking & Active Recall mode
  const [masteryMap, setMasteryMap] = useState<Record<string, MasteryStatus>>(() =>
    loadMasteryMap(data.id)
  );
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>("all");
  const [recallMode, setRecallMode] = useState(false);
  const [revealedLeafKeys, setRevealedLeafKeys] = useState<Set<string>>(() => new Set());

  // Inspector selection & mini-quiz state
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget | null>(null);
  const [miniQuizIdx, setMiniQuizIdx] = useState(0);
  const [miniSelected, setMiniSelected] = useState<string[]>([]);
  const [miniChecked, setMiniChecked] = useState(false);

  // Refs
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const treeRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const chapterBarRef = useRef<HTMLDivElement | null>(null);

  // Dynamic SVG Bezier connectors
  const [svgEdges, setSvgEdges] = useState<SvgEdge[]>([]);
  const [svgSize, setSvgSize] = useState({ w: 0, h: 0 });

  const selectedChapterIndex = Math.max(
    0,
    data.chapters.findIndex((c) => c.id === selectedChapterId)
  );
  const selectedChapter = data.chapters[selectedChapterIndex];

  const cleanQuestions = useMemo(
    () => data.questions.filter((q) => q.qualityStatus === "clean"),
    [data.questions]
  );

  // Map conceptId -> clean questions
  const conceptQuestionMap = useMemo(() => {
    const map = new Map<string, typeof cleanQuestions>();
    for (const q of cleanQuestions) {
      if (!q.conceptId) continue;
      const list = map.get(q.conceptId);
      if (list) list.push(q);
      else map.set(q.conceptId, [q]);
    }
    return map;
  }, [cleanQuestions]);

  // Map conceptId -> smart key anchors (Mốc & Cụm từ ăn điểm)
  const conceptAnchorsMap = useMemo(() => {
    const map = new Map<string, KeyAnchor[]>();
    for (const item of data.knowledge) {
      map.set(item.id, extractKeyAnchors(item, conceptQuestionMap.get(item.id) ?? [], 6));
    }
    return map;
  }, [data.knowledge, conceptQuestionMap]);

  // Per-chapter concept stats for chapter strip progress bars
  const chapterMetaMap = useMemo(() => {
    const map = new Map<string, { total: number; mastered: number }>();
    for (const ch of data.chapters) {
      const items = data.knowledge.filter((k) => k.chapterId === ch.id);
      const mastered = items.filter((k) => masteryMap[k.id] === "mastered").length;
      map.set(ch.id, { total: items.length, mastered });
    }
    return map;
  }, [data.chapters, data.knowledge, masteryMap]);

  const chapterConceptsAll = useMemo(
    () => data.knowledge.filter((k) => k.chapterId === selectedChapterId),
    [data.knowledge, selectedChapterId]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleConcepts = useMemo(() => {
    return chapterConceptsAll.filter((item) => {
      if (masteryFilter !== "all") {
        const st = masteryMap[item.id];
        if (st !== masteryFilter) return false;
      }
      if (!normalizedQuery) return true;
      const anchors = conceptAnchorsMap.get(item.id) ?? [];
      const viTitle = translateConceptTitle(item.title).toLowerCase();
      return (
        item.title.toLowerCase().includes(normalizedQuery) ||
        viTitle.includes(normalizedQuery) ||
        item.summary.some(
          (s) =>
            s.toLowerCase().includes(normalizedQuery) ||
            translateConceptSentence(s).toLowerCase().includes(normalizedQuery)
        ) ||
        item.traps.some((t) => t.toLowerCase().includes(normalizedQuery)) ||
        anchors.some((a) => a.text.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [chapterConceptsAll, masteryFilter, masteryMap, normalizedQuery, conceptAnchorsMap]);

  // Trigger smooth CSS transition briefly for programmatic zoom/pan
  const triggerSmoothTransform = useCallback(() => {
    setIsAnimating(true);
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    animTimerRef.current = window.setTimeout(() => {
      setIsAnimating(false);
    }, 290);
  }, []);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  // Pure transform Fit-to-View: centers the entire tree cleanly inside canvas
  const fitToView = useCallback(
    (animate = false) => {
      const canvas = canvasRef.current;
      const tree = treeRef.current;
      if (!canvas || !tree) return;
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      const tw = tree.offsetWidth || tree.scrollWidth;
      const th = tree.offsetHeight || tree.scrollHeight;
      if (cw <= 0 || ch <= 0 || tw <= 0 || th <= 0) return;

      const padX = 44;
      const padY = 56;
      const rawScale = Math.min(
        1.04,
        (cw - padX * 2) / tw,
        (ch - padY * 2) / th
      );
      const nextZoom = Math.max(0.28, +rawScale.toFixed(2));
      const nextX = Math.round((cw - tw * nextZoom) / 2);
      const nextY = Math.round((ch - th * nextZoom) / 2);

      if (animate) triggerSmoothTransform();
      setZoom(nextZoom);
      setPan({ x: nextX, y: nextY });
    },
    [triggerSmoothTransform]
  );

  // Zoom anchored at any viewport point (Figma/Miro feel)
  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, clientX?: number, clientY?: number, animate = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const nextZoom = Math.min(1.8, Math.max(0.25, +nextZoomRaw.toFixed(2)));
      const prevZoom = zoomRef.current;
      if (nextZoom === prevZoom) return;

      const rect = canvas.getBoundingClientRect();
      const anchorX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      const anchorY = clientY !== undefined ? clientY - rect.top : rect.height / 2;

      const worldX = (anchorX - panRef.current.x) / prevZoom;
      const worldY = (anchorY - panRef.current.y) / prevZoom;

      const nextPanX = Math.round(anchorX - worldX * nextZoom);
      const nextPanY = Math.round(anchorY - worldY * nextZoom);

      if (animate) triggerSmoothTransform();
      setZoom(nextZoom);
      setPan({ x: nextPanX, y: nextPanY });
    },
    [triggerSmoothTransform]
  );

  // Smoothly pan/focus onto a selected concept + its expanded leaves without jolting zoom
  const focusConceptInView = useCallback(
    (conceptId: string) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const canvas = canvasRef.current;
          const tree = treeRef.current;
          if (!canvas || !tree) return;
          const groupEl =
            tree.querySelector<HTMLElement>(`[data-mm-group="${conceptId}"]`) ??
            tree.querySelector<HTMLElement>(`[data-mm-concept="${conceptId}"]`);
          if (!groupEl) return;

          const curZoom = zoomRef.current;
          const curPan = panRef.current;
          const treeRect = tree.getBoundingClientRect();
          const elRect = groupEl.getBoundingClientRect();
          const scale = tree.offsetWidth > 0 ? treeRect.width / tree.offsetWidth : curZoom;
          if (scale <= 0) return;

          // Group bounding box in unscaled tree coordinates
          const elLeft = (elRect.left - treeRect.left) / scale;
          const elTop = (elRect.top - treeRect.top) / scale;
          const elW = elRect.width / scale;
          const elH = elRect.height / scale;

          const cw = canvas.clientWidth;
          const ch = canvas.clientHeight;
          const pad = 44;

          // Keep comfortable readable zoom: if too tiny (< 0.72), zoom gently up; if group overflows canvas, fit group
          const maxZoomForGroup = Math.min(
            1.1,
            (cw - pad * 2) / Math.max(elW, 1),
            (ch - pad * 2) / Math.max(elH, 1)
          );
          let targetZoom = curZoom;
          if (curZoom < 0.72) {
            targetZoom = Math.max(curZoom, Math.min(0.92, maxZoomForGroup));
          } else if (elW * curZoom > cw - pad * 2 || elH * curZoom > ch - pad * 2) {
            targetZoom = Math.max(0.42, Math.min(curZoom, maxZoomForGroup));
          }
          targetZoom = +targetZoom.toFixed(2);

          const targetX = Math.round(cw / 2 - (elLeft + elW / 2) * targetZoom);
          const targetY = Math.round(ch / 2 - (elTop + elH / 2) * targetZoom);

          // Only animate if movement is meaningful
          if (
            Math.abs(targetX - curPan.x) > 4 ||
            Math.abs(targetY - curPan.y) > 4 ||
            Math.abs(targetZoom - curZoom) > 0.01
          ) {
            triggerSmoothTransform();
            setZoom(targetZoom);
            setPan({ x: targetX, y: targetY });
          }
        });
      });
    },
    [triggerSmoothTransform]
  );

  // Native non-passive wheel listener for cursor-anchored zoom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      // In fullscreen: regular wheel zooms. Inline: Ctrl/Cmd + wheel zooms (avoid trapping page scroll)
      if (!isFullscreen && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomAtPoint(zoomRef.current * factor, e.clientX, e.clientY, false);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [isFullscreen, zoomAtPoint]);

  // Auto-expand matched concepts when searching
  useEffect(() => {
    if (!normalizedQuery) return;
    setExpandedIds(new Set(visibleConcepts.map((c) => c.id)));
  }, [normalizedQuery, visibleConcepts]);

  // Auto-fit ONLY on structural changes (chapter, layout, fullscreen, filter, inspector toggle) — NOT on every expand!
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => fitToView(false));
    });
    return () => cancelAnimationFrame(id);
  }, [
    selectedChapterId,
    layoutMode,
    isFullscreen,
    inspectorOpen,
    masteryFilter,
    normalizedQuery,
    visibleConcepts.length,
    fitToView,
  ]);

  // Re-fit when canvas resizes significantly (e.g., browser window resize)
  const prevCanvasSizeRef = useRef({ w: 0, h: 0 });
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const dw = Math.abs(rect.width - prevCanvasSizeRef.current.w);
      const dh = Math.abs(rect.height - prevCanvasSizeRef.current.h);
      if (dw > 24 || dh > 24) {
        prevCanvasSizeRef.current = { w: rect.width, h: rect.height };
        fitToView(false);
      }
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [fitToView]);

  // Compute pixel-exact SVG Bezier edges & anchor points
  const recomputeEdges = useCallback(() => {
    const tree = treeRef.current;
    if (!tree) return;
    const treeRect = tree.getBoundingClientRect();
    const w = tree.offsetWidth;
    const h = tree.offsetHeight;
    const scale = w > 0 ? treeRect.width / w : 1;
    if (scale <= 0) return;

    const rootEl = tree.querySelector<HTMLElement>("[data-mm-root]");
    if (!rootEl) {
      setSvgEdges([]);
      return;
    }

    const pt = (el: HTMLElement, side: "left" | "right") => {
      const r = el.getBoundingClientRect();
      return {
        x: (r[side] - treeRect.left) / scale,
        y: (r.top + r.height / 2 - treeRect.top) / scale,
      };
    };

    const bezier = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = (b.x - a.x) * 0.54;
      return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${(a.x + dx).toFixed(1)} ${a.y.toFixed(1)}, ${(b.x - dx).toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    };

    const rootRight = pt(rootEl, "right");
    const rootLeft = pt(rootEl, "left");
    const hasSelection = Boolean(selectedTarget);
    const selectedConceptId = selectedTarget?.item.id ?? "";
    const selectedLeafKey =
      selectedTarget?.kind === "summary"
        ? `${selectedConceptId}:sum:${selectedTarget.focusIndex}`
        : selectedTarget?.kind === "trap"
          ? `${selectedConceptId}:trap:${selectedTarget.focusIndex}`
          : selectedTarget?.kind === "keywords"
            ? `${selectedConceptId}:kw`
            : null;

    const nextEdges: SvgEdge[] = [];
    const conceptEls = tree.querySelectorAll<HTMLElement>("[data-mm-concept]");

    conceptEls.forEach((cEl) => {
      const cid = cEl.dataset.mmConcept || "";
      const side = cEl.dataset.mmSide === "left" ? "left" : "right";
      const color = cEl.dataset.mmColor || "#38bdf8";
      const isSelectedConcept = cid === selectedConceptId;
      const isDimmedConcept = hasSelection && !isSelectedConcept;

      if (side === "left") {
        const cRight = pt(cEl, "right");
        nextEdges.push({
          id: `root->${cid}`,
          d: bezier(rootLeft, cRight),
          color,
          active: isSelectedConcept,
          dimmed: isDimmedConcept,
          isLeaf: false,
          start: rootLeft,
          end: cRight,
        });

        const cLeft = pt(cEl, "left");
        const leaves = tree.querySelectorAll<HTMLElement>(`[data-mm-leaf-parent="${cid}"]`);
        leaves.forEach((lEl, lIdx) => {
          const lKey = lEl.dataset.mmLeafKey || `${cid}:${lIdx}`;
          const lRight = pt(lEl, "right");
          const leafActive =
            isSelectedConcept && (!selectedLeafKey || selectedLeafKey === lKey);
          const leafDimmed =
            isDimmedConcept || (isSelectedConcept && Boolean(selectedLeafKey) && selectedLeafKey !== lKey);
          nextEdges.push({
            id: `${cid}->${lKey}`,
            d: bezier(cLeft, lRight),
            color,
            active: leafActive,
            dimmed: leafDimmed,
            isLeaf: true,
            start: cLeft,
            end: lRight,
          });
        });
      } else {
        const cLeft = pt(cEl, "left");
        nextEdges.push({
          id: `root->${cid}`,
          d: bezier(rootRight, cLeft),
          color,
          active: isSelectedConcept,
          dimmed: isDimmedConcept,
          isLeaf: false,
          start: rootRight,
          end: cLeft,
        });

        const cRight = pt(cEl, "right");
        const leaves = tree.querySelectorAll<HTMLElement>(`[data-mm-leaf-parent="${cid}"]`);
        leaves.forEach((lEl, lIdx) => {
          const lKey = lEl.dataset.mmLeafKey || `${cid}:${lIdx}`;
          const lLeft = pt(lEl, "left");
          const leafActive =
            isSelectedConcept && (!selectedLeafKey || selectedLeafKey === lKey);
          const leafDimmed =
            isDimmedConcept || (isSelectedConcept && Boolean(selectedLeafKey) && selectedLeafKey !== lKey);
          nextEdges.push({
            id: `${cid}->${lKey}`,
            d: bezier(cRight, lLeft),
            color,
            active: leafActive,
            dimmed: leafDimmed,
            isLeaf: true,
            start: cRight,
            end: lLeft,
          });
        });
      }
    });

    setSvgSize({ w, h });
    setSvgEdges(nextEdges);
  }, [selectedTarget]);

  useLayoutEffect(() => {
    recomputeEdges();
    const raf = requestAnimationFrame(() => recomputeEdges());
    const tree = treeRef.current;
    if (!tree || typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(() => recomputeEdges());
    ro.observe(tree);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [visibleConcepts, expandedIds, recallMode, selectedChapterId, layoutMode, recomputeEdges]);

  // Reset mini-quiz when selected concept changes
  const selectedConceptId = selectedTarget?.item.id ?? "";
  useEffect(() => {
    setMiniQuizIdx(0);
    setMiniSelected([]);
    setMiniChecked(false);
    setInspectorTab("knowledge");
  }, [selectedConceptId]);

  // Sync if subject data changes
  useEffect(() => {
    const firstId = data.chapters[0]?.id ?? "";
    setSelectedChapterId(firstId);
    setExpandedIds(new Set());
    setMasteryMap(loadMasteryMap(data.id));
    setMasteryFilter("all");
    setSearchQuery("");
    setRevealedLeafKeys(new Set());
    setSelectedTarget(null);
  }, [data]);

  const selectChapter = (chapterId: string) => {
    if (chapterId === selectedChapterId) return;
    sound.playClick();
    setSelectedChapterId(chapterId);
    setExpandedIds(new Set());
    setRevealedLeafKeys(new Set());
    setSelectedTarget(null);
  };

  const changeLayout = (mode: LayoutMode) => {
    if (mode === layoutMode) return;
    sound.playClick();
    setLayoutMode(mode);
    try {
      localStorage.setItem(LAYOUT_KEY, mode);
    } catch {
      // ignore
    }
  };

  const toggleConceptExpand = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    sound.playClick();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (focusMode) next.clear();
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    sound.playClick();
    setFocusMode(false);
    setExpandedIds(new Set(visibleConcepts.map((k) => k.id)));
    requestAnimationFrame(() => requestAnimationFrame(() => fitToView(true)));
  };

  const collapseAll = () => {
    sound.playClick();
    setExpandedIds(new Set());
    requestAnimationFrame(() => requestAnimationFrame(() => fitToView(true)));
  };

  const resetZoom100 = useCallback(() => {
    sound.playClick();
    zoomAtPoint(1, undefined, undefined, true);
  }, [zoomAtPoint]);

  const openDetail = useCallback(
    (
      item: Knowledge,
      kind: SelectedTarget["kind"],
      focusIndex?: number,
      leafKey?: string
    ) => {
      sound.playClick();
      if (recallMode && leafKey) {
        setRevealedLeafKeys((prev) => {
          const next = new Set(prev);
          next.add(leafKey);
          return next;
        });
      }
      if (focusMode) {
        setExpandedIds(new Set([item.id]));
      } else {
        setExpandedIds((prev) => new Set(prev).add(item.id));
      }
      setSelectedTarget({ item, kind, focusIndex });
      setInspectorOpen(true);
      focusConceptInView(item.id);
    },
    [focusMode, recallMode, focusConceptInView]
  );

  const toggleMastery = useCallback(
    (conceptId: string, targetStatus: MasteryStatus) => {
      sound.playClick();
      setMasteryMap((prev) => {
        const next = { ...prev };
        if (next[conceptId] === targetStatus) {
          delete next[conceptId];
        } else {
          next[conceptId] = targetStatus;
        }
        saveMasteryMap(data.id, next);
        return next;
      });
    },
    [data.id]
  );

  const stepSelectedConcept = useCallback(
    (dir: -1 | 1) => {
      if (visibleConcepts.length === 0) return;
      if (!selectedTarget) {
        const first = dir === 1 ? visibleConcepts[0] : visibleConcepts[visibleConcepts.length - 1];
        openDetail(first, "concept");
        return;
      }
      const curIdx = visibleConcepts.findIndex((c) => c.id === selectedTarget.item.id);
      if (curIdx === -1) return;
      const nextIdx = (curIdx + dir + visibleConcepts.length) % visibleConcepts.length;
      const nextItem = visibleConcepts[nextIdx];
      openDetail(nextItem, "concept");
    },
    [visibleConcepts, selectedTarget, openDetail]
  );

  // Reveal or hide all leaves for active recall
  const toggleRevealAllLeaves = () => {
    sound.playClick();
    const allKeys = visibleConcepts.flatMap((c) =>
      getAllLeafKeys(c, (conceptAnchorsMap.get(c.id)?.length ?? 0) >= 2)
    );
    const allRevealed = allKeys.length > 0 && allKeys.every((k) => revealedLeafKeys.has(k));
    if (allRevealed) {
      setRevealedLeafKeys(new Set());
    } else {
      setRevealedLeafKeys(new Set(allKeys));
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        if (isTyping) {
          target.blur();
          return;
        }
        if (showHotkeys) setShowHotkeys(false);
        else if (isFullscreen) setIsFullscreen(false);
        else if (selectedTarget) setSelectedTarget(null);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key) {
        case "/":
          e.preventDefault();
          searchInputRef.current?.focus();
          break;
        case "?":
          e.preventDefault();
          setShowHotkeys((v) => !v);
          break;
        case "ArrowDown":
        case "j":
        case "J":
          e.preventDefault();
          stepSelectedConcept(1);
          break;
        case "ArrowUp":
        case "k":
        case "K":
          e.preventDefault();
          stepSelectedConcept(-1);
          break;
        case "ArrowRight":
          if (selectedTarget) {
            e.preventDefault();
            setExpandedIds((prev) => {
              const next = focusMode ? new Set<string>() : new Set(prev);
              next.add(selectedTarget.item.id);
              return next;
            });
          }
          break;
        case "ArrowLeft":
          if (selectedTarget) {
            e.preventDefault();
            setExpandedIds((prev) => {
              const next = new Set(prev);
              next.delete(selectedTarget.item.id);
              return next;
            });
          }
          break;
        case "1":
          if (selectedTarget) {
            e.preventDefault();
            toggleMastery(selectedTarget.item.id, "mastered");
          }
          break;
        case "2":
          if (selectedTarget) {
            e.preventDefault();
            toggleMastery(selectedTarget.item.id, "review");
          }
          break;
        case " ":
          if (selectedTarget) {
            e.preventDefault();
            if (recallMode) {
              const hasAnchor =
                (conceptAnchorsMap.get(selectedTarget.item.id)?.length ?? 0) >= 2;
              const keys = getAllLeafKeys(selectedTarget.item, hasAnchor);
              setRevealedLeafKeys((prev) => {
                const next = new Set(prev);
                const allShown = keys.every((k) => next.has(k));
                keys.forEach((k) => (allShown ? next.delete(k) : next.add(k)));
                return next;
              });
            } else {
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(selectedTarget.item.id)) next.delete(selectedTarget.item.id);
                else {
                  if (focusMode) next.clear();
                  next.add(selectedTarget.item.id);
                }
                return next;
              });
            }
          }
          break;
        case "f":
        case "F":
          e.preventDefault();
          sound.playClick();
          fitToView(true);
          break;
        case "i":
        case "I":
          e.preventDefault();
          sound.playClick();
          setInspectorOpen((v) => !v);
          break;
        case "+":
        case "=":
          e.preventDefault();
          zoomAtPoint(zoomRef.current + 0.15, undefined, undefined, true);
          break;
        case "-":
          e.preventDefault();
          zoomAtPoint(zoomRef.current - 0.15, undefined, undefined, true);
          break;
        case "0":
          e.preventDefault();
          resetZoom100();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    showHotkeys,
    isFullscreen,
    selectedTarget,
    focusMode,
    recallMode,
    stepSelectedConcept,
    toggleMastery,
    fitToView,
    zoomAtPoint,
    resetZoom100,
    conceptAnchorsMap,
  ]);

  // Pointer drag handlers for smooth pan + background click-to-clear
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, input, select, a, .mm-floating-hud, .mm-hotkeys-popover")) {
      return;
    }
    setIsAnimating(false);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragStartRef.current.moved = true;
    }
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    const wasClick = dragStartRef.current && !dragStartRef.current.moved;
    setIsDragging(false);
    dragStartRef.current = null;
    if (wasClick && selectedTarget) {
      setSelectedTarget(null);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input, .mm-floating-hud")) return;
    sound.playClick();
    fitToView(true);
  };

  const scrollChapterBar = (dir: -1 | 1) => {
    const el = chapterBarRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  const allExpanded =
    visibleConcepts.length > 0 && visibleConcepts.every((k) => expandedIds.has(k.id));

  const masteredCount = chapterConceptsAll.filter((c) => masteryMap[c.id] === "mastered").length;
  const reviewCount = chapterConceptsAll.filter((c) => masteryMap[c.id] === "review").length;
  const masteryPct =
    chapterConceptsAll.length > 0
      ? Math.round((masteredCount / chapterConceptsAll.length) * 100)
      : 0;
  const chapterCleanQs = cleanQuestions.filter((q) => q.chapterId === selectedChapterId);
  const chapterDoneCount = chapterCleanQs.filter((q) => doneIds.has(q.id)).length;

  // Split branches based on layout mode
  const useBalanced = layoutMode === "balanced" && visibleConcepts.length >= 3;
  const midSplit = useBalanced ? Math.ceil(visibleConcepts.length / 2) : visibleConcepts.length;
  const rightConcepts = visibleConcepts.slice(0, midSplit);
  const leftConcepts = useBalanced ? visibleConcepts.slice(midSplit) : [];

  // Ring geometry for root hub
  const ringRadius = 18;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - masteryPct / 100);

  const renderBranch = (item: Knowledge, idx: number, side: "left" | "right") => {
    const isExpanded = expandedIds.has(item.id);
    const anchors = conceptAnchorsMap.get(item.id) ?? [];
    const showAnchorLeaf = anchors.length >= 2;
    const leafCount =
      item.summary.length + item.traps.length + (showAnchorLeaf ? 1 : 0);
    const isConceptSelected = selectedTarget?.item.id === item.id;
    const isDimmed = Boolean(selectedTarget) && !isConceptSelected;
    const branchColor = BRANCH_COLORS[idx % BRANCH_COLORS.length];
    const mastery = masteryMap[item.id];
    const cQuestions = conceptQuestionMap.get(item.id) ?? [];
    const cDone = cQuestions.filter((q) => doneIds.has(q.id)).length;
    const hasTraps = item.traps.length > 0;

    return (
      <div
        className={`mm-branch-row is-${side} ${isDimmed ? "is-dimmed" : ""} ${
          isConceptSelected ? "is-spotlight" : ""
        }`}
        key={item.id}
        style={{ "--branch-color": branchColor } as React.CSSProperties}
      >
        <div className="mm-connector-h" />
        <div className={`mm-concept-group is-${side}`} data-mm-group={item.id}>
          <div
            data-mm-concept={item.id}
            data-mm-side={side}
            data-mm-color={branchColor}
            className={`mm-concept-node is-${side} ${isExpanded ? "expanded" : ""} ${
              isConceptSelected ? "selected" : ""
            } ${mastery ? `status-${mastery}` : ""}`}
          >
            <button
              type="button"
              className="mm-concept-main-btn"
              onClick={() => openDetail(item, "concept")}
              title="Bấm để mở nhánh & xem chi tiết"
            >
              <span className="mm-concept-idx">{String(idx + 1).padStart(2, "0")}</span>
              <span className="mm-concept-label">{item.title}</span>
              <span className="mm-concept-meta-badges">
                {mastery === "mastered" && (
                  <span className="mm-mini-status mastered" title="Đã thuộc">
                    <CheckCircle2 size={12} />
                  </span>
                )}
                {mastery === "review" && (
                  <span className="mm-mini-status review" title="Cần ôn lại">
                    <RotateCcw size={11} />
                  </span>
                )}
                {hasTraps && (
                  <span className="mm-mini-trap" title={`${item.traps.length} bẫy đề thi`}>
                    <AlertTriangle size={11} />
                  </span>
                )}
                {cQuestions.length > 0 && (
                  <span
                    className={`mm-q-prog-badge ${cDone === cQuestions.length ? "done" : ""}`}
                    title={`Đã làm ${cDone}/${cQuestions.length} câu hỏi`}
                  >
                    {cDone}/{cQuestions.length}
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              className="mm-concept-toggle"
              onClick={(e) => toggleConceptExpand(e, item.id)}
              title={isExpanded ? "Thu gọn nhánh" : "Mở rộng nhánh"}
              aria-label={isExpanded ? "Thu gọn nhánh" : "Mở rộng nhánh"}
            >
              {isExpanded ? (
                <ChevronDown size={14} />
              ) : side === "left" ? (
                <ChevronLeft size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
              <small>{leafCount}</small>
            </button>
          </div>

          {isExpanded && leafCount > 0 && (
            <div className={`mm-leaves-wrap is-${side}`}>
              <div className="mm-connector-h short" />
              <div className="mm-leaves-col">
                {item.summary.map((s, sIdx) => {
                  const leafKey = `${item.id}:sum:${sIdx}`;
                  const isBlurred = recallMode && !revealedLeafKeys.has(leafKey);
                  const isSel =
                    selectedTarget?.item.id === item.id &&
                    selectedTarget.kind === "summary" &&
                    selectedTarget.focusIndex === sIdx;
                  return (
                    <div className={`mm-leaf-row is-${side}`} key={leafKey}>
                      <div className="mm-connector-h leaf" />
                      <button
                        type="button"
                        data-mm-leaf-parent={item.id}
                        data-mm-leaf-key={leafKey}
                        className={`mm-leaf-node is-${side} leaf-summary ${isSel ? "selected" : ""} ${
                          isBlurred ? "is-blurred" : ""
                        }`}
                        onClick={() => openDetail(item, "summary", sIdx, leafKey)}
                        title={isBlurred ? "Bấm để lật nội dung" : s}
                      >
                        <BookOpen size={12} className="mm-leaf-icon" />
                        <span className="mm-leaf-text">{smartLeafLabel(s)}</span>
                        {isBlurred && <span className="mm-recall-pill">Lật</span>}
                      </button>
                    </div>
                  );
                })}

                {item.traps.map((t, tIdx) => {
                  const leafKey = `${item.id}:trap:${tIdx}`;
                  const isBlurred = recallMode && !revealedLeafKeys.has(leafKey);
                  const isSel =
                    selectedTarget?.item.id === item.id &&
                    selectedTarget.kind === "trap" &&
                    selectedTarget.focusIndex === tIdx;
                  return (
                    <div className={`mm-leaf-row is-${side}`} key={leafKey}>
                      <div className="mm-connector-h leaf" />
                      <button
                        type="button"
                        data-mm-leaf-parent={item.id}
                        data-mm-leaf-key={leafKey}
                        className={`mm-leaf-node is-${side} leaf-trap ${isSel ? "selected" : ""} ${
                          isBlurred ? "is-blurred" : ""
                        }`}
                        onClick={() => openDetail(item, "trap", tIdx, leafKey)}
                        title={isBlurred ? "Bấm để lật bẫy đề thi" : t}
                      >
                        <AlertTriangle size={12} className="mm-leaf-icon" />
                        <span className="mm-leaf-text">{smartLeafLabel(t)}</span>
                        {isBlurred && <span className="mm-recall-pill">Lật</span>}
                      </button>
                    </div>
                  );
                })}

                {showAnchorLeaf && (
                  <div className={`mm-leaf-row is-${side}`}>
                    <div className="mm-connector-h leaf" />
                    <button
                      type="button"
                      data-mm-leaf-parent={item.id}
                      data-mm-leaf-key={`${item.id}:kw`}
                      className={`mm-leaf-node is-${side} leaf-keywords ${
                        selectedTarget?.item.id === item.id && selectedTarget.kind === "keywords"
                          ? "selected"
                          : ""
                      } ${
                        recallMode && !revealedLeafKeys.has(`${item.id}:kw`) ? "is-blurred" : ""
                      }`}
                      onClick={() => openDetail(item, "keywords", undefined, `${item.id}:kw`)}
                      title={
                        recallMode && !revealedLeafKeys.has(`${item.id}:kw`)
                          ? "Bấm để lật mốc & cụm từ ăn điểm"
                          : anchors.map((a) => a.text).join(" • ")
                      }
                    >
                      <Sparkles size={12} className="mm-leaf-icon" />
                      <span className="mm-leaf-text">
                        {anchors.slice(0, 3).map((a) => a.text).join(" • ")}
                        {anchors.length > 3 ? ` (+${anchors.length - 3})` : ""}
                      </span>
                      {recallMode && !revealedLeafKeys.has(`${item.id}:kw`) && (
                        <span className="mm-recall-pill">Lật</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Partition edges so active edges always paint on top of dimmed edges
  const dimmedEdges = svgEdges.filter((e) => !e.active);
  const activeEdges = svgEdges.filter((e) => e.active);

  return (
    <div
      className={`mindmap-container ${isFullscreen ? "is-fullscreen" : ""}`}
      style={{ "--accent": data.color } as React.CSSProperties}
    >
      {/* 1-row Horizontal Scrollable Chapter Strip with Mini Progress Bars */}
      <div className="mm-chapter-strip-wrap">
        {data.chapters.length > 4 && (
          <button
            type="button"
            className="mm-strip-arrow"
            onClick={() => scrollChapterBar(-1)}
            aria-label="Cuộn chương sang trái"
          >
            <ChevronLeft size={15} />
          </button>
        )}
        <div className="mindmap-chapter-bar" ref={chapterBarRef}>
          {data.chapters.map((ch, idx) => {
            const meta = chapterMetaMap.get(ch.id) ?? { total: 0, mastered: 0 };
            const pct = meta.total > 0 ? Math.round((meta.mastered / meta.total) * 100) : 0;
            const active = ch.id === selectedChapterId;
            return (
              <button
                key={ch.id}
                type="button"
                className={`mindmap-ch-pill ${active ? "active" : ""} ${pct === 100 && meta.total > 0 ? "all-mastered" : ""}`}
                onClick={() => selectChapter(ch.id)}
                title={`${ch.title} (${meta.mastered}/${meta.total} đã thuộc)`}
              >
                <div className="mm-ch-pill-top">
                  <span className="mm-ch-num">CH {String(idx + 1).padStart(2, "0")}</span>
                  <span className="mm-ch-title">{ch.title}</span>
                  <span className="mm-ch-count">{meta.total}</span>
                </div>
                <div className="mm-ch-pill-prog">
                  <i style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
        {data.chapters.length > 4 && (
          <button
            type="button"
            className="mm-strip-arrow"
            onClick={() => scrollChapterBar(1)}
            aria-label="Cuộn chương sang phải"
          >
            <ChevronRight size={15} />
          </button>
        )}
      </div>

      {/* Streamlined Compact Single-Row Toolbar */}
      <div className="mindmap-toolbar">
        <div className="mm-toolbar-left">
          <div className="mm-search-box">
            <Search size={14} />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Tìm khái niệm, từ khóa... (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="mm-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Xóa tìm kiếm"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="mm-filter-group" title="Lọc theo trạng thái ghi nhớ">
            <button
              type="button"
              className={`mm-filter-pill ${masteryFilter === "all" ? "active" : ""}`}
              onClick={() => setMasteryFilter("all")}
            >
              Tất cả ({chapterConceptsAll.length})
            </button>
            <button
              type="button"
              className={`mm-filter-pill review ${masteryFilter === "review" ? "active" : ""}`}
              onClick={() => setMasteryFilter("review")}
            >
              Cần ôn ({reviewCount})
            </button>
            <button
              type="button"
              className={`mm-filter-pill mastered ${masteryFilter === "mastered" ? "active" : ""}`}
              onClick={() => setMasteryFilter("mastered")}
            >
              Đã thuộc ({masteredCount})
            </button>
          </div>
        </div>

        <div className="mm-toolbar-right">
          <button
            type="button"
            className={`mm-tool-btn ${focusMode ? "active-toggle" : ""}`}
            onClick={() => {
              sound.playClick();
              setFocusMode((f) => {
                const next = !f;
                if (next && selectedTarget) {
                  setExpandedIds(new Set([selectedTarget.item.id]));
                }
                return next;
              });
            }}
            title="Chế độ Tập trung: chỉ mở 1 nhánh tại một thời điểm"
          >
            <Crosshair size={14} />
            <span>Tập trung</span>
          </button>

          <button
            type="button"
            className={`mm-tool-btn ${recallMode ? "active-toggle recall" : ""}`}
            onClick={() => {
              sound.playClick();
              setRecallMode((r) => !r);
              setRevealedLeafKeys(new Set());
            }}
            title="Chế độ Tự nhẩm: úp nội dung lá con để tự kiểm tra trí nhớ"
          >
            {recallMode ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>Tự nhẩm</span>
          </button>

          {recallMode && (
            <button
              type="button"
              className="mm-tool-btn"
              onClick={toggleRevealAllLeaves}
              title="Lật mở hoặc úp lại tất cả lá"
            >
              <Sparkles size={13} />
              <span>Lật/Úp hết</span>
            </button>
          )}

          <button
            type="button"
            className="mm-tool-btn"
            onClick={allExpanded ? collapseAll : expandAll}
            title={allExpanded ? "Thu gọn tất cả nhánh" : "Mở rộng tất cả nhánh"}
          >
            {allExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{allExpanded ? "Thu gọn" : "Mở tất cả"}</span>
          </button>

          {onPracticeChapter && chapterCleanQs.length > 0 && (
            <button
              type="button"
              className="mm-practice-ch-btn"
              onClick={() => {
                sound.playClick();
                setIsFullscreen(false);
                onPracticeChapter(selectedChapterId);
              }}
              title="Làm toàn bộ câu hỏi của chương này"
            >
              <Swords size={13} /> Ôn chương ({chapterDoneCount}/{chapterCleanQs.length})
            </button>
          )}

          <button
            type="button"
            className={`mm-tool-btn icon-labeled ${inspectorOpen ? "active-toggle" : ""}`}
            onClick={() => {
              sound.playClick();
              setInspectorOpen((v) => !v);
            }}
            title={inspectorOpen ? "Ẩn bảng chi tiết (I)" : "Hiện bảng chi tiết (I)"}
          >
            {inspectorOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          </button>
        </div>
      </div>

      {/* Split-View Workspace: Expandable Canvas + Collapsible Right Inspector */}
      <div className={`mm-workspace ${inspectorOpen ? "has-inspector" : "canvas-only"}`}>
        <div
          ref={canvasRef}
          className={`mindmap-canvas ${isDragging ? "dragging" : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onDoubleClick={handleDoubleClick}
        >
          {/* Floating top-right chip when inspector is collapsed */}
          {!inspectorOpen && (
            <button
              type="button"
              className="mm-reopen-inspector-btn"
              onClick={() => {
                sound.playClick();
                setInspectorOpen(true);
              }}
              title="Mở bảng chi tiết (I)"
            >
              <PanelRightOpen size={14} />
              <span>{selectedTarget ? selectedTarget.item.title.slice(0, 24) : "Chi tiết"}</span>
            </button>
          )}

          {/* Subtle chapter status chip top-left */}
          <div className="mm-canvas-status-chip">
            <Network size={13} />
            <span>
              <b>Chương {selectedChapterIndex + 1}</b> • {visibleConcepts.length} nhánh •{" "}
              <em className="mm-chip-pct">{masteryPct}% đã thuộc</em>
            </span>
          </div>

          {visibleConcepts.length === 0 ? (
            <div className="mindmap-empty">
              <BookOpen size={34} />
              <p>
                {chapterConceptsAll.length === 0
                  ? "Chương này chưa có dữ liệu khái niệm để tạo sơ đồ tư duy."
                  : "Không có khái niệm nào khớp bộ lọc / từ khóa hiện tại."}
              </p>
              {(searchQuery || masteryFilter !== "all") && (
                <button
                  type="button"
                  className="mm-tool-btn"
                  onClick={() => {
                    setSearchQuery("");
                    setMasteryFilter("all");
                  }}
                >
                  <RotateCcw size={13} /> Đặt lại bộ lọc
                </button>
              )}
            </div>
          ) : (
            <div
              className={`mindmap-stage ${isAnimating ? "is-animating" : ""}`}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              }}
            >
              <div ref={treeRef} className={`mm-tree-root layout-${layoutMode}`}>
                {/* Smooth Bezier SVG Connectors + Glow Spotlight + Anchor Dots */}
                {svgSize.w > 0 && svgSize.h > 0 && (
                  <svg
                    className="mm-svg-connectors"
                    width={svgSize.w}
                    height={svgSize.h}
                    aria-hidden="true"
                  >
                    <defs>
                      <filter id="mm-edge-glow" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="2.6" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    <g className="mm-edges-dimmed">
                      {dimmedEdges.map((edge) => (
                        <g key={edge.id}>
                          <path
                            d={edge.d}
                            fill="none"
                            stroke={edge.color}
                            strokeOpacity={edge.dimmed ? 0.16 : 0.45}
                            strokeWidth={edge.isLeaf ? 1.5 : 1.9}
                            strokeLinecap="round"
                          />
                          {!edge.dimmed && (
                            <circle
                              cx={edge.end.x}
                              cy={edge.end.y}
                              r={edge.isLeaf ? 2.2 : 2.8}
                              fill={edge.color}
                              fillOpacity={0.65}
                            />
                          )}
                        </g>
                      ))}
                    </g>

                    <g className="mm-edges-active" filter="url(#mm-edge-glow)">
                      {activeEdges.map((edge) => (
                        <g key={edge.id}>
                          <path
                            d={edge.d}
                            fill="none"
                            stroke={edge.color}
                            strokeOpacity={0.96}
                            strokeWidth={edge.isLeaf ? 2.3 : 2.9}
                            strokeLinecap="round"
                          />
                          <circle
                            cx={edge.start.x}
                            cy={edge.start.y}
                            r={3}
                            fill={edge.color}
                          />
                          <circle
                            cx={edge.end.x}
                            cy={edge.end.y}
                            r={3.4}
                            fill="#ffffff"
                            stroke={edge.color}
                            strokeWidth={2}
                          />
                        </g>
                      ))}
                    </g>
                  </svg>
                )}

                {/* Left Branches (only in Balanced layout) */}
                {leftConcepts.length > 0 && (
                  <div className="mm-branches is-left">
                    {leftConcepts.map((item, idx) =>
                      renderBranch(item, midSplit + idx, "left")
                    )}
                  </div>
                )}

                {/* Center / Left Root Node: Chapter Hub with Mastery Ring */}
                <div className="mm-root-node" data-mm-root>
                  <div className="mm-root-top">
                    <div className="mm-root-headings">
                      <span className="mm-root-eyebrow">
                        CHƯƠNG {String(selectedChapterIndex + 1).padStart(2, "0")}
                      </span>
                      <b className="mm-root-title">{selectedChapter?.title}</b>
                    </div>
                    <div
                      className="mm-root-ring-wrap"
                      title={`Đã thuộc ${masteredCount}/${chapterConceptsAll.length} khái niệm`}
                    >
                      <svg width="46" height="46" viewBox="0 0 46 46">
                        <circle
                          cx="23"
                          cy="23"
                          r={ringRadius}
                          fill="none"
                          stroke="rgba(148, 163, 184, 0.18)"
                          strokeWidth="4"
                        />
                        <circle
                          cx="23"
                          cy="23"
                          r={ringRadius}
                          fill="none"
                          stroke={masteryPct === 100 ? "#22c55e" : "var(--accent, #38bdf8)"}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={ringCirc}
                          strokeDashoffset={ringOffset}
                          transform="rotate(-90 23 23)"
                        />
                      </svg>
                      <span className="mm-root-ring-pct">{masteryPct}%</span>
                    </div>
                  </div>
                  <div className="mm-root-footer">
                    <span className="mm-root-sub">{visibleConcepts.length} khái niệm</span>
                    <span className="mm-root-sub accent">
                      {chapterDoneCount}/{chapterCleanQs.length} câu hỏi
                    </span>
                  </div>
                </div>

                {/* Right Branches */}
                {rightConcepts.length > 0 && (
                  <div className="mm-branches is-right">
                    {rightConcepts.map((item, idx) => renderBranch(item, idx, "right"))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Floating Bottom-Left Glass HUD (Figma / Miro Style) */}
          <div className="mm-floating-hud">
            <div className="mm-hud-seg" title="Chuyển bố cục sơ đồ">
              <button
                type="button"
                className={`mm-hud-btn ${layoutMode === "balanced" ? "active" : ""}`}
                onClick={() => changeLayout("balanced")}
                title="Bố cục Cân bằng 2 phía"
              >
                <Network size={14} />
                <span>2 phía</span>
              </button>
              <button
                type="button"
                className={`mm-hud-btn ${layoutMode === "tree" ? "active" : ""}`}
                onClick={() => changeLayout("tree")}
                title="Bố cục Cây Trái → Phải (dễ đọc chương dài)"
              >
                <GitBranch size={14} />
                <span>Cây ngang</span>
              </button>
            </div>

            <div className="mm-hud-divider" />

            <div className="mm-hud-zoom">
              <button
                type="button"
                className="mm-hud-icon-btn"
                onClick={() => zoomAtPoint(zoomRef.current - 0.15, undefined, undefined, true)}
                title="Thu nhỏ (-)"
                aria-label="Thu nhỏ"
              >
                <ZoomOut size={14} />
              </button>
              <button
                type="button"
                className="mm-hud-pct-btn"
                onClick={resetZoom100}
                title="Đặt lại 100% (0)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="mm-hud-icon-btn"
                onClick={() => zoomAtPoint(zoomRef.current + 0.15, undefined, undefined, true)}
                title="Phóng to (+)"
                aria-label="Phóng to"
              >
                <ZoomIn size={14} />
              </button>
            </div>

            <div className="mm-hud-divider" />

            <button
              type="button"
              className="mm-hud-icon-btn"
              onClick={() => {
                sound.playClick();
                fitToView(true);
              }}
              title="Thu vừa khung (F hoặc nhấp đúp nền)"
              aria-label="Thu vừa khung"
            >
              <Scan size={14} />
            </button>

            <button
              type="button"
              className={`mm-hud-icon-btn ${isFullscreen ? "active" : ""}`}
              onClick={() => {
                sound.playClick();
                setIsFullscreen((f) => !f);
              }}
              title={isFullscreen ? "Thoát toàn màn hình (Esc)" : "Toàn màn hình"}
              aria-label={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
            >
              {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
            </button>

            <button
              type="button"
              className={`mm-hud-icon-btn ${showHotkeys ? "active" : ""}`}
              onClick={() => {
                sound.playClick();
                setShowHotkeys((v) => !v);
              }}
              title="Phím tắt (?)"
              aria-label="Xem phím tắt"
            >
              <Keyboard size={14} />
            </button>
          </div>

          {/* Hotkeys Cheat-Sheet Popover */}
          {showHotkeys && (
            <div className="mm-hotkeys-popover">
              <div className="mm-hotkeys-head">
                <span>
                  <Keyboard size={13} /> Phím tắt Sơ đồ tư duy
                </span>
                <button
                  type="button"
                  className="mm-pop-close-btn small"
                  onClick={() => setShowHotkeys(false)}
                >
                  <X size={13} />
                </button>
              </div>
              <div className="mm-hotkeys-grid">
                <div><kbd>↑</kbd><kbd>↓</kbd> Chuyển khái niệm</div>
                <div><kbd>←</kbd><kbd>→</kbd> Thu / Mở nhánh</div>
                <div><kbd>1</kbd> Đánh dấu Đã thuộc</div>
                <div><kbd>2</kbd> Đánh dấu Cần ôn</div>
                <div><kbd>Space</kbd> Lật thẻ / Mở nhánh</div>
                <div><kbd>F</kbd> Thu vừa khung</div>
                <div><kbd>+</kbd><kbd>-</kbd><kbd>0</kbd> Phóng / Thu / 100%</div>
                <div><kbd>I</kbd> Ẩn / Hiện chi tiết</div>
                <div><kbd>/</kbd> Tìm kiếm nhanh</div>
                <div><kbd>Ctrl</kbd>+Cuộn Zoom theo chuột</div>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Right Inspector Panel */}
        {inspectorOpen && (
          <aside className="mm-inspector" aria-label="Bảng chi tiết kiến thức">
            {!selectedTarget ? (
              <div className="mm-inspector-empty">
                <div className="mm-inspector-empty-icon">
                  <Network size={28} />
                </div>
                <h4>Chọn một nhánh để ôn tập</h4>
                <p>
                  Bấm vào bất kỳ khái niệm nào trên sơ đồ bên trái (hoặc dùng phím <kbd>↑</kbd>{" "}
                  <kbd>↓</kbd>) để bung nhánh, đọc chi tiết và làm thử câu hỏi ngay tại đây.
                </p>

                <div className="mm-inspector-stats">
                  <div className="mm-ins-stat">
                    <b>{chapterConceptsAll.length}</b>
                    <span>Khái niệm</span>
                  </div>
                  <div className="mm-ins-stat green">
                    <b>{masteredCount}</b>
                    <span>Đã thuộc</span>
                  </div>
                  <div className="mm-ins-stat amber">
                    <b>{reviewCount}</b>
                    <span>Cần ôn</span>
                  </div>
                  <div className="mm-ins-stat cyan">
                    <b>
                      {chapterDoneCount}/{chapterCleanQs.length}
                    </b>
                    <span>Câu đã làm</span>
                  </div>
                </div>

                {visibleConcepts.length > 0 && (
                  <button
                    type="button"
                    className="btn primary mm-ins-start-btn"
                    onClick={() => openDetail(visibleConcepts[0], "concept")}
                  >
                    <BookOpen size={15} /> Bắt đầu từ mục 1
                  </button>
                )}
              </div>
            ) : (
              (() => {
                const { item, kind, focusIndex } = selectedTarget;
                const viTitle = translateConceptTitle(item.title);
                const hasViTitle = viTitle !== item.title;
                const anchors = conceptAnchorsMap.get(item.id) ?? [];
                const mastery = masteryMap[item.id];
                const cQuestions = conceptQuestionMap.get(item.id) ?? [];
                const cDone = cQuestions.filter((q) => doneIds.has(q.id)).length;
                const example = getSimpleConceptExample(item, data.id);
                const curPos = visibleConcepts.findIndex((c) => c.id === item.id);

                // Top 3 highest-frequency exam questions for Exam Radar
                const topExamQuestions = cQuestions
                  .map((q, origIdx) => ({ q, origIdx }))
                  .sort((a, b) => (b.q.frequency || 1) - (a.q.frequency || 1))
                  .slice(0, 3);

                // Detect if concept has English text that actually translates to Vietnamese
                const hasTranslation =
                  hasViTitle ||
                  item.summary.some((s) => {
                    const cleaned = stripMarkdown(s);
                    return translateConceptSentence(cleaned) !== cleaned;
                  }) ||
                  cQuestions.some((q) => translateQuestionPrompt(q.question) !== q.question);

                const jumpToMiniQuiz = (origIdx: number) => {
                  sound.playClick();
                  setMiniQuizIdx(origIdx);
                  setMiniSelected([]);
                  setMiniChecked(false);
                  setInspectorTab("quiz");
                };

                const activeQuizQ = cQuestions[miniQuizIdx];
                const miniIsRight = activeQuizQ
                  ? gradeAnswer(miniSelected, activeQuizQ.correctAnswerIds)
                  : false;

                const toggleMiniOpt = (optId: string) => {
                  if (!activeQuizQ || miniChecked) return;
                  sound.playClick();
                  setMiniSelected((prev) =>
                    activeQuizQ.type === "single"
                      ? [optId]
                      : prev.includes(optId)
                        ? prev.filter((x) => x !== optId)
                        : [...prev, optId]
                  );
                };

                const confirmMiniAnswer = () => {
                  if (!activeQuizQ) return;
                  setMiniChecked(true);
                  if (miniIsRight) sound.playCorrect(1);
                  else sound.playWrong();
                  onQuestionDone?.(activeQuizQ.id, miniIsRight);
                };

                const stepMiniQuiz = (dir: -1 | 1) => {
                  if (cQuestions.length <= 1) return;
                  sound.playClick();
                  setMiniQuizIdx((i) => (i + dir + cQuestions.length) % cQuestions.length);
                  setMiniSelected([]);
                  setMiniChecked(false);
                };

                return (
                  <>
                    <div className="mm-pop-header">
                      <div className="mm-pop-top-row">
                        <span className={`mm-pop-badge badge-${kind}`}>
                          {kind === "trap"
                            ? "BẪY ĐỀ THI"
                            : kind === "keywords"
                              ? "MỐC & CỤM TỪ ĂN ĐIỂM"
                              : kind === "summary"
                                ? "CHI TIẾT KIẾN THỨC"
                                : "KHÁI NIỆM"}
                        </span>

                        <div className="mm-pop-nav-actions">
                          {visibleConcepts.length > 1 && curPos !== -1 && (
                            <div className="mm-pop-step-group">
                              <button
                                type="button"
                                className="mm-pop-step-btn"
                                onClick={() => stepSelectedConcept(-1)}
                                title="Khái niệm trước (↑)"
                                aria-label="Khái niệm trước"
                              >
                                <ChevronLeft size={15} />
                              </button>
                              <span className="mm-pop-step-counter">
                                {curPos + 1}/{visibleConcepts.length}
                              </span>
                              <button
                                type="button"
                                className="mm-pop-step-btn"
                                onClick={() => stepSelectedConcept(1)}
                                title="Khái niệm tiếp theo (↓)"
                                aria-label="Khái niệm tiếp theo"
                              >
                                <ChevronRight size={15} />
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            className="mm-pop-close-btn"
                            onClick={() => {
                              sound.playClick();
                              setSelectedTarget(null);
                            }}
                            title="Về tổng quan chương (Esc)"
                            aria-label="Về tổng quan chương"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>

                      <h4 className="mm-pop-title">
                        {langMode === "vi" && hasViTitle ? viTitle : item.title}
                      </h4>
                      {langMode === "bilingual" && hasViTitle && (
                        <div className="mm-pop-vi-title">{viTitle}</div>
                      )}
                    </div>

                    {/* Mastery & Practice quick actions */}
                    <div className="mm-pop-action-bar">
                      <button
                        type="button"
                        className={`mm-status-btn mastered ${mastery === "mastered" ? "active" : ""}`}
                        onClick={() => toggleMastery(item.id, "mastered")}
                        title="Phím tắt: 1"
                      >
                        <CheckCircle2 size={13} /> Đã thuộc
                      </button>
                      <button
                        type="button"
                        className={`mm-status-btn review ${mastery === "review" ? "active" : ""}`}
                        onClick={() => toggleMastery(item.id, "review")}
                        title="Phím tắt: 2"
                      >
                        <RotateCcw size={13} /> Cần ôn
                      </button>

                      {hasTranslation && (
                        <div className="mm-mini-lang" title="Chuyển ngôn ngữ hiển thị">
                          <Languages size={12} />
                          {(["en", "vi", "bilingual"] as LanguageMode[]).map((m) => (
                            <button
                              key={m}
                              type="button"
                              className={langMode === m ? "active" : ""}
                              onClick={() => {
                                sound.playClick();
                                setLangMode(m);
                              }}
                            >
                              {m === "en" ? "EN" : m === "vi" ? "VI" : "Song ngữ"}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Inspector Sub-Tabs: Kiến thức vs Thử nhanh */}
                    {cQuestions.length > 0 && (
                      <div className="mm-ins-tabs">
                        <button
                          type="button"
                          className={`mm-ins-tab ${inspectorTab === "knowledge" ? "active" : ""}`}
                          onClick={() => {
                            sound.playClick();
                            setInspectorTab("knowledge");
                          }}
                        >
                          <BookOpen size={13} /> Kiến thức
                        </button>
                        <button
                          type="button"
                          className={`mm-ins-tab ${inspectorTab === "quiz" ? "active" : ""}`}
                          onClick={() => {
                            sound.playClick();
                            setInspectorTab("quiz");
                          }}
                        >
                          <HelpCircle size={13} /> Thử nhanh ({cDone}/{cQuestions.length})
                        </button>
                      </div>
                    )}

                    {inspectorTab === "knowledge" ? (
                      <div className="mm-detail-scroll">
                        {item.summary.length > 0 && (
                          <div className="mm-pop-section">
                            <div className="mm-pop-sec-label">
                              <BookOpen size={12} /> Nội dung trọng tâm
                            </div>
                            <ul className="mm-pop-list">
                              {item.summary.map((s, idx) => {
                                const cleaned = stripMarkdown(s);
                                const viSentence = translateConceptSentence(cleaned);
                                const hasVi = viSentence !== cleaned;
                                const isFocused = kind === "summary" && focusIndex === idx;
                                return (
                                  <li key={idx} className={isFocused ? "focused" : ""}>
                                    <div>
                                      {langMode === "vi" && hasVi ? viSentence : cleaned}
                                    </div>
                                    {langMode === "bilingual" && hasVi && (
                                      <div className="mm-pop-vi-line">{viSentence}</div>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        {/* Only show curated real-world examples (skip repetitive generic fallback) */}
                        {example.isCurated && (
                          <div className="mm-pop-section mm-pop-example">
                            <div className="mm-pop-sec-label example">
                              <Lightbulb size={12} /> Ví dụ minh họa
                            </div>
                            <div className="mm-pop-example-text">{example.story}</div>
                            {example.tldr && (
                              <div className="mm-pop-vi-line">Tóm lại: {example.tldr}</div>
                            )}
                          </div>
                        )}

                        {item.traps.length > 0 && (
                          <div className="mm-pop-section mm-pop-traps">
                            <div className="mm-pop-sec-label trap">
                              <AlertTriangle size={12} /> Bẫy thường gặp
                            </div>
                            <ul className="mm-pop-list">
                              {item.traps.map((t, idx) => {
                                const cleaned = stripMarkdown(t);
                                const viTrap = translateConceptSentence(cleaned);
                                const hasVi = viTrap !== cleaned;
                                const isFocused = kind === "trap" && focusIndex === idx;
                                return (
                                  <li key={idx} className={isFocused ? "focused" : ""}>
                                    <div>
                                      {langMode === "vi" && hasVi ? viTrap : cleaned}
                                    </div>
                                    {langMode === "bilingual" && hasVi && (
                                      <div className="mm-pop-vi-line">{viTrap}</div>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        {anchors.length > 0 && (
                          <div className="mm-pop-section">
                            <div className="mm-pop-sec-label kw">
                              <Sparkles size={12} /> Mốc &amp; cụm từ ăn điểm
                            </div>
                            <div className="mm-pop-keywords">
                              {anchors.map((a, idx) => (
                                <span
                                  key={idx}
                                  className={`mm-pop-chip kind-${a.kind}`}
                                  title={
                                    a.kind === "milestone"
                                      ? "Mốc thời gian / sự kiện"
                                      : a.kind === "answer"
                                        ? "Cụm đáp án hay gặp trong đề"
                                        : "Thuật ngữ trọng tâm"
                                  }
                                >
                                  {a.kind === "milestone" ? (
                                    <Calendar size={11} />
                                  ) : a.kind === "answer" ? (
                                    <Target size={11} />
                                  ) : (
                                    <Sparkles size={11} />
                                  )}
                                  <span>{a.text}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {topExamQuestions.length > 0 && (
                          <div className="mm-pop-section mm-exam-radar">
                            <div className="mm-pop-sec-label radar">
                              <Flame size={12} /> Câu hay ra thi ({cQuestions.length} câu)
                            </div>
                            <div className="mm-radar-list">
                              {topExamQuestions.map(({ q, origIdx }) => {
                                const isDone = doneIds.has(q.id);
                                const prompt =
                                  langMode === "vi"
                                    ? translateQuestionPrompt(q.question)
                                    : q.question;
                                return (
                                  <button
                                    key={q.id}
                                    type="button"
                                    className={`mm-radar-item ${isDone ? "is-done" : ""}`}
                                    onClick={() => jumpToMiniQuiz(origIdx)}
                                    title="Bấm để làm thử ngay câu này"
                                  >
                                    <span
                                      className={`mm-radar-freq ${
                                        (q.frequency || 1) >= 2 ? "hot" : ""
                                      }`}
                                    >
                                      {(q.frequency || 1) >= 2 ? `×${q.frequency}` : "Đề"}
                                    </span>
                                    <span className="mm-radar-text">{prompt}</span>
                                    <span className="mm-radar-go">
                                      {isDone ? (
                                        <CheckCircle2 size={13} className="done-ic" />
                                      ) : (
                                        <ChevronRight size={14} />
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {onPracticeConcept && cQuestions.length > 0 && (
                          <button
                            type="button"
                            className="mm-practice-full-btn"
                            onClick={() => {
                              sound.playClick();
                              setIsFullscreen(false);
                              onPracticeConcept(item.id);
                            }}
                          >
                            <Swords size={14} /> Vào Đấu trường luyện {cQuestions.length} câu mục này
                          </button>
                        )}
                      </div>
                    ) : (
                      /* Quick Mini-Quiz inside Inspector */
                      <div className="mm-detail-scroll mm-miniquiz">
                        {activeQuizQ && (() => {
                          const translatedQ = translateQuestionPrompt(activeQuizQ.question);
                          const hasQVi =
                            translatedQ.trim().toLowerCase() !==
                            activeQuizQ.question.trim().toLowerCase();
                          const isDoneBefore = doneIds.has(activeQuizQ.id);

                          return (
                            <>
                              <div className="mm-mq-meta">
                                <span className="mm-mq-pill">
                                  <Target size={11} /> Câu {miniQuizIdx + 1}/{cQuestions.length}
                                </span>
                                <span className="mm-mq-pill type">
                                  {activeQuizQ.type === "multiple"
                                    ? `Chọn ${activeQuizQ.requiredAnswers}`
                                    : "Chọn 1"}
                                </span>
                                {isDoneBefore && (
                                  <span className="mm-mq-pill done">
                                    <CheckCircle2 size={11} /> Đã làm
                                  </span>
                                )}
                                {cQuestions.length > 1 && (
                                  <div className="mm-mq-nav">
                                    <button
                                      type="button"
                                      className="mm-pop-step-btn"
                                      onClick={() => stepMiniQuiz(-1)}
                                      aria-label="Câu trước"
                                    >
                                      <ChevronLeft size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className="mm-pop-step-btn"
                                      onClick={() => stepMiniQuiz(1)}
                                      aria-label="Câu sau"
                                    >
                                      <ChevronRight size={14} />
                                    </button>
                                  </div>
                                )}
                              </div>

                              <div className="mm-mq-question">
                                {langMode === "vi" && hasQVi ? translatedQ : activeQuizQ.question}
                              </div>
                              {langMode === "bilingual" && hasQVi && (
                                <div className="mm-mq-vi">{translatedQ}</div>
                              )}

                              <div className="mm-mq-options">
                                {activeQuizQ.options.map((opt) => {
                                  const sel = miniSelected.includes(opt.id);
                                  const isAns = activeQuizQ.correctAnswerIds.includes(opt.id);
                                  const ok = miniChecked && isAns;
                                  const bad = miniChecked && sel && !isAns;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={miniChecked}
                                      className={`mm-mq-opt ${sel ? "selected" : ""} ${
                                        ok ? "correct" : ""
                                      } ${bad ? "wrong" : ""}`}
                                      onClick={() => toggleMiniOpt(opt.id)}
                                    >
                                      <span className="mm-mq-letter">{opt.id}</span>
                                      <span className="mm-mq-opt-text">{opt.text}</span>
                                    </button>
                                  );
                                })}
                              </div>

                              {miniChecked && (
                                <div className={`mm-mq-feedback ${miniIsRight ? "ok" : "bad"}`}>
                                  <div className="mm-mq-fb-head">
                                    {miniIsRight ? (
                                      <>
                                        <CheckCircle2 size={15} /> Chính xác!
                                      </>
                                    ) : (
                                      <>
                                        <ShieldAlert size={15} /> Chưa đúng — Đáp án:{" "}
                                        {activeQuizQ.correctAnswerIds.join(", ")}
                                      </>
                                    )}
                                  </div>
                                  {activeQuizQ.explanation && (
                                    <p className="mm-mq-fb-exp">{activeQuizQ.explanation}</p>
                                  )}
                                  {activeQuizQ.trap && (
                                    <p className="mm-mq-fb-trap">
                                      <AlertTriangle size={12} /> {activeQuizQ.trap}
                                    </p>
                                  )}
                                </div>
                              )}

                              <div className="mm-mq-actions">
                                {!miniChecked ? (
                                  <button
                                    type="button"
                                    className="btn primary mm-mq-submit"
                                    disabled={
                                      activeQuizQ.type === "single"
                                        ? miniSelected.length !== 1
                                        : miniSelected.length !== (activeQuizQ.requiredAnswers || 2)
                                    }
                                    onClick={confirmMiniAnswer}
                                  >
                                    <CheckCircle2 size={14} /> Kiểm tra đáp án
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      className="btn ghost mm-mq-retry"
                                      onClick={() => {
                                        sound.playClick();
                                        setMiniSelected([]);
                                        setMiniChecked(false);
                                      }}
                                    >
                                      <RotateCcw size={13} /> Thử lại
                                    </button>
                                    {cQuestions.length > 1 && (
                                      <button
                                        type="button"
                                        className="btn primary mm-mq-next"
                                        onClick={() => stepMiniQuiz(1)}
                                      >
                                        Câu tiếp <ChevronRight size={14} />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>

                              {onPracticeConcept && (
                                <button
                                  type="button"
                                  className="mm-practice-full-btn subtle"
                                  onClick={() => {
                                    sound.playClick();
                                    setIsFullscreen(false);
                                    onPracticeConcept(item.id);
                                  }}
                                >
                                  <Swords size={13} /> Mở Đấu trường toàn bộ ({cQuestions.length} câu)
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </>
                );
              })()
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
