"use client";

import { useState } from "react";
import { DateField, FieldMessage, FilterPanel, FilterSection, Radio, SearchField, Select } from "@/components/common";
import {
  CUSTOMER_SEARCH_TYPES,
  CUSTOMER_STATUSES,
  isJoinedPeriodReversed,
  JOINED_PERIOD_REVERSED,
  type CustomerSearchType,
  type CustomerStatus,
} from "@/lib/customer-paging";
import { CUSTOMER_STATUS_LABEL } from "./customer-parts";
import type { CustomersQuery } from "./customers-href";

// 왼쪽 필터(S-CUSTLS). BP 마스터 필터와 같은 틀 — 검색 기준 하나를 선택하고 검색어를 넣어 Enter · 돋보기로 건다.
// 상태 · 가입일 기간은 선택하는 즉시 건다. 조건은 모두 AND, 처음엔 조건 없이 전체를 본다. [초기화]는 필터 머리에 있다.
type Filters = Pick<CustomersQuery, "status" | "searchType" | "keyword" | "joinedFrom" | "joinedTo">;

const STATUSES: { value: CustomerStatus | undefined; label: string }[] = [{ value: undefined, label: "전체" }, ...CUSTOMER_STATUSES.map((s) => ({ value: s, label: CUSTOMER_STATUS_LABEL[s] }))];

export function CustomerFilter({ query, onApply }: { query: CustomersQuery; onApply: (filters: Filters) => void }) {
  const current: Filters = { status: query.status, searchType: query.searchType, keyword: query.keyword, joinedFrom: query.joinedFrom, joinedTo: query.joinedTo };
  const [searchType, setSearchType] = useState<CustomerSearchType>(query.searchType);
  const [keyword, setKeyword] = useState(query.keyword ?? "");
  // 초기화하면 날짜 칸을 새로 그린다 — 입력 중이던 글자까지 비운다
  const [resets, setResets] = useState(0);
  // 초기화 · 뒤로 가기로 주소의 검색 조건이 바뀌면 칸도 따라간다
  const [shown, setShown] = useState({ searchType: query.searchType, keyword: query.keyword });
  if (shown.searchType !== query.searchType || shown.keyword !== query.keyword) {
    setShown({ searchType: query.searchType, keyword: query.keyword });
    setSearchType(query.searchType);
    setKeyword(query.keyword ?? "");
  }

  const apply = (patch: Partial<Filters>) => onApply({ ...current, ...patch });
  const applied = !!query.keyword || !!query.status || !!query.joinedFrom || !!query.joinedTo;

  return (
    <FilterPanel
      applied={applied}
      onReset={() => {
        setSearchType("CODE");
        setKeyword("");
        setResets((n) => n + 1);
        onApply({ status: undefined, searchType: "CODE", keyword: undefined, joinedFrom: undefined, joinedTo: undefined });
      }}
    >
      <FilterSection label="검색" tight>
        <div className="flex flex-col gap-[6px]">
          <Select
            aria-label="검색 기준"
            value={searchType}
            onChange={(e) => {
              const next = e.target.value as CustomerSearchType;
              setSearchType(next);
              // 검색어가 걸려 있으면 바꾼 기준과 지금 칸의 글자로 바로 다시 찾는다
              if (query.keyword) apply({ searchType: next, keyword: keyword.trim() || undefined });
            }}
          >
            {CUSTOMER_SEARCH_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
          <SearchField
            value={keyword}
            onValueChange={setKeyword}
            onSearch={(v) => apply({ searchType, keyword: v.trim() || undefined })}
            placeholder="검색어 입력"
            aria-label="검색어"
            maxLength={50}
          />
        </div>
      </FilterSection>
      <FilterSection label="상태">
        {STATUSES.map((s) => (
          <Radio key={s.label} name="customer-status" label={s.label} checked={query.status === s.value} onChange={() => apply({ status: s.value })} />
        ))}
      </FilterSection>
      <FilterSection label="가입일" tight last>
        <div className="flex flex-col gap-[6px]">
          <DateField key={`from-${query.joinedFrom}-${resets}`} aria-label="가입일 시작" value={query.joinedFrom ?? ""} onChange={(v) => apply({ joinedFrom: v || undefined })} />
          <DateField key={`to-${query.joinedTo}-${resets}`} aria-label="가입일 끝" value={query.joinedTo ?? ""} onChange={(v) => apply({ joinedTo: v || undefined })} />
        </div>
        <FieldMessage id="customer-joined-period" message={isJoinedPeriodReversed(query) ? JOINED_PERIOD_REVERSED : undefined} />
      </FilterSection>
    </FilterPanel>
  );
}
