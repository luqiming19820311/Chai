export class LatestRequest {
  private readonly controllers = new Map<string, AbortController>();

  run<T>(key: string, operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
    this.controllers.get(key)?.abort();
    const controller = new AbortController();
    this.controllers.set(key, controller);

    return operation(controller.signal).finally(() => {
      if (this.controllers.get(key) === controller) this.controllers.delete(key);
    });
  }
}
