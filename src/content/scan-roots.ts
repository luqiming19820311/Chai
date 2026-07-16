interface ContainmentNode<T> {
  contains(other: T): boolean;
}

export function compactScanRoots<T extends ContainmentNode<T>>(roots: Iterable<T>): T[] {
  const unique = [...new Set(roots)];
  return unique.filter(root => !unique.some(other => other !== root && other.contains(root)));
}
