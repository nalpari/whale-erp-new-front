"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ListToolbar, PageBar, Pagination, Select, useBackdropActive } from "@/components/common";
import { CUSTOMER_PAGE_SIZES, type CustomerPageSize } from "@/lib/customer-paging";
import type { CustomerDetail, CustomerList } from "@/lib/customers";
import { CustomerDetailPanel } from "./customer-detail-panel";
import { CustomerFilter } from "./customer-filter";
import { CustomerTable } from "./customer-table";
import { customersHref, type CustomersQuery } from "./customers-href";

// 목록 화면과 상세 슬라이드 패널을 한데 쥔다(BpMastersScreen 과 같은 틀, 등록 · 수정 · 엑셀 없음).
// 상세를 열고 닫는 것은 주소(?customer=)로 한다 — 서버가 그 회원을 불러 detail 로 넘긴다. 브라우저 뒤로 가기로 상세가 접힌다.
export function CustomersScreen({
  list,
  noneJoined,
  query,
  detail,
}: {
  list: CustomerList;
  /** 전체 회원 수 0 — 「가입한 회원이 없습니다.」 */
  noneJoined: boolean;
  query: CustomersQuery;
  detail: { customer: CustomerDetail } | { failed: string } | null;
}) {
  const router = useRouter();
  const detailTrigger = useRef<HTMLElement | null>(null);

  // 상세를 닫아도 패널이 밀려 나가는 동안은 마지막 내용을 그대로 보인다.
  const [shown, setShown] = useState(detail);
  if (detail && detail !== shown) setShown(detail);

  const go = (next: Partial<CustomersQuery>) => router.push(customersHref({ ...query, ...next }), { scroll: false });
  const openDetail = (customerId: number, from: HTMLElement) => {
    detailTrigger.current = from;
    go({ customer: customerId });
  };
  const closeDetail = () => go({ customer: undefined });

  // 바탕창이 떠 있는 동안 목록 · 필터를 inert 로 뺀다(bp-masters-screen.tsx 와 같다)
  const backdropActive = useBackdropActive();

  return (
    <>
      <div className="contents" inert={backdropActive}>
        <PageBar title="회원 정보 관리" />
      </div>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <div className="contents" inert={backdropActive}>
          <CustomerFilter query={query} onApply={(next) => go({ ...next, page: 1, customer: undefined })} />
          <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
            <ListToolbar total={list.total}>
              <div className="w-[80px] shrink-0">
                <Select
                  aria-label="페이지당 건수"
                  value={String(query.pageSize)}
                  onChange={(e) => go({ pageSize: Number(e.target.value) as CustomerPageSize, page: 1, customer: undefined })}
                >
                  {CUSTOMER_PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </Select>
              </div>
            </ListToolbar>
            <CustomerTable rows={list.items} selected={query.customer} onOpen={openDetail} noneJoined={noneJoined} />
            <div className="pt-[14px]">
              <Pagination page={query.page} totalPages={Math.max(1, Math.ceil(list.total / query.pageSize))} onPageChange={(page) => go({ page, customer: undefined })} />
            </div>
          </main>
        </div>

        <CustomerDetailPanel open={Boolean(query.customer)} detail={shown} onClose={closeDetail} trigger={detailTrigger} />
      </div>
    </>
  );
}
