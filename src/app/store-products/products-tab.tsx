"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition, type ReactNode } from "react";
import { Badge, Checkbox, DateField, RowButton, SearchField, Select, Tag, Toggle, useAction, useToast } from "@/components/common";
import type { EnumValue } from "@/lib/enums";
import { labelOf } from "@/lib/enums";
import type { StoreProductOptionRow, StoreProductRow, StoreProductRows, StoreProductSettingInput } from "@/lib/store-products";
import { useBpPath } from "../products/product-parts";
import { shortDate } from "./apply-labels";
import { saveStoreProductSettingsAction } from "./actions";
import { ChannelChips } from "./channel-chips";
import { GuardedLink } from "./guarded-link";
import { countRows, emptyText, filterRows, reasonLink, type RowFilter } from "./product-rows-model";
import { unknownResult } from "./apply-model";

const FILTERS: { key: RowFilter; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "show", label: "노출" },
  { key: "hide", label: "안 보임" },
  { key: "sold", label: "품절" },
];
const ALL_CHANNELS = "*";
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const offCodesOf = (services: { serviceCode: string; isOnSale: boolean }[]) => services.filter((s) => !s.isOnSale).map((s) => s.serviceCode);
const Nil = () => <span className="text-erp-muted">-</span>;
const Divider = () => <span className="mx-[6px] h-[14px] w-px bg-[#d9d9d9]" aria-hidden="true" />;

// 상품 탭(데모 productsPanel) — 고른 상품 리스트의 상품 줄: 노출 · 적용 가격 · 프로모션 가격(가격 기준일에 걸린 줄의 값) · 품절 · 판매 채널 · 옵션.
// 품절 · 채널은 바꾸면 바로 저장하고 줄을 다시 받는다. 가맹 역할도 바꾼다, 폐점은 막힌다(canWrite).
/** 일괄 변경 한 번에 보내는 상품 수 */
const BULK_MAX = 1_000;

export function ProductsTab({
  storeId,
  canWrite,
  confirmLeave,
  lists,
  rows,
  services,
  reasons,
  promotionStatuses,
  listRoles,
  onPickList,
  onPickDate,
}: {
  storeId: number;
  canWrite: boolean;
  /** 저장하지 않은 일정이 있으면 묻는다 — 상품 · 리스트 · 카테고리 화면으로 가는 링크에 쓴다 */
  confirmLeave: () => boolean;
  lists: { productListId: number; label: string }[];
  rows: StoreProductRows;
  services: EnumValue[];
  reasons: EnumValue[];
  promotionStatuses: EnumValue[];
  listRoles: EnumValue[];
  onPickList: (productListId: number) => void;
  onPickDate: (date: string) => void;
}) {
  const router = useRouter();
  const at = useBpPath();
  const toast = useToast();
  const save = useAction(saveStoreProductSettingsAction, { overlay: false });
  const [filter, setFilter] = useState<RowFilter>("all");
  const [keyword, setKeyword] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [opened, setOpened] = useState<number[]>([]);
  const [bulkChannel, setBulkChannel] = useState(ALL_CHANNELS);
  const [saving, setSaving] = useState(false);
  // 다시 받는 동안에도 막는다 — 같은 값을 한 번 더 보내지 않게
  const [refreshing, startRefresh] = useTransition();
  const busy = saving || refreshing;
  const codes = rows.serviceCodes;
  const shown = filterRows(rows.items, filter, keyword);
  const counts = countRows(rows.items);
  const allPicked = shown.length > 0 && shown.every((r) => picked.includes(r.productId));

  const submit = async (items: StoreProductSettingInput[], done: string) => {
    setSaving(true);
    const result = await save(storeId, { productListId: rows.productListId, items }).catch(unknownResult("저장"));
    setSaving(false);
    if (!result.ok) {
      if (result.status === undefined) startRefresh(() => router.refresh());
      toast(result.message);
      return false;
    }
    toast(done);
    startRefresh(() => router.refresh());
    return true;
  };
  const channelText = (code: string) => (code === ALL_CHANNELS ? "모든 채널" : labelOf(services, code));
  const bulk = (act: "sold" | "unsold" | "on" | "off") => {
    // api 가 한 번에 받는 판매 설정 줄(SETTINGS_MAX)과 같다 — 넘기면 보내지 않고 선택을 유지한다
    if (picked.length > BULK_MAX) return toast(`한 번에 변경할 수 있는 상품은 ${BULK_MAX.toLocaleString()}개까지입니다. 나눠서 변경해 주세요.`);
    const channels = bulkChannel === ALL_CHANNELS ? codes : [bulkChannel];
    const items = picked.map((productId) =>
      act === "sold" || act === "unsold" ? { productId, isSoldOut: act === "sold" } : { productId, services: channels.map((serviceCode) => ({ serviceCode, isOnSale: act === "on" })) },
    );
    const what = { sold: "품절을 설정했습니다.", unsold: "품절을 해제했습니다.", on: `${channelText(bulkChannel)} 판매를 켰습니다.`, off: `${channelText(bulkChannel)} 판매를 껐습니다.` }[act];
    // 실패하면 선택을 유지해 다시 시도할 수 있게 한다
    void submit(items, `${items.length}개 상품의 ${what}`).then((ok) => ok && setPicked([]));
  };

  if (rows.items.length === 0)
    return (
      <div className="flex flex-col gap-[12px]">
        <ListPick lists={lists} value={rows.productListId} onPick={onPickList} />
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-[6px] rounded-[2px] border border-erp-thead-line text-center text-[14px]">
          <p className="font-medium text-erp-ink">이 점포에 보이는 상품이 없습니다.</p>
          <p className="text-erp-label">{rows.isStandard ? "대상 점포가 전체이거나 이 점포를 선택한 단위 상품이 없습니다." : "상품 리스트에 등록된 상품이 없습니다."}</p>
        </div>
      </div>
    );

  const visibility = (row: StoreProductRow) => {
    const off = offCodesOf(row.services);
    const badge = row.visibility === "VISIBLE" ? <Badge tone="on">노출</Badge> : row.visibility === "PARTIAL" ? <Tag>일부 안 보임</Tag> : <Badge tone="closed">안 보임</Badge>;
    const why = row.hiddenReasons.length
      ? row.hiddenReasons.map((reason) => {
          const link = reasonLink(reason, row.productId);
          return (
            <p key={reason}>
              {labelOf(reasons, reason)}{" "}
              <GuardedLink confirmLeave={confirmLeave} href={at(link.href)} className="text-erp-link hover:underline">
                {link.label}
              </GuardedLink>
            </p>
          );
        })
      : off.length
        ? `판매 중지(${off.length === codes.length ? "모든 채널" : off.map((c) => labelOf(services, c)).join(" · ")})`
        : null;
    return (
      <div className="flex flex-col items-start gap-[4px]">
        {badge}
        {why && <div className="text-[13px] leading-[1.5] text-erp-label">{why}</div>}
      </div>
    );
  };
  const promotion = (row: StoreProductRow) =>
    row.promotion ? (
      <>
        {row.promotion.amount === 0 ? "무료" : won(row.promotion.amount)}
        <span className="block text-[12px] whitespace-nowrap text-erp-label">
          {labelOf(promotionStatuses, row.promotion.status)} · {shortDate(row.promotion.startDate)} ~ {shortDate(row.promotion.endDate)}
        </span>
      </>
    ) : (
      <Nil />
    );
  const soldToggle = (name: string, checked: boolean, input: StoreProductSettingInput) => (
    <Toggle
      label={<span className="sr-only">{name} 품절</span>}
      checked={checked}
      disabled={!canWrite || busy}
      onChange={(e) => void submit([{ ...input, isSoldOut: e.target.checked }], `${name}${e.target.checked ? " 품절을 설정했습니다." : " 품절을 해제했습니다."}`)}
    />
  );
  const chips = (name: string, input: StoreProductSettingInput, off: string[]) => (
    <ChannelChips
      name={name}
      codes={codes}
      services={services}
      offCodes={off}
      disabled={!canWrite || busy}
      onToggle={(serviceCode, isOnSale) => void submit([{ ...input, services: [{ serviceCode, isOnSale }] }], `${name} · ${labelOf(services, serviceCode)} 판매를 ${isOnSale ? "켰습니다." : "껐습니다."}`)}
    />
  );
  const optionRow = (row: StoreProductRow, o: StoreProductOptionRow) => {
    const input = { productId: row.productId, productOptionId: o.productOptionId };
    const name = `${row.name} ${o.name}`;
    return (
      <tr key={o.productOptionId} className="border-b border-erp-thead-line bg-erp-thead-bg">
        <td />
        <td className="h-[46px] px-[10px] text-left">
          <span className="flex items-center gap-[6px]">
            <span className="text-erp-label">└ {o.optionSetName} ›</span>
            {o.name}
            {!o.isOptionProductActive && <Tag>옵션 상품 비활성</Tag>}
            {o.isSoldOut && <Badge tone="off">품절</Badge>}
          </span>
        </td>
        <td className="px-[10px] text-left">
          {o.maxQuantity ? (
            <span className="text-[13px] text-erp-label">
              {o.defaultQuantity ? `기본 ${o.defaultQuantity}개 · ` : ""}최대 {o.maxQuantity}개
            </span>
          ) : null}
        </td>
        <td />
        <td />
        <td className="text-center">{soldToggle(name, o.isSoldOut, input)}</td>
        <td className="px-[10px] py-[8px]">{chips(name, input, offCodesOf(o.services))}</td>
        <td />
      </tr>
    );
  };

  return (
    <div className="flex flex-col gap-[12px]">
      <ListPick lists={lists} value={rows.productListId} onPick={onPickList}>
        <PriceDate rows={rows} listRoles={listRoles} onPick={onPickDate} />
      </ListPick>
      <div className="flex items-center gap-[10px]">
        <div className="w-[260px]">
          <SearchField value={keyword} onValueChange={setKeyword} placeholder="상품명 · 상품 코드" aria-label="상품 찾기" onClear={() => setKeyword("")} />
        </div>
        <div role="group" aria-label="노출 상태" className="flex shrink-0 overflow-hidden rounded-[2px] border border-erp-button-line">
          {FILTERS.map((f, i) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`flex h-[32px] items-center gap-[6px] px-[12px] text-[14px] text-erp-label transition-colors duration-150 ease-out hover:text-erp-ink aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink ${i ? "border-l border-erp-button-line" : ""}`}
            >
              {f.label}
              <span className={f.key === "hide" ? "text-erp-off" : ""}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <p className="ml-auto text-[14px] text-erp-ink">
          총 <b className="font-semibold">{shown.length}</b> 건
        </p>
      </div>
      {picked.length > 0 && (
        <div className="flex items-center gap-[6px] rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[12px] py-[6px] text-[14px]">
          <b className="font-semibold">{picked.length}개 선택</b>
          <Divider />
          <RowButton disabled={!canWrite || busy} onClick={() => bulk("sold")}>
            품절
          </RowButton>
          <RowButton disabled={!canWrite || busy} onClick={() => bulk("unsold")}>
            품절 해제
          </RowButton>
          <Divider />
          <div className="w-[140px]">
            <Select aria-label="판매 채널" value={bulkChannel} onChange={(e) => setBulkChannel(e.target.value)}>
              <option value={ALL_CHANNELS}>모든 채널</option>
              {codes.map((code) => (
                <option key={code} value={code}>
                  {labelOf(services, code)}
                </option>
              ))}
            </Select>
          </div>
          <RowButton disabled={!canWrite || busy} onClick={() => bulk("on")}>
            판매 켜기
          </RowButton>
          <RowButton disabled={!canWrite || busy} onClick={() => bulk("off")}>
            판매 끄기
          </RowButton>
          <button type="button" onClick={() => setPicked([])} className="ml-auto text-erp-link hover:underline">
            선택 해제
          </button>
        </div>
      )}
      {/* 줄 아래 옵션 줄을 펼쳐 넣어야 해 DataTable 대신 같은 선 · 바탕으로 직접 그린다(데모 scrollBox). 머리는 고정 */}
      <div className="max-h-[600px] overflow-y-auto overscroll-contain border-b border-erp-thead-line">
        <table className="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]">
          <thead className="sticky top-0 z-[1]">
            <tr className="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg text-erp-sub">
              <th className="w-[52px] text-center font-medium">
                <span className="inline-flex">
                  <Checkbox
                    label={<span className="sr-only">보이는 상품 모두 선택</span>}
                    checked={allPicked}
                    onChange={(e) => setPicked(e.target.checked ? [...new Set([...picked, ...shown.map((r) => r.productId)])] : picked.filter((id) => !shown.some((r) => r.productId === id)))}
                  />
                </span>
              </th>
              <th className="text-center font-medium">상품</th>
              <th className="w-[240px] text-center font-medium">노출</th>
              <th className="w-[130px] text-center font-medium">적용 가격</th>
              <th className="w-[130px] text-center font-medium">프로모션 가격</th>
              <th className="w-[80px] text-center font-medium">품절</th>
              <th className="w-[340px] text-center font-medium">판매 채널</th>
              <th className="w-[110px] text-center font-medium">옵션</th>
            </tr>
          </thead>
          <tbody className="text-erp-ink">
            {shown.length === 0 && (
              <tr>
                <td colSpan={8} className="h-[92px] text-center text-erp-muted">
                  {emptyText(filter)}
                </td>
              </tr>
            )}
            {shown.map((row) => {
              const input = { productId: row.productId, productOptionId: null };
              const isOpen = opened.includes(row.productId);
              return (
                <Fragment key={row.productId}>
                  <tr className={`border-b border-erp-thead-line ${row.visibility === "VISIBLE" ? "" : "[&>td:first-child]:shadow-[inset_3px_0_0_var(--color-erp-off)]"}`}>
                    <td className="h-[46px] text-center">
                      <span className="inline-flex">
                        <Checkbox
                          label={<span className="sr-only">{row.name} 선택</span>}
                          checked={picked.includes(row.productId)}
                          onChange={(e) => setPicked(e.target.checked ? [...picked, row.productId] : picked.filter((id) => id !== row.productId))}
                        />
                      </span>
                    </td>
                    <td className="px-[10px] py-[8px] text-left">
                      <div className="flex min-w-0 flex-col gap-[2px] leading-[1.3]">
                        <span className="flex items-center gap-[6px]">
                          <GuardedLink confirmLeave={confirmLeave} href={at(`/products/${row.productId}`)} className="truncate text-erp-link hover:underline">
                            {row.name}
                          </GuardedLink>
                          {row.isSoldOut && <Badge tone="off">품절</Badge>}
                        </span>
                        <span className="truncate text-[12px] text-erp-label">
                          {row.productCode}
                          {row.categoryPaths.length ? ` · ${row.categoryPaths.join(", ")}` : ""}
                        </span>
                      </div>
                    </td>
                    <td className="px-[10px] py-[8px] text-left">{visibility(row)}</td>
                    <td className="pr-[18px] text-right">
                      {won(row.priceAmount)}
                      <span className="block truncate text-[12px] text-erp-label">{row.priceSource === "GENERAL" ? `일반 가격 · ${rows.priceSchedule?.generalPriceListName ?? ""}` : "표준가격"}</span>
                    </td>
                    <td className="pr-[18px] text-right">{promotion(row)}</td>
                    <td className="text-center">{soldToggle(row.name, row.isSoldOut, input)}</td>
                    <td className="px-[10px] py-[8px]">{chips(row.name, input, offCodesOf(row.services))}</td>
                    <td className="text-center">
                      {row.options.length ? (
                        <RowButton aria-expanded={isOpen} onClick={() => setOpened(isOpen ? opened.filter((id) => id !== row.productId) : [...opened, row.productId])}>
                          옵션 {row.options.length}
                          <svg viewBox="0 0 10 10" aria-hidden="true" className={`ml-[4px] size-[10px] fill-none stroke-current transition-transform duration-150 ease-out ${isOpen ? "rotate-180" : ""}`} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M2 3.5l3 3 3-3" />
                          </svg>
                        </RowButton>
                      ) : (
                        <Nil />
                      )}
                    </td>
                  </tr>
                  {isOpen && row.options.map((o) => optionRow(row, o))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 상품 리스트 선택칸 — 상품 · 카테고리 분류 탭 공통(데모 pickList). 상품 탭은 오른쪽에 가격 기준일을 붙인다 */
export function ListPick({ lists, value, onPick, children }: { lists: { productListId: number; label: string }[]; value: number; onPick: (productListId: number) => void; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-[10px]">
      <label className="flex items-center gap-[10px]">
        <span className="text-[14px] font-medium whitespace-nowrap text-erp-label">상품 리스트</span>
        <span className="w-[240px]">
          <Select value={value} onChange={(e) => onPick(Number(e.target.value))}>
            {lists.map((l) => (
              <option key={l.productListId} value={l.productListId}>
                {l.label}
              </option>
            ))}
          </Select>
        </span>
      </label>
      {children}
    </div>
  );
}

// 가격 기준일(PL-40) — 같은 상품 리스트를 기간마다 다른 가격으로 걸 수 있어, 두 가격 열은 이 날짜에 걸린 줄의 값이다.
function PriceDate({ rows, listRoles, onPick }: { rows: StoreProductRows; listRoles: EnumValue[]; onPick: (date: string) => void }) {
  const schedule = rows.priceSchedule;
  const tag = !schedule ? "적용 기간 아님" : schedule.listRole === "DEFAULT" ? labelOf(listRoles, "DEFAULT") : `${labelOf(listRoles, "PERIOD")} ${shortDate(schedule.startDate)} ~ ${shortDate(schedule.endDate)}`;
  return (
    <>
      <span className="ml-[8px] text-[14px] font-medium whitespace-nowrap text-erp-label">가격 기준일</span>
      <div className="w-[150px] shrink-0">
        {/* 지우는 중(빈 값)에는 옮기지 않는다 — 다시 받으면 치던 칸이 덮인다 */}
        <DateField aria-label="가격 기준일" value={rows.priceDate} onChange={(date) => date && date !== rows.priceDate && onPick(date)} />
      </div>
      <p role="status" className="flex min-w-0 flex-1 items-center gap-[10px] text-[14px] whitespace-nowrap text-erp-label">
        <span className={`rounded-[2px] border border-erp-thead-line px-[6px] py-px font-medium text-erp-sub ${schedule ? "bg-erp-on-bg" : "bg-erp-thead-bg"}`}>{tag}</span>
        <span>
          적용 가격 <b className="font-semibold text-erp-ink">{schedule?.generalPriceListName ?? "표준가격"}</b>
        </span>
        <span className="h-[11px] w-px shrink-0 bg-[#d9d9d9]" aria-hidden="true" />
        <span className="min-w-0 truncate">프로모션 {schedule?.promotionPriceListName ? <b className="font-semibold text-erp-ink">{schedule.promotionPriceListName}</b> : "없음"}</span>
      </p>
    </>
  );
}
