// 트리 저장을 한 줄로 세우는 순수 로직(use-tree-save.ts 가 쓴다). node --test 가 직접 읽는다.

/** 저장 결과. 삭제는 새 updatedAt 을 주지 않아 null 이다 */
export type LineResult = { ok: true; updatedAt: string | null } | { ok: false };

/**
 * 트리의 모든 저장은 같은 updatedAt 을 보고 충돌을 가린다 - 앞 저장이 끝난 뒤, 그 저장이 받은 값으로 다음 것을 보낸다.
 * 앞 저장이 실패하면 그 모습을 전제로 줄 선 저장은 보내지 않고(null), 줄이 비면 다시 받는다.
 */
export function createSaveLine(updatedAt: string) {
  const idle = Promise.resolve(true);
  let last: Promise<boolean> = idle;
  let waiting = 0;
  return {
    /** 다음 저장이 보낼 값 - 마지막으로 받은 updatedAt */
    current: () => updatedAt,
    /** 새로 받은 트리의 값. 저장이 줄 서 있으면 마지막 저장이 받은 값이 더 새 값이라 쓰지 않는다 */
    sync(next: string) {
      if (!waiting) updatedAt = next;
    },
    /** dropped 는 이 저장이 실패해 보내지 않게 된 뒤이은 저장 수 */
    async run<R extends LineResult>(call: (updatedAt: string) => Promise<R>): Promise<{ result: R | null; dropped: number }> {
      const work = last.then(async (ok) => {
        if (!ok) return null;
        const result = await call(updatedAt);
        if (result.ok && result.updatedAt !== null) updatedAt = result.updatedAt;
        return result;
      });
      last = work.then(
        (r) => !!r?.ok,
        () => false,
      );
      waiting += 1;
      try {
        const result = await work;
        return { result, dropped: result && !result.ok ? waiting - 1 : 0 };
      } finally {
        waiting -= 1;
        if (!waiting) last = idle;
      }
    },
  };
}
