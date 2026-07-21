import { useEffect, useMemo, useState } from "react";
import { VocabPill } from "../components/VocabPill.tsx";
import { useDashboardData } from "../hooks/useDashboardData.ts";

interface DashboardProps {
  db: IDBDatabase | null;
  isExample: boolean;
  pendingCount: number;
  hasApi: boolean;
  vocabView: DashboardVocabView | null;
  onVocabViewChange: (view: DashboardVocabView | null) => void;
  onGoToReview: () => void;
  onGoToSettings: () => void;
}

export type DashboardVocabView = "new" | "mastered";
type RefreshStatus = "idle" | "refreshing" | "success" | "error";

export function Dashboard({
  db,
  isExample,
  pendingCount,
  hasApi,
  vocabView,
  onVocabViewChange,
  onGoToReview,
  onGoToSettings,
}: DashboardProps) {
  const { totalWords, masteredWords, vocab, loading, deleteVocab, moveVocab, refresh } = useDashboardData(db, isExample);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [moving, setMoving] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<RefreshStatus>("idle");
  const visibleVocab = useMemo(() => {
    if (!vocabView) return [];
    return vocab.filter((record) =>
      vocabView === "mastered" ? record.status === "mastered" : record.status !== "mastered",
    );
  }, [vocab, vocabView]);

  useEffect(() => {
    if (refreshStatus === "idle" || refreshStatus === "refreshing") return;
    const timer = window.setTimeout(() => setRefreshStatus("idle"), 1_500);
    return () => window.clearTimeout(timer);
  }, [refreshStatus]);

  const openVocabView = (view: DashboardVocabView | null) => {
    setSelectedIds(new Set());
    onVocabViewChange(view);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = async () => {
    if (selectedIds.size === 0 || deleting || moving || isExample) return;
    setDeleting(true);
    const deleted = await deleteVocab([...selectedIds]);
    if (deleted) setSelectedIds(new Set());
    setDeleting(false);
  };

  const handleMove = async () => {
    if (!vocabView || selectedIds.size === 0 || deleting || moving || isExample) return;
    setMoving(true);
    const moved = await moveVocab([...selectedIds], vocabView === "new" ? "mastered" : "new");
    if (moved) setSelectedIds(new Set());
    setMoving(false);
  };

  const handleRefresh = async () => {
    if (refreshStatus === "refreshing") return;
    setRefreshStatus("refreshing");
    try {
      const refreshed = await refresh();
      if (refreshed) {
        setSelectedIds(new Set());
        setRefreshStatus("success");
      } else {
        setRefreshStatus("error");
      }
    } catch (error) {
      console.error("Failed to refresh dashboard", error);
      setRefreshStatus("error");
    }
  };

  const refreshLabel = refreshStatus === "refreshing"
    ? "刷新中…"
    : refreshStatus === "success"
      ? "已刷新"
      : refreshStatus === "error" ? "刷新失败" : "刷新";

  if (loading) return null;

  return (
    <>
      {/* Stats row */}
      <div className="stats-row rv">
        <button
          className={`glass stat-card stat-card-action${vocabView === "new" ? " active" : ""}`}
          data-vocab-status="new"
          aria-expanded={vocabView === "new"}
          aria-controls="dashboard-vocab-list"
          onClick={() => openVocabView("new")}
          type="button"
        >
          <div className="stat-num">{totalWords}</div>
          <div className="stat-label">生词</div>
          <span className="stat-hint">查看单词 →</span>
        </button>
        <button
          className={`glass stat-card stat-card-action${vocabView === "mastered" ? " active" : ""}`}
          data-vocab-status="mastered"
          aria-expanded={vocabView === "mastered"}
          aria-controls="dashboard-vocab-list"
          onClick={() => openVocabView("mastered")}
          type="button"
        >
          <div className="stat-num">{masteredWords}</div>
          <div className="stat-label">已掌握</div>
          <span className="stat-hint">查看单词 →</span>
        </button>
      </div>

      {vocabView && (
        <section id="dashboard-vocab-list" className="glass dashboard-vocab-list rv">
          <div className="dashboard-vocab-head">
            <div>
              <div className="section-head">{vocabView === "mastered" ? "已掌握" : "生词"}</div>
              <div className="dashboard-vocab-count">共 {visibleVocab.length} 个单词</div>
            </div>
            <div className="dashboard-vocab-actions">
              <button
                className="dashboard-vocab-move"
                disabled={selectedIds.size === 0 || deleting || moving || isExample}
                onClick={handleMove}
                title={isExample ? "示例数据不可修改" : undefined}
                type="button"
              >
                {moving ? "处理中…" : vocabView === "new" ? "掌握" : "生词"}
              </button>
              <button
                className="dashboard-vocab-delete"
                disabled={selectedIds.size === 0 || deleting || moving || isExample}
                onClick={handleDelete}
                title={isExample ? "示例数据不可删除" : undefined}
                type="button"
              >
                {deleting ? "删除中…" : selectedIds.size > 0 ? `删除 (${selectedIds.size})` : "删除"}
              </button>
              <button className="dashboard-vocab-close" onClick={() => openVocabView(null)} type="button">
                收起
              </button>
            </div>
          </div>
          {visibleVocab.length > 0 ? (
            <div className="dashboard-vocab-grid">
              {visibleVocab.map((record) => (
                <VocabPill
                  key={record.id}
                  word={record.word}
                  phonetic={record.phonetic}
                  showPhonetic
                  definition={record.definition || "暂无释义"}
                  contextDefinition={record.contextDefinition}
                  mastered={record.status === "mastered"}
                  selected={selectedIds.has(record.id)}
                  onSelect={() => toggleSelected(record.id)}
                />
              ))}
            </div>
          ) : (
            <div className="dashboard-vocab-empty">
              {vocabView === "mastered" ? "还没有已掌握的单词" : "还没有生词"}
            </div>
          )}
        </section>
      )}

      {/* Nudge banner: has pending data but no API */}
      {!isExample && pendingCount > 0 && !hasApi && (
        <div className="nudge-banner rv">
          <span className="nudge-text">
            你已积累 {pendingCount} 条待分析难句。配置 API 后即可解锁句型分析和结构化复习。
          </span>
          <button className="banner-link" onClick={onGoToSettings} type="button">
            去设置 →
          </button>
        </div>
      )}

      {/* CTA */}
      <div className="dashboard-footer-actions rv">
        <button className="cta-btn" onClick={onGoToReview} type="button">
          每日回味 →
        </button>
        <button
          aria-live="polite"
          className="dashboard-refresh"
          data-refresh-status={refreshStatus}
          disabled={refreshStatus === "refreshing"}
          onClick={handleRefresh}
          type="button"
        >
          {refreshLabel}
        </button>
      </div>
    </>
  );
}
