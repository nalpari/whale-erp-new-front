"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { Button, Checkbox, DateField, FailedBand, FieldMessage, GuideNote, RequiredMark, Tag, TextField, Textarea, useAction, useToast } from "@/components/common";
import { TermsMarkdown } from "@/components/site/terms-markdown";
import { WideDialog } from "@/components/site/wide-dialog";
import type { ManagedTermsVersion, ManagedTermsVersionDetail, TermsTypeSummary } from "@/lib/terms-versions";
import {
  agreementPlan,
  defaultEffectiveDate,
  fieldOfMessage,
  isReagreementLocked,
  isStaleStateMessage,
  noticeWarning,
  TERMS_FORM_FIELDS,
  TITLE_MAX,
  unknownResultOf,
  validateTermsForm,
  type TermsForm,
  type TermsFormErrors,
  type TermsFormField,
} from "@/lib/terms-version-view";
import { createTermsVersionAction, updateTermsVersionAction } from "./actions";

// 새 버전 등록 · 시행 예정 버전 수정 팝업(목업 #pop-tm-ver). 수정은 버전 번호 · 유형을 바꾸지 못해 읽기만 하는 칸으로 둔다.
// [새 버전으로 복사]는 그 버전의 제목 · 본문을 담아 등록 창을 연다 — 재동의 여부는 개정마다 따로 정하므로 담지 않는다(목업과 같다).
// 위치정보는 재동의를 끌 수 없어(api reagreementError) 켠 채로 잠근다.
// 검사는 api 와 같은 문구로 먼저 하고(validateTermsForm), api 가 준 칸 문구(400 · 409)는 그 칸 아래에(수정은 버전 칸이 읽기 전용이라
// 버전 문구도 띠로), 그 밖은 띠로 보인다.
// 수정 중 시행일이 되어 이미 적용됐거나 그사이 지워졌으면 다시 눌러도 같은 실패다 — 고친 본문을 버리지 않게 창은 두고 띠로 알리며,
// 등록 권한이 있으면 [이 내용으로 새 버전 등록]으로 같은 내용을 새 버전 등록으로 잇는다. 목록은 창을 닫을 때 새로 받는다.
// 시행일까지 7일이 안 남으면 경고만 하고 막지 않는다(표준안 제3조, 화면에서만 판단).

export type FormMode =
  | { kind: "create" }
  | { kind: "copy"; source: ManagedTermsVersionDetail }
  | { kind: "edit"; version: ManagedTermsVersionDetail };

function initialForm(mode: FormMode, type: TermsTypeSummary, versions: ManagedTermsVersion[], today: string): TermsForm {
  if (mode.kind === "edit") {
    const v = mode.version;
    return { version: v.version, title: v.title, effectiveDate: v.effectiveDate, content: v.content, isReagreementRequired: v.isReagreementRequired };
  }
  return {
    // 다음 번호는 api 가 지운 버전까지 보고 셈해 준다 — 목록에는 지운 번호가 없어 화면이 셈하면 겹친다
    version: type.nextVersion,
    // 새 버전은 대개 같은 제목이라 맨 위 버전의 제목을 채워 둔다
    title: mode.kind === "copy" ? mode.source.title : (versions[0]?.title ?? ""),
    effectiveDate: defaultEffectiveDate(today, versions),
    content: mode.kind === "copy" ? mode.source.content : "",
    isReagreementRequired: isReagreementLocked(type.termsTypeCode),
  };
}

export function VersionFormDialog({
  mode,
  type,
  versions,
  today,
  canCreate,
  onClose,
  onCreated,
}: {
  mode: FormMode;
  type: TermsTypeSummary;
  versions: ManagedTermsVersion[];
  today: string;
  /** 등록 권한 — 수정이 막혔을 때 같은 내용으로 새 버전 등록을 권할지 */
  canCreate: boolean;
  onClose: () => void;
  /** 등록했으면 새 버전으로 옮긴다 */
  onCreated: (termsVersionId: number) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const id = useId();
  // 수정이 막혀 새 버전 등록으로 넘어가면 바뀐다
  const [current, setCurrent] = useState(mode);
  const editing = current.kind === "edit" ? current.version : null;
  const [form, setForm] = useState(() => initialForm(mode, type, versions, today));
  /** 수정이 이미 적용 · 삭제로 막혔다 — [저장]을 막고 새 버전 등록을 권한다 */
  const [blocked, setBlocked] = useState(false);
  /** 닫을 때 목록을 새로 받는다 — 막힌 수정은 창을 둔 채라 그 자리에서 받지 않는다(받으면 고른 버전이 바뀌어 창째 사라질 수 있다) */
  const refreshOnClose = useRef(false);
  const [errors, setErrors] = useState<TermsFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [saving, startSaving] = useTransition();
  const createTermsVersion = useAction(createTermsVersionAction, { kind: "create" });
  const updateTermsVersion = useAction(updateTermsVersionAction, { kind: "update" });

  const fieldId = (field: TermsFormField) => `${id}-${field}`;
  const errorId = (field: TermsFormField) => `${id}-${field}-error`;
  const change = (patch: Partial<TermsForm>, field?: TermsFormField) => {
    setForm((f) => ({ ...f, ...patch }));
    // 고친 칸의 문구는 내린다(공통 규칙 「오류 문구 내리기」)
    if (field)
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
  };
  const focusFirst = (found: TermsFormErrors) => {
    const first = TERMS_FORM_FIELDS.find((f) => found[f]);
    if (first === "content") setTab("write");
    // 시행일은 공통 DateField 가 id 를 받지 않아 감싼 상자에 id 를 두고 그 안의 입력칸으로 옮긴다
    if (first)
      requestAnimationFrame(() => {
        const el = document.getElementById(fieldId(first));
        (el?.matches("input, textarea") ? el : el?.querySelector<HTMLElement>("input"))?.focus();
      });
  };
  const warning = noticeWarning(today, form.effectiveDate);
  const reagreementLocked = isReagreementLocked(type.termsTypeCode);

  const close = () => {
    onClose();
    if (refreshOnClose.current) router.refresh();
  };
  // 막힌 수정의 내용(제목 · 시행일 · 본문 · 재동의)을 그대로 두고 새 버전 등록으로 바꾼다 — 번호는 다음 번호로
  const continueAsNew = () => {
    setCurrent({ kind: "create" });
    setForm((f) => ({ ...f, version: type.nextVersion }));
    setBlocked(false);
    setFailure(null);
    setErrors({});
  };

  const handleSave = () => {
    setFailure(null);
    const found = validateTermsForm(form, { today, versions, nextVersion: type.nextVersion, editingId: editing?.termsVersionId });
    setErrors(found);
    if (Object.keys(found).length) return focusFirst(found);
    const body = { title: form.title.trim(), effectiveDate: form.effectiveDate, content: form.content, isReagreementRequired: reagreementLocked || form.isReagreementRequired };
    startSaving(async () => {
      const result = await (editing
        ? updateTermsVersion(editing.termsVersionId, body)
        : createTermsVersion({ ...body, termsTypeCode: type.termsTypeCode, version: form.version.trim() })
      ).catch((error: unknown) => {
        console.error("약관 버전 저장 요청 실패", error);
        const message = unknownResultOf(editing ? "수정" : "등록");
        return { ok: false as const, message, messages: [message], status: undefined };
      });
      if (result.ok) {
        if (!result.refreshed) router.refresh();
        if ("termsVersionId" in result && typeof result.termsVersionId === "number") {
          toast("saved");
          return onCreated(result.termsVersionId);
        }
        toast("updated");
        return onClose();
      }
      // api 의 칸 문구(400 형식 · 시행일 · 409 같은 버전)는 그 칸 아래로, 그 밖은 띠로
      const field = fieldOfMessage(result.message);
      if (field && !(editing && field === "version")) {
        const next = { [field]: result.message };
        setErrors(next);
        return focusFirst(next);
      }
      // 시행일이 되어 이미 적용됐거나 그 사이 지워졌다 — 다시 눌러도 같은 실패다. 고친 내용을 버리지 않게 창은 두고 띠로 알린다
      if (editing && (isStaleStateMessage(result.message) || result.status === 404)) {
        setBlocked(true);
        refreshOnClose.current = true;
        return setFailure(result.message);
      }
      setFailure(result.message);
      // 결과 모름(5xx · 끊김 · 호출 예외) — 저장됐을 수도 있어 뒤의 목록을 새로 받는다(창은 그대로)
      if (result.status === undefined) router.refresh();
    });
  };

  const invalid = (field: TermsFormField) => (errors[field] ? true : undefined);
  const describedBy = (field: TermsFormField) => (errors[field] ? errorId(field) : undefined);

  return (
    <WideDialog
      open
      title={
        <span className="flex items-center gap-[8px]">
          {editing ? "시행 예정 버전 수정" : "새 버전 등록"}
          <Tag>{type.label}</Tag>
        </span>
      }
      onClose={() => !saving && close()}
      footer={
        <>
          <Button variant="off" onClick={close} disabled={saving}>
            취소
          </Button>
          <Button onClick={handleSave} disabled={saving || blocked}>
            {editing ? "저장" : "등록"}
          </Button>
        </>
      }
    >
      <form
        className="-mr-[12px] flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto pr-[12px]"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          handleSave();
        }}
      >
        {failure && <FailedBand message={failure} />}
        {blocked && canCreate && (
          <div className="flex items-center justify-between gap-[12px]">
            <GuideNote inline>고친 내용은 그대로 두었습니다. 같은 내용으로 새 버전을 등록할 수 있습니다.</GuideNote>
            <Button variant="outline" onClick={continueAsNew}>
              이 내용으로 새 버전 등록
            </Button>
          </div>
        )}
        {/* break-keep — 160px 버전 칸의 오류 문구(「버전은 v1.1 이상으로 입력해 주세요.」 · api 문구)가 낱말 중간(「주세 / 요.」)에서 꺾였다. 칸 아래 문구가 띄어쓰기에서만 줄을 바꾼다 */}
        <div className="grid grid-cols-[160px_minmax(0,1fr)_180px] items-start gap-[18px] break-keep">
          <div className="flex flex-col gap-[8px]">
            <label htmlFor={fieldId("version")} className="text-[14px] font-medium text-erp-label">
              버전
              <RequiredMark />
            </label>
            <TextField
              id={fieldId("version")}
              value={form.version}
              onChange={(e) => change({ version: e.target.value }, "version")}
              readOnly={Boolean(editing)}
              maxLength={10}
              placeholder="v1.1"
              autoComplete="off"
              aria-required
              aria-invalid={invalid("version")}
              aria-describedby={describedBy("version")}
            />
            <FieldMessage id={errorId("version")} message={errors.version} />
          </div>
          <div className="flex flex-col gap-[8px]">
            <label htmlFor={fieldId("title")} className="text-[14px] font-medium text-erp-label">
              제목
              <RequiredMark />
            </label>
            <TextField
              id={fieldId("title")}
              value={form.title}
              onChange={(e) => change({ title: e.target.value }, "title")}
              maxLength={TITLE_MAX}
              autoComplete="off"
              aria-required
              aria-invalid={invalid("title")}
              aria-describedby={describedBy("title")}
            />
            <FieldMessage id={errorId("title")} message={errors.title} />
          </div>
          <div className="flex flex-col gap-[8px]">
            <span className="text-[14px] font-medium text-erp-label">
              시행일
              <RequiredMark />
            </span>
            {/* 공통 DateField 는 aria-invalid · aria-describedby 를 받지 않는다 — 오류 문구를 묶음 설명으로 이어 둔다 */}
            <div id={fieldId("effectiveDate")} role="group" aria-label="시행일" aria-describedby={describedBy("effectiveDate")}>
              <DateField value={form.effectiveDate} onChange={(value) => change({ effectiveDate: value }, "effectiveDate")} aria-label="시행일" />
            </div>
            <FieldMessage id={errorId("effectiveDate")} message={errors.effectiveDate} />
          </div>
        </div>
        {/* 7일이 안 남으면 경고만 — 막지 않는다. 형광펜과 같은 황토 글자(#956013, 토큰 없음) */}
        {warning && !errors.effectiveDate && <p className="-mt-[10px] text-[13px] leading-[1.5] text-[#956013]">{warning}</p>}

        <div className="flex flex-col gap-[8px]">
          <Checkbox
            label="재동의 여부"
            checked={reagreementLocked || form.isReagreementRequired}
            disabled={reagreementLocked}
            onChange={(e) => change({ isReagreementRequired: e.target.checked })}
          />
          <p className="text-[13px] leading-[1.5] text-erp-label">
            {reagreementLocked
              ? "위치정보 약관은 새 버전이 시행되면 모든 직원에게 다시 동의받습니다 — 재동의를 끌 수 없습니다."
              : form.isReagreementRequired
              ? `${agreementPlan(type.termsTypeCode, true).text} 수집 항목 · 목적이 늘거나 보유 기간이 길어지거나 제3자 제공이 생길 때 켭니다.`
              : `끄면 간주 동의입니다 — ${agreementPlan(type.termsTypeCode, false).text}`}
          </p>
        </div>

        <div className="flex flex-col gap-[8px]">
          <div className="flex items-center gap-[10px]">
            <label htmlFor={fieldId("content")} className="text-[14px] font-medium text-erp-label">
              본문
              <RequiredMark />
            </label>
            <span className="text-[13px] text-erp-label">Markdown — ## 조 제목 · 1. 항 · - 목록 · | 표 |</span>
            {/* 쓰기 · 미리보기 — 근무표 보기 전환과 같은 2px 상자 · 칸 사이 세로선 · 고른 칸 erp-subtle 600 */}
            <div role="group" aria-label="본문 보기" className="ml-auto flex h-[30px] overflow-hidden rounded-[2px] border border-erp-button-line">
              {(
                [
                  ["write", "쓰기"],
                  ["preview", "미리보기"],
                ] as const
              ).map(([key, label], i) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab === key}
                  onClick={() => setTab(key)}
                  className={`px-[12px] text-[13px] ${i ? "border-l border-erp-button-line" : ""} ${tab === key ? "bg-erp-subtle font-semibold text-erp-ink" : "bg-white text-erp-label hover:text-erp-ink"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {tab === "write" ? (
            <Textarea
              id={fieldId("content")}
              rows={16}
              value={form.content}
              onChange={(e) => change({ content: e.target.value }, "content")}
              aria-required
              aria-invalid={invalid("content")}
              aria-describedby={describedBy("content")}
            />
          ) : (
            <div className="h-[340px] overflow-y-auto rounded-[2px] border border-erp-field-line px-[16px] py-[12px] text-[14px] leading-[1.7] text-erp-ink">
              {form.content.trim() ? <TermsMarkdown content={form.content} /> : <p className="text-erp-muted">본문이 없습니다.</p>}
            </div>
          )}
          <FieldMessage id={errorId("content")} message={errors.content} />
        </div>
        <GuideNote>공지는 따로 올립니다 — 커뮤니티 관리 공지사항에서 유형 「약관」으로 시행일 7일 전부터 게시합니다.</GuideNote>
        {/* Enter 로 저장 — 화면에 보이는 버튼은 아래 [등록] · [저장]이다 */}
        <button type="submit" hidden />
      </form>
    </WideDialog>
  );
}
