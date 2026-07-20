interface VocabPillProps {
  word: string;
  phonetic?: string;
  showPhonetic?: boolean;
  definition: string;
  contextDefinition?: string;
  mastered?: boolean;
  onToggleMastered?: () => void;
  selected?: boolean;
  onSelect?: () => void;
}

export function VocabPill({ word, phonetic, showPhonetic = false, definition, contextDefinition, mastered, onToggleMastered, selected = false, onSelect }: VocabPillProps) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onSelect || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onSelect();
  };

  return (
    <div
      className={`sent-vocab-pill${onSelect ? " dashboard-vocab-selectable" : ""}${selected ? " selected" : ""}`}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? selected : undefined}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
    >
      <span className="sent-vocab-word">{word}</span>
      {showPhonetic && (
        <span className="sent-vocab-phonetic">{phonetic ? `/${phonetic}/` : "暂无音标"}</span>
      )}
      <span className="sent-vocab-def">{definition}</span>
      {contextDefinition && (
        <span className="sent-vocab-context-def">AI 解释：{contextDefinition}</span>
      )}
      {onToggleMastered && (
        <button className="sent-vocab-check" onClick={(e) => { e.stopPropagation(); onToggleMastered(); }} type="button">
          {mastered ? "✓ 已掌握" : "标记掌握"}
        </button>
      )}
    </div>
  );
}
