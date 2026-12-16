"use client";

import { useOptimistic, useState, useTransition, type KeyboardEvent } from "react";
import { useAction, useToast } from "@/components/common";
import { unknownResult } from "@/components/base-info/parts";
import type { FavoriteOptionProduct } from "@/lib/option-products";
import { reorderFavoritesAction, setFavoriteAction } from "./actions";
import { FAVORITE_MAX, moveFavorite } from "./option-products-query";

// 즐겨찾기 - 10개까지, 활성 옵션만(데모 option-products.mjs, 정책서에는 없다). BP 공통으로 두었고 계정마다 둘지는 1팀 확인 필요(목업 Q1). 넣기 · 빼기 · 순서는 누르는 즉시 저장한다.

const STAR_PATH = "M12 2.8l2.84 5.76 6.36.92-4.6 4.49 1.09 6.33L12 17.31l-5.69 2.99 1.09-6.33-4.6-4.49 6.36-.92z";
type Target = Pick<FavoriteOptionProduct, "optionProductId" | "name">;

/** 즐겨찾기 목록과 바꾸는 동작. 순서는 놓는 즉시 보이고, 실패하면 서버가 다시 준 목록으로 돌아간다 */
export function useFavorites(server: FavoriteOptionProduct[]) {
  const toast = useToast();
  const setFavorite = useAction(setFavoriteAction, { overlay: false });
  const saveOrder = useAction(reorderFavoritesAction, { overlay: false });
  const [, startTransition] = useTransition();
  // 넣기 · 빼기 · 상태 변경(끄면 api 가 즐겨찾기에서 뺀다)이 도는 동안은 순서를 잠근다 - 옛 구성으로 순서를 보내면 409 「다른 관리자가 먼저 바꿨습니다」가 된다
  const [saving, startSaving] = useTransition();
  const [favorites, setFavorites] = useOptimistic(server);

  /** 즐겨찾기 구성이 바뀔 수 있는 저장을 순서가 잠긴 채 돌린다 */
  const whileLocked = <T,>(save: () => Promise<T>) =>
    new Promise<T>((resolve) => {
      startSaving(async () => resolve(await save()));
    });

  /** 실패하면 문구를 돌려준다 - 목록에서는 토스트로, 수정 팝업에서는 팝업 안에 보인다(토스트는 팝업 뒤에 깔린다) */
  const toggle = (target: Target, want: boolean) =>
    whileLocked<string | null>(async () => {
      const result = await setFavorite(target.optionProductId, want).catch(unknownResult("즐겨찾기 저장"));
      if (!result.ok) return result.message;
      toast(want ? `「${target.name}」을 즐겨찾기 ${result.order}번째에 넣었습니다.` : `「${target.name}」을 즐겨찾기에서 뺐습니다.`);
      return null;
    });

  const reorder = (from: number, to: number) => {
    const next = moveFavorite(favorites, from, to);
    if (saving || next === favorites) return;
    startTransition(async () => {
      setFavorites(next);
      const result = await saveOrder(next.map((f) => f.optionProductId)).catch(unknownResult("순서 저장"));
      if (!result.ok) toast(result.message);
    });
  };

  return { favorites, saving, whileLocked, toggle, reorder };
}

/** 별 - 누르면 즐겨찾기에 넣고 뺀다. 비활성 옵션은 넣을 수 없어 흐리게 두고, 누르면 api 가 이유를 알린다. #f5b301 은 별에만 쓰는 색이라 토큰이 없다 */
export function StarButton({ name, favorite, isActive, readOnly, onToggle }: { name: string; favorite: boolean; isActive: boolean; readOnly?: boolean; onToggle: (next: boolean) => void }) {
  return (
    <button
      type="button"
      aria-label={`${name} 즐겨찾기`}
      aria-pressed={favorite}
      aria-disabled={readOnly || (!isActive && !favorite) || undefined}
      disabled={readOnly}
      onClick={() => onToggle(!favorite)}
      className="group inline-grid size-[30px] shrink-0 place-items-center rounded-[2px] align-middle text-erp-muted transition-colors duration-150 ease-out enabled:hover:bg-erp-subtle enabled:hover:text-[#f5b301] aria-disabled:opacity-40 aria-pressed:text-[#f5b301]"
    >
      <svg viewBox="0 0 24 24" className="size-[18px] fill-none stroke-current group-aria-pressed:fill-current" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
        <path d={STAR_PATH} />
      </svg>
    </button>
  );
}

/** 오른쪽 「즐겨찾기 옵션」 칸 - 끌어서 순서를 바꾼다. 손잡이에 포커스를 두고 위 · 아래 화살표로도 옮긴다 */
export function FavoritesPanel({
  favorites,
  readOnly,
  locked,
  onReorder,
  onRemove,
}: {
  favorites: FavoriteOptionProduct[];
  readOnly: boolean;
  /** 넣기 · 빼기 · 상태를 저장하는 중 - 끌어 옮기지 못한다 */
  locked: boolean;
  onReorder: (from: number, to: number) => void;
  onRemove: (item: FavoriteOptionProduct) => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const end = () => {
    setDrag(null);
    setOver(null);
  };
  const handleKeyDown = (index: number) => (e: KeyboardEvent) => {
    const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    onReorder(index, index + step);
  };
  return (
    <section aria-label="즐겨찾기 옵션" className="flex w-[320px] shrink-0 flex-col gap-[12px] rounded-[4px] border border-erp-panel-line bg-white p-[25px]">
      <div className="flex items-center gap-[6px] border-b border-erp-divider pb-[12px]">
        <h2 className="flex flex-1 items-center gap-[6px] text-[15px] font-semibold text-erp-ink">
          <svg viewBox="0 0 24 24" className="size-[16px] fill-[#f5b301]" aria-hidden="true">
            <path d={STAR_PATH} />
          </svg>
          즐겨찾기 옵션
        </h2>
        <span className="text-[13px] text-erp-label">
          {favorites.length} / {FAVORITE_MAX}
        </span>
      </div>
      {favorites.length === 0 ? (
        <p className="flex min-h-[92px] items-center justify-center text-center text-[14px] text-erp-muted">즐겨찾기 옵션이 없습니다.</p>
      ) : (
        <ol className="flex min-h-0 flex-col gap-[6px] overflow-y-auto">
          {favorites.map((item, i) => (
            <li
              key={item.optionProductId}
              draggable={!readOnly && !locked}
              onDragStart={(e) => {
                setDrag(item.optionProductId);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(item.optionProductId));
              }}
              onDragOver={(e) => {
                if (drag === null) return;
                e.preventDefault();
                setOver(item.optionProductId);
              }}
              onDrop={(e) => {
                if (drag === null) return;
                e.preventDefault();
                onReorder(
                  favorites.findIndex((f) => f.optionProductId === drag),
                  i,
                );
                end();
              }}
              onDragEnd={end}
              className={`flex h-[42px] shrink-0 items-center gap-[8px] rounded-[2px] border bg-white px-[10px] transition-colors duration-150 ease-out ${readOnly ? "" : "cursor-grab"} ${
                over === item.optionProductId && drag !== item.optionProductId ? "border-erp-brand" : "border-erp-panel-line"
              } ${drag === item.optionProductId ? "opacity-40" : ""}`}
            >
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`${item.name} 순서 바꾸기 - 위 · 아래 화살표로 옮깁니다`}
                  onKeyDown={handleKeyDown(i)}
                  className="shrink-0 cursor-grab text-erp-muted transition-colors duration-150 ease-out hover:text-erp-ink"
                >
                  <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true" fill="currentColor">
                    {[3, 7, 11].flatMap((y) => [3, 9].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />))}
                  </svg>
                </button>
              )}
              <span className="grid size-[22px] shrink-0 place-items-center rounded-[2px] bg-erp-thead-bg text-[12px] font-semibold text-erp-sub">{i + 1}</span>
              <span title={item.name} className="min-w-0 flex-1 truncate text-[14px] text-erp-ink">
                {item.name} <span className="text-[13px] text-erp-label">+{item.extraPriceAmount.toLocaleString("ko-KR")}원</span>
              </span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`${item.name} 즐겨찾기에서 빼기`}
                  onClick={() => onRemove(item)}
                  className="grid size-[24px] shrink-0 place-items-center rounded-[2px] text-erp-label transition-colors duration-150 ease-out hover:bg-erp-subtle hover:text-erp-ink"
                >
                  <svg viewBox="0 0 8 8" className="size-[9px]" aria-hidden="true">
                    <path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
