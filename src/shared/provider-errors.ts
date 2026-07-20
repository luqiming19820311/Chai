export function providerHttpErrorMessage(status: number, fallback: string): string {
  if (status === 401 || status === 403) return "API Key 无效或无模型权限";
  if (status === 402) return "订阅状态不可用，请检查套餐是否有效";
  if (status === 404) return "模型或接口地址不存在";
  if (status === 429) return "套餐额度不足或请求过于频繁，请稍后重试";
  return `${fallback}（HTTP ${status}）`;
}
