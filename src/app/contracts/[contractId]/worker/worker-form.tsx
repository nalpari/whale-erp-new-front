"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button, Checkbox, ConfirmDialog, DateField, Field, FieldMessage, FormGroup, TextField, useAction, useToast, RequiredMark } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatPhone, GENDERS, replaceOutcome, shownProblems, type InProgressContract } from "../../new/contract-form-model";
import { InProgressBoxes, OtherNameNote } from "../../new/in-progress-boxes";
import { useInvalid } from "../../field-errors";
import { withBack } from "../../contract-list";
import { useCurrentBp } from "@/components/site/session-gate";
import { bpPath } from "@/lib/bp-path";
import { updateWorker } from "../actions";
import { callSave, SAVE_CALL_LOST } from "../send-model";
import { WORKER_SAVED, WORKER_UNCHANGED, workerBody, workerProblemsByField, workerSaveNote, workerUnchanged, type WorkerField, type WorkerForm as Form } from "./worker-model";


// 날인 전 근로자 정보 수정(WHALEERP-125 「본인 대조」 · 126). 초대 코드를 못 받았다는 직원과 유선으로 번호를 확인했거나,
// 직원이 가입 값과 달라 수정을 요청했을 때 쓴다. 다섯 칸은 직원이 가입하며 넣는 값과 대조된다.
export function WorkerForm({
  contractId,
  staffJoined,
  initial,
  canResend,
  labels,
  back,
}: {
  contractId: number;
  /** 가입한 직원인가(api staffJoined) — 저장 안내를 고른다(WHALEERP-746, 재발송 확인창과 같은 기준) */
  staffJoined: boolean;
  initial: Form;
  /** 상세에 [재발송]이 보이는가(canShowResend) — 보이면 같은 값 저장을 막고 그리로 안내한다 */
  canResend: boolean;
  labels: { gender: EnumValue[]; contractStatus: EnumValue[] };
  /** 돌아갈 목록 주소(?back=) — 상세로 갈 때 이어 싣는다 */
  back: string;
}) {
  const router = useRouter();
  const toast = useToast();
  // 상세 주소는 탭 BP 를 붙인다. back 은 옛 경로(목록 쿼리)다
  const bp = useCurrentBp().bpCodeId;
  const at = (path: string) => bpPath(bp, path);
  const [form, setForm] = useState<Form>(initial);
  const [serverError, setServerError] = useState("");
  // 바뀐 것 없이 [저장]을 눌렀다 — 칸을 하나라도 고치면 내린다(set, WHALEERP-681)
  const [unchangedAsked, setUnchangedAsked] = useState(false);
  const [saving, startSaving] = useTransition();
  const update = useAction(updateWorker, { kind: "update" });
  // 새 번호로 같은 점포에 진행 중 계약이 있으면(409) 대체할지 묻는다 — 작성 화면과 같다
  const [replace, setReplace] = useState<InProgressContract[] | null>(null);
  const failureRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    // 화면이 막았으면 첫 오류 칸으로, api 가 막았으면 아래 안내로. nearest — center 는 바깥 틀까지 밀어 올려 화면 아래에 빈 공간이
    // 생긴다(작성 화면과 같다)
    if (!failures) return;
    const target = failureRef.current ?? formRef.current?.querySelector("[aria-invalid=true], [data-invalid]");
    target?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [failures]);
  const ids = { name: useId(), phone: useId(), birthDate: useId(), gender: useId() };
  // 공통 DateField 는 aria 속성을 받지 않아 안의 입력에, 성별은 묶음 안 라디오 모두에 단다(작성 화면과 같은 useInvalid)
  const birthRef = useRef<HTMLDivElement>(null);
  const genderRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setUnchangedAsked(false);
    setForm((f) => ({ ...f, [key]: value }));
  };
  const issues = workerProblemsByField(form);
  // 칸 아래 오류는 저장을 누른 때 오류가 난 칸에만, 고치는 동안 다시 본다(작성 화면과 같다)
  const [errorFields, setErrorFields] = useState<ReadonlySet<WorkerField> | null>(null);
  const errs = errorFields ? shownProblems(issues, errorFields) : {};
  const invalid = (k: keyof typeof ids) => (errs[k] ? { "aria-invalid": true, "aria-describedby": ids[k] } : {});
  useInvalid(birthRef, ids.birthDate, !!errs.birthDate);
  useInvalid(genderRef, ids.gender, !!errs.gender, true);
  const send = (replaceContractIds?: number[]) =>
    startSaving(async () => {
      // 성공하면 액션이 상세 주소를 돌려준다 — 토스트를 띄우고 그리로 간다(WHALEERP-681).
      // 액션의 redirect(보내기 실패 · 결과 모름)는 callSave 가 다시 던져 그 목적지로 간다
      const result = await callSave(() => update(contractId, workerBody(form, replaceContractIds), back), unstable_rethrow);
      if (result === SAVE_CALL_LOST) {
        // 서버 액션 호출 자체가 끊겼다 — 저장하면 다시 보내므로 이미 보냈을 수 있다. 같은 폼으로 다시 저장하지 않게 상세로(front #50 재리뷰)
        router.replace(at(withBack(`/contracts/${contractId}?send=unknown`, back)));
        return;
      }
      if ("ok" in result) {
        toast(WORKER_SAVED);
        // 저장 전 폼으로 뒤로 가지 않게 바꾼다(결과 모름과 같다) — 돌아온 폼은 저장 전 값이라 다시 저장하면 되돌린다
        router.replace(result.href);
        return;
      }
      if (result.inProgress) {
        setReplace(result.inProgress);
        return;
      }
      setReplace(null);
      setServerError(result.error);
      setFailures((n) => n + 1);
    });
  const save = () => {
    setServerError("");
    setUnchangedAsked(false);
    const found = Object.keys(issues) as WorkerField[];
    setErrorFields(found.length ? new Set(found) : null);
    if (found.length) {
      setFailures((n) => n + 1);
      return;
    }
    // 저장하면 다시 보낸다 — 바뀐 것이 없으면 보내지 않고 알린다(WHALEERP-681)
    if (canResend && workerUnchanged(form, initial)) {
      setUnchangedAsked(true);
      return;
    }
    send();
  };

  return (
    <div ref={formRef} className="flex flex-col gap-[12px]">
      {/* 제목과 버튼은 세로 가운데 — 근로계약서 작성과 같다(2026-11-19 사용자 지정) */}
      <div className="flex items-center gap-[6px]">
        <h2 className="flex-1 text-[18px] font-semibold text-erp-ink">직원 정보 수정</h2>
        <Button variant="off" href={at(withBack(`/contracts/${contractId}`, back))}>
          취소
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? "저장 중" : "저장"}
        </Button>
      </div>
      {/* 한 문장씩 한 줄, 대조하는 항목은 밑줄(2026-11-19 사용자 지정) */}
      <div className="flex flex-col text-[14px] leading-[1.6] text-erp-label">
        {/* 첫 문장은 서명 조건이라 먹색 500 으로 강조 — 아래 저장 안내(회색)와 갈린다(2026-11-19 사용자 지정) */}
        <p className="font-medium text-erp-ink">
          <u>이름 · 휴대전화번호 · 생년월일 · 성별 · 외국인 여부</u>는 직원이 앱에 가입할 때 입력한 정보와 모두 일치해야 직원이 서명할 수 있습니다.
        </p>
        {workerSaveNote(staffJoined).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>

      {/* 이름 · 휴대전화번호 · 생년월일 · 성별을 근로계약서 작성 「직원 정보」 첫 줄과 같이 4등분 한 줄로(칸 사이 18px, 2026-11-19 사용자 지정) */}
      <FormGroup roomy title="직원 정보">
        <div className="grid grid-cols-4 gap-[18px]">
          {/* 저장 때 찾은 오류는 칸 바로 아래(공통 FieldMessage, WHALEERP-631). Field 는 <label> 이라 오류를 그 밖에 둔다 — 안에 두면 입력 이름이 된다 */}
          <div className="flex min-w-px flex-1 flex-col gap-[8px]">
            <Field label="이름" required>
              <TextField value={form.name} maxLength={50} aria-required {...invalid("name")} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <FieldMessage id={ids.name} message={errs.name} />
          </div>
          <div className="flex min-w-px flex-1 flex-col gap-[8px]">
            <Field label="휴대전화번호" required>
              <TextField
                value={form.phone}
                inputMode="tel"
                placeholder="010-0000-0000"
                maxLength={13}
                aria-required
                {...invalid("phone")}
                onChange={(e) => set("phone", formatPhone(e.target.value))}
              />
            </Field>
            <FieldMessage id={ids.phone} message={errs.phone} />
          </div>
          <div ref={birthRef} data-invalid={errs.birthDate ? true : undefined} className="flex min-w-px flex-1 flex-col gap-[8px]">
            {/* 별표는 이름 · 휴대전화번호(Field)와 같은 빨간 필수 표시 — 글자로 「*」를 써 회색이었다(2026-12-02 사용자 지적) */}
            <span className="text-[14px] font-medium text-erp-label">
              생년월일
              <RequiredMark />
              <span className="sr-only">(필수)</span>
            </span>
            <DateField aria-label="생년월일" autoHyphen value={form.birthDate} onChange={(v) => set("birthDate", v)} />
            <FieldMessage id={ids.birthDate} message={errs.birthDate} />
          </div>
          <div
            ref={genderRef}
            role="group"
            aria-label="성별"
            data-invalid={errs.gender ? true : undefined}
            className="flex min-w-px flex-1 flex-col gap-[8px]"
          >
            <span className="text-[14px] font-medium text-erp-label">
              성별
              <RequiredMark />
              <span className="sr-only">(필수)</span>
            </span>
            {/* 남 · 여는 근로계약서 작성과 같은 64px 카드 모양 선택, 외국인은 18px 뒤(2026-11-19 사용자 지정) */}
            <div className="flex min-h-[34px] items-center gap-[18px]">
              {/* 이름은 바깥 role=group(「성별」)이 단다 */}
              <div role="radiogroup" className="flex gap-[18px]">
                {GENDERS.map((v) => (
                  <label
                    key={v}
                    className="relative flex h-[34px] w-[64px] cursor-pointer items-center justify-center rounded-[4px] border border-erp-panel-line bg-white text-[14px] font-medium text-erp-ink transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-erp-brand"
                  >
                    <input type="radio" name="gender" className="sr-only" checked={form.gender === v} onChange={() => set("gender", v)} />
                    {labelOf(labels.gender, v)}
                  </label>
                ))}
              </div>
              <span className="flex shrink-0">
                <Checkbox label="외국인" checked={form.isForeigner} onChange={(e) => set("isForeigner", e.target.checked)} />
              </span>
            </div>
            <FieldMessage id={ids.gender} message={errs.gender} />
          </div>
        </div>
      </FormGroup>

      {unchangedAsked && (
        <p role="status" className="text-[14px] leading-[1.6] text-erp-off">
          {WORKER_UNCHANGED}
        </p>
      )}

      {/* 화면이 막은 유효성 오류는 칸 아래에 보이고, 여기는 api 가 막은 것만이다(WHALEERP-631) */}
      {serverError && (
        <div ref={failureRef} role="alert" className="flex flex-col gap-[4px] rounded-[2px] border border-erp-off bg-erp-off-bg px-[16px] py-[12px]">
          <p className="text-[14px] font-semibold text-erp-off">저장하지 못했습니다.</p>
          <p className="text-[14px] leading-[1.6] text-erp-off">{serverError}</p>
        </div>
      )}

      <ConfirmDialog
        open={replace !== null}
        // 근로계약서 작성의 대체 확인창과 같은 모양 · 말(2026-12-02 사용자 지정, 리뷰 반영 — 전엔 한 줄 글자에 내부 번호)
        title={replace && replace.every((c) => c.status === "DRAFT") ? "기존 근로계약을 삭제하고 새로 저장하시겠습니까?" : "기존 근로계약을 종료하고 새로 저장하시겠습니까?"}
        confirmLabel={saving ? "저장 중" : "저장"}
        busy={saving}
        wide
        onCancel={() => setReplace(null)}
        onConfirm={() => replace && send(replace.map((c) => c.contractId))}
      >
        <p>새 번호로 이 점포에 진행 중인 근로계약이 있습니다.</p>
        {replace && <InProgressBoxes list={replace} statusLabel={(v) => labelOf(labels.contractStatus, v)} />}
        <p className="mt-[12px]">{replace ? replaceOutcome(replace) : null}</p>
        {replace && <OtherNameNote list={replace} name={form.name} />}
      </ConfirmDialog>
    </div>
  );
}
