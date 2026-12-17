"use client";

import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { useToast } from "@/components/common";
import { unknownResult } from "@/components/base-info/parts";
import type { ActionFailure, ActionResult } from "@/lib/action-failure";
import type { CategoryTree } from "@/lib/categories";

type Saved = { updatedAt?: string };

/** 트리 저장 하나 */
export interface TreeSave<T extends Saved> {
  /** 실패 문구에 쓸 동작 이름 */
  what: string;
  /** 서버 액션. 앞 저장이 받은 updatedAt 을 넘긴다 */
  call: (updatedAt: string) => Promise<ActionResult<T>>;
  /** 저장을 기다리는 동안 먼저 보일 모습. 실패하면 서버 값으로 돌아간다 */
  apply?: (tree: CategoryTree) => CategoryTree;
  /** 성공 - 새 트리가 그려질 때 함께 반영된다 */
  onOk?: (result: { ok: true } & T) => void;
  /** 실패를 직접 보였으면 true - 아니면 토스트로 알린다 */
  onFail?: (failure: ActionFailure) => boolean;
}

/**
 * 트리 저장을 한 줄로 세운다. 트리의 모든 저장은 같은 updatedAt 을 주고받아, 앞 저장이 끝나기 전에 보내면 혼자 쓰는데도 409 가 난다
 * (이어서 끌어 옮기기 · 배정). 앞 저장이 실패하면 그 모습을 전제로 줄 선 저장은 보내지 않는다.
 * 삭제는 새 updatedAt 을 주지 않아 새로 받은 트리의 값을 쓴다 - 확인창이 그때까지 열려 있어 사이에 다른 저장이 끼지 않는다.
 */
export function useTreeSave(tree: CategoryTree) {
  const toast = useToast();
  const [shown, patch] = useOptimistic(tree, (now, apply: (tree: CategoryTree) => CategoryTree) => apply(now));
  const [saving, startTransition] = useTransition();
  const updatedAt = useRef(tree.updatedAt);
  const line = useRef<{ last: Promise<boolean>; waiting: number }>({ last: Promise.resolve(true), waiting: 0 });

  useEffect(() => {
    // 저장이 줄 서 있으면 마지막 저장이 받은 값이 더 새 값이다
    if (!line.current.waiting) updatedAt.current = tree.updatedAt;
  }, [tree]);

  const save = <T extends Saved>({ what, call, apply, onOk, onFail }: TreeSave<T>) =>
    startTransition(async () => {
      if (apply) patch(apply);
      const { last } = line.current;
      const work = last.then(async (ok) => {
        if (!ok) return null;
        const result: ActionResult<T> = await call(updatedAt.current).catch(unknownResult(what));
        if (result.ok && result.updatedAt) updatedAt.current = result.updatedAt;
        return result;
      });
      line.current = { last: work.then((r) => !!r?.ok), waiting: line.current.waiting + 1 };
      const result = await work;
      line.current.waiting -= 1;
      if (!line.current.waiting) line.current.last = Promise.resolve(true);
      if (!result) return;
      startTransition(() => {
        if (result.ok) onOk?.(result);
        else if (!onFail?.(result)) toast(result.message);
      });
    });

  return { shown, saving, save };
}

export type SaveTree = ReturnType<typeof useTreeSave>["save"];
