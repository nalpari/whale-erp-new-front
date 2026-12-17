"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { useToast } from "@/components/common";
import { unknownResult } from "@/components/base-info/parts";
import type { ActionFailure, ActionResult } from "@/lib/action-failure";
import type { CategoryTree } from "@/lib/categories";
import { createSaveLine } from "./save-line";

/** 트리 저장이 늘 돌려주는 값 - 삭제만 null 이다. 빠뜨리면 다음 저장이 옛 값으로 나가 혼자 쓰는데도 409 가 난다 */
type Saved = { updatedAt: string | null };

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
 * 트리 저장을 한 줄로 세운다(save-line.ts). 트리의 모든 저장은 같은 updatedAt 을 보고 충돌을 가려, 앞 저장이 끝나기 전에 보내면 혼자 쓰는데도 409 가 난다
 * (이어서 끌어 옮기기 · 배정). 앞 저장이 실패하면 그 모습을 전제로 줄 선 저장은 보내지 않고, 몇 건인지 함께 알린다.
 * unsure 는 처리됐는지 모르는 저장의 문구 - 실제로는 처리됐을 수 있어 새 트리를 받을 때까지 띠로 남긴다(그대로 다시 저장하면 혼자 쓰는데도 409 가 난다).
 * 띠는 실패할 때 줄이 마지막으로 받은 updatedAt 과 묶는다 - 트리 객체와 묶으면 줄 선 앞 저장이 받아 온 새 트리와 맞지 않아 띠가 숨는다.
 * 삭제는 새 updatedAt 을 주지 않아 새로 받은 트리의 값을 쓴다 - 확인창이 그때까지 열려 있어 사이에 다른 저장이 끼지 않는다.
 */
export function useTreeSave(tree: CategoryTree) {
  const toast = useToast();
  const [shown, patch] = useOptimistic(tree, (now, apply: (tree: CategoryTree) => CategoryTree) => apply(now));
  const [saving, startTransition] = useTransition();
  const [line] = useState(() => createSaveLine(tree.updatedAt));
  const [unsure, setUnsure] = useState<{ updatedAt: string; message: string } | null>(null);

  useEffect(() => line.sync(tree.updatedAt), [line, tree]);

  const save = <T extends Saved>({ what, call, apply, onOk, onFail }: TreeSave<T>) =>
    startTransition(async () => {
      if (apply) patch(apply);
      const { result, dropped } = await line.run<ActionResult<T>>((updatedAt) => call(updatedAt).catch(unknownResult(what)));
      if (!result) return;
      startTransition(() => {
        if (result.ok) return onOk?.(result);
        const isShown = onFail?.(result);
        const left = dropped ? `뒤이은 변경 ${dropped}건은 저장하지 않았습니다.` : "";
        const text = [isShown ? "" : result.message, left].filter(Boolean).join(" ");
        if (result.status === undefined) setUnsure({ updatedAt: line.current(), message: text });
        else if (text) toast(text);
      });
    });

  return { shown, saving, save, unsure: unsure?.updatedAt === tree.updatedAt ? unsure.message : null };
}

export type SaveTree = ReturnType<typeof useTreeSave>["save"];
