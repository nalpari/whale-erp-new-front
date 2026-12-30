"use client";

import type { RefObject } from "react";
import { Button, DetailTable, SlidePanel, type DetailRow } from "@/components/common";
import { HeadValues } from "@/components/site/head-values";
import { InfoBand } from "@/components/site/side-parts";
import type { CustomerDetail } from "@/lib/customers";
import { FailedBand } from "../platform-admins/admin-parts";
import { CustomerStatusBadge, formatDateTimeSeconds, TERMS_LABEL, TERMS_ORDER, WITHDRAWAL_REASON_LABEL, WITHDRAWN_TEXT } from "./customer-parts";

// 회원 상세(S-CUSTDT). 모두 읽기 전용이고 버튼은 [닫기]뿐이다. 머리 · 표 모양은 BP 마스터 상세와 같다.
// 상세를 열 때마다 api 가 열람 기록을 남긴다 — 남기지 못하면 상세를 주지 않아 실패 띠가 뜬다.
export function CustomerDetailPanel({
  open,
  detail,
  onClose,
  trigger,
}: {
  open: boolean;
  detail: { customer: CustomerDetail } | { failed: string } | null;
  onClose: () => void;
  trigger: RefObject<HTMLElement | null>;
}) {
  return (
    // 읽기 전용이라 잃을 입력이 없다 — 바탕창을 누르면 닫힌다(BP 마스터 상세와 같다)
    <SlidePanel id="customer-detail-panel" open={open} onClose={onClose} label="회원 상세" trigger={trigger} closeOnBackdrop>
      {detail && "customer" in detail ? (
        <DetailBody key={detail.customer.customerId} customer={detail.customer} onClose={onClose} />
      ) : (
        <>
          {detail && <FailedBand message={detail.failed} />}
          <div className="flex">
            <Button variant="off" onClick={onClose}>
              닫기
            </Button>
          </div>
        </>
      )}
    </SlidePanel>
  );
}

function DetailBody({ customer: c, onClose }: { customer: CustomerDetail; onClose: () => void }) {
  const withdrawn = c.status === "WITHDRAWN";
  const muted = (text: string) => <span className="text-erp-muted">{text}</span>;
  const gone = muted(WITHDRAWN_TEXT);
  const dash = muted("-");
  const at = (iso: string | null) => (iso ? formatDateTimeSeconds(iso) : dash);

  const basic: DetailRow[] = [
    { label: "상태", value: <CustomerStatusBadge status={c.status} /> },
    { label: "이름", value: withdrawn ? gone : c.name || dash },
    { label: "이메일", value: withdrawn ? gone : c.email || dash },
    { label: "휴대폰번호", value: withdrawn ? gone : c.phone || dash },
    { label: "가입일시", value: at(c.joinedAt) },
    { label: "최근 접속일시", value: at(c.lastLoginAt) },
  ];

  // 약관은 정해진 순서로 — 동의 기록이 없는 항목은 「-」
  const terms: DetailRow[] = TERMS_ORDER.map((type) => {
    const term = c.terms.find((t) => t.termsType === type);
    return {
      label: TERMS_LABEL[type],
      value: term ? (
        <span className="truncate">
          {term.version} <span className="text-erp-label">· {formatDateTimeSeconds(term.agreedAt)}</span>
        </span>
      ) : (
        dash
      ),
    };
  });
  // 만 14세 이상 확인은 가입의 필수 조건이라 따로 저장하지 않는다 — 가입일시가 확인한 일시다
  terms.push({
    label: "만 14세 이상",
    value: (
      <span className="truncate">
        확인 <span className="text-erp-label">· {formatDateTimeSeconds(c.joinedAt)}</span>
      </span>
    ),
  });

  const consent = (value: { agreed: boolean; changedAt: string | null } | undefined) =>
    withdrawn || !value ? (
      gone
    ) : (
      <span className="truncate">
        {value.agreed ? "켬" : "끔"} {value.changedAt && <span className="text-erp-label">· {formatDateTimeSeconds(value.changedAt)}</span>}
      </span>
    );
  const consents: DetailRow[] = [
    { label: "마케팅 Push", value: consent(c.consents?.marketingPush) },
    { label: "마케팅 문자(SMS)", value: consent(c.consents?.marketingSms) },
    { label: "위치기반서비스 이용동의", value: consent(c.consents?.location) },
  ];

  const withdrawal: DetailRow[] = [
    { label: "탈퇴일시", value: at(c.withdrawnAt) },
    {
      label: "탈퇴 사유",
      multiline: c.withdrawalReasons.length > 1,
      value: c.withdrawalReasons.length ? (
        <div className="py-[2px]">
          {c.withdrawalReasons.map((r) => (
            <p key={r}>{WITHDRAWAL_REASON_LABEL[r]}</p>
          ))}
        </div>
      ) : (
        dash
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-[16px]">
      {/* 머리: 첫 줄 「이름」 라벨 + 이름, 둘째 줄 「회원코드 값 | 상태 배지」 — BP 마스터 상세와 같은 모양 · 같은 sticky 여백(그 주석 참고) */}
      <div className="sticky -top-[24px] z-[1] -mx-[24px] -mt-[24px] -mb-[16px] grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-[6px] gap-y-[6px] bg-white px-[24px] pt-[24px] pb-[16px] text-[14px]">
        <span className="text-erp-label">이름</span>
        <h2 className="-ml-px text-[18px] font-semibold break-all text-erp-ink">{withdrawn ? gone : c.name || dash}</h2>
        <span className="text-erp-label">회원코드</span>
        <span>
          <HeadValues items={[{ value: <b className="font-semibold text-erp-ink">{c.customerCode}</b> }, { value: <CustomerStatusBadge status={c.status} /> }]} />
        </span>
      </div>
      {withdrawn && <InfoBand>탈퇴 회원은 회원코드와 가입·탈퇴 정보만 저장됩니다.</InfoBand>}

      <DetailTable title="기본정보" rows={basic} />
      <DetailTable title="약관 동의" rows={terms} labelWidth="w-[150px]" />
      <DetailTable title="수신 동의" rows={consents} labelWidth="w-[150px]" />
      <DetailTable title="탈퇴" rows={withdrawal} />

      <div className="flex">
        <Button variant="off" onClick={onClose}>
          닫기
        </Button>
      </div>
    </div>
  );
}
