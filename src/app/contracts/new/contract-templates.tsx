"use client";

// 근로계약서 작성 템플릿(WHALEERP-816) — [템플릿 불러오기] · [템플릿 저장] 버튼과 그 팝업. 버튼은 작성 화면 위 · 아래 두 줄에 같이 서므로
// 버튼과 팝업을 따로 돌려준다(팝업은 한 번만 그린다).

import { Fragment, useRef, useState, useTransition, type ReactNode } from "react";
import { Button, ConfirmDialog, DataTable, FieldMessage, RowButton, TextField, useAction, useToast } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDate } from "@/lib/format";
import type { ContractForm, Problem } from "./contract-form-model";
import {
  groupTitleOf,
  TEMPLATE_NAME_MAX,
  templateBodyOf,
  templateProblems,
  withTemplate,
  type ContractTemplateDetail,
  type ContractTemplateGroup,
  type ContractTemplateSummary,
} from "./contract-template-model";
import { deleteContractTemplate, getContractTemplate, listContractTemplates, saveContractTemplate } from "./template-actions";
import type { StoreOption } from "./load-form-data";

type Row = { kind: "group"; key: string; title: string } | { kind: "item"; key: string; item: ContractTemplateSummary };

const rowsOf = (groups: ContractTemplateGroup[]): Row[] =>
  groups.flatMap((g) => [
    { kind: "group" as const, key: `g${g.storeId ?? "none"}`, title: groupTitleOf(g) },
    ...g.items.map((item) => ({ kind: "item" as const, key: `t${item.contractTemplateId}`, item })),
  ]);

export function useContractTemplates({
  form,
  stores,
  employmentTypes,
  canLoad,
  disabled,
  apply,
  showProblems,
}: {
  form: ContractForm;
  stores: readonly StoreOption[];
  employmentTypes: EnumValue[];
  /** 불러오기를 둘지 — 새로 쓰기 · 이어 쓰기만. 재계약 · 수정 요청 고치기는 저장만 둔다 */
  canLoad: boolean;
  disabled: boolean;
  /** 불러온 템플릿을 폼에 반영한다(withTemplate 결과) */
  apply: (next: (f: ContractForm) => ContractForm) => void;
  /** 템플릿 칸 오류 — 화면이 칸 아래에 보인다(임시저장 검사와 같은 자리) */
  showProblems: (problems: Problem[]) => void;
}): { buttons: ReactNode; dialogs: ReactNode } {
  const toast = useToast();
  const [busy, startBusy] = useTransition();
  const list = useAction(listContractTemplates, { overlay: false });
  const get = useAction(getContractTemplate, { overlay: false });
  const save = useAction(saveContractTemplate, { overlay: false });
  const remove = useAction(deleteContractTemplate, { overlay: false });

  // 저장 — 이름 팝업, 겹치면 덮어쓰기 확인
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [overwrite, setOverwrite] = useState<{ contractTemplateId: number; body: ReturnType<typeof templateBodyOf> } | null>(null);

  const openSave = () => {
    const found = templateProblems(form);
    if (found.length) {
      showProblems(found);
      return;
    }
    // 늘 빈 이름으로 연다 — 입력하다 닫은 이름 · 오류가 다음에 남지 않게(2026-12-08 사용자 지정)
    setName("");
    setNameError("");
    setNaming(true);
  };

  // 한 번에 하나만 — busy 는 다시 그린 뒤에야 막아, 그 사이 두 줄을 눌러도 둘째는 건너뛴다(리뷰)
  const working = useRef(false);
  const once = (work: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    startBusy(async () => {
      try {
        await work();
      } finally {
        working.current = false;
      }
    });
  };

  // 저장도 once 로 — Enter 두 번 · 두 번 누르기로 두 번 보내면 둘째가 방금 만든 템플릿에 덮어쓰기를 물었다(code-review)
  const submit = (body: ReturnType<typeof templateBodyOf>, contractTemplateId?: number) =>
    once(async () => {
      const result = await save(body, contractTemplateId);
      if (result.ok) {
        setNaming(false);
        setOverwrite(null);
        toast("템플릿을 저장했습니다.");
        return;
      }
      setOverwrite(null);
      if ("nameTaken" in result) {
        if (result.nameTaken.contractTemplateId !== null) setOverwrite({ contractTemplateId: result.nameTaken.contractTemplateId, body });
        else setNameError("같은 이름의 템플릿이 있습니다. 다른 이름을 입력해 주세요.");
        return;
      }
      setNameError(result.message);
    });

  const confirmName = () => {
    const trimmed = name.normalize("NFC").trim();
    if (!trimmed) return setNameError("템플릿 이름을 입력해 주세요.");
    if ([...trimmed].length > TEMPLATE_NAME_MAX) return setNameError(`템플릿 이름은 ${TEMPLATE_NAME_MAX}자까지 입력할 수 있습니다.`);
    submit(templateBodyOf(form, trimmed));
  };

  // 불러오기 — 목록 팝업, 줄을 누르면 곧바로 반영
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState<ContractTemplateGroup[] | null>(null);
  const [listError, setListError] = useState("");
  const [deleting, setDeleting] = useState<ContractTemplateSummary | null>(null);
  const [listNotice, setListNotice] = useState("");

  const reload = async () => {
    const result = await list();
    if (result.ok) setGroups(result.groups);
    return result;
  };

  const refresh = () =>
    once(async () => {
      const result = await reload();
      setListError(result.ok ? "" : result.message);
    });

  const openLoad = () => {
    setGroups(null);
    setListError("");
    setListNotice("");
    setLoading(true);
    refresh();
  };

  const pick = (item: ContractTemplateSummary) =>
    once(async () => {
      const result = await get(item.contractTemplateId);
      if (!result.ok) {
        // 다른 사람이 지웠으면 그 줄이 남지 않게 목록을 다시 받는다(리뷰)
        setListError(result.message);
        await reload();
        return;
      }
      const t: ContractTemplateDetail = result.template;
      const storeKept = withTemplate(form, t, stores).storeKept;
      apply((f) => withTemplate(f, t, stores).form);
      setLoading(false);
      toast(
        storeKept
          ? `「${t.name}」 템플릿을 불러왔습니다. 템플릿의 근무지(${t.storeName ?? "점포"})는 선택할 수 없어 지금 근무지를 그대로 두었습니다.`
          : `「${t.name}」 템플릿을 불러왔습니다.`,
      );
    });

  // 결과는 목록 팝업 안 문구로 — 토스트는 팝업 배경 아래에 깔린다(리뷰). 실패해도 목록을 다시 받아 지금 상태로 맞춘다
  const confirmDelete = () =>
    once(async () => {
      if (!deleting) return;
      const result = await remove(deleting.contractTemplateId);
      setDeleting(null);
      // 지운 줄은 바로 뺀다 — 목록을 다시 받지 못해도 남지 않게(code-review)
      if (result.ok)
        setGroups((gs) =>
          gs?.map((g) => ({ ...g, items: g.items.filter((t) => t.contractTemplateId !== deleting.contractTemplateId) })).filter((g) => g.items.length > 0) ?? null,
        );
      const next = await reload();
      setListError(!result.ok ? result.message : next.ok ? "" : next.message);
      setListNotice(result.ok ? `「${deleting.name}」 템플릿을 삭제했습니다.` : "");
    });

  const rows = groups ? rowsOf(groups) : [];
  const item = (r: Row, cell: (t: ContractTemplateSummary) => ReactNode) => (r.kind === "item" ? cell(r.item) : null);

  const buttons = (
    <>
      {canLoad && (
        <Button variant="soft" onClick={openLoad} disabled={disabled || busy}>
          템플릿 불러오기
        </Button>
      )}
      <Button variant="soft" onClick={openSave} disabled={disabled || busy}>
        템플릿 저장
      </Button>
    </>
  );

  const dialogs = (
    <Fragment>
      <ConfirmDialog
        open={naming && overwrite === null}
        title="템플릿 저장"
        confirmLabel={busy ? "저장 중" : "저장"}
        busy={busy}
        onConfirm={confirmName}
        onCancel={() => setNaming(false)}
      >
        <p>지금 입력한 근무 · 임금 조건을 템플릿으로 저장합니다. 직원 정보와 계약 기간은 저장하지 않습니다.</p>
        <div className="mt-[12px]" data-invalid={nameError ? "" : undefined}>
          <TextField
            aria-label="템플릿 이름"
            aria-describedby="contract-template-name-error"
            value={name}
            // 길이는 저장할 때 글자(코드 포인트)로 센다 — maxLength 는 UTF-16 단위라 이모지가 섞인 50자 이름을 말없이 잘랐다(PR-Agent)
            placeholder="템플릿 이름(50자까지)"
            onChange={(e) => {
              setName(e.target.value);
              setNameError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing && !busy) confirmName();
            }}
          />
          <FieldMessage id="contract-template-name-error" message={nameError || undefined} />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={overwrite !== null}
        title="템플릿 덮어쓰기"
        confirmLabel={busy ? "저장 중" : "덮어쓰기"}
        busy={busy}
        onConfirm={() => overwrite && submit(overwrite.body, overwrite.contractTemplateId)}
        onCancel={() => setOverwrite(null)}
      >
        「{overwrite?.body.name}」 템플릿이 이미 있습니다. 지금 입력한 조건으로 덮어쓸까요?
      </ConfirmDialog>
      <ConfirmDialog
        open={loading && deleting === null}
        title="템플릿 불러오기"
        wide="large"
        confirmLabel="닫기"
        cancelLabel={null}
        busy={busy}
        onConfirm={() => setLoading(false)}
        onCancel={() => setLoading(false)}
      >
        <p>템플릿을 누르면 근무 · 임금 조건을 바로 채웁니다. 직원 정보와 계약 기간은 그대로 둡니다.</p>
        {listError && <FieldMessage id="contract-template-list-error" message={listError} />}
        {/* 삭제 성공 안내는 뒤이은 목록 다시 받기가 실패해도 함께 보인다(PR-Agent) */}
        {listNotice && <p className="mt-[8px] text-erp-label" role="status">{listNotice}</p>}
        {/* 템플릿 줄은 눌러 불러온다 — 누를 수 있는 줄만 손가락 · 옅은 바탕(DataTable 은 줄 className 을 받지 않아 감싸는 쪽이 정한다) */}
        <div className="mt-[12px] max-h-[420px] overflow-y-auto [&_tr[data-pick]]:cursor-pointer [&_tr[data-pick]:hover]:bg-erp-subtle">
          <DataTable<Row>
            columns={[
              {
                header: "이름",
                span: (r) => (r.kind === "group" ? 5 : undefined),
                // 이름이 불러오기 버튼이다(키보드 · 스크린리더). 줄 어디를 눌러도 불러오는 것은 마우스 편의 — 줄에 button 역할을 주면 안의 [삭제]가
                // 읽히지 않는다(리뷰). 칸은 늘 말줄임(td truncate)이라 50자 이름이 잘리지 않게 줄바꿈한다
                cell: (r) =>
                  r.kind === "group" ? (
                    <span className="font-semibold">{r.title}</span>
                  ) : (
                    <button
                      type="button"
                      aria-label={`${r.item.name} 템플릿 불러오기`}
                      disabled={busy}
                      className="cursor-pointer break-all whitespace-normal hover:underline disabled:cursor-default"
                      onClick={(e) => {
                        e.stopPropagation();
                        pick(r.item);
                      }}
                    >
                      {r.item.name}
                    </button>
                  ),
              },
              { header: "고용 형태", width: "w-[90px]", cell: (r) => item(r, (t) => (t.employmentType ? labelOf(employmentTypes, t.employmentType) : "-")) },
              { header: "시급", width: "w-[90px]", align: "right", cell: (r) => item(r, (t) => (t.wageAmount === null ? "-" : `${t.wageAmount.toLocaleString("ko-KR")}원`)) },
              { header: "최종 수정일", width: "w-[100px]", cell: (r) => item(r, (t) => formatDate(t.modifiedAt)) },
              {
                header: "삭제",
                width: "w-[64px]",
                align: "center",
                cell: (r) =>
                  item(r, (t) => (
                    <RowButton
                      aria-label={`${t.name} 템플릿 삭제`}
                      disabled={busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleting(t);
                      }}
                    >
                      삭제
                    </RowButton>
                  )),
              },
            ]}
            rows={rows}
            rowKey={(r) => r.key}
            rowState={(r) => (r.kind === "group" ? "group" : undefined)}
            rowProps={(r) =>
              r.kind === "item"
                ? { "data-pick": "", onClick: () => pick(r.item) }
                : {}
            }
            empty={groups === null ? (listError ? "목록을 불러오지 못했습니다." : "불러오는 중입니다.") : "저장한 템플릿이 없습니다."}
          />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting !== null}
        title="템플릿 삭제"
        confirmLabel={busy ? "삭제 중" : "삭제"}
        confirmVariant="danger"
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      >
        「{deleting?.name}」 템플릿을 삭제할까요? 삭제한 템플릿은 되돌릴 수 없습니다.
      </ConfirmDialog>
    </Fragment>
  );

  return { buttons, dialogs };
}
