"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { Button, Checkbox, ConfirmDialog, GuideNote, DateField, Field, FormGroup, FormRow, GuideBand, Radio, RequiredMark, RoundButton, Select, SlidePanel, TextField, useAction, useBackdropActive, useToast } from "@/components/common";
import { useAccount, usePagePermission, useStores } from "@/components/site/session-gate";
import { isPlatformRole } from "@/lib/auth-routes";
import type { ScheduleDefaults, ScheduleStaff, WorkSchedule } from "@/lib/work-schedules-api";
import { useFailure } from "../staff-members/[id]/use-action-failure";
import {
  bulkCreateSchedulesAction,
  createScheduleAction,
  deleteScheduleAction,
  getScheduleDefaultsAction,
  getScheduleRangeCountAction,
  getScheduleStaffAction,
  rangeCreateSchedulesAction,
  rangeDeleteSchedulesAction,
  rangeUpdateSchedulesAction,
  updateScheduleAction,
} from "./actions";
import {
  countProblem,
  countText,
  rangeResultText,
  EMPTY_SHIFT,
  END_TIMES,
  endOptionLabel,
  dayText,
  hasDefaults,
  lineDays,
  linesOf,
  linesProblem,
  nextToDate,
  rangeProblem,
  rangeTargetText,
  shiftBody,
  shiftOf,
  shiftOfDefaults,
  shiftProblem,
  START_TIMES,
  WEEKDAYS,
  type RangeLine,
  type ShiftInput,
} from "./schedule-form-model";
import { OVERLAP_MESSAGE, OVERLAP_SHORT, scheduleBlockOf, shiftLabel, withStaffName } from "./work-schedule-view";

// 근무스케줄 등록 · 수정 패널(#203). 칸과 문구는 데모 schedForm · bulkPane 이다. 근무지는 화면에서 고른 점포이고, 근무일은 하루 하나다.
// 여는 곳은 도구 줄 「근무스케줄 등록」 · 막대(수정) · 공백 줄 「이 시간대에 배정」이다. 여닫음은 화면 안 상태로 둔다 — 주소에 두면
// 입력이 이동마다 지워진다. 폐점 · 미운영 점포는 등록을 열지 않는다(운영 정책 ATT-33, 2026-10-22 재영 · 미운영 WHALEERP-723).
// 막는 것은 api 다(WHALEERP-614 · 723).

export type Opening = { kind: "new"; workDate: string; startTime?: string; endTime?: string } | { kind: "edit"; item: WorkSchedule; staffName: string };

const OpenContext = createContext<{
  open: (o: Opening) => void;
  blocked: boolean;
} | null>(null);

function useSchedulePanel() {
  const ctx = use(OpenContext);
  if (!ctx) throw new Error("SchedulePanel 안에서만 쓴다");
  return ctx;
}


/**
 * 화면에서 고른 점포의 등록 · 수정 패널. 안쪽 버튼(막대 · 공백 · 등록)은 useSchedulePanel 로 연다.
 * 연 채 점포를 바꾸면 닫는다 — 남겨 두면 앞 점포 직원으로 저장이 나간다(front #95 리뷰).
 */
export function SchedulePanel({ storeId, children }: { storeId: number; children: ReactNode }) {
  const store = useStores().find((s) => s.storeId === storeId);
  const blocked = scheduleBlockOf(store) !== null;
  const [opening, setOpening] = useState<Opening | null>(null);
  // 열 때마다 칸을 새로 그린다(같은 근무스케줄을 다시 열어도 처음 값부터)
  const [round, setRound] = useState(0);
  const trigger = useRef<HTMLElement | null>(null);
  // 점포가 바뀌면 닫는다 — 렌더 중에 앞 값과 견준다(effect 로 한 박자 늦게 닫지 않게)
  const [seenStoreId, setSeenStoreId] = useState(storeId);
  if (seenStoreId !== storeId) {
    setSeenStoreId(storeId);
    setOpening(null);
  }
  const open = (o: Opening) => {
    if (o.kind === "new" && blocked) return;
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpening(o);
    setRound((n) => n + 1);
  };
  const close = () => setOpening(null);
  const backdropActive = useBackdropActive();
  return (
    <OpenContext value={{ open, blocked }}>
      {/* 출퇴근 대신 등록과 같이 바탕을 깔고 바탕을 누르면 닫는다 — 패널이 아닌 본문은 그동안 inert(2026-11-05 사용자 지정, 3팀 확인 필요) */}
      <div className="contents" inert={backdropActive}>
        {children}
      </div>
      <SlidePanel
        id="schedule-form"
        open={opening !== null}
        onClose={close}
        closeOnBackdrop
        label={opening?.kind === "edit" ? "근무스케줄 수정" : "근무스케줄 등록"}
        trigger={trigger}
      >
        {opening && <ScheduleForm key={round} storeId={storeId} opening={opening} onClose={close} />}
      </SlidePanel>
    </OpenContext>
  );
}

/** 도구 줄 「근무스케줄 등록」 — 등록 권한이 없으면 두지 않는다(플랫폼 계정은 두고 누르면 권한 안내). 폐점 · 미운영 점포면 흐리게 둔다 */
export function NewScheduleButton({ workDate }: { workDate: string }) {
  const { open, blocked } = useSchedulePanel();
  const toast = useToast();
  const platform = isPlatformRole(useAccount().roleTypeCode);
  const canCreate = usePagePermission().create;
  // 플랫폼 계정은 등록 권한이 없어도 BP 마스터와 같은 버튼을 두고, 누르면 권한 안내만 띄운다 — 버튼이 없으면 BP 화면이 다르게 보였다
  // (2026-11-05 사용자 지정, 3팀 확인 필요 — 점포 없음 띠 [점포 등록하기]와 같은 문구). 그 밖의 계정은 지금처럼 두지 않는다
  if (!canCreate && !platform) return null;
  // 막힌 버튼은 마우스를 받지 않아(disabled:pointer-events-none) title 이 뜨지 않는다 — 폐점 · 미운영 이유는 근무지 칸 아래 안내(SchedulePicker)가 말한다
  return (
    <>
      <Button aria-controls="schedule-form" disabled={blocked} onClick={() => (canCreate ? open({ kind: "new", workDate }) : toast("접근 권한이 없습니다."))}>
        근무스케줄 등록
      </Button>
    </>
  );
}

/** 공백 줄 「이 시간대에 배정」 — 그 근무일 · 공백 시작 · 끝으로 등록을 연다. 공백이 여럿이면 글자에 시각을 적는다(label).
 *  공백 문구 바로 뒤의 점선 알약(RoundButton 26px) — 34px soft 는 줄을 밀어 높였고, 문장 끝에 붙는 가벼운 할 일이라 상세 화면의 점선 알약을 쓴다(2026-12-03 사용자 지정) */
export function AssignGapButton({ workDate, startTime, endTime, label }: { workDate: string; startTime: string; endTime: string; label: string }) {
  const { open, blocked } = useSchedulePanel();
  if (!usePagePermission().create || blocked) return null;
  return (
    <RoundButton aria-controls="schedule-form" aria-label={`${startTime}-${endTime} 에 직원 배정`} onClick={() => open({ kind: "new", workDate, startTime, endTime })}>
      {label}
      {/* 패널로 넘어간다는 뜻의 꺾쇠 — RoundLink 와 같은 12px(2026-12-03 사용자 지정) */}
      <svg aria-hidden viewBox="0 0 12 12" className="size-[12px]">
        <path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </RoundButton>
  );
}

/** 고칠 수 있는 근무 막대 · 시간 앞 연필(12px, 글자색) — 주간 막대와 월간 시간 버튼이 같이 쓴다. 누르면 수정 패널이 열린다는 것을 모양으로 알린다(2026-12-03 사용자 지정) */
export function PencilIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="mr-[5px] shrink-0">
      <path d="M8.2 1.6l2.2 2.2-6.3 6.3H1.9V7.9z" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

// 월간 보기 날짜 상자의 시간 버튼 — 주간 근무 막대와 같은 모양(연회청 바탕 · 흰 글자 · 연필). 회청 테두리 버튼은 너무 튀었다(2026-12-03 사용자 지정)
const SHIFT_BUTTON =
  "inline-flex h-[26px] shrink-0 cursor-pointer items-center rounded-[2px] bg-erp-brand-soft px-[10px] text-[13px] whitespace-nowrap text-white hover:brightness-95 focus-visible:outline-2 focus-visible:outline-erp-brand";

/**
 * 월간 보기 날짜 상자의 근무 시간 — 수정 권한이 있으면 주간 막대와 같은 버튼(연필)이고 누르면 주간 막대처럼 수정 패널을 연다(WHALEERP-790).
 * 권한이 없으면 회색 글자만(ScheduleBar 와 같은 규칙)
 */
export function ShiftButton({ item, staffName }: { item: WorkSchedule; staffName: string }) {
  const { open } = useSchedulePanel();
  const label = shiftLabel(item);
  if (!usePagePermission().update) return <span className="shrink-0 text-right text-[13px] text-erp-muted">{label}</span>;
  return (
    <button
      type="button"
      aria-controls="schedule-form"
      aria-label={`${staffName} ${label} 수정`}
      className={SHIFT_BUTTON}
      onClick={() => open({ kind: "edit", item, staffName })}
    >
      <PencilIcon />
      {label}
    </button>
  );
}

/** 월간 보기 날짜 상자 맨 아래 안내 — 수정 권한이 있을 때만(시간 버튼과 같은 조건) */
export function ShiftEditHint() {
  if (!usePagePermission().update) return null;
  return (
    <div className="mt-auto">
      <GuideNote>시간을 눌러 수정 · 삭제하세요.</GuideNote>
    </div>
  );
}

/** 막대 — 수정 권한이 있으면 연필을 붙이고 눌러 수정을 연다. 없으면 글자만 */
export function ScheduleBar({
  item,
  staffName,
  className,
  style,
  title,
  children,
}: {
  item: WorkSchedule;
  staffName: string;
  className: string;
  style: CSSProperties;
  title: string;
  children: ReactNode;
}) {
  const { open } = useSchedulePanel();
  if (!usePagePermission().update)
    return (
      <span className={className} style={style} title={title}>
        {children}
      </span>
    );
  return (
    <button
      type="button"
      aria-controls="schedule-form"
      aria-label={`${staffName} ${title} 수정`}
      title={title}
      className={`${className} cursor-pointer hover:brightness-95`}
      style={style}
      onClick={() => open({ kind: "edit", item, staffName })}
    >
      <PencilIcon />
      {/* 좁은 막대에서도 말줄임표가 보이게 글자만 감싼다(리뷰) */}
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

const ERROR = "text-[13px] whitespace-pre-line text-erp-off";
// 직원 칸의 상태 문구(없음 · 불러오는 중) — 입력칸과 같은 14px 회색. 12px 는 너무 작았다(2026-11-05 사용자 지적, 3팀 확인 필요)
const STATUS = "text-[14px] text-erp-label";
const STAFF_FAILED = "직원 목록을 불러오지 못했습니다. 근무일을 다시 선택해 주세요.";

// key — 근무일, 기간이면 「시작일|종료일」(직원 목록 · 계약 구간이 기간마다 다르다)
type Pool = { key: string; state: "ok"; staff: ScheduleStaff[] } | { key: string; state: "error"; message: string };

function ShiftFields({ shift, onChange, label }: { shift: ShiftInput; onChange: (s: ShiftInput) => void; label?: string }) {
  const prefix = label ? `${label} ` : "";
  return (
    <FormRow>
      <Field label="시작시간" required>
        <Select aria-label={`${prefix}시작시간`} value={shift.startTime} onChange={(e) => onChange({ ...shift, startTime: e.target.value })}>
          <option value="">선택</option>
          {START_TIMES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="종료시간" required>
        <Select aria-label={`${prefix}종료시간`} value={shift.endTime} onChange={(e) => onChange({ ...shift, endTime: e.target.value })}>
          <option value="">선택</option>
          {END_TIMES.map((t) => (
            <option key={t} value={t}>
              {endOptionLabel(shift.startTime, t)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="휴게시간(분)" required>
        <TextField
          aria-label={`${prefix}휴게시간(분)`}
          inputMode="numeric"
          value={shift.breakMinutes}
          onChange={(e) => onChange({ ...shift, breakMinutes: e.target.value.trim() })}
        />
      </Field>
    </FormRow>
  );
}

/**
 * 기간 등록의 직원 상자 안(WHALEERP-787) — 줄마다 요일 · 날 수 · 시간. 계약이 기간 안에서 바뀌면 계약 구간마다 머리(「12-03 ~ 12-14」)를
 * 두고 그 아래 줄을 모은다. 계약이 하나면 머리가 없다
 */
function RangeLineFields({ name, lines, onChange }: { name: string; lines: RangeLine[]; onChange: (lines: RangeLine[]) => void }) {
  const spans = [...new Set(lines.map((l) => `${l.fromDate}|${l.toDate}`))];
  const set = (i: number, line: RangeLine) => onChange(lines.map((l, j) => (j === i ? line : l)));
  return (
    <div className="flex flex-col gap-[12px]">
      {spans.map((span) => {
        const [from, to] = span.split("|");
        const inSpan = lines.map((line, i) => ({ line, i })).filter(({ line }) => `${line.fromDate}|${line.toDate}` === span);
        return (
          <div key={span} className="flex flex-col gap-[8px]">
            {spans.length > 1 && (
              <p className="text-[13px] font-semibold text-erp-label">
                {from.slice(5)} ~ {to.slice(5)}
              </p>
            )}
            {inSpan.map(({ line, i }, k) => {
              const label = lines.length > 1 ? `${name} ${i + 1}번째 줄` : name;
              return (
                <div key={i} className={`flex flex-col gap-[8px] ${k > 0 ? "border-t border-erp-thead-line pt-[10px]" : ""}`}>
                  {/* 패널이 좁아 요일 일곱 칸이 한 줄에 들도록 날 수는 위 머리 줄 오른쪽에 둔다 */}
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-medium text-erp-label">
                      요일
                      <RequiredMark />
                    </span>
                    <span className={STATUS}>{lineDays(line)}일</span>
                  </div>
                  <div role="group" aria-label={`${label} 요일`} className="flex flex-wrap gap-x-[6px] gap-y-[6px]">
                    {WEEKDAYS.map((w) => (
                      <Checkbox
                        key={w.value}
                        label={w.label}
                        checked={line.weekdays.includes(w.value)}
                        onChange={(e) => set(i, { ...line, weekdays: e.target.checked ? [...line.weekdays, w.value] : line.weekdays.filter((x) => x !== w.value) })}
                      />
                    ))}
                  </div>
                  <ShiftFields label={label} shift={line.shift} onChange={(shift) => set(i, { ...line, shift })} />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function ScheduleForm({ storeId, opening, onClose }: { storeId: number; opening: Opening; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const onFailure = useFailure();
  const getScheduleStaff = useAction(getScheduleStaffAction, { overlay: false });
  const getScheduleDefaults = useAction(getScheduleDefaultsAction, { overlay: false });
  const bulkCreateSchedules = useAction(bulkCreateSchedulesAction, { overlay: false });
  const rangeCreateSchedules = useAction(rangeCreateSchedulesAction, { overlay: false });
  const updateSchedule = useAction(updateScheduleAction, { overlay: false });
  const createSchedule = useAction(createScheduleAction, { overlay: false });
  const deleteSchedule = useAction(deleteScheduleAction, { overlay: false });
  const getRangeCount = useAction(getScheduleRangeCountAction, { overlay: false });
  const rangeUpdateSchedules = useAction(rangeUpdateSchedulesAction, { overlay: false });
  const rangeDeleteSchedules = useAction(rangeDeleteSchedulesAction, { overlay: false });
  const can = usePagePermission();
  const edit = opening.kind === "edit" ? opening : null;
  // 공백에서 열면 그 시각 · 휴게 0분으로 채운다 — 직원을 골라도 계약 값으로 덮지 않는다(「근로계약 시간적용」로 바꾼다)
  const gap: ShiftInput | null =
    opening.kind === "new" && opening.startTime && opening.endTime
      ? { startTime: opening.startTime, endTime: opening.endTime === "00:00" ? "24:00" : opening.endTime, breakMinutes: "0" }
      : null;
  const [mode, setMode] = useState<"one" | "bulk">("one");
  const [workDate, setWorkDate] = useState(opening.kind === "edit" ? opening.item.workDate : opening.workDate);
  // 기간 등록(WHALEERP-730) — 종료일이 시작일(workDate)과 다르면 기간이고, 직원 줄마다 고른 요일에 넣는다(WHALEERP-787). 같으면 지금처럼
  // 하루 등록이다. 기간이면 직원 목록은 기간 안 하루라도 받을 수 있는 직원이고, 요일 · 시간은 날마다 덮는 계약 값으로 채운다
  // (받을 수 없는 날은 api 가 건너뛰고 사유를 돌려준다)
  const [toDate, setToDate] = useState(opening.kind === "edit" ? opening.item.workDate : opening.workDate);
  // 기간 등록의 직원별 줄(구간 · 요일 · 시간) — 직원을 고를 때 계약 구간으로 채운다
  const [lines, setLines] = useState<Record<number, RangeLine[]>>({});
  // 기간 등록 결과 — 저장 건수 · 건너뛴 날(근무일 · 직원 이름 · 사유) · 보낸 요청(sent). 다음 저장 때까지 패널에 남긴다
  const [rangeResult, setRangeResult] = useState<{
    created: number;
    skipped: { workDate: string; name: string; message: string }[];
    sent: string;
  } | null>(null);
  const [staffId, setStaffId] = useState<number | null>(edit ? edit.item.staffMemberId : null);
  const [shift, setShift] = useState<ShiftInput>(edit ? shiftOf(edit.item) : (gap ?? EMPTY_SHIFT));
  const [picked, setPicked] = useState<number[]>([]);
  const [rows, setRows] = useState<Record<number, ShiftInput>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  // 계약 값 — 「직원|근무일」마다 한 번 받는다
  const [defaults, setDefaults] = useState<Record<string, ScheduleDefaults>>({});
  const [pool, setPool] = useState<Pool | null>(null);
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState("");
  // 여러 명 일부 실패 요약 — 일부만 등록됐다는 유일한 알림이라 칸을 고쳐도 남기고 다음 저장 때만 내린다(serverError 와 따로, 리뷰 반영)
  const [partialNotice, setPartialNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  // 기간 수정 · 삭제(WHALEERP-791, 2026-12-03 재영) — 수정 패널의 근무일 「이 날만 / 기간」, 기본은 이 날만. 기간이면 시작일 · 종료일 · 요일이고
  // 기본값은 고른 근무스케줄의 날과 그 요일이다. 대상은 api 가 정한다(그 직원의 기간 · 요일에 드는 근무스케줄)
  const [editScope, setEditScope] = useState<"day" | "range">("day");
  const [editFrom, setEditFrom] = useState(edit?.item.workDate ?? "");
  const [editTo, setEditTo] = useState(edit?.item.workDate ?? "");
  const [editWeekdays, setEditWeekdays] = useState<number[]>(edit ? [new Date(`${edit.item.workDate}T00:00:00.000Z`).getUTCDay()] : []);
  // 대상 건수 — 기간 · 요일(key)마다 받는다. 받지 못했으면 count 가 null
  const [target, setTarget] = useState<{ key: string; count: number | null } | null>(null);
  const targetSeq = useRef(0);
  const [saving, startSaving] = useTransition();
  const seq = useRef(0);
  // 계약 값 요청 — 마지막 요청의 응답만 칸을 채운다(직원 · 근무일을 빠르게 바꿀 때, front #95 리뷰)
  const defaultsSeq = useRef(0);
  // 지금 근무일 — 늦게 온 계약 값이 바뀐 근무일 칸을 덮지 않게 견준다(handleDateChange 가 고친다)
  const workDateNow = useRef(workDate);
  const key = (id: number) => `${id}|${workDate}`;
  const editRange = !!edit && editScope === "range";
  const editRangeError = editRange ? (!editFrom ? "시작일이 선택되지 않았습니다." : (rangeProblem(editFrom, editTo) ?? (editWeekdays.length ? null : "요일이 선택되지 않았습니다."))) : null;
  const editQuery = { fromDate: editFrom, toDate: editTo, weekdays: [...editWeekdays].sort() };
  const editKey = JSON.stringify(editQuery);
  const targetNow = target?.key === editKey ? target : null;
  const targetInfo = targetNow?.count == null ? null : rangeTargetText(targetNow.count);
  // 기간 수정 · 삭제를 막는 이유가 있다 — 기간 · 요일이 맞지 않거나 건수를 아직 모르거나 0건 · 500건 초과
  const editRangeBlocked = editRange && (!!editRangeError || !targetInfo || targetInfo.problem);
  const range = !edit && !!workDate && toDate !== workDate;
  // 기간을 막는 이유 — 근무일 칸 아래에 보인다
  const rangeError = range ? rangeProblem(workDate, toDate) : null;
  // 직원 목록을 기간으로 받을 때의 종료일 — 기간이 맞지 않으면 시작일 하루로 받는다(그동안 저장은 rangeError 가 막는다)
  const listTo = range && !rangeError ? toDate : null;
  const poolKey = listTo ? `${workDate}|${listTo}` : workDate;

  // 등록이면 그 근무일(기간이면 기간 안 하루라도)에 받을 수 있는 직원을 받는다(STAFF-29). 근무일을 빠르게 바꾸면 마지막 요청의 응답만 쓴다
  useEffect(() => {
    if (edit || !workDate) return;
    const n = ++seq.current;
    const requested = poolKey;
    getScheduleStaff(storeId, workDate, listTo ?? undefined)
      .then((result) => {
        if (n !== seq.current) return;
        if (result.ok) return setPool({ key: requested, state: "ok", staff: result.staff });
        const message = result.status === 403 ? onFailure(result) : STAFF_FAILED;
        setPool(message === null ? null : { key: requested, state: "error", message });
      })
      .catch((error: unknown) => {
        console.error("근무스케줄 직원 목록 조회 실패", error);
        if (n === seq.current) setPool({ key: requested, state: "error", message: STAFF_FAILED });
      });
    // onFailure 는 렌더마다 새로 만들어진다 — 근무일 · 기간 · 점포가 바뀔 때만 받는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit, storeId, workDate, listTo, getScheduleStaff]);

  /** 계약 값을 받아 둔다. 받은 뒤 fill 로 칸을 채운다. 실패하면 칸은 그대로(빈칸)이고 되돌리기 버튼만 숨는다 */
  const loadDefaults = (id: number, fill?: (d: ScheduleDefaults) => void) => {
    const n = ++defaultsSeq.current;
    const date = workDate;
    const cached = defaults[key(id)];
    if (cached) return fill?.(cached);
    getScheduleDefaults(id, workDate)
      .then((result) => {
        if (!result.ok) {
          if (result.status === 403) onFailure(result);
          return;
        }
        setDefaults((d) => ({ ...d, [`${id}|${workDate}`]: result.defaults }));
        // 근무일이 바뀐 뒤의 응답은 버린다. 일괄은 직원마다 제 줄을 채우므로 한 명 칸만 마지막 요청으로 막는다
        if (date === workDateNow.current && (n === defaultsSeq.current || mode === "bulk")) fill?.(result.defaults);
      })
      .catch((error: unknown) => console.error("근무스케줄 계약 값 조회 실패", error));
  };
  // 기간 수정 · 삭제의 대상 건수 — 기간 · 요일을 바꿀 때마다 받고 마지막 요청의 응답만 쓴다
  useEffect(() => {
    if (!editRange || editRangeError || !edit) return;
    const n = ++targetSeq.current;
    const requested = editKey;
    getRangeCount(edit.item.workScheduleId, JSON.parse(requested))
      .then((result) => {
        if (n !== targetSeq.current) return;
        if (!result.ok && result.status === 403) onFailure(result);
        setTarget({ key: requested, count: result.ok ? result.count : null });
      })
      .catch((error: unknown) => {
        console.error("근무스케줄 기간 건수 조회 실패", error);
        if (n === targetSeq.current) setTarget({ key: requested, count: null });
      });
    // onFailure 는 렌더마다 새로 만들어진다 — 기간 · 요일이 바뀔 때만 받는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRange, editRangeError, editKey, getRangeCount]);

  // 수정은 열 때 · 근무일을 바꿀 때 계약 값을 받아 둔다(되돌리기 버튼용)
  useEffect(() => {
    if (edit && workDate) loadDefaults(edit.item.staffMemberId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workDate]);

  // 등록 인원을 바꾸면 앞 방식의 저장 실패 문장 · 칸 오류를 내린다 — 1명에서 겹침으로 거절된 뒤 여러 명으로 바꾸면 그 문장과
  // 「직원을 한 명 이상 골라 주세요.」가 아직 고르지도 않았는데 함께 보였다(2026-11-05 사용자 지적)
  const changeMode = (next: "one" | "bulk") => {
    setMode(next);
    setTried(false);
    setServerError("");
  };
  // 근무일 「이 날만 / 기간」을 바꾸면 앞 저장 실패 문장을 내린다
  const changeEditScope = (next: "day" | "range") => {
    setEditScope(next);
    setServerError("");
  };
  const handleDateChange = (value: string) => {
    setServerError("");
    setWorkDate(value);
    workDateNow.current = value;
    if (edit) return;
    const next = nextToDate(workDate, toDate, value);
    setToDate(next);
    // 하루 등록의 일부 실패 문구는 기간 등록으로 바뀌면 내린다(재영 리뷰)
    if (next !== value) setPartialNotice("");
    clearStaff();
  };
  // 받을 수 있는 직원 · 계약 구간이 근무일 · 기간마다 달라 고른 직원을 비운다
  const clearStaff = () => {
    setStaffId(null);
    setPicked([]);
    setRows({});
    setLines({});
    setRowErrors({});
    if (!gap) setShift(EMPTY_SHIFT);
  };
  const handleToDateChange = (value: string) => {
    setServerError("");
    setToDate(value);
    // 하루 등록의 일부 실패 문구 · 직원별 사유는 기간 등록으로 바뀌면 내린다(재영 리뷰)
    if (value !== workDate) setPartialNotice("");
    clearStaff();
  };
  const contractsOf = (id: number) => staff.find((s) => s.staffMemberId === id)?.contracts ?? [];
  // 기간이면 직원을 고를 때 계약 구간으로 줄을 채운다 — 공백에서 열었으면 시간은 공백 시각(WHALEERP-787)
  const fillLines = (id: number, useGap = true) => setLines((l) => ({ ...l, [id]: linesOf(contractsOf(id), workDate, toDate, (useGap && gap) || undefined) }));
  const handlePickOne = (value: string) => {
    setServerError("");
    const id = value ? Number(value) : null;
    setStaffId(id);
    if (id === null) return;
    if (range) fillLines(id);
    else loadDefaults(id, gap ? undefined : (d) => setShift(shiftOfDefaults(d)));
  };
  const handleToggle = (id: number, on: boolean) => {
    setServerError("");
    setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
    setRowErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => Number(k) !== id)));
    if (!on) return;
    if (range) return fillLines(id);
    setRows((r) => ({ ...r, [id]: gap ?? EMPTY_SHIFT }));
    loadDefaults(id, gap ? undefined : (d) => setRows((r) => ({ ...r, [id]: shiftOfDefaults(d) })));
  };

  // 받는 중 — 지금 근무일의 응답이 아직 없다
  const loading = !edit && !!workDate && pool?.key !== poolKey;
  const staff = pool?.state === "ok" && pool.key === poolKey ? pool.staff : [];
  const nameOf = (id: number) => staff.find((s) => s.staffMemberId === id)?.name ?? "";
  // 기간 등록으로 보낼 직원 · 줄과 요청 — 줄마다 요일 · 구간(WHALEERP-787). 일부 저장 뒤 같은 요청을 다시 보내지 않게 견준다
  const rangeIds = mode === "bulk" ? picked : staffId === null ? [] : [staffId];
  const linesFor = (id: number) => lines[id] ?? [];
  const perStaff = rangeIds.map((id) => linesFor(id).reduce((n, line) => n + lineDays(line), 0));
  const rangeLines = rangeIds.flatMap((id) =>
    // 날이 0일인 줄은 화면에만 두고 요청 · 줄 수에서 뺀다 — api 는 날 없는 줄을 400 으로 막는다(요일을 모두 끈 줄은 linesProblem 이 먼저 막는다)
    linesFor(id).filter((line) => lineDays(line) > 0).map((line) => ({ staffMemberId: id, weekdays: [...line.weekdays].sort(), fromDate: line.fromDate, toDate: line.toDate, ...shiftBody(line.shift) })),
  );
  // 건수를 막는 이유 — 버튼 위 합계 자리에 보인다(500건 · 100줄 한도를 저장 전에 바로, 리뷰 반영)
  const rangeCountError = range && rangeIds.length > 0 ? countProblem(perStaff.reduce((a, b) => a + b, 0), rangeLines.length) : null;
  // 견줄 때는 직원 순으로 — 체크를 껐다 켜면 그 직원이 뒤로 가 순서만 바뀐다(재영 리뷰 · 리뷰 반영). 한 직원의 줄은 화면 순서 그대로다
  const rangeRequest = JSON.stringify([workDate, toDate, [...rangeLines].sort((a, b) => a.staffMemberId - b.staffMemberId)]);
  // 저장한 건이 있고 지금 입력이 그때 보낸 요청과 같으면 [저장]을 막는다 — 같은 요청을 다시 보내면 저장한 건이 모두 겹침으로 건너뛴 날에
  // 섞여 처음 저장한 것까지 실패로 보인다. 체크를 껐다 켜 값이 그대로면 계속 막고, 하나도 저장하지 못했으면 막지 않는다(재영 리뷰)
  // 기간 수정(WHALEERP-791)도 같다 — 보낸 기간 · 요일 · 시간과 지금 입력을 견준다
  const request = edit ? JSON.stringify([editScope, editKey, shift]) : rangeRequest;
  const rangeLocked = !!rangeResult && rangeResult.created > 0 && rangeResult.sent === request;
  // 결과는 그때 보낸 요청과 입력이 같을 때만 보인다 — 직원 · 기간 · 요일 · 시간을 바꾸면 내려가고 미리보기가 다시 보인다(WHALEERP-789)
  const shownResult = rangeResult && rangeResult.sent === request ? rangeResult : null;
  const noDate = edit ? "근무일을 선택해 주세요." : "근무 시작일을 선택해 주세요.";
  // 기간 오류는 근무일 칸 아래에만 보인다 — 직원 칸 · 직원 상자에 같은 문장을 다시 띄우지 않는다(리뷰 반영)
  // 기간 수정은 「이 날만」의 근무일 칸을 쓰지 않는다 — 그 칸을 비웠다가 기간으로 바꿔도 저장된다(기간 칸은 editRangeError 가 본다, api #337 리뷰)
  const oneProblem = !workDate && !editRange ? noDate : staffId === null ? "직원을 선택해 주세요." : range ? linesProblem(linesFor(staffId)) : shiftProblem(shift);
  const bulkProblems = Object.fromEntries(picked.map((id) => [id, range ? linesProblem(linesFor(id)) : shiftProblem(rows[id] ?? EMPTY_SHIFT)]));
  const bulkProblem = !workDate ? noDate : picked.length === 0 ? "직원을 한 명 이상 선택해 주세요." : null;
  // 일괄 저장을 막는 이유 — 직원 칸 아래, 직원 목록을 불러오는 중 · 실패 문구 아래 같은 자리에 쓴다
  const bulkError = tried && bulkProblem ? (
    <p role="alert" className={ERROR}>
      {bulkProblem}
    </p>
  ) : null;

  /** 실패 처리 — 결과 모름이면 화면을 새로 받고 닫는다(다시 저장하면 겹칠 수 있다) */
  const fail = (result: { ok: false; status?: number; message: string }) => {
    if (result.status === undefined) {
      toast(result.message);
      router.refresh();
      onClose();
      return;
    }
    const message = onFailure(result);
    if (message) setServerError(withStaffName(message, edit ? edit.staffName : staffId === null ? null : nameOf(staffId)));
  };

  const handleSave = () => {
    setTried(true);
    setServerError("");
    setPartialNotice("");
    setRangeResult(null);
    if (rangeError || rangeCountError || editRangeBlocked || (mode === "one" ? oneProblem : bulkProblem || picked.some((id) => bulkProblems[id]))) return;
    startSaving(async () => {
      try {
        if (edit && editRange) {
          const sent = request;
          const result = await rangeUpdateSchedules(edit.item.workScheduleId, editQuery, shiftBody(shift));
          if (!result.ok) return fail(result);
          router.refresh();
          const { updated, skipped } = result.result;
          if (skipped.length === 0) {
            toast(`근무스케줄 ${updated.length}건을 수정했습니다.`);
            return onClose();
          }
          // 건너뛴 날은 기간 등록 결과와 같은 자리에 남긴다 — 바꾼 건은 이미 저장됐다
          setRangeResult({ created: updated.length, skipped: skipped.map((f) => ({ workDate: f.workDate, name: edit.staffName, message: f.message })), sent });
          return;
        }
        if (range) {
          const sent = rangeRequest;
          const result = await rangeCreateSchedules(workDate, toDate, rangeLines);
          if (!result.ok) return fail(result);
          router.refresh();
          const { created, failed } = result.result;
          if (failed.length === 0) {
            toast(`근무스케줄 ${created.length}건을 등록했습니다.`);
            return onClose();
          }
          // 건너뛴 날은 패널에 남겨 근무일 · 직원 · 사유를 보인다 — 저장한 건은 이미 들어갔다
          setRangeResult({
            created: created.length,
            skipped: failed.map((f) => ({ workDate: f.workDate, name: nameOf(f.staffMemberId) || "직원", message: f.message })),
            sent,
          });
          return;
        }
        if (mode === "bulk") {
          const result = await bulkCreateSchedules(
            workDate,
            picked.map((id) => ({ staffMemberId: id, ...shiftBody(rows[id]) })),
          );
          if (!result.ok) return fail(result);
          router.refresh();
          if (result.result.failed.length === 0) {
            toast("saved");
            return onClose();
          }
          // 성공한 줄은 닫고 실패한 줄만 남겨 사유를 보인다
          const failedIds = result.result.failed.map((f) => f.staffMemberId);
          setPicked(failedIds);
          setRowErrors(Object.fromEntries(result.result.failed.map((f) => [f.staffMemberId, withStaffName(f.message, nameOf(f.staffMemberId))])));
          setPartialNotice(`${result.result.created.length}명은 등록했고 ${failedIds.length}명은 등록하지 못했습니다.`);
          return;
        }
        const body = { workDate, ...shiftBody(shift) };
        const result = edit ? await updateSchedule(edit.item.workScheduleId, body) : await createSchedule(staffId, body);
        if (!result.ok) return fail(result);
        toast(edit ? "updated" : "saved");
        router.refresh();
        onClose();
      } catch (error) {
        console.error("근무스케줄 저장 실패", error);
        fail({
          ok: false,
          message: "저장 결과를 확인하지 못했습니다. 화면을 새로 불러왔으니 확인해 주세요.",
        });
      }
    });
  };

  const handleDelete = () => {
    if (!edit) return;
    startSaving(async () => {
      try {
        if (editRange) {
          const result = await rangeDeleteSchedules(edit.item.workScheduleId, editQuery);
          setConfirmDelete(false);
          if (!result.ok) return fail(result);
          toast(`근무스케줄 ${result.deleted}건을 삭제했습니다.`);
          router.refresh();
          return onClose();
        }
        const result = await deleteSchedule(edit.item.workScheduleId);
        setConfirmDelete(false);
        if (!result.ok) return fail(result);
        toast("deleted");
        router.refresh();
        onClose();
      } catch (error) {
        console.error("근무스케줄 삭제 실패", error);
        setConfirmDelete(false);
        fail({
          ok: false,
          message: "삭제 결과를 확인하지 못했습니다. 화면을 새로 불러왔으니 확인해 주세요.",
        });
      }
    });
  };

  // 「근로계약 시간적용」 — 하루면 그 요일의 계약 시간, 기간이면 줄들의 요일 · 시간을 계약 값으로 되돌린다(WHALEERP-787)
  const revert = (id: number, apply: (s: ShiftInput) => void) => {
    const d = defaults[key(id)];
    const can = range ? contractsOf(id).some((c) => c.workDays.length > 0) : hasDefaults(d);
    return can ? (
      <div className="flex justify-end">
        {/* 직원 상자 머리 줄 안의 작은 흰 버튼(26px · 13px) — outline 34px 은 회색 머리 줄에서 너무 튀었다. 모양은 outline 과 같게 회청 테두리 · 먹색이 기본이고 호버하면 회색 바탕.
            문구는 근로계약서의 근무시간을 넣는다는 것이 보이게(2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 off 34px · 「계약 값으로 되돌리기」) */}
        <button
          type="button"
          onClick={() => (range ? fillLines(id, false) : apply(shiftOfDefaults(d)))}
          className="h-[26px] shrink-0 rounded-[2px] border border-erp-brand bg-white px-[10px] text-[13px] font-medium whitespace-nowrap text-erp-ink transition-colors duration-150 ease-out hover:bg-erp-subtle"
        >
          근로계약 시간적용
        </button>
      </div>
    ) : null;
  };

  return (
    <div className="contents">
      {/* 패널(SlidePanel)이 이미 안쪽 24px · 칸 사이 16px 를 준다 — 출퇴근 대신 등록 패널과 같게(2026-11-05 사용자 지정, 3팀 확인 필요) */}
      <h2 className="text-[18px] font-semibold text-erp-ink">{edit ? "근무스케줄 수정" : "근무스케줄 등록"}</h2>
      {/* 묶음 제목은 「근무스케줄 정보」, 칸 순서는 근무일 → 직원 → 시간, 「1명 · 여러 명」은 맨 위 「등록 인원」 칸(2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 「근무」, 라디오 「한 명 · 여러 명 일괄」은 제목 아래) */}
      {/* 저장 중에는 입력을 막는다 — 응답 전에 입력이 바뀌면 보낸 요청과 어긋나 결과(shownResult)가 숨고 잠금이 풀린다(WHALEERP-789 리뷰) */}
      <fieldset disabled={saving} className="contents">
      <FormGroup title="근무스케줄 정보">
        {/* 근무일 · 직원 · 시간 묶음 사이는 24 — 묶음 상자 기본 18 이면 칸들이 다닥다닥 붙어 보였다(2026-11-05 사용자 지적, 3팀 확인 필요).
            근무일이 먼저다 — 직원 목록이 근무일마다 달라(STAFF-29) 근무일을 바꾸면 고른 직원을 비운다 */}
        {/* 등록 인원은 맨 위 칸 — 무엇을 할지 먼저 고르고 내용을 채운다(2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 패널 제목 아래 라디오 「한 명 · 여러 명 일괄」). 수정은 한 건이라 없다 */}
        {!edit && (
          <div className="flex flex-col gap-[8px] pb-[6px]">
            <span className="text-[14px] font-medium text-erp-label">
              등록 인원
              <RequiredMark />
            </span>
            <div role="radiogroup" aria-label="등록 인원" className="flex gap-[18px]">
              <Radio label="1명" name="schedule-mode" checked={mode === "one"} onChange={() => changeMode("one")} />
              <Radio label="여러 명" name="schedule-mode" checked={mode === "bulk"} onChange={() => changeMode("bulk")} />
            </div>
          </div>
        )}
        {edit ? (
          // 근무일 「이 날만 / 기간」(WHALEERP-791) — 기간이면 시작일 · 종료일 · 요일에 드는 그 직원의 근무스케줄을 한 번에 고치거나 지운다
          <div className="flex flex-col gap-[8px] pb-[6px]">
            <span className="text-[14px] font-medium text-erp-label">
              근무일
              <RequiredMark />
            </span>
            <div role="radiogroup" aria-label="근무일 범위" className="flex gap-[18px]">
              <Radio label="이 날만" name="schedule-edit-scope" checked={editScope === "day"} onChange={() => changeEditScope("day")} />
              <Radio label="기간" name="schedule-edit-scope" checked={editScope === "range"} onChange={() => changeEditScope("range")} />
            </div>
            {editScope === "day" ? (
              <DateField aria-label="근무일" value={workDate} onChange={handleDateChange} />
            ) : (
              <>
                <FormRow>
                  <Field label="시작일" required>
                    <DateField aria-label="시작일" value={editFrom} onChange={(v) => (setServerError(""), setEditFrom(v))} />
                  </Field>
                  <Field label="종료일" required>
                    <DateField aria-label="종료일" value={editTo} onChange={(v) => (setServerError(""), setEditTo(v))} />
                  </Field>
                </FormRow>
                <div role="group" aria-label="요일" className="flex flex-wrap gap-x-[6px] gap-y-[6px]">
                  {WEEKDAYS.map((w) => (
                    <Checkbox
                      key={w.value}
                      label={w.label}
                      checked={editWeekdays.includes(w.value)}
                      onChange={(e) => setEditWeekdays((d) => (e.target.checked ? [...d, w.value] : d.filter((x) => x !== w.value)))}
                    />
                  ))}
                </div>
                {editRangeError && (
                  <p aria-live="polite" className={ERROR}>
                    {editRangeError}
                  </p>
                )}
              </>
            )}
          </div>
        ) : (
          // 등록은 기간으로도 넣는다 — 종료일이 시작일과 같으면 하루, 다르면 아래 요일마다(WHALEERP-730, 2026-11-17 재영)
          <div className="flex flex-col gap-[8px] pb-[6px]">
            <FormRow>
              <Field label="근무 시작일" required>
                <DateField aria-label="근무 시작일" value={workDate} onChange={handleDateChange} />
              </Field>
              <Field label="근무 종료일" required>
                <DateField aria-label="근무 종료일" value={toDate} onChange={handleToDateChange} />
              </Field>
            </FormRow>
            {/* 요일은 직원 상자의 줄마다 둔다(WHALEERP-787) — 여기에는 기간을 막는 이유만 */}
            {rangeError && (
              <p aria-live="polite" className={ERROR}>
                {rangeError}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-col gap-[8px] pb-[6px]">
          <span className="text-[14px] font-medium text-erp-label">
            직원
            {!edit && <RequiredMark />}
          </span>
          {edit ? (
            <p className="text-[14px] font-medium">{edit.staffName}</p>
          ) : loading ? (
            // 여러 명 일괄의 오류 문구는 직원 칸 안에 있어 목록을 불러오는 동안 · 실패했을 때는 그려지지 않는다 — 그새 [저장]을 누르면 이유가 안 보여 여기에도 둔다(리뷰 반영)
            <div className="flex flex-col gap-[6px]">
              <p className={STATUS}>직원 목록을 불러오는 중입니다…</p>
              {mode === "bulk" && bulkError}
            </div>
          ) : pool?.state === "error" ? (
            <div className="flex flex-col gap-[6px]">
              <p role="alert" className={ERROR}>
                {pool.message}
              </p>
              {mode === "bulk" && bulkError}
            </div>
          ) : mode === "one" ? (
            <div className="flex flex-col gap-[6px]">
              <Select aria-label="직원" value={staffId ?? ""} onChange={(e) => handlePickOne(e.target.value)}>
                <option value="">{staff.length ? "선택" : "근무 가능한 직원이 없습니다"}</option>
                {staff.map((s) => (
                  <option key={s.staffMemberId} value={s.staffMemberId}>
                    {s.name} · {s.jobTitle}
                  </option>
                ))}
              </Select>
              </div>
          ) : (
            <div role="group" aria-label="직원" className="flex flex-col gap-[8px]">
              {staff.length ? (
                <div className="flex flex-wrap gap-x-[18px] gap-y-[8px]">
                  {staff.map((s) => (
                    <Checkbox
                      key={s.staffMemberId}
                      label={`${s.name} · ${s.jobTitle}`}
                      checked={picked.includes(s.staffMemberId)}
                      onChange={(e) => handleToggle(s.staffMemberId, e.target.checked)}
                    />
                  ))}
                </div>
              ) : (
                <p className={STATUS}>근무 가능한 직원이 없습니다.</p>
              )}
              {/* 직원을 고르지 않은 오류는 직원 칸 바로 아래 — 고른 직원 줄들 뒤(카드 줄 간격 18px)에 두면 칸과 떨어져 보였다(2026-11-04 사용자 지적) */}
              {bulkError}
            </div>
          )}
        </div>

        {mode === "one" && (
          // 1명 · 수정도 여러 명과 같은 직원 상자 — 머리 줄에 고른 직원 이름과 [근로계약 시간적용](2026-11-05 사용자 지정, 3팀 확인 필요).
          // 아직 고르지 않았으면 머리 줄에 회색 안내만. 칸과 오류 문구는 한 묶음(2026-11-04 사용자 지적)
          <div className="flex flex-col overflow-hidden rounded-[2px] border border-erp-panel-line">
            <div className="flex h-[42px] items-center gap-[6px] border-b border-erp-thead-line bg-erp-thead-bg pr-[8px] pl-[12px]">
              {edit || staffId !== null ? (
                <p className="flex-1 truncate text-[14px] font-semibold text-erp-ink">{edit ? edit.staffName : nameOf(staffId!)}</p>
              ) : (
                <p className="flex-1 truncate text-[14px] text-erp-label">직원을 고르면 근무시간을 입력할 수 있습니다.</p>
              )}
              {staffId !== null && revert(staffId, setShift)}
            </div>
            <div className="flex flex-col gap-[8px] p-[12px]">
              {range && staffId !== null ? (
                <RangeLineFields name={nameOf(staffId)} lines={linesFor(staffId)} onChange={(next) => setLines((l) => ({ ...l, [staffId]: next }))} />
              ) : (
                <ShiftFields shift={shift} onChange={setShift} />
              )}
              {tried && oneProblem && (
                <p role="alert" className={ERROR}>
                  {oneProblem}
                </p>
              )}
            </div>
          </div>
        )}
        {mode === "bulk" && (
          <>
            {picked.map((id) => (
              // 직원마다 작은 상자 — 회색 머리 줄(42px)에 이름과 [근로계약 시간적용]을 두어 버튼 · 시간 칸이 그 직원과 짝으로 보이게(2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 이름 줄 + 아래 선)
              <div key={id} className="flex flex-col overflow-hidden rounded-[2px] border border-erp-panel-line">
                <div className="flex h-[42px] items-center gap-[6px] border-b border-erp-thead-line bg-erp-thead-bg pr-[8px] pl-[12px]">
                  <p className="flex-1 truncate text-[14px] font-semibold text-erp-ink">{nameOf(id)}</p>
                  {revert(id, (s) => setRows((r) => ({ ...r, [id]: s })))}
                </div>
                <div className="flex flex-col gap-[8px] p-[12px]">
                  {range ? (
                    <RangeLineFields name={nameOf(id)} lines={linesFor(id)} onChange={(next) => setLines((l) => ({ ...l, [id]: next }))} />
                  ) : (
                    <ShiftFields label={nameOf(id)} shift={rows[id] ?? EMPTY_SHIFT} onChange={(s) => setRows((r) => ({ ...r, [id]: s }))} />
                  )}
                  {((tried && bulkProblems[id]) || rowErrors[id]) && (
                    <p role="alert" className={ERROR}>
                      {rowErrors[id] ?? bulkProblems[id]}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </FormGroup>
      </fieldset>

      {/* 직원 칸에는 상태(없음 · 불러오는 중)만 두고, 규칙은 이 안내 박스에 모은다 — 회색 세 줄이 칸 아래 몰려 어수선했다(2026-11-05 사용자 지적, 3팀 확인 필요) */}
      <GuideBand
        title={edit ? "근무스케줄 수정 안내" : "근무스케줄 등록 안내"}
        lines={[
          ...(edit
            ? []
            : [
                // 직원이 목록에 나오는 조건(STAFF-29 · CTR-24, api schedulable) — 체결 완료 근로계약 · 앱 가입이 중요해 밑줄(2026-11-05 사용자 지정)
                <>
                  직원 목록에는 선택한 근무일에 <u>근로계약이 서명 완료</u>된 직원 중 <u>직원 근무 앱에 가입</u>한 직원만 표시됩니다.
                </>,
                "퇴직일이 정해진 직원은 퇴직일까지만 근무스케줄을 등록할 수 있습니다.",
                // 기간 등록(WHALEERP-730, 2026-11-17 재영)
                // 요일 · 시간은 직원마다 그 날의 근로계약 값으로 채운다(WHALEERP-787, 2026-12-03 재영)
                "근무 종료일을 입력하면 기간(최대 92일) 동안 직원마다 선택한 요일에 근무스케줄이 등록됩니다. 요일과 시간은 그 날의 근로계약 값으로 채워지고, 기간 중 근로계약이 바뀌면 바뀐 날부터 새 근로계약 값입니다. 휴일에도 등록되니, 쉬는 날은 등록 후 근무표에서 삭제해 주세요. 등록할 수 없는 날은 건너뛰고 그 사유를 알려 드립니다.",
              ]),
          ...(editRange
            ? [
                // 기간 수정 · 삭제의 규칙(WHALEERP-791) — 사실만 적는다
                "기간을 선택하면 기간 안 고른 요일의 근무스케줄이 모두 같은 시간으로 바뀝니다. 근무스케줄이 없는 날, 같은 날 근무스케줄이 2건 이상인 날(쪼갠 근무), 바꿀 수 없는 날(시간 겹침 · 근로계약 기간 밖 · 퇴직일 뒤)은 건너뛰고 나머지만 저장됩니다.",
                "기간으로 삭제하면 기간 안 고른 요일의 근무스케줄이 쪼갠 근무까지 모두 삭제됩니다.",
              ]
            : []),
          ...(mode === "bulk" && !edit && !range ? ["여러 명을 등록할 때 일부가 실패하면, 성공한 직원은 등록되고 실패한 직원만 사유와 함께 남습니다."] : []),
          // 알림이 가는 곳에 밑줄(2026-11-05 사용자 지정, 3팀 확인 필요)
          <>
            관리자가 근무스케줄을 저장하면 해당 <u>직원의 근무 앱</u>과 <u>이메일</u>로 알림이 발송됩니다.{" "}
            {edit ? "기간으로 수정 · 삭제해도 한 번만 발송됩니다." : "기간으로 등록하면 직원마다 한 번만 발송됩니다."}
          </>,
          "직원이 근무 앱에서 근무스케줄 알림을 끄면 알림은 근무 앱 알림함에만 표시됩니다.",
        ]}
      />
      {partialNotice && (
        <p role="alert" className={ERROR}>
          {partialNotice}
        </p>
      )}
      {shownResult && (
        // 기간 등록 결과 — 요약 · 사유별 건수와 건너뛴 날(근무일 · 직원 · 사유). 저장한 건이 있으면 [저장]을 막는다(rangeLocked)
        <p role="alert" className={ERROR}>
          {rangeResultText(
            shownResult.created,
            shownResult.skipped.map((f) => f.message),
            edit ? "수정" : "등록",
          )}
        </p>
      )}
      {shownResult && (
        // shrink-0 — 패널이 세로 flex 라 없으면 높이 0으로 줄어 목록이 안 보인다(WHALEERP-789)
        <ul aria-label="건너뛴 날" className="flex max-h-[200px] shrink-0 flex-col gap-[4px] overflow-y-auto text-[13px] text-erp-label">
          {shownResult.skipped.map((f, i) => (
            <li key={`${f.workDate}-${f.name}-${i}`}>
              {/* 기간 등록 목록은 줄이 여럿이라 겹침 사유를 짧게(2026-11-23 사용자 지정) */}
              {dayText(f.workDate)} · {f.name} — {f.message === OVERLAP_MESSAGE ? OVERLAP_SHORT : f.message}
            </li>
          ))}
        </ul>
      )}
      {serverError && (
        <p role="alert" className={ERROR}>
          {serverError}
        </p>
      )}
      {/* 기간 등록 합계 — 직원별 날 수와 총 건수, 막히면 그 이유(WHALEERP-787) */}
      {/* 저장 결과가 보이는 동안은 숨긴다 — 「못 했다」와 「한다」가 같이 보이지 않게(WHALEERP-789) */}
      {range && !rangeError && rangeIds.length > 0 && !shownResult && (
        <p aria-live="polite" className={rangeCountError ? ERROR : STATUS}>
          {rangeCountError ?? countText(perStaff, rangeIds.map(nameOf))}
        </p>
      )}
      {/* 기간 수정 · 삭제의 대상 건수(WHALEERP-791) — 0건 · 500건 초과 · 받지 못함이면 빨갛게, 그동안 저장 · 삭제를 막는다 */}
      {editRange && !editRangeError && !shownResult && (
        <p aria-live="polite" className={!targetNow ? STATUS : !targetInfo || targetInfo.problem ? ERROR : STATUS}>
          {!targetNow ? "대상 근무스케줄을 세는 중입니다…" : (targetInfo?.text ?? "대상 근무스케줄 건수를 불러오지 못했습니다.")}
        </p>
      )}
      {/* [취소] [삭제] [저장]은 패널 가운데 — 출퇴근 대신 등록 패널 · 1팀 패널과 같다(2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 삭제 왼쪽 끝 · 나머지 오른쪽 끝) */}
      <div className="flex justify-center gap-[6px]">
        <Button variant="off" onClick={onClose}>
          취소
        </Button>
        {edit && can.delete && (
          <Button variant="soft" disabled={saving || editRangeBlocked} onClick={() => setConfirmDelete(true)}>
            삭제
          </Button>
        )}
        <Button onClick={handleSave} disabled={saving || rangeLocked || editRangeBlocked}>
          {/* 1명 · 여러 명 · 수정 모두 [저장](2026-11-05 사용자 지정, 3팀 확인 필요 — 전엔 여러 명이면 「N명 등록」) */}
          {saving ? "저장 중" : "저장"}
        </Button>
      </div>
      {edit && (
        <ConfirmDialog
          open={confirmDelete}
          // 다른 화면 삭제 확인창과 같게 — 기본 버튼 · 「…을 삭제하시겠습니까?」(2026-11-06 사용자 지정, 전엔 빨간 버튼 · 「이 근무스케줄을」)
          title="근무스케줄을 삭제하시겠습니까?"
          confirmLabel="삭제"
          busy={saving}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        >
          {editRange
            ? `${edit.staffName} · ${dayText(editFrom)} ~ ${dayText(editTo)} 근무스케줄 ${targetNow?.count ?? 0}건을 삭제합니다.`
            : `${edit.staffName} · ${edit.item.workDate} 근무스케줄을 삭제합니다.`}
        </ConfirmDialog>
      )}
    </div>
  );
}
