"use client";

import type { ReactNode } from "react";
import { DataTable, type Column } from "@/components/common";
import type { Customer } from "@/lib/customers";
import { WithIcon } from "../platform-admins/admin-table";
import { CustomerStatusBadge, formatDateTimeSeconds, WITHDRAWN_TEXT } from "./customer-parts";

// 회원 목록 표(S-CUSTLS). 회원코드를 누르면 상세 패널이 열린다(BP 마스터 목록의 상호명처럼 굵은 파란 링크).
// 이름 · 이메일 · 휴대폰번호는 api 가 가린 값이다. 탈퇴 회원은 세 칸이 「탈퇴로 삭제됨」, 줄 글자는 회색(코드 링크 · 상태 배지 제외).
export function CustomerTable({
  rows,
  selected,
  onOpen,
  noneJoined,
}: {
  rows: Customer[];
  /** 상세를 연 회원 — 그 줄에 바탕을 깐다 */
  selected?: number;
  onOpen: (customerId: number, from: HTMLElement) => void;
  /** 가입한 회원이 없다(전체 회원 수 0) — 「가입한 회원이 없습니다.」 */
  noneJoined?: boolean;
}) {
  const gone = <span className="text-erp-muted">{WITHDRAWN_TEXT}</span>;
  const withdrawn = (c: Customer) => c.status === "WITHDRAWN";
  const dim = (c: Customer, node: ReactNode) => (withdrawn(c) ? <span className="text-erp-muted">{node}</span> : node);

  const columns: Column<Customer>[] = [
    {
      header: "회원코드",
      width: "w-[130px]",
      cell: (c) => (
        <button
          type="button"
          aria-controls="customer-detail-panel"
          aria-expanded={selected === c.customerId}
          onClick={(e) => onOpen(c.customerId, e.currentTarget)}
          className="max-w-full truncate font-semibold text-erp-link hover:underline"
        >
          {c.customerCode}
        </button>
      ),
    },
    { header: "상태", width: "w-[100px]", cell: (c) => <CustomerStatusBadge status={c.status} /> },
    { header: "이름", width: "w-[120px]", cell: (c) => (withdrawn(c) ? gone : c.maskedName ?? "") },
    { header: "이메일", width: "w-[240px]", align: "left", cell: (c) => (withdrawn(c) ? gone : c.maskedEmail ? <WithIcon icon="mail">{c.maskedEmail}</WithIcon> : "") },
    { header: "휴대폰번호", width: "w-[160px]", align: "left", cell: (c) => (withdrawn(c) ? gone : c.maskedPhone ? <WithIcon icon="phone">{c.maskedPhone}</WithIcon> : "") },
    { header: "가입일시", width: "w-[170px]", cell: (c) => dim(c, formatDateTimeSeconds(c.joinedAt)) },
  ];

  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(c) => c.customerId}
      rowState={(c) => (c.customerId === selected ? "selected" : undefined)}
      empty={noneJoined ? "가입한 회원이 없습니다." : "조건에 맞는 회원이 없습니다."}
      fillEmpty
      scroll
    />
  );
}
