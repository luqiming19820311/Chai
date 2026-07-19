import type { ProviderConfig, ProviderKey } from "../shared/types.ts";

export type OnboardingMode = "example" | "pending" | "real";

export function deriveOnboardingMode(
  hasApi: boolean,
  pendingCount: number,
  analyzedCount: number,
): OnboardingMode {
  if (!hasApi) return "example";
  if (pendingCount > 0) return "pending";
  if (analyzedCount > 0) return "real";
  return "example";
}

export function shouldAnalyzePending(hasApi: boolean, isExample: boolean): boolean {
  return hasApi && !isExample;
}

export function selectActiveProvider(
  loading: boolean,
  configured: ProviderKey,
  current: ProviderKey,
): ProviderKey {
  return loading ? current : configured;
}

export function patchProviderConfig(
  providers: Record<ProviderKey, ProviderConfig>,
  provider: ProviderKey,
  partial: Partial<ProviderConfig>,
): Record<ProviderKey, ProviderConfig> {
  return {
    ...providers,
    [provider]: { ...providers[provider], ...partial },
  };
}
