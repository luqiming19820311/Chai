type FetchLike = (input: string) => Promise<Response>;
type UrlResolver = (path: string) => string;

export async function loadExtensionJson<T>(
  path: string,
  getUrl: UrlResolver = chrome.runtime.getURL,
  fetcher: FetchLike = fetch,
): Promise<T> {
  const response = await fetcher(getUrl(path));
  if (!response.ok) {
    throw new Error(`Failed to load extension data: ${path} (${response.status})`);
  }
  return response.json() as Promise<T>;
}
