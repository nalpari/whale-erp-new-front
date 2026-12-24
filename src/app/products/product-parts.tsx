"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { Badge, Blocked, Button, ConfirmDialog, FailedBand, NoticeBand, PageBar, useToast } from "@/components/common";
import { ActiveToggle, LinkTabs, unknownResult } from "@/components/base-info/parts";
import { inUseBlockOf, inUseConflictOf, inUseOffBlockOf, InUseStoresDialog, type InUseBlock } from "@/components/base-info/in-use-stores";
import { StoreImagePicture } from "@/app/stores/store-image-picture";
import { useCurrentBp, usePagePermission } from "@/components/site/session-gate";
import { StoreTypeTag } from "@/components/site/store-type-tag";
import type { ActionResult, InUseStore } from "@/lib/action-failure";
import { bpPath } from "@/lib/bp-path";
import { labelOf, type EnumValue } from "@/lib/enums";
import type { ProductCategory, ProductDetail, ProductStore, ProductTabCounts } from "@/lib/products";
import { categoryLabel, CLOSED } from "./product-form-model";
import { isGoneMessage, LISTS_PATH, PATH } from "./products-query";

// 상품 정보 관리 화면들이 함께 쓰는 조각 - 탭 · 배지 · 썸네일 · 상세 머리. 데모 docs/demo/src/master-parts.mjs · master-product-parts.mjs.

export const TITLE = "상품 정보 관리";
export const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;

/** 화면 주소에 탭 BP 를 붙인다 */
export function useBpPath() {
  const bp = useCurrentBp().bpCodeId;
  return (path: string) => bpPath(bp, path);
}

/** 상세 · 등록 · 수정의 제목 줄과 흰 카드. 넘치면 카드 바깥(본문)이 스크롤한다 */
export function ProductFrame({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageBar title={TITLE}>{actions}</PageBar>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-[24px]">
        <div className="flex flex-col gap-[24px] rounded-[4px] border border-erp-panel-line bg-white p-[24px]">{children}</div>
      </div>
    </>
  );
}

/** 목록 위 탭 - 두 탭은 필터가 달라 화면이 따로다 */
export function ProductTabs({ active, counts }: { active: "products" | "productLists"; counts: ProductTabCounts }) {
  const at = useBpPath();
  return (
    <LinkTabs
      active={active}
      tabs={[
        { key: "products", label: "단위 상품", href: at(PATH), count: counts.products },
        { key: "productLists", label: "상품 리스트", href: at(LISTS_PATH), count: counts.productLists },
      ]}
    />
  );
}

export const ActiveBadge = ({ isActive }: { isActive: boolean }) => <Badge tone={isActive ? "on" : "closed"}>{isActive ? "활성" : "비활성"}</Badge>;
export const Nil = () => <span className="text-erp-muted">-</span>;

/** 카테고리 칸 - 쓰는 분류가 앞이고 첫 번째 + 「외 N」(마우스를 올리면 모두). 쓰는 분류가 하나도 없으면 「미배정」 */
export function CategoryText({ categories, isUnassigned }: { categories: ProductCategory[]; isUnassigned: boolean }) {
  const [first, ...rest] = categories;
  if (!first) return isUnassigned ? <Badge tone="off">미배정</Badge> : <Nil />;
  return (
    <span className="flex min-w-0 items-center gap-[6px]" title={categories.map((c) => `${categoryLabel(c)}${c.isUsed ? "" : "(미사용)"}`).join(", ")}>
      {isUnassigned && <Badge tone="off">미배정</Badge>}
      <span className="truncate">{categoryLabel(first)}</span>
      {!first.isUsed && <span className="shrink-0 text-[13px] text-erp-label">미사용</span>}
      {rest.length > 0 && <span className="shrink-0 text-erp-label">외 {rest.length}</span>}
    </span>
  );
}

/** 사진이 없을 때의 회색 칸 */
export function NoImage({ size }: { size: "size-[40px]" | "size-[64px]" | "size-[120px]" }) {
  return (
    <span aria-hidden="true" className={`inline-grid ${size} shrink-0 place-items-center rounded-[8px] border border-erp-thead-line bg-erp-thead-bg align-middle text-erp-muted`}>
      <svg viewBox="0 0 24 24" className="size-[18px] fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="M21 16l-5-5-9 9" />
      </svg>
    </span>
  );
}

/** 상품 이미지 - 서명 주소(5분)라 다시 받은 주소가 바뀌어도 같은 이미지면 이미 그린 것을 쓴다(점포 이미지와 같다). 주소가 없거나 깨지면 회색 칸 */
export function ProductPicture({ url, alt = "", size }: { url: string | null; alt?: string; size: "size-[40px]" | "size-[64px]" | "size-[120px]" }) {
  const fallback = <NoImage size={size} />;
  // img 는 기본이 block 이라 표 칸에서 왼쪽에 붙는다 - 회색 칸과 같은 자리에 오게 inline 으로 바꾼다
  return url ? <StoreImagePicture key={url.split("?")[0]} url={url} alt={alt} sizeClass={`inline-block align-middle ${size}`} fallback={fallback} /> : fallback;
}

/** 이름(누르면 상세) 아래 코드 한 줄 */
export function NameWithCode({ name, code, href }: { name: string; code: string; href?: string }) {
  return (
    <span className="flex min-w-0 flex-col gap-[2px] text-left leading-[1.3]">
      {href ? (
        <Link href={href} className="block truncate text-erp-link hover:underline">
          {name}
        </Link>
      ) : (
        <span className="truncate">{name}</span>
      )}
      <span className="truncate text-[12px] text-erp-label">{code}</span>
    </span>
  );
}

/** 상세 머리 - 이름(20px 600) 아래 상태 · 코드 같은 줄, 오른쪽 실행 버튼 */
export function DetailHead({ name, meta, children }: { name: ReactNode; meta: ReactNode[]; children: ReactNode }) {
  return (
    <div className="flex items-center gap-[18px] py-[6px]">
      <div className="flex min-w-0 flex-1 flex-col gap-[8px]">
        <div className="flex min-w-0 items-center gap-[10px]">
          <h2 className="truncate text-[20px] font-semibold text-erp-ink">{name}</h2>
        </div>
        <div className="flex min-h-[24px] items-center gap-[10px] text-[14px] font-medium text-erp-label [&>*+*]:before:mr-[10px] [&>*+*]:before:inline-block [&>*+*]:before:h-[11px] [&>*+*]:before:w-px [&>*+*]:before:bg-[#d9d9d9] [&>*+*]:before:content-['']">
          {meta.map((item, i) => (
            <span key={i} className="flex items-center">
              {item}
            </span>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-[6px]">{children}</div>
    </div>
  );
}

/**
 * 상세의 상태 스위치 - 누르면 확인창을 거쳐 저장한다(노출이 바로 바뀌어서다). 실패하면 확인창 안에 이유를 보인다.
 * inUseStores(상품 리스트의 쓰는 점포)가 있으면 끄려 할 때 확인창 대신 「쓰는 점포」 팝업을 띄우고, 확인창을 연 뒤 api 가 같은 이유로 막으면(409) 확인창을 닫고 그 팝업을 띄운다
 */
export function ActiveControl({ subject, isActive, disabled, offNote, inUseStores, onSave }: { subject: string; isActive: boolean; disabled: boolean; offNote: string; inUseStores?: InUseStore[]; onSave: (next: boolean) => Promise<ActionResult> }) {
  const [asking, setAsking] = useState(false);
  const [blocked, setBlocked] = useState<InUseBlock | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(isActive);
  const word = isActive ? "비활성" : "활성";
  const handleConfirm = () =>
    startTransition(async () => {
      setFailed("");
      setShown(!isActive);
      const result = await onSave(!isActive).catch(unknownResult("상태 변경"));
      // 409 뒤 새 상세(inUseStores)는 서버 액션의 failAndRefresh(revalidatePath)가 함께 보내 다음 누름은 미리 막힌다
      const conflict = inUseConflictOf("product", "off", result);
      if (result.ok || conflict) setAsking(false);
      if (conflict) setBlocked(conflict);
      else if (!result.ok) setFailed(result.message);
    });
  return (
    <>
      <ActiveToggle
        label={`${subject} 상태`}
        checked={shown}
        disabled={disabled}
        onChange={() => {
          const block = inUseOffBlockOf("product", isActive, false, inUseStores);
          if (block) return setBlocked(block);
          setFailed("");
          setAsking(true);
        }}
      />
      <InUseStoresDialog block={blocked} onClose={() => setBlocked(null)} />
      <ConfirmDialog open={asking} title={`${subject} ${word} 변경`} confirmLabel={`${word}으로 변경`} busy={busy} onConfirm={handleConfirm} onCancel={() => setAsking(false)}>
        <div className="flex flex-col gap-[12px]">
          {failed && <FailedBand message={failed} />}
          <p>
            {word}으로 바꾸시겠습니까?
            {isActive && (
              <>
                <br />
                {offNote}
              </>
            )}
          </p>
        </div>
      </ConfirmDialog>
    </>
  );
}

/** 회색 제목 줄(42px · 15px 600) 상자 - DetailTable 제목 줄과 같은 모양. flush 면 몸통 여백 없이 표를 바로 붙인다 */
export function GrayBox({ title, count, action, flush, children }: { title: string; count?: number; action?: ReactNode; flush?: boolean; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <div className="flex h-[42px] items-center gap-[8px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]">
        <h3 className="flex min-w-0 flex-1 items-center gap-[6px] text-[15px] font-semibold text-erp-ink">
          {title}
          {count !== undefined && <span className="text-[14px] font-medium text-erp-label">{count.toLocaleString("ko-KR")}</span>}
        </h3>
        {action}
      </div>
      <div className={flush ? "[&_thead>tr]:border-t-0" : "flex flex-col gap-[18px] rounded-b-[2px] border-x border-b border-erp-thead-line bg-white p-[16px]"}>{children}</div>
    </section>
  );
}

/** 작은 꼬리표 묶음(점포 · 상품 리스트) */
export function Chips({ children }: { children: ReactNode }) {
  return <ul className="flex flex-wrap gap-[6px]">{children}</ul>;
}
export function Chip({ children }: { children: ReactNode }) {
  return <li className="inline-flex h-[30px] max-w-full items-center gap-[6px] rounded-[2px] border border-erp-field-line bg-white px-[10px] text-[14px] text-erp-ink">{children}</li>;
}

/** 점포 꼬리표 - 유형 · 이름. 폐점한 점포는 「폐점」 배지를 붙인다 */
export const StoreChip = ({ store }: { store: ProductStore }) => (
  <Chip>
    <StoreTypeTag storeTypeCode={store.storeTypeCode} />
    <span className="truncate">{store.name}</span>
    {store.storeStatusCode === CLOSED && <Badge tone="closed">폐점</Badge>}
  </Chip>
);

/** 폐점한 점포 - 매핑은 남지만 바꿀 수 없다 */
export function ClosedStores({ stores }: { stores: ProductStore[] }) {
  return (
    <div className="flex flex-col gap-[8px]">
      <p className="text-[13px] font-medium text-erp-label">폐점 · 조회만</p>
      <Chips>
        {stores.map((s) => (
          <StoreChip key={s.storeId} store={s} />
        ))}
      </Chips>
    </div>
  );
}

/**
 * 상세의 [삭제] - 확인창을 거쳐 지우고 목록으로 간다. 지울 수 없으면(blockedReason) 막고 이유를 말풍선으로 띄운다.
 * 상세를 연 뒤 지울 수 없게 된 것(409)은 확인창을 닫고 이유를 알린 뒤 화면을 새로 받는다 - blockedReason 을 쓰는 화면(상품 · 옵션 상품 · 뱃지)은 새 상세가 버튼을 막고, 이유가 풀리면 함께 풀린다. 이미 지워졌으면(404) 목록으로 보낸다.
 * inUseStores 를 쓰는 화면(상품 리스트)은 버튼을 막지 않고, 누르면 확인창 대신 「쓰는 점포」 팝업을 띄운다 - api 409 LIST_IN_USE_BY_STORES 도 같은 팝업이고, 409 뒤 새 상세로 다음 누름부터 미리 막는다.
 */
export function DeleteControl({ title, gone, blockedReason, inUseStores, listHref, onDelete, children }: { title: string; gone: string; blockedReason?: string; inUseStores?: InUseStore[]; listHref: string; onDelete: () => Promise<ActionResult>; children: ReactNode }) {
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [blocked, setBlocked] = useState<InUseBlock | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, startTransition] = useTransition();
  const handleConfirm = () =>
    startTransition(async () => {
      setFailed("");
      const result = await onDelete().catch(unknownResult("삭제"));
      const conflict = inUseConflictOf("product", "delete", result);
      if (result.ok || (result.status === 404 && isGoneMessage(result.message))) {
        setAsking(false);
        toast(result.ok ? "deleted" : gone);
        router.push(at(listHref));
      } else if (result.status === 409) {
        setAsking(false);
        if (conflict) setBlocked(conflict);
        else toast(result.message);
        router.refresh();
      } else setFailed(result.message);
    });
  return (
    <>
      <Blocked reason={blockedReason} place="bottom">
        <Button
          variant="soft"
          disabled={!!blockedReason}
          onClick={() => {
            const block = inUseBlockOf("product", "delete", inUseStores);
            if (block) return setBlocked(block);
            setFailed("");
            setAsking(true);
          }}
        >
          삭제
        </Button>
      </Blocked>
      <InUseStoresDialog block={blocked} onClose={() => setBlocked(null)} />
      <ConfirmDialog open={asking} title={title} confirmLabel="삭제" busy={busy} onConfirm={handleConfirm} onCancel={() => setAsking(false)}>
        <div className="flex flex-col gap-[12px]">
          {failed && <FailedBand message={failed} />}
          <p>{children}</p>
        </div>
      </ConfirmDialog>
    </>
  );
}

/** 이 메뉴의 등록 · 수정 권한이 있을 때만 폼을 그린다(메뉴 권한은 브라우저의 로그인 정보에 있다). 막는 것은 api 다 */
export function ProductPermission({ action, children }: { action: "create" | "update"; children: ReactNode }) {
  return usePagePermission()[action] ? children : <NoticeBand title={`상품을 ${action === "create" ? "등록" : "수정"}할 권한이 없습니다.`} />;
}

/** 프로모션의 상태와 기간. statuses 는 api enum PromotionStatus. 일반 가격 리스트는 늘 쓰는 것이라 「-」 */
export function PromotionText({ statuses, status, startDate, endDate }: { statuses: EnumValue[]; status: ProductDetail["priceLists"][number]["promotionStatus"]; startDate: string | null; endDate: string | null }) {
  if (!status) return <Nil />;
  return (
    <span className="inline-flex items-center gap-[6px]">
      <Badge tone={status === "ONGOING" ? "on" : "closed"}>{labelOf(statuses, status)}</Badge>
      <span>
        {startDate} ~ {endDate}
      </span>
    </span>
  );
}
