import type { ComponentProps, Key, ReactNode } from "react";
import { HelpTip } from "./help-tip";
import { ScrollHeadSync } from "./scroll-head-sync";

export type Column<T> = {
  header: string;
  /** 화면 낭독기용 열 이름 - 보이는 이름이 기호일 때(옵션 상품 「★」 → 즐겨찾기). 고정 머리 표(scroll · none)에서만 읽힌다 */
  srHeader?: string;
  /**
   * 열 이름 옆 i 도움말 문구 — 마우스를 올리면 뜬다(BP 공통코드 관리주체, 2026-10-27). 화면 낭독기는 고정 머리 표(scroll · none)에서는
   * 본문 표의 sr-only 열 이름에 붙여, 그 밖에는 i 버튼의 설명(aria-describedby)으로 읽는다.
   */
  help?: ReactNode;
  /** Tailwind 너비 클래스(w-[60px] 등). 없으면 남는 폭을 나눠 갖는다. 창 폭에 따라 바꿀 때는 `min-[N]:` 한 단계를 덧붙인다(홈 확인 필요 「항목」, 1260 작업) */
  width?: `w-[${number}px]` | `w-[${number}px] min-[${number}px]:w-[${number}px]`;
  /** 셀 정렬 — 기본 가운데. 금액 열은 right(자릿수가 맞게, 2026-11-19 사용자 지정 — 근로계약 소정근로시간 표 시급 · 소계). 열 이름은 늘 가운데다. 오른쪽 정렬은 오른쪽 여백을 18px 로 넓힌다 — 10px 은 표 선에 붙어 보였다 */
  align?: "left" | "center" | "right";
  /** 이 열 앞(왼쪽)에 세로줄 — 열이 많은 표에서 성격이 다른 묶음 사이에만 긋는다. 열마다 긋지 않는다(근로계약 소정근로시간 표, 2026-11-19 사용자 지정) */
  divider?: boolean;
  /**
   * 이 줄에서 이 칸이 오른쪽으로 몇 칸을 합치는가(colSpan). 합친 만큼 뒤 열의 칸은 그리지 않는다. 없거나 1 이면 합치지 않는다 —
   * 근로계약 소정근로시간 표의 합계 줄(소계 · 주휴수당 · 주급 · 월급여) 제목이 빈 칸들을 합쳐 가운데에 선다(2026-12-02 사용자 지정)
   */
  span?: (row: T) => number | undefined;
  cell: (row: T) => ReactNode;
};

/** 줄 상태. selected = 고른 줄, added = 저장 전 추가한 입력 줄, group = 트리의 1단계(묶음) 줄 — 셋 다 표 머리 바탕을 깐다(두 바탕 규칙).
 * group 은 플랫폼 메뉴 관리 트리가 권한별 메뉴설정 팝업과 같게 1단계를 가르려고 더했다(2026-10-26 사용자 지정).
 * current = 고른 줄을 더 또렷이 — group 줄이 있는 표(메뉴 트리)와 공통코드 그룹 목록이 쓴다(2026-10-27). group 줄이 있는 표에서는 바탕(#f8f9fb)만으로는 1단계 줄과 갈리지 않아 한 단계 어두운 erp-subtle 에 왼쪽 브랜드색 3px 선을
 * 더한다(그림자가 아니라 안쪽 선, 2026-10-26 사용자 지정 · 1팀 동의 2026-10-27). */
export type RowState = "selected" | "added" | "group" | "current" | "groupStrong" | "grandTotalStart" | "grandTotalMid" | "grandTotal";

/** 한 줄에서 그릴 칸 — 앞 칸이 합친(span) 만큼 뒤 열을 건너뛴다 */
function cellsOf<T>(columns: Column<T>[], row: T): { c: Column<T>; i: number; span: number }[] {
  const out: { c: Column<T>; i: number; span: number }[] = [];
  for (let i = 0; i < columns.length; ) {
    const span = Math.max(1, Math.min(columns[i].span?.(row) ?? 1, columns.length - i));
    out.push({ c: columns[i], i, span });
    i += span;
  }
  return out;
}

/** 묶음 사이 세로줄 — 표 줄과 같은 선 색 */
const DIVIDER = "border-l border-erp-thead-line";

const TOTAL_SIDES = "[&>td:first-child]:border-l [&>td:first-child]:border-l-[#c9d1de] [&>td:last-child]:border-r [&>td:last-child]:border-r-[#c9d1de]";

const ROW_STATE: Record<RowState, string> = {
  selected: "bg-erp-thead-bg",
  added: "bg-erp-thead-bg",
  group: "bg-erp-thead-bg",
  // 묶음 끝 합계 줄 — group 줄보다 한 단계 짙게(급여명세서 일자별 근무 내역의 주간 소계(주휴 포함), 2026-12-11 통합테스트 사용자 지정)
  groupStrong: "bg-erp-subtle",
  // 표 맨 아래 합계 묶음(급여명세서 일자별 근무 내역의 기본급 · 연장근로수당 · 주휴수당 · 급여 소계) — 항목 줄은 옅은 표 머리 바탕, 맨 아래 급여 소계만
  // 표 선 색 바탕으로 한 단계 짙게 해 결과 줄이 눈에 띄게 한다(전엔 묶음 전체가 같은 짙은 바탕이라 한 덩어리였다). 묶음 바깥에만
  // 진한 선(#c9d1de, 플랫폼 메뉴 트리 1단계 묶음 선과 같은 값)을 두른다. 같은 굵기면 칸 선이 줄 · 표 선보다 앞선다(border-collapse)(2026-12-11 통합테스트 사용자 지정)
  grandTotalStart: `bg-erp-thead-bg [&>td]:border-t [&>td]:border-t-[#c9d1de] ${TOTAL_SIDES}`,
  grandTotalMid: `bg-erp-thead-bg ${TOTAL_SIDES}`,
  // 맨 아래 합계 줄 — 위에도 진한 선(#c9d1de)을 그어 위 항목 줄들과 가른다(급여명세서 일자별 근무 내역 급여 소계, 2026-12-11 통합테스트 사용자 지정)
  grandTotal: `bg-erp-thead-line [&>td]:border-y [&>td]:border-y-[#c9d1de] ${TOTAL_SIDES}`,
  current: "bg-erp-subtle [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-erp-brand)]",
};

/**
 * 열 이름 줄 모양. default = Figma 머리(옅은 회청 바탕 · 500 회색 글자), plain = 흰 바탕 · 600 먹색 글자(묶음 머리 칸 바로 아래에 두는 표,
 * 데모 staff/detail.mjs whiteHead, 2026-10-02 재영), none = 열 이름 줄을 보이지 않고 줄만(데모 detail.mjs TO-DO noHead — 위 테두리를 표가 긋는다).
 * none 도 열 이름은 화면 읽기 도구용으로 남긴다(sr-only thead).
 * subtle = erp-subtle(#f0f1f3) 바탕 · 600 먹색 — 1단계 줄에 #f8f9fb 를 까는 트리 표에서 머리를 그보다 살짝 어둡게 가른다(권한별 메뉴설정 팝업과 같다,
 * DESIGN.md Tables 예외 · 1팀 동의 2026-10-27).
 */
export type TableHeadVariant = "default" | "plain" | "subtle" | "none";

const HEAD_ROW: Record<Exclude<TableHeadVariant, "none">, string> = { default: "bg-erp-thead-bg", plain: "bg-white", subtle: "bg-erp-subtle" };
const HEAD_CELL: Record<Exclude<TableHeadVariant, "none">, string> = {
  default: "font-medium text-erp-thead-text",
  plain: "font-semibold text-erp-ink",
  subtle: "font-semibold text-erp-ink",
};

// Figma TABLE. 열 정의(columns)와 행(rows)을 받아 목록을 그린다.
// rowState 로 줄 바탕을, rowProps 로 줄 속성(끌기 이벤트 · aria 등)을 준다. 줄 모양(className · style)은 받지 않는다.
// headVariant 로 열 이름 줄 모양을 고른다(기본 default).
// scroll 을 켜면 열 이름 줄을 고정하고 그 아래 줄만 스크롤한다 — 상자(data-table-scroll)는 부모가 정한 높이 안에 서고, 본문은 줄 높이만큼만
// 차지하다 넘치면 줄어 그 안에서 스크롤하며 스크롤바도 열 이름 줄 아래에서 시작한다(공통코드 관리, 2026-10-26 사용자 지정). 머리 · 본문을 두 표로
// 나누고, 본문에 세로 스크롤바가 생기면 그 폭만큼 머리 오른쪽을 비워 열을 맞춘다(ScrollHeadSync, 2026-11-18).
// 부모는 flex 세로 묶음이어야 한다. headVariant none 에는 쓰지 않는다(고정할 머리가 없다).
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  rowState,
  rowProps,
  empty = "데이터가 없습니다.",
  headVariant = "default",
  scroll = false,
  fillEmpty = false,
  minWidth,
  dense = false,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => Key;
  rowState?: (row: T) => RowState | undefined;
  rowProps?: (row: T) => Omit<ComponentProps<"tr">, "className" | "style" | "children">;
  empty?: ReactNode;
  headVariant?: TableHeadVariant;
  scroll?: boolean;
  /**
   * 비었을 때 열 이름 줄은 그대로 두고, 그 아래 빈 안내 칸이 감싸는 flex 세로 영역의 남는 높이를 채워 문구를 가운데에 둔다(점포 목록 표 보기, 2026-11-04 사용자 지정).
   * 감싸는 쪽이 flex 세로여야 한다. 고정 머리 표(scroll)와 함께 써도 된다(공통코드 관리, 2026-11-05)
   */
  fillEmpty?: boolean;
  /**
   * 표 최소 폭(예 `min-w-[1135px]` — 열 폭 합). 창이 좁으면 scroll 과 함께 표 상자 안에서 가로로 민다(직원 목록, 2026-11-18 사용자 지정 · 1260 작업).
   * 다른 클래스가 들어오지 않게 모양을 막는다(공통 컴포넌트에 className 을 넘기지 않는다 — 리뷰 반영)
   */
  minWidth?: `min-w-[${number}px]`;
  /** 줄이 많은 표(급여명세서 일자별 근무 내역 — 한 달 30줄 넘게)는 열 이름 줄 · 본문 줄을 36px 로 줄인다(2026-12-11 통합테스트 사용자 지정) */
  dense?: boolean;
}) {
  // 고정 머리 표(scroll)는 좌우 선 · 머리 위아래 선을 표가 아니라 머리 · 본문 상자(ScrollHeadSync)가 긋는다 — 세로 스크롤바가 선 안쪽에
  // 들어가 표 오른쪽 선이 카드 안쪽 여백에 닿는다. 표가 그으면 스크롤바 자리만큼 오른쪽 선이 안으로 들어와 좌우 여백이 달랐다(2026-11-18 사용자 지정)
  const framed = scroll && headVariant !== "none" && !(fillEmpty && rows.length === 0);
  // sides=false — 좌우 선을 바깥 상자가 긋는 경우(framed · fillEmpty 틀)
  const tableClass = (sides: boolean) =>
    `w-full table-fixed border-collapse ${sides ? "border-x border-erp-thead-line" : ""} text-[14px] ${headVariant === "none" ? "border-t" : ""} ${minWidth ?? ""}`;
  const table = tableClass(!framed);
  const cols = (
    <colgroup>
      {columns.map((c, i) => (
        <col key={i} className={c.width} />
      ))}
    </colgroup>
  );
  const head =
    headVariant === "none" ? (
      <thead className="sr-only">
        <tr>
          {columns.map((c, i) => (
            <th key={i} scope="col">
              {srLabel(c)}
            </th>
          ))}
        </tr>
      </thead>
    ) : (
      <thead>
        <tr className={`${dense ? "h-[36px]" : "h-[42px]"} ${framed ? "" : "border-y border-erp-thead-line"} ${HEAD_ROW[headVariant]}`}>
          {/* 열 이름은 늘 가운데 — 팝업(dialog)처럼 글자 정렬을 물려주는 곳에서는 브라우저 기본 가운데가 풀려 왼쪽으로 붙었다(변경이력 팝업, 2026-11-09 사용자 지정) */}
          {columns.map((c, i) => (
            <th key={i} scope="col" className={`px-[10px] text-center ${HEAD_CELL[headVariant]}${c.divider ? " " + DIVIDER : ""}`}>
              {headLabel(c, !scroll)}
            </th>
          ))}
        </tr>
      </thead>
    );
  const body = (
    <tbody className="text-erp-ink">
      {rows.length === 0 ? (
        <tr className="h-[92px] border-b border-erp-thead-line">
          <td colSpan={columns.length} className="text-center text-erp-muted">
            {empty}
          </td>
        </tr>
      ) : (
        rows.map((row) => {
          const state = rowState?.(row);
          return (
            <tr
              key={rowKey(row)}
              {...rowProps?.(row)}
              className={`${dense ? "h-[36px]" : "h-[46px]"} border-b border-erp-thead-line ${state ? ROW_STATE[state] : ""}`}
            >
              {cellsOf(columns, row).map(({ c, i, span }) => (
                <td key={i} colSpan={span > 1 ? span : undefined} className={`truncate ${c.align === "right" ? "pr-[18px] pl-[10px] text-right" : `px-[10px] ${c.align === "left" ? "text-left" : "text-center"}`}${c.divider ? " " + DIVIDER : ""}`}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          );
        })
      )}
    </tbody>
  );

  // 화면 읽기 도구는 본문 표 하나만 읽는다 — 보이는 머리 표(글자뿐)는 숨기고, 본문 표에 같은 열 이름을 sr-only 로 둬 칸과 열 이름이 이어진다.
  // 최소 높이는 머리 42 + 줄 둘(46 × 2) — 패널이 낮아 모자라면 표가 0 으로 줄어 머리가 아래 형제와 겹치는 대신 바깥 카드가 스크롤한다.
  // 고정 머리 표도 fillEmpty 로 비었으면 아래 빈 칸 모양으로 그린다 — 스크롤할 줄이 없다(공통코드 관리, 2026-11-05 사용자 지정)
  const emptyFill = fillEmpty && rows.length === 0;
  if (scroll && headVariant !== "none" && !emptyFill)
    return (
      <div data-table-scroll className="flex min-h-[134px] flex-1 flex-col">
        {/* 본문을 가로로 밀면 머리도 따라간다(ScrollHeadSync) */}
        <ScrollHeadSync
          headClass={HEAD_ROW[headVariant]}
          // fillEmpty 목록은 줄이 있어도 표 틀이 남는 높이를 채운다 — 비었을 때와 같은 자리까지(2026-11-19 사용자 지정)
          fill={fillEmpty}
          head={
            <table className={table}>
              {cols}
              {head}
            </table>
          }
          body={
            <table className={table}>
              {cols}
              <thead className="sr-only">
                <tr>
                  {columns.map((c, i) => (
                    <th key={i} scope="col">
                      {srLabel(c)}
                    </th>
                  ))}
                </tr>
              </thead>
              {body}
            </table>
          }
        />
      </div>
    );
  if (emptyFill)
    return (
      // 남는 높이가 모자라도 머리(42) + 빈 칸(92)은 지킨다 — min-h-0 이면 상자가 0 까지 줄어 아래 쪽 이동과 겹쳤다(리뷰 반영).
      // scroll 표면 data-table-scroll 을 그대로 달아 감싸는 패널(CodePanel)이 이 상자를 줄이지 않는 대상(shrink-0)에서 뺀다
      // scroll 표는 열 합이 상자보다 넓으면 이 상자 안에서 가로로 민다 — 안 그러면 감싸는 패널이 통째로 밀려 위 「총 N 건」 줄까지 움직였다(리뷰 반영, 2026-11-16)
      <div data-table-scroll={scroll || undefined} className={`flex min-h-[134px] flex-1 flex-col ${scroll ? "min-w-0 overflow-x-auto" : ""}`}>
        <div className="flex min-w-fit flex-1 flex-col">
          <table className={table}>
            {cols}
            {head}
          </table>
          <p className="flex min-h-[92px] flex-1 items-center justify-center border-x border-b border-erp-thead-line text-[14px] text-erp-muted">{empty}</p>
        </div>
      </div>
    );
  // fillEmpty 목록은 줄이 있어도 표 틀(좌우 · 아래 선)이 남는 높이를 채운다 — 비었을 때와 같은 자리까지 서고 줄은 위에서부터 채운다(2026-11-19 사용자 지정)
  if (fillEmpty)
    return (
      // 최소 높이는 두지 않는다 — min-h 를 주면 flex 항목이 내용보다 작게 줄어 줄이 많을 때 표가 틀 밖으로 넘쳐 쪽 이동과 겹쳤다(리뷰 반영).
      // 줄이 있으면 이미 머리 42 + 줄 46 이상이다
      <div className="flex flex-1 flex-col rounded-b-[2px] border-x border-b border-erp-thead-line">
        {/* -mb-px — 줄이 상자를 다 채우면 마지막 줄 밑선과 상자 밑선이 겹쳐 2px 가 되지 않게(리뷰 반영) */}
        <table className={`-mb-px ${tableClass(false)}`}>
          {cols}
          {head}
          {body}
        </table>
      </div>
    );
  return (
    <table className={table}>
      {cols}
      {head}
      {body}
    </table>
  );
}

/**
 * 보이는 열 이름 — 도움말이 있으면 옆에 i. 고정 머리 표(scroll)의 머리 상자가 overflow 를 숨기고 표 칸도 넘치면 잘려 늘 최상위 레이어에 띄운다(floating).
 * 고정 머리 표의 머리는 화면 낭독기에서 숨긴 표라 탭 순서에서도 빼고, 문구는 본문 표의 sr-only 열 이름(srLabel)으로 읽힌다.
 */
function headLabel<T>(c: Column<T>, readable: boolean): ReactNode {
  if (!c.help) return c.header;
  return (
    <span className="inline-flex items-center gap-[4px]">
      {c.header}
      <HelpTip text={c.help} label={`${c.header} 도움말`} floating focusable={readable} />
    </span>
  );
}

/** 화면 낭독기용 열 이름 — 도움말이 있으면 뒤에 붙여 읽힌다. */
const srLabel = <T,>(c: Column<T>): ReactNode =>
  c.help ? (
    <>
      {c.header} ({c.help})
    </>
  ) : (
    (c.srHeader ?? c.header)
  );
