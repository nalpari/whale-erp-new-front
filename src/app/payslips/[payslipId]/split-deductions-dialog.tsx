"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ConfirmDialog, DataTable, Field, Tag, TextField, useAction, useToast, type Column } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import {
  formatAmount,
  isSplitPreviewCurrent,
  parseAmount,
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
  const [texts, setTexts] = useState<Map<number, string>>(() => new Map());
  const [preview, setPreview] = useState<{ key: string; result: SplitPayslipDeductionsResponse } | null>(null);
  const [failure, setFailure] = useState<EditFailure | null>(null);
  const [busy, startBusy] = useTransition();

  // 넣은 항목만, 받은 항목 순서대로 — 잘못 친 칸은 이름으로 막는다
  const { totals, invalid } = splitTotalsOf(items, texts);
  // 지금 상세의 같은 달 장(updatedAt 포함) — 미리 보기 열쇠에도 넣어, 그 뒤 다른 장이 저장되면 다시 미리 보게 한다
  const sheets = payslip.siblings.map((s) => ({ payslipId: s.payslipId, updatedAt: s.updatedAt }));
  const previewShown = preview !== null && isSplitPreviewCurrent(preview.key, totals, sheets) ? preview.result : null;
  // 입력이 바뀌면 앞 실패 문장을 지운다
  const setText = (id: number, text: string) => {
    setTexts((m) => new Map(m).set(id, text));
    setFailure(null);
  };

  const close = () => {
    if (busy) return;
    setTexts(new Map());
    setPreview(null);
    setFailure(null);
    onClose();
  };

  const call = (dryRun: boolean) =>
    startBusy(async () => {
      setFailure(null);
      let result: Awaited<ReturnType<typeof splitPayslipDeductions>>;
      try {
        result = await split(payslip.payslipId, { dryRun, sheets, totals });
      } catch (error) {
        unstable_rethrow(error); // redirect 같은 Next 제어 흐름은 그대로 넘긴다
        console.error("급여명세서 action 호출이 끊겼습니다", error);
        result = { ok: false, unknown: true, message: "결과를 확인하지 못했습니다. 화면을 새로고침해 확인해 주세요." };
      }
      if (!result.ok) {
        setFailure(result);
        // 미리 보기 · 넣기가 실패하면(확정 장 생김 · 목록 바뀜 · 동시 저장 등) 미리 보기를 지우고 상세를 다시 받는다 — 새 updatedAt · 장 목록으로 다시 미리 보게
        setPreview(null);
        router.refresh();
        return;
      }
      if (dryRun) return setPreview({ key: splitPreviewKey(totals, sheets), result: result.result });
      close();
      toast("같은 달 명세서에 공제를 나눠 넣었습니다.");
      router.refresh();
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
                disabled={busy || dirty}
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
          <Button variant="outline" disabled={busy || dirty || totals.length === 0 || invalid.length > 0} onClick={() => call(true)}>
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
        {failure && (
          <p role="alert" className="font-semibold text-erp-off">
            {failure.message}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
