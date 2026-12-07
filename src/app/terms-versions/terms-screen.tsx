"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  DetailTable,
  FailedBand,
  GuideNote,
  NoticeBand,
  PageBar,
  RowButton,
  useAction,
  useToast,
  type Column,
} from "@/components/common";
import { usePagePermission } from "@/components/site/session-gate";
import { TermsMarkdown } from "@/components/site/terms-markdown";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDateTime } from "@/lib/format";
import type { ManagedTermsVersion, ManagedTermsVersionDetail, TermsTypeSummary, TermsVersionState } from "@/lib/terms-versions";
import { agreementPlan, isStaleStateMessage, scheduledTagText, scheduleLine, supersededVersion, termsHref, typeVersionText, unknownResultOf } from "@/lib/terms-version-view";
import { deleteTermsVersionAction } from "./actions";
import { AgreementsDialog } from "./agreements-dialog";
import { VersionFormDialog, type FormMode } from "./version-form-dialog";

// 이용약관 관리 화면 — 왼쪽 약관 유형 · 오른쪽 위 버전 목록 · 아래 고른 버전(목업 docs/mockup/system/terms.html).
// 고치기 · 지우기는 시행 예정(state === "SCHEDULED")만 — 적용 중 · 지난 버전은 동의 이력이 가리켜 읽기만 한다(Q④). 버튼은 메뉴 권한(등록 · 수정 · 삭제)으로도 가른다.
// 409(시행 예정 버전만 …)는 시행일이 되어 전환 배치(매시)가 이미 적용했을 수 있어 목록을 다시 받는다.

const NIL = <span className="text-erp-muted">-</span>;

/**
 * 상태 표시 — 적용 중 파랑(운영 배지) · 지난 버전 회색(closed). 시행 예정은 공지 「게시일」 꼬리표와 같은 연한 노랑(#fff6e5 바탕 · #956013 글자)이다 —
 * 곧 바뀔 것이라 눈에 띄게 하되 위험(빨강)은 아니다(목업과 같다). 토큰이 없어 쓰는 자리에 적는다. 글자를 늘 함께 둔다.
 */
function StateBadge({ state, states }: { state: TermsVersionState; states: EnumValue[] }) {
  const label = labelOf(states, state);
  if (state === "ACTIVE") return <Badge tone="on">{label}</Badge>;
  if (state === "PAST") return <Badge tone="closed">{label}</Badge>;
  return <span className="inline-block rounded-[2px] bg-[#fff6e5] px-[4px] py-[2px] text-[14px] font-medium whitespace-nowrap text-[#956013]">{label}</span>;
}

/** 시행 예정 꼬리표(왼쪽 유형 줄) — 상태 배지의 시행 예정과 같은 노랑, 12px */
function ScheduledTag({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-[2px] bg-[#fff6e5] px-[6px] py-px text-[12px] font-medium whitespace-nowrap text-[#956013]">{children}</span>;
}

/** 패널 — 공통코드 관리 패널(CodePanel)과 같은 껍데기: 4px 모서리 · 패널 선 · 안쪽 25px · 제목 줄 34px */
function Panel({ title, sub, actions, children, grow }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; grow?: boolean }) {
  return (
    <section className={`flex flex-col gap-[12px] rounded-[4px] border border-erp-panel-line bg-white p-[25px] ${grow ? "min-h-0 flex-1" : "shrink-0"}`}>
      <div className="flex min-h-[34px] items-end gap-[6px]">
        <h2 className="flex min-w-0 flex-1 flex-wrap items-center gap-x-[10px] text-[18px] font-semibold text-erp-ink">
          {title}
          {sub && <span className="text-[14px] font-normal text-erp-label">{sub}</span>}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function TermsScreen({
  today,
  types,
  type,
  versions,
  selected,
  detail,
  detailError,
  states,
  channels,
}: {
  /** 한국 날짜 YYYY-MM-DD — 시행일까지 남은 날 · 등록 검사에 쓴다 */
  today: string;
  types: TermsTypeSummary[];
  type: TermsTypeSummary | undefined;
  versions: ManagedTermsVersion[];
  selected: ManagedTermsVersion | undefined;
  /** 고른 버전의 본문 — 못 받았으면 null */
  detail: ManagedTermsVersionDetail | null;
  /** 본문을 못 받은 이유 — detail 이 null 일 때만 */
  detailError: string | null;
  states: EnumValue[];
  channels: EnumValue[];
}) {
  const router = useRouter();
  const toast = useToast();
  const permission = usePagePermission();
  const [form, setForm] = useState<FormMode | null>(null);
  const [agreementsOf, setAgreementsOf] = useState<ManagedTermsVersion | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();
  const deleteTermsVersion = useAction(deleteTermsVersionAction, { kind: "delete" });

  const scheduled = selected?.state === "SCHEDULED";
  // 이 버전이 시행될 때 지난 버전이 될 것 — 지금 적용 중 버전이 아니라 시행일이 바로 앞선 버전이다(시행 예정이 둘 이상일 때)
  const previousVersion = selected ? supersededVersion(versions, selected.effectiveDate) : undefined;

  const handleDelete = () => {
    if (!selected || !type) return;
    startBusy(async () => {
      const result = await deleteTermsVersion(selected.termsVersionId).catch((error: unknown) => {
        console.error("약관 버전 삭제 요청 실패", selected.termsVersionId, error);
        return { ok: false as const, message: unknownResultOf("삭제"), status: undefined };
      });
      setDeleting(false);
      if (!result.ok) {
        // 결과 모름(5xx · 끊김 · 호출 예외) — 지워졌을 수도 있어 목록을 새로 받는다. 지워졌으면 고른 버전이 바뀌어 화면이 새로 그려지므로 토스트로 알린다
        if (result.status === undefined) {
          toast(result.message);
          return router.refresh();
        }
        // 그 사이 지워졌다(404) — 다시 받으면 고른 버전이 바뀌어 화면이 새로 그려지므로(띠가 사라진다) 토스트로 알린다
        if (result.status === 404) {
          toast(result.message);
          return router.refresh();
        }
        setFailure(result.message);
        // 시행일이 되어 이미 적용됐다 — 최신 상태(적용 중)를 다시 받는다. 고른 버전은 그대로라 띠가 남는다
        if (isStaleStateMessage(result.message)) router.refresh();
        return;
      }
      toast("deleted");
      router.push(termsHref({ type: type.termsTypeCode }));
      if (!result.refreshed) router.refresh();
    });
  };

  const columns: Column<ManagedTermsVersion>[] = [
    {
      header: "버전",
      width: "w-[90px]",
      cell: (v) =>
        v.termsVersionId === selected?.termsVersionId ? (
          <b className="font-semibold" aria-current="true">
            {v.version}
          </b>
        ) : (
          <Link href={termsHref({ type: v.termsTypeCode, id: v.termsVersionId })} className="text-erp-link hover:underline" onClick={(e) => e.stopPropagation()}>
            {v.version}
          </Link>
        ),
    },
    { header: "제목", align: "left", cell: (v) => <span title={v.title}>{v.title}</span> },
    { header: "시행일", width: "w-[110px]", cell: (v) => v.effectiveDate },
    { header: "상태", width: "w-[100px]", cell: (v) => <StateBadge state={v.state} states={states} /> },
    { header: "재동의", width: "w-[80px]", cell: (v) => (v.isReagreementRequired ? "예" : <span className="text-erp-label">아니오</span>) },
    {
      header: "동의",
      // [동의 이력] 버튼(약 74) + 칸 여백 20
      width: "w-[100px]",
      // 목록 응답에는 동의 건수가 없어 이력 팝업을 여는 버튼만 둔다. 시행 전 버전은 동의한 계정이 없다
      cell: (v) =>
        v.state === "SCHEDULED" ? (
          <span className="text-erp-label">시행 전</span>
        ) : (
          <RowButton
            onClick={(e) => {
              e.stopPropagation();
              setAgreementsOf(v);
            }}
          >
            동의 이력
          </RowButton>
        ),
    },
    { header: "최종수정", width: "w-[140px]", cell: (v) => (v.updatedAt ? formatDateTime(v.updatedAt) : NIL) },
  ];

  return (
    <>
      <PageBar title="이용약관 관리">
        {/* 새 버전 등록은 다른 화면처럼 제목 줄 오른쪽(목업 2026-12-01 사용자 지정) */}
        {permission.create && (
          <Button onClick={() => type && setForm({ kind: "create" })} disabled={!type}>
            새 버전 등록
          </Button>
        )}
      </PageBar>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        {/* 왼쪽 — 약관 유형(공통코드 TERMS_TYPE, 플랫폼고정). 유형은 여기서 더하거나 지우지 않는다(공통코드 관리 몫) */}
        <div className="flex w-[380px] shrink-0 flex-col">
          <Panel title="약관 유형" sub={`${types.length}개`} grow>
            {types.length === 0 ? (
              <p className="flex flex-1 items-center justify-center text-[14px] text-erp-muted">등록된 약관 유형이 없습니다.</p>
            ) : (
              <ul className="-mx-[25px] min-h-0 flex-1 overflow-y-auto border-t border-erp-thead-line">
                {types.map((t) => {
                  const current = t.termsTypeCode === type?.termsTypeCode;
                  const status = typeVersionText(t);
                  const tag = scheduledTagText(t);
                  return (
                    <li key={t.termsTypeCode}>
                      <Link
                        href={termsHref({ type: t.termsTypeCode })}
                        aria-current={current ? "page" : undefined}
                        // 고른 유형은 고른 표 줄(DataTable current)과 같은 모양 — erp-subtle 바탕 + 왼쪽 회청 3px 안쪽 선
                        className={`flex flex-col gap-[4px] border-b border-erp-thead-line px-[25px] py-[12px] transition-colors duration-150 ease-out ${
                          current ? "bg-erp-subtle shadow-[inset_3px_0_0_var(--color-erp-brand)]" : "hover:bg-erp-thead-bg"
                        }`}
                      >
                        <span className="flex items-baseline gap-[10px]">
                          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-erp-ink">{t.label}</span>
                          <span className={`shrink-0 text-[13px] ${status.version ? "text-erp-ink" : "text-erp-label"}`}>
                            {status.version && <b className="font-semibold">{status.version} </b>}
                            {status.text}
                          </span>
                        </span>
                        {tag && (
                          <span>
                            <ScheduledTag>{tag}</ScheduledTag>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        {/* 오른쪽 — 버전 목록 · 고른 버전. 길면 이 칸만 스크롤한다(한 화면 규칙) */}
        <div className="flex min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto">
          <Panel title={type?.label ?? "버전"} sub={type ? `${versions.length}개 버전` : undefined}>
            <DataTable
              columns={columns}
              rows={versions}
              rowKey={(v) => v.termsVersionId}
              rowState={(v) => (v.termsVersionId === selected?.termsVersionId ? "current" : undefined)}
              // 줄 어디를 눌러도 그 버전을 고른다(목업과 같다). 키보드는 버전 칸의 링크로 고른다
              rowProps={(v) => ({
                onClick: () => router.push(termsHref({ type: v.termsTypeCode, id: v.termsVersionId })),
              })}
              empty={type ? `등록된 약관이 없습니다.${permission.create ? " [새 버전 등록]으로 첫 버전을 등록합니다." : ""}` : "약관 유형을 골라 주세요."}
            />
          </Panel>

          {selected && type && (
            <Panel
              title={
                <>
                  <span className="truncate">
                    {selected.version} · {selected.title}
                  </span>
                  <StateBadge state={selected.state} states={states} />
                </>
              }
              actions={
                <div className="flex shrink-0 gap-[6px]">
                  {/* 어느 버전에서나 그 값을 담아 등록 창을 연다 — 본문을 못 받았으면 담을 것이 없다 */}
                  {permission.create && detail && (
                    <Button variant="soft" onClick={() => setForm({ kind: "copy", source: detail })} disabled={busy}>
                      새 버전으로 복사
                    </Button>
                  )}
                  {scheduled && permission.delete && (
                    <Button variant="soft" onClick={() => setDeleting(true)} disabled={busy}>
                      삭제
                    </Button>
                  )}
                  {scheduled && permission.update && detail && (
                    <Button onClick={() => setForm({ kind: "edit", version: detail })} disabled={busy}>
                      수정
                    </Button>
                  )}
                </div>
              }
            >
              {failure && <FailedBand message={failure} />}
              <DetailTable
                rows={[
                  { label: "약관 유형", value: type.label },
                  { label: "재동의 여부", value: selected.isReagreementRequired ? "예" : "아니오" },
                  // 마이그레이션으로 넣은 버전은 등록자 이름이 없다
                  { label: "등록", value: `${formatDateTime(selected.createdAt)} · ${selected.createdByName ?? "시스템"}` },
                  {
                    label: "최종수정",
                    value: selected.updatedAt ? `${formatDateTime(selected.updatedAt)}${selected.updatedByName ? ` · ${selected.updatedByName}` : ""}` : NIL,
                  },
                ]}
              />
              {scheduled ? (
                <NoticeBand
                  tone="info"
                  title="시행 예정"
                  detail={
                    <dl className="mt-[4px] grid grid-cols-[48px_minmax(0,1fr)] gap-x-[12px] gap-y-[2px]">
                      <dt className="text-erp-label">시행</dt>
                      <dd>{scheduleLine(today, selected.effectiveDate, previousVersion)}</dd>
                      <dt className="text-erp-label">동의</dt>
                      <dd>
                        <b className="font-medium">{agreementPlan(selected.termsTypeCode, selected.isReagreementRequired).name}</b> · {agreementPlan(selected.termsTypeCode, selected.isReagreementRequired).text}
                      </dd>
                    </dl>
                  }
                />
              ) : (
                <GuideNote>
                  적용 중 · 지난 버전은 동의 이력이 가리켜 고치거나 지울 수 없습니다.{permission.create ? " 바꾸려면 [새 버전으로 복사]로 새 버전을 등록합니다." : ""}
                </GuideNote>
              )}
              {detail ? (
                <div className="rounded-[4px] border border-erp-panel-line px-[22px] py-[18px] text-[14px] leading-[1.7] text-erp-ink">
                  <TermsMarkdown content={detail.content} />
                </div>
              ) : (
                <FailedBand message={detailError ?? "약관 본문을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."} />
              )}
            </Panel>
          )}
        </div>
      </div>

      {type && form && (
        <VersionFormDialog
          mode={form}
          type={type}
          versions={versions}
          canCreate={permission.create}
          today={today}
          onClose={() => setForm(null)}
          onCreated={(id) => {
            setForm(null);
            router.push(termsHref({ type: type.termsTypeCode, id }));
          }}
        />
      )}
      {type && agreementsOf && <AgreementsDialog version={agreementsOf} typeLabel={type.label} channels={channels} onClose={() => setAgreementsOf(null)} />}
      {selected && (
        <ConfirmDialog
          open={deleting}
          title="약관 버전 삭제"
          confirmLabel="삭제"
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(false)}
        >
          {selected.version} 버전을 삭제하시겠습니까?
          <br />
          시행 전이라 동의한 계정이 없습니다. 삭제한 버전 번호는 다시 쓸 수 없습니다.
        </ConfirmDialog>
      )}
    </>
  );
}
