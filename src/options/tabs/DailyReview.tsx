import { useState } from "react";
import type { DashboardVocabRecord } from "../dashboard-vocab.ts";
import { useReviewData } from "../hooks/useReviewData.ts";

interface DailyReviewProps {
  db: IDBDatabase | null;
}

interface ReviewColumnProps {
  status: "new" | "mastered";
  title: string;
  records: DashboardVocabRecord[];
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
}

function ReviewColumn({ status, title, records, selectedIds, onToggle }: ReviewColumnProps) {
  return (
    <section className="daily-review-column" data-review-status={status}>
      <div className="daily-review-column-head">
        <div className="daily-review-column-title">{title}</div>
        <div className="daily-review-column-count">共 {records.length} 个单词</div>
      </div>
      {records.length > 0 ? (
        <div className="daily-review-word-grid">
          {records.map((record) => (
            <button
              key={record.id}
              className={`daily-review-word-card${selectedIds.has(record.id) ? " selected" : ""}`}
              aria-pressed={selectedIds.has(record.id)}
              onClick={() => onToggle(record.id)}
              type="button"
            >
              <span className="review-vocab-word">{record.word}</span>
              <span className="review-vocab-phonetic">
                {record.phonetic ? `/${record.phonetic}/` : "暂无音标"}
              </span>
              <span className="review-vocab-def">{record.definition || "暂无释义"}</span>
              {record.contextDefinition && (
                <span className="review-vocab-context-def">
                  AI 解释：{record.contextDefinition}
                </span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="daily-review-column-empty">
          {status === "new" ? "今天还没有主动加入的生词" : "今天还没有标记掌握的单词"}
        </div>
      )}
    </section>
  );
}

export function DailyReview({ db }: DailyReviewProps) {
  const { newWords, masteredWords, loading, deleteVocab } = useReviewData(db);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  if (loading) return null;

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = async () => {
    if (selectedIds.size === 0 || deleting) return;
    setDeleting(true);
    const deleted = await deleteVocab([...selectedIds]);
    if (deleted) setSelectedIds(new Set());
    setDeleting(false);
  };

  const isEmpty = newWords.length === 0 && masteredWords.length === 0;

  return (
    <>
      <div className="section-head rv">每日回味</div>
      <section className="glass daily-review-panel rv">
        <div className="daily-review-panel-head">
          <div>
            <div className="daily-review-heading">今天加入和掌握的单词</div>
            <div className="daily-review-summary">
              生词 {newWords.length} 个 · 已掌握 {masteredWords.length} 个
            </div>
          </div>
          <button
            className="daily-review-delete"
            disabled={selectedIds.size === 0 || deleting}
            onClick={handleDelete}
            type="button"
          >
            {deleting ? "删除中…" : selectedIds.size > 0 ? `删除 (${selectedIds.size})` : "删除"}
          </button>
        </div>
        {isEmpty && (
          <div className="daily-review-empty">今天还没有主动加入或掌握的单词</div>
        )}
        <div className="daily-review-columns">
          <ReviewColumn
            status="new"
            title="生词"
            records={newWords}
            selectedIds={selectedIds}
            onToggle={toggleSelected}
          />
          <ReviewColumn
            status="mastered"
            title="已掌握"
            records={masteredWords}
            selectedIds={selectedIds}
            onToggle={toggleSelected}
          />
        </div>
      </section>
    </>
  );
}
