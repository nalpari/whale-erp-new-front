"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition, type ReactNode } from "react";
import { Button, Checkbox, FilterSection, GuideNote, ListToolbar, Pagination, RequiredMark, Select, Toggle } from "@/components/common";
import { useCurrentBp } from "@/components/site/session-gate";
import { ACTIVE_LABEL, ACTIVE_STATES, BASE_INFO_PAGE_SIZES, isChecked, unsureMessage, withChecked, type ActiveState, type BaseInfoListQuery, type BaseInfoPageSize, type CheckFilter } from "@/lib/base-info-list";
import type { ActionFailure } from "@/lib/action-failure";
import { bff, BffError, isSessionExpired } from "@/lib/bff";
import { bpPath } from "@/lib/bp-path";

// 기초정보관리 화면(상품 정보 · 카테고리 정보 · 옵션 상품 · 상품 뱃지)이 함께 쓰는 조각. 카테고리를 뺀 목록의 틀은 같다 - 왼쪽 필터 · 총 N 건 · 표 · 쪽 이동, 등록 · 수정은 팝업.

/** 목록 조건 이동 - 값은 주소에만 두고, 서버가 새 목록을 줄 때까지 고른 조건을 먼저 보인다 */
export function useListNavigation<Q>(query: Q, hrefOf: (q: Q) => string) {
  const router = useRouter();
  const bp = useCurrentBp().bpCodeId;
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(query);
  const navigate = (next: Q) =>
    startTransition(() => {
      setCurrent(next);
      router.replace(bpPath(bp, hrefOf(next)), { scroll: false });
    });
  return { current, navigate };
}

/** 화면 위 탭 - 탭마다 화면이 따로라 그 화면으로 가는 링크다(상품 정보 관리 · 카테고리 정보 관리). href 는 탭 BP 를 붙인 주소 */
export function LinkTabs({ active, tabs }: { active: string; tabs: { key: string; label: ReactNode; href: string; count?: number }[] }) {
  return (
    <nav aria-label="보기" className="flex shrink-0 border-b border-erp-bar-line">
      {tabs.map(({ key, label, href, count }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === active ? "page" : undefined}
          className={`-mb-px flex h-[42px] items-center gap-[6px] border-b-2 px-[18px] text-[15px] transition-colors duration-150 ease-out ${
            key === active ? "border-erp-brand font-semibold text-erp-ink" : "border-transparent font-medium text-erp-label hover:text-erp-ink"
          }`}
        >
          {label}
          {count !== undefined && <span className="text-[13px] font-medium text-erp-label">{count.toLocaleString("ko-KR")}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** 총 N 건 · 한 쪽 건수 · 표 · 쪽 이동 */
export function ListBody<Q extends Pick<BaseInfoListQuery, "page" | "pageSize">>({ query, total, navigate, children }: { query: Q; total: number; navigate: (next: Q) => void; children: ReactNode }) {
  return (
    <>
      <ListToolbar total={total}>
        <div className="w-[80px] shrink-0">
          <Select aria-label="페이지당 건수" value={String(query.pageSize)} onChange={(e) => navigate({ ...query, pageSize: Number(e.target.value) as BaseInfoPageSize, page: 1 })}>
            {BASE_INFO_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </Select>
        </div>
      </ListToolbar>
      {children}
      <div className="pt-[14px]">
        <Pagination page={query.page} totalPages={Math.max(1, Math.ceil(total / query.pageSize))} onPageChange={(page) => navigate({ ...query, page })} />
      </div>
    </>
  );
}

/** 필터 「상태」 - 활성 · 비활성 체크박스 */
export function StatusSection({ status, onChange, last }: { status: CheckFilter<ActiveState>; onChange: (next: CheckFilter<ActiveState>) => void; last?: boolean }) {
  return (
    <FilterSection label="상태" last={last}>
      {ACTIVE_STATES.map((s) => (
        <Checkbox key={s} label={ACTIVE_LABEL[s]} checked={isChecked(status, s)} onChange={(e) => onChange(withChecked(ACTIVE_STATES, status, s, e.target.checked))} />
      ))}
    </FilterSection>
  );
}

/** 활성 스위치 - 옆 글자가 활성 / 비활성으로 바뀐다(데모). 폭을 고정해 글자가 바뀌어도 자리가 흔들리지 않는다 */
export function ActiveToggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (next: boolean) => void }) {
  return (
    <Toggle
      aria-label={label}
      label={<span className="w-[42px] text-left">{checked ? "활성" : "비활성"}</span>}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

/** 목록 줄의 활성 스위치 - 누르면 바로 저장한다. 실패하면 서버 값으로 돌아간다 */
export function RowActive({ name, isActive, disabled, onSave }: { name: string; isActive: boolean; disabled: boolean; onSave: (next: boolean) => Promise<void> }) {
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(isActive);
  return (
    <div className="flex justify-center">
      <ActiveToggle
        label={`${name} 상태`}
        checked={shown}
        disabled={disabled}
        onChange={(next) => {
          if (pending) return;
          startTransition(async () => {
            setShown(next);
            await onSave(next);
          });
        }}
      />
    </div>
  );
}

/**
 * 서버 액션 호출 자체가 실패했을 때(연결 끊김 · 재배포로 action 을 못 찾음)의 결과. 요청은 서버에 닿았을 수도 있어 처리됐는지 확인하라고 말한다.
 * 화면을 새로 받지는 않는다 - 끊긴 채 router.refresh() 를 부르면 브라우저 이동으로 넘어가 팝업에 적은 값을 잃을 수 있다.
 */
export const unknownResult = (what: string) => (error: unknown): ActionFailure & { unreached: true } => {
  console.error(`기초정보 ${what} 호출 실패`, error);
  const message = unsureMessage(what);
  return { ok: false, message, messages: [message], unreached: true };
};

/**
 * 저장에 실패한 적이 있으면 팝업을 닫을 때 목록을 새로 받는다 - 실제로는 처리됐거나(api 5xx) 다른 관리자가 먼저 바꿨을 수 있다. 닫을 때라 잃을 입력이 없다.
 * 브라우저가 끊긴 실패(unknownResult)는 빼고 문구로만 알린다 - 끊긴 채 새로 받으면 화면을 떠난다.
 * always - 실패가 없어도 새로 받는다(이미 지워진 것을 열었음 · 목록에 없을 수 있는 것을 열었음).
 */
export function useRefreshOnClose(onClose: () => void, always = false) {
  const router = useRouter();
  const [stale, setStale] = useState(false);
  return {
    markStale: (failure: ActionFailure) => {
      if (!("unreached" in failure)) setStale(true);
    },
    close: () => {
      onClose();
      if (stale || always) router.refresh();
    },
  };
}

/** 저장 실패 문구. 다른 관리자가 먼저 고친 409 는 팝업이 옛 값을 든 채라 다시 저장해도 막힌다 - 최신 값을 받는 방법을 덧붙인다 */
export const saveFailedText = (failure: ActionFailure) => (failure.status === 409 ? `${failure.message} 팝업을 닫았다 다시 열면 최신 내용이 보입니다.` : failure.message);

/** 팝업 안 칸 - 라벨 위 · 칸 아래 · 그 아래 안내나 오류(8px) */
export function FieldBox({ id, label, required, aside, children }: { id?: string; label: ReactNode; required?: boolean; aside?: ReactNode; children: ReactNode }) {
  const text = (
    <>
      {label}
      {required && (
        <>
          {" "}
          <RequiredMark />
        </>
      )}
    </>
  );
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[8px]">
      <div className="flex items-center gap-[6px] text-[14px] font-medium text-erp-label">
        {id ? <label htmlFor={id}>{text}</label> : <p>{text}</p>}
        {aside}
      </div>
      {children}
    </div>
  );
}

/** 수정 팝업 맨 위의 둥근 정보 상자 - 무엇을 고치는지(DESIGN.md 패널 정보 상자) */
export function InfoBox({ items }: { items: [string, string][] }) {
  return (
    <dl className="flex flex-wrap gap-x-[24px] gap-y-[6px] rounded-[8px] border border-[#c9d1de] bg-white px-[16px] py-[12px]">
      {items.map(([name, value]) => (
        <div key={name} className="flex items-center gap-[10px]">
          <dt className="text-[13px] font-medium text-erp-label">{name}</dt>
          <dd className="text-[14px] font-medium text-erp-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 수정 팝업 버튼 줄 왼쪽 끝의 [삭제] - 지울 수 없으면 막고 이유를 옆에 글로 둔다 */
export function DeleteButton({ blockedReason, disabled, onClick }: { blockedReason?: string; disabled: boolean; onClick: () => void }) {
  return (
    <div className="mr-auto flex items-center gap-[10px]">
      <Button variant="soft" disabled={disabled || !!blockedReason} onClick={onClick}>
        삭제
      </Button>
      {blockedReason && <GuideNote>{blockedReason}</GuideNote>}
    </div>
  );
}

/** 팝업을 열 때 먼저 포커스를 둘 칸의 ref - showModal 은 autofocus 속성을 보고, 이미 열린 팝업에 늦게 그려진 칸은 바로 옮긴다 */
export function focusOnOpen(el: HTMLInputElement | null) {
  el?.setAttribute("autofocus", "");
  el?.focus();
}

/** 수정 팝업이 열릴 때 상세를 받는다. 로그인 만료면 만료 팝업이 떠 있으니 실패 문구를 그리지 않는다. gone - 다른 관리자가 먼저 지웠다(404) */
export function useDetail<T>(path: string): { detail: T | null; failed: string | null; gone: boolean } {
  const [detail, setDetail] = useState<T | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let alive = true;
    bff<T>(path).then(
      (next) => alive && setDetail(next),
      (e: unknown) => {
        if (!alive || isSessionExpired(e)) return;
        // BffError 가 아니면 본문을 받다 끊긴 것 등이라 브라우저의 영문 문구가 온다
        if (!(e instanceof BffError)) console.error("상세 조회 실패", path, e);
        setFailed(e instanceof BffError ? e.message : "상세를 불러오지 못했습니다. 닫았다 다시 열어 주세요.");
        setGone(e instanceof BffError && e.status === 404);
      },
    );
    return () => {
      alive = false;
    };
  }, [path]);
  return { detail, failed, gone };
}

/**
 * 팝업 여닫기. 닫아도 바로 떼지 않는다 - dialog 가 close() 로 닫혀야 포커스가 연 버튼으로 돌아간다. 다시 열면 key 가 바뀌어 새로 그린다.
 */
export function useDialog<T>() {
  const [state, setState] = useState<{ key: number; open: boolean; target: T | null }>({ key: 0, open: false, target: null });
  return {
    ...state,
    show: (target: T) => setState((s) => ({ key: s.key + 1, open: true, target })),
    hide: () => setState((s) => ({ ...s, open: false })),
  };
}
