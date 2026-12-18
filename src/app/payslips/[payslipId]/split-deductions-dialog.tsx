"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, ConfirmDialog, DataTable, Field, Tag, TextField, useAction, useToast, type Column } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import {
  formatAmount,
  isSplitPreviewCurrent,
  isSplitStale,
  parseAmount,
  SPLIT_STALE_TEXT,
  splitConfirmDisabled,
  splitLabel,
  splitPreviewKey,
  splitTotalsOf,
  type PayslipDeductionSplit,
  type PayslipDetail,
  type SplitPayslipDeductionsResponse,
} from "@/lib/payslips";
import { splitPayslipDeductions, type EditFailure } from "./actions";

type Sheet = SplitPayslipDeductionsResponse["sheets"][number];

/**
 * 상세를 다시 받는 동안 창 상태를 맡겨 둔다(WHALEERP-829). page 가 updatedAt 을 key 로 줘, 이 장이 그사이 바뀌었으면 상세 화면이 새로
 * 서면서 창 · 넣은 합계 · 실패 문장이 사라졌다. 새로 선 상세 화면은 맡긴 것이 있으면 창을 열고(`hasKeptSplit`), 창은 그것으로 시작한다.
 * 다시 받기가 끝나면(전환이 끝남) 비우고, 창이 사라질 때(다른 화면으로 감 · 다시 받은 상세가 나눈 장이 아님 · 오류 화면)도 비운다 — 맡긴 것이
 * 남아 나중에 그 명세서를 다시 열 때 창이 저절로 열리지 않게. key 가 바뀌어 새로 설 때는 새 창이 그리면서 먼저 읽고, 옛 창의 정리는 그 뒤에 돈다
 */
type Kept = {
  payslipId: number;
  texts: Map<number, string>;
  failure: EditFailure | null;
  /** 같은 달 장이 그사이 바뀌어 넣지 못했다 */
  stale: boolean;
  /** [다시 불러오기]를 눌렀다 — 다시 받기가 끝나면 같은 합계로 미리 보기를 다시 한다 */
  reloading: boolean;
};
let kept: Kept | null = null;
/**
 * 이 장의 창 상태를 맡겨 둔 채 상세를 다시 받는 중인가 — 다시 받은 상세가 나눌 수 없는 장이면(나눌 항목 없음 · 확정 장 있음, 버튼이 막히는 때)
 * 실패 문장을 보여야 할 때만 창을 다시 연다. 다시 불러오기 뒤 자동 미리 보기는 하지 않고 화면의 안내를 따르게
 */
export const hasKeptSplit = (payslipId: number, canSplit: boolean) =>
  kept?.payslipId === payslipId && (canSplit || kept.failure !== null);
/** 맡겨 둔 이 장의 창 상태 — 읽기만 한다(비우기는 effect 에서) */
const peekKept = (payslipId: number) => (kept?.payslipId === payslipId ? kept : null);
const keep = (k: Kept) => {
  kept = k;
};
/** 맡긴 것을 비운다 — payslipId 를 주면 그 장의 것일 때만 */
const forgetKept = (payslipId?: number) => {
  if (payslipId === undefined || kept?.payslipId === payslipId) kept = null;
};

// [합계로 나눠 넣기] 창(WHALEERP-821, PAY-25). 나눌 항목(상세 deductionSplit.items)마다 그달 합계를 넣고 [미리 보기]로 api 가 나눈 결과
// (POST /payslips/:id/split-deductions dryRun)를 받아 장마다 과세 지급액 · 몫 · 지금 값 · 끝전을 보인다. [넣기]는 같은 본문을 dryRun 없이 보내 같은 달
// 모든 장의 공제 칸을 한 번에 채운다. 나누기 셈은 화면이 하지 않는다. 비운 항목은 보내지 않는다(그 항목 칸은 그대로).
// 이 장에 저장하지 않은 바뀜이 있으면 막는다 — 넣기는 장마다 updatedAt 을 보므로 저장 전 입력이 덮이거나 충돌한다.
export function SplitDeductionsDialog({
  open,
  payslip,
  deductionSplit,
  dirty,
  employmentTypeLabels,
  onClose,
}: {
  open: boolean;
  payslip: Pick<PayslipDetail, "payslipId" | "siblings">;
  /** 상세 deductionSplit — 나눈 장에서만 창을 연다 */
  deductionSplit: PayslipDeductionSplit;
  /** 이 장에 저장하지 않은 바뀜이 있다 */
  dirty: boolean;
  employmentTypeLabels: EnumValue[];
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const split = useAction(splitPayslipDeductions, { overlay: false });
  const { items } = deductionSplit;
  // 맡겨 둔 창 상태가 있으면 그것으로 시작한다(비우기는 아래 effect)
  // 창이 열린 채로 시작할 때만 맡긴 것을 이어받는다 — 닫힌 채 선 창이 보이지 않게 미리 보기를 보내지 않게
  const [initial] = useState(() => (open ? peekKept(payslip.payslipId) : null));
  const [texts, setTexts] = useState<Map<number, string>>(() => initial?.texts ?? new Map());
  const [preview, setPreview] = useState<{ key: string; result: SplitPayslipDeductionsResponse } | null>(null);
  const [failure, setFailure] = useState<EditFailure | null>(initial?.failure ?? null);
  // 같은 달 장이 그사이 바뀌어 넣지 못했다(409 PAYSLIP_STALE · SPLIT_SHEETS_MISMATCH). [다시 불러오기]를 누르면 reloading
  const [stale, setStale] = useState(initial?.stale ?? false);
  const [reloading, setReloading] = useState(initial?.reloading ?? false);
  const [busy, startBusy] = useTransition();
  // 상세를 다시 받는 중 — router.refresh 를 전환으로 감싸 끝난 때를 안다
  const [refreshing, startRefresh] = useTransition();
  const refresh = () => startRefresh(() => router.refresh());
  // [다시 불러오기] 뒤 미리 보기를 이미 다시 했는가
  const autoPreviewed = useRef(false);
  // 창이 떠 있는가 — 창이 사라진 뒤 늦게 온 실패 응답이 상태를 다시 맡기지 않게
  const alive = useRef(true);
  // 막는 때 — 다시 받는 동안 넣은 합계를 바꾸면 새로 선 화면이 맡긴(옛) 합계로 되돌아가므로 입력도 막는다
  const waiting = busy || reloading || refreshing;

  // 넣은 항목만, 받은 항목 순서대로 — 잘못 친 칸은 이름으로 막는다
  const { totals, invalid } = splitTotalsOf(items, texts);
  // 지금 상세의 같은 달 장(updatedAt 포함) — 미리 보기 열쇠에도 넣어, 그 뒤 다른 장이 저장되면 다시 미리 보게 한다
  const sheets = payslip.siblings.map((s) => ({ payslipId: s.payslipId, updatedAt: s.updatedAt }));
  const previewShown = preview !== null && isSplitPreviewCurrent(preview.key, totals, sheets) ? preview.result : null;
  // 입력이 바뀌면 앞 실패 문장을 지운다 — 409 안내는 남긴다(새 값은 [다시 불러오기]로만 받으므로)
  const setText = (id: number, text: string) => {
    setTexts((m) => new Map(m).set(id, text));
    setFailure(null);
  };

  const close = () => {
    if (busy) return;
    // 409 안내만 보고 닫으면 상세를 한 번 다시 받는다 — 바뀐 값으로 화면을 맞춰, 이어서 저장할 때 같은 409 가 나지 않게(다시 받는 중이면 그대로)
    const outdated = stale && !reloading;
    setTexts(new Map());
    setPreview(null);
    setFailure(null);
    setStale(false);
    setReloading(false);
    forgetKept();
    onClose();
    if (outdated) router.refresh();
  };

  const call = (dryRun: boolean) =>
    startBusy(async () => {
      setFailure(null);
      setStale(false);
      setReloading(false);
      // 다시 받은 상세에서 나눌 항목이 빠졌거나(그사이 3.3% 를 켬 등) 막힐 입력이면 미리 보기를 보내지 않는다 — 버튼과 같은 조건, 칸을 다시 보게
      if (dryRun && (dirty || totals.length === 0 || invalid.length > 0)) return;
      let result: Awaited<ReturnType<typeof splitPayslipDeductions>>;
      try {
        result = await split(payslip.payslipId, { dryRun, sheets, totals });
      } catch (error) {
        unstable_rethrow(error); // redirect 같은 Next 제어 흐름은 그대로 넘긴다
        console.error("급여명세서 action 호출이 끊겼습니다", error);
        result = { ok: false, unknown: true, message: "결과를 확인하지 못했습니다. 화면을 새로고침해 확인해 주세요." };
      }
      if (!result.ok) {
        setPreview(null);
        // 같은 달 장이 그사이 바뀌었으면 창을 닫지 않고 넣은 합계를 둔 채 [다시 불러오기]를 보인다 — 관리자가 바뀐 줄 알고 새 값으로 다시 미리 보게(WHALEERP-829)
        if (isSplitStale(result.code)) {
          setStale(true);
          return;
        }
        // 그 밖의 실패(확정 장 생김 등)는 문장을 보이고 상세를 다시 받는다. 상세 화면이 새로 서도 창 · 문장이 남게 맡겨 둔다
        setFailure(result);
        if (!alive.current) return; // 그사이 창이 사라졌으면(뒤로 가기 등) 맡기지도 다시 받지도 않는다
        keep({ payslipId: payslip.payslipId, texts, failure: result, stale: false, reloading: false });
        refresh();
        return;
      }
      if (dryRun) return setPreview({ key: splitPreviewKey(totals, sheets), result: result.result });
      close();
      toast("같은 달 명세서에 공제를 나눠 넣었습니다.");
      router.refresh();
    });

  // [다시 불러오기] — 상세를 다시 받고, 받기가 끝나면(아래 effect) 같은 합계로 미리 보기를 다시 한다. [넣기]는 관리자가 다시 누른다
  const reloadDetail = () => {
    autoPreviewed.current = false;
    setReloading(true);
    keep({ payslipId: payslip.payslipId, texts, failure: null, stale: true, reloading: true });
    refresh();
  };
  // 다시 받기가 끝났으면 맡긴 창 상태를 비운다 — 새로 선 화면이면 위에서 이미 읽었다
  useEffect(() => {
    if (!refreshing) forgetKept();
  }, [refreshing]);
  // 창이 사라지면 맡긴 것도 비운다
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      forgetKept(payslip.payslipId);
    };
  }, [payslip.payslipId]);
  // 다시 받기가 끝나면 미리 보기를 한 번 다시 한다 — 개발 모드의 effect 두 번 실행에도 한 번만
  useEffect(() => {
    if (!reloading || refreshing || busy || autoPreviewed.current) return;
    autoPreviewed.current = true;
    call(true);
  });

  const label = (s: Pick<Sheet, "periodStartDate" | "periodEndDate" | "employmentType">) =>
    splitLabel(s.periodStartDate, s.periodEndDate, labelOf(employmentTypeLabels, s.employmentType));
  const previewColumns: Column<Sheet>[] = previewShown
    ? [
        { header: "명세서", align: "left", cell: (s) => (s.payslipId === payslip.payslipId ? <span className="font-semibold">{label(s)}</span> : label(s)) },
        { header: "과세 지급액", width: "w-[110px]", align: "right", cell: (s) => formatAmount(s.taxableGrossAmount) },
        ...previewShown.allocations.map(
          (a): Column<Sheet> => ({
            header: a.itemName,
            width: "w-[120px]",
            align: "right",
            divider: true,
            cell: (s) => {
              const share = a.shares.find((x) => x.payslipId === s.payslipId);
              // 그 공제 줄이 없는 장(참여하지 않는 장)은 나누지 않는다
              if (!share) return <span className="text-erp-muted">-</span>;
              return (
                <span className="flex flex-col items-end gap-[2px]">
                  <span className="inline-flex items-center gap-[4px] font-semibold tabular-nums">
                    {share.isRemainder && <Tag>끝전</Tag>}
                    {formatAmount(share.amount)}
                  </span>
                  <span className="text-[12px] text-erp-label tabular-nums">지금 {share.previousAmount === null ? "미입력" : formatAmount(share.previousAmount)}</span>
                </span>
              );
            },
          }),
        ),
      ]
    : [];

  return (
    <ConfirmDialog
      open={open}
      title="합계로 나눠 넣기"
      confirmLabel="넣기"
      wide="large"
      busy={busy}
      confirmDisabled={splitConfirmDisabled({ dirty, invalid, previewCurrent: previewShown !== null })}
      onConfirm={() => call(false)}
      onCancel={close}
    >
      <div className="flex flex-col gap-[12px]">
        <p>그달 합계를 넣으면 같은 달 명세서 가운데 그 공제가 있는 장끼리 과세 지급액 비율로 나눠 각 장의 공제 칸을 채웁니다. 칸에 값이 있으면 덮어씁니다.</p>
        {dirty && (
          <p role="alert" className="font-semibold text-erp-off">
            저장하지 않은 바뀐 내용이 있습니다. 임시저장한 뒤 나눠 넣어 주세요.
          </p>
        )}
        <div className="grid grid-cols-3 gap-x-[16px] gap-y-[12px]">
          {items.map((i) => (
            <Field key={i.payslipItemMasterId} label={`${i.itemName} 합계`}>
              <TextField
                value={texts.get(i.payslipItemMasterId) ?? ""}
                inputMode="numeric"
                placeholder="그달 합계"
                disabled={waiting || dirty}
                aria-invalid={Number.isNaN(parseAmount(texts.get(i.payslipItemMasterId) ?? "")) || undefined}
                // 금액 칸과 같이 숫자 · 쉼표만 받고 다 친 뒤 쉼표를 넣는다
                onChange={(e) => {
                  const text = e.target.value.replace(/[\s원₩]/g, "");
                  if (/^[\d,]*$/.test(text)) setText(i.payslipItemMasterId, text);
                }}
                onBlur={(e) => {
                  const amount = parseAmount(e.target.value);
                  if (amount !== null && !Number.isNaN(amount)) setTexts((m) => new Map(m).set(i.payslipItemMasterId, formatAmount(amount)));
                }}
              />
            </Field>
          ))}
        </div>
        <div className="flex items-center gap-[8px]">
          <Button variant="outline" disabled={waiting || stale || dirty || totals.length === 0 || invalid.length > 0} onClick={() => call(true)}>
            미리 보기
          </Button>
          <span className="text-[13px] text-erp-label">
            {invalid.length > 0
              ? `숫자만 넣어 주세요: ${invalid.join(", ")}`
              : previewShown
                ? `합계 기준 과세 지급액 ${formatAmount(previewShown.taxableGrossTotal)}원`
                : "합계를 넣고 [미리 보기]로 나눈 결과를 확인한 뒤 [넣기]를 눌러 주세요."}
          </span>
        </div>
        {previewShown && (
          <div className="max-h-[320px] overflow-y-auto">
            <DataTable columns={previewColumns} rows={previewShown.sheets} rowKey={(s) => s.payslipId} minWidth="min-w-[520px]" />
          </div>
        )}
        {stale && (
          <div role="alert" className="flex items-center gap-[12px]">
            <p className="flex-1 font-semibold text-erp-off">{reloading ? "새 값을 불러오는 중입니다." : SPLIT_STALE_TEXT}</p>
            <Button variant="outline" disabled={waiting} onClick={reloadDetail}>
              다시 불러오기
            </Button>
          </div>
        )}
        {failure && (
          <p role="alert" className="font-semibold text-erp-off">
            {failure.message}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
