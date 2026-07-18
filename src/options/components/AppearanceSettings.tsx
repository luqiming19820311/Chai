import type { AppearancePreference } from "../../shared/appearance.ts";

const APPEARANCE_OPTIONS: Array<{
  value: AppearancePreference;
  label: string;
  description: string;
}> = [
  { value: "system", label: "跟随系统", description: "自动匹配系统外观" },
  { value: "light", label: "浅色", description: "始终使用浅色界面" },
  { value: "dark", label: "深色", description: "始终使用深色界面" },
];

interface AppearanceSettingsProps {
  appearance: AppearancePreference;
  onAppearanceChange: (value: AppearancePreference) => void;
}

export function AppearanceSettings({
  appearance,
  onAppearanceChange,
}: AppearanceSettingsProps) {
  return (
    <section className="appearance-settings rv" aria-labelledby="appearance-title">
      <div className="settings-section-title" id="appearance-title">外观</div>
      <div className="appearance-options" role="radiogroup" aria-label="外观模式">
        {APPEARANCE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={appearance === option.value}
            data-appearance={option.value}
            className={`appearance-option ${appearance === option.value ? "active" : ""}`}
            onClick={() => onAppearanceChange(option.value)}
          >
            <span className="appearance-option-label">{option.label}</span>
            <span className="appearance-option-desc">{option.description}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
