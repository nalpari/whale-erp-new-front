"use client";

import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useCurrentBp } from "@/components/site/session-gate";
import { Button, ConfirmDialog, DataTable, Field, FormRow, SearchField, Select, useAction, useToast, type Column } from "@/components/common";
import { bpPath } from "@/lib/bp-path";
import { labelOf, type EnumValue } from "@/lib/enums";
import { monthLabel, segmentsText, type PayslipCandidate } from "@/lib/payslips";
import { storeOptionLabel } from "@/lib/store-scope";
import { CellView } from "../staff-members/staff-table";
import { bulkCreatePayslips, createPayslip, getPayslipCandidatesAction, type DraftFailure } from "./actions";
import { bulkSummary, canDraft, candidateStores, attendanceCell, contractCell, draftSheetCount, filterCandidates, payslipCell } from "./payslip-draft";
import { retirementCell } from "./payslip-row";
import { StoreNameWithType } from "@/components/site/store-type-tag";

// 「급여명세서 작성」 버튼과 그 팝업(데모 staff-sections.mjs pickId, 720px). 미리 고른 직원은 없다 — 점포 · 이름으로 좁혀 한 명을
// 고르고 「작성」하면 초안을 만들어 그 검토 화면으로 간다(WHALEERP-226). 근로계약이 없거나 이 달 명세서가 있는 직원은 고를 수 없다.
// 「일괄 작성」은 확인창을 거쳐 만들고 결과 한 줄을 띄운 뒤 목록을 다시 받는다. 확인창(ConfirmDialog)과 같은 네이티브
// <dialog> 다. 확인창은 이 <dialog> 밖에 둔다 — 안에 두면 확인창의 Esc(cancel)가 React 트리를 따라 이 팝업까지 닫는다.
// 작성 대상은 열 때마다 새로 받고(GET /payslips/candidates), 닫으면 고른 직원 · 좁히기 · 오류를 지운다.
export function PayslipDraftButton({ month, employmentTypeLabels }: { month: string; employmentTypeLabels: EnumValue[] }) {
  const router = useRouter();
  // 이미 있는 명세서 링크는 탭 BP 주소로(WHALEERP-637)
  const bp = useCurrentBp().bpCodeId;
  const toast = useToast();
  const getCandidates = useAction(getPayslipCandidatesAction, { overlay: false });
  const createOne = useAction(createPayslip, { overlay: false });
  const createBulk = useAction(bulkCreatePayslips, { overlay: false });
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PayslipCandidate[] | null>(null);
  // 퇴직 · 퇴직 예정 판정의 오늘(한국) — 작성 대상을 받을 때 정한다
  const [today, setToday] = useState("");
  const [storeId, setStoreId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [failure, setFailure] = useState<DraftFailure | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [loading, startLoading] = useTransition();
  const [busy, startBusy] = useTransition();
  // 닫았다 다시 열면 늦게 온 앞 요청이 새 목록을 덮지 않게 마지막 요청 번호만 받는다
  const requestNumber = useRef(0);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const show = () => {
    setOpen(true);
    const mine = ++requestNumber.current;
    startLoading(async () => {
      let result: Awaited<ReturnType<typeof getPayslipCandidatesAction>>;
      try {
        result = await getCandidates(month);
      } catch (error) {
        unstable_rethrow(error); // redirect 같은 Next 제어 흐름은 그대로 넘긴다
        console.error("급여명세서 action 호출이 끊겼습니다", error);
        // 호출 자체가 끊겼다 — 조회라 결과 모름은 없고, 목록 전체를 오류 화면으로 덮지 않는다
        result = { ok: false, message: "작성 대상을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." };
      }
      if (mine !== requestNumber.current) return;
      if (!result.ok) return setFailure(result);
      setToday(result.today);
      setItems(result.data.items);
    });
  };
  const close = () => {
    if (busy) return;
    requestNumber.current++;
    setOpen(false);
    setItems(null);
    setStoreId(null);
    setName("");
    setPicked(null);
    setFailure(null);
  };

  const shown = filterCandidates(items ?? [], storeId, name);
  // 좁히기로 고른 줄이 사라지면 고른 것도 지운다(데모와 같다)
  const pickedShown = shown.some((c) => c.staffMemberId === picked) ? picked : null;
  const creatable = (items ?? []).filter(canDraft).length;
  // 일괄 작성 확인 문구의 건수는 장 수 — 고용 형태가 바뀐 직원은 구간마다 한 장(WHALEERP-821)
  const creatableSheets = (items ?? []).filter(canDraft).reduce((n, c) => n + draftSheetCount(c), 0);

  const create = () => {
    if (pickedShown === null) return;
    setFailure(null);
    startBusy(async () => {
      // 성공하면 토스트를 띄우고 검토 화면으로 간다(WHALEERP-688 — 일괄 작성처럼 결과를 알린다).
      // 결과를 모르면(호출 자체가 끊긴 경우도) 이미 만들었을 수 있어 목록을 다시 받는다.
      try {
        const result = await createOne(pickedShown, month);
        if (result.ok) {
          toast(result.sheets > 1 ? `급여명세서 ${result.sheets}장을 작성했습니다.` : "급여명세서를 작성했습니다.");
          return router.push(result.href);
        }
        setFailure(result);
        if (result.unknown) router.refresh();
      } catch (error) {
        unstable_rethrow(error); // redirect 같은 Next 제어 흐름은 그대로 넘긴다
        console.error("급여명세서 action 호출이 끊겼습니다", error);
        setFailure({ ok: false, unknown: true, message: "작성 결과를 확인하지 못했습니다. 목록을 새로 불러와 확인해 주세요." });
        router.refresh();
      }
    });
  };
  const createAll = () =>
    startBusy(async () => {
      let result: Awaited<ReturnType<typeof bulkCreatePayslips>>;
      try {
        result = await createBulk(month);
      } catch (error) {
        unstable_rethrow(error); // redirect 같은 Next 제어 흐름은 그대로 넘긴다
        console.error("급여명세서 action 호출이 끊겼습니다", error);
        result = { ok: false, unknown: true, message: "일괄 작성 결과를 확인하지 못했습니다. 목록을 새로 불러와 확인해 주세요." };
      }
      setConfirming(false);
      if (!result.ok) {
        setFailure(result);
        if (result.unknown) router.refresh();
        return;
      }
      toast(bulkSummary(result.result));
      close();
      router.refresh();
    });

  const columns: Column<PayslipCandidate>[] = [
    {
      header: "선택",
      width: "w-[52px]",
      cell: (c) => (
        <input
          type="radio"
          name={`${titleId}-staff`}
          aria-label={`${c.staffName} 선택`}
          disabled={!canDraft(c) || busy}
          checked={pickedShown === c.staffMemberId}
          onChange={() => setPicked(c.staffMemberId)}
          className="size-[18px] align-middle accent-erp-brand disabled:opacity-30"
        />
      ),
    },
    {
      header: "직원",
      // 직원 · 점포에도 기준 폭을 두고 표에 최소폭을 걸어, 좁은 창(휴대폰 브라우저 등)에서 이 두 열이 0 으로 줄어 「직원」이 세로로 꺾이고
      // 이름이 사라지지 않게 한다 — 모자라면 표 상자 안에서 가로로 민다(2026-11-19 사용자 지정)
      width: "w-[94px]",
      // 퇴직일이 있으면 이름 아래 줄에 짧은 「퇴직 M/D」 · 「예정 M/D」(WHALEERP-764 — 퇴직한 달 마지막 급여인지 가른다). 이름 옆에 두면
      // 그 줄만 이름이 밀려(출퇴근 누락, 2026-11-23) 아래 줄로, 폭은 데모 그대로 두고 글자를 줄였다(2026-11-24 사용자 지정).
      // 화면 낭독기에는 짧은 글자 대신 전체 표기(「퇴직 예정 2026-11-30」)를 읽힌다. 웹 글꼴을 받기 전 대체 글꼴로 그려져 꼬리표가
      // 조금 넓어져도 잘리지 않게 칸 좌우 여백(10px) 중 8px 를 꼬리표 줄에 내준다 — 칸은 넘침을 여백 바깥에서 자른다
      cell: (c) => {
        const retirement = retirementCell(c.retiredDate, today, { short: true });
        return retirement ? (
          <span className="-mx-[8px] flex flex-col items-center gap-[2px]">
            {/* 칸의 말줄임은 세로 정렬 안의 글자에 먹지 않아 이름을 따로 줄인다 */}
            <span className="max-w-full truncate">{c.staffName}</span>
            <span aria-hidden="true">
              <CellView cell={retirement} />
            </span>
            <span className="sr-only">{retirementCell(c.retiredDate, today)?.text}</span>
          </span>
        ) : (
          c.staffName
        );
      },
    },
    // 점포 이름 앞에 본사 · 직영 · 가맹 꼬리표, 왼쪽 정렬 — 직원 · 근로계약 목록과 같다(2026-11-19 사용자 지정)
    { header: "점포", width: "w-[170px]", align: "left", cell: (c) => <StoreNameWithType storeId={c.storeId} name={c.storeName} isHq={c.storeIsHq} /> },
    {
      header: "계약 유형",
      width: "w-[86px]",
      // 고용 형태가 바뀐 달은 만들 장을 보인다 — 「파트타이머 12/1 ~ 12/6 · 정직원 12/7 ~ 12/31, 2장」(WHALEERP-821). 칸이 좁아 작은 글자로 줄을 바꾼다.
      // 이미 작성했거나 계약이 없는 줄은 지금처럼 계약 유형만
      cell: (c) => {
        const segments = canDraft(c) ? segmentsText(c.segments ?? [], (t) => labelOf(employmentTypeLabels, t)) : null;
        return segments ? <span className="block text-[12px] leading-[1.4] break-keep">{segments}</span> : labelOf(employmentTypeLabels, c.employmentType);
      },
    },
    { header: "근로계약", width: "w-[86px]", cell: (c) => <CellView cell={contractCell(c)} /> },
    // 출퇴근 기록 여부는 근로계약 · 명세서처럼 따로 열로 — 이름 옆에 붙으면 그 줄만 이름이 밀렸다(2026-11-23 사용자 지정)
    { header: "출퇴근", width: "w-[96px]", cell: (c) => <CellView cell={attendanceCell(c)} /> },
    { header: "명세서", width: "w-[86px]", cell: (c) => <CellView cell={payslipCell(c)} /> },
  ];

  return (
    <>
      {/* 고른 달을 이름에 — 달을 바꾸면 버튼 이름도 바뀐다(2026-11-23 사용자 지정) */}
      <Button onClick={show}>{Number(month.slice(5))}월 급여명세서 작성</Button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        // #ebebeb 팝업 테두리는 Figma 에 한 번만 나오는 색이라 토큰이 없다(DESIGN.md Popups).
        className="m-auto max-h-[calc(100dvh-48px)] w-[720px] max-w-[calc(100vw-32px)] overflow-y-auto rounded-[2px] border border-[#ebebeb] bg-white p-[23px] text-erp-ink shadow-[0_2px_6px_rgba(40,47,55,0.08)] backdrop:bg-erp-nav/40"
      >
        {/* 제목 · 달 · 안내를 한 묶음(6px)으로, 입력칸과는 18px 떼어 머리와 본문을 가른다(2026-11-04 사용자 지정 — 전엔 안내가 12px 간격으로 입력칸에 붙어
            본문 첫 줄처럼 보였다). 어느 달 명세서인지가 이 팝업의 핵심이라 달을 포인트 꼬리표(연파랑 바탕 · 파랑 600)로 보이고, 문구에서는 「이 달」을 뺐다(「이번 달」로 읽혔다) */}
        <div className="flex flex-col gap-[6px]">
          <h2 id={titleId} className="flex items-center gap-[10px] text-[18px] font-semibold">
            급여명세서 작성
            <span className="inline-flex h-[28px] items-center rounded-full bg-erp-point-bg px-[12px] text-[16px] font-semibold text-erp-point">{monthLabel(month)}</span>
          </h2>
          <p className="text-[13px] text-erp-label">근로계약이 체결된 직원 중 급여명세서를 작성하지 않은 직원을 선택해 주세요.</p>
        </div>
        <div className="mt-[18px] flex flex-col gap-[12px] text-[14px]" aria-busy={loading}>
          <FormRow>
            <Field label="점포" width="w-[220px]">
              <Select
                aria-label="점포"
                value={storeId ?? ""}
                onChange={(e) => setStoreId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">전체 점포</option>
                {candidateStores(items ?? []).map((s) => (
                  <option key={s.storeId} value={s.storeId}>
                    {storeOptionLabel(s)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="직원">
              <SearchField value={name} onValueChange={setName} placeholder="이름" aria-label="직원" maxLength={50} />
            </Field>
          </FormRow>
          {failure && (
            <p role="alert" className="rounded-[2px] border border-erp-off bg-erp-off-bg px-[16px] py-[12px] font-semibold text-erp-off">
              {failure.message}
              {failure.payslipId !== undefined && (
                <Link href={bpPath(bp, `/payslips/${failure.payslipId}`)} className="ml-[8px] font-normal text-erp-link hover:underline">
                  작성된 명세서 보기
                </Link>
              )}
            </p>
          )}
          <div className="max-h-[322px] overflow-y-auto">
            <DataTable
              columns={columns}
              minWidth="min-w-[670px]"
              rows={shown}
              rowKey={(c) => c.staffMemberId}
              rowState={(c) => (c.staffMemberId === pickedShown ? "selected" : undefined)}
              // 대상이 아예 없을 때(근로계약이 없거나 모두 작성함)와 점포 · 이름으로 좁혀 없을 때를 가른다(2026-11-04 사용자 지정)
              empty={
                items === null
                  ? loading
                    ? "불러오는 중입니다."
                    : "작성 대상을 불러오지 못했습니다."
                  : items.length === 0
                    ? "급여명세서를 작성할 직원이 없습니다."
                    : "조건에 맞는 직원이 없습니다."
              }
            />
          </div>
        </div>
        <div className="mt-[24px] flex items-center gap-[6px]">
          <Button variant="soft" disabled={busy || creatable === 0} onClick={() => setConfirming(true)}>
            일괄 작성
          </Button>
          <span className="flex-1" />
          <Button variant="off" disabled={busy} onClick={close}>
            취소
          </Button>
          <Button disabled={busy || pickedShown === null} onClick={create}>
            작성
          </Button>
        </div>
      </dialog>
      <ConfirmDialog
        open={confirming}
        title={`${monthLabel(month)} 급여명세서 ${creatableSheets}건을 작성하시겠습니까?`}
        confirmLabel="일괄 작성"
        busy={busy}
        onConfirm={createAll}
        onCancel={() => setConfirming(false)}
      >
        근로계약이 유효한 직원 중 이 달 급여명세서가 없는 직원의 명세서를 「작성 중」으로 만듭니다.
        <br />
        이미 작성한 직원과 근로계약이 없는 직원은 제외됩니다.
        {creatableSheets > creatable && (
          <>
            <br />
            달 중간에 고용 형태가 바뀐 직원은 고용 형태별로 명세서를 나눠 만듭니다.
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
