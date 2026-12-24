"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ListToolbar, PageBar, Pagination, Select, useAction, useBackdropActive } from "@/components/common";
import { CUSTOMER_PAGE_SIZES, type CustomerPageSize } from "@/lib/customer-paging";
import type { CustomerList } from "@/lib/customers";
import { openCustomerAction, type CustomerDetailResult } from "./actions";
import { CustomerDetailPanel } from "./customer-detail-panel";
import { CustomerFilter } from "./customer-filter";
import { CustomerTable } from "./customer-table";
import { customersHref, type CustomersQuery } from "./customers-href";

// 목록 화면과 상세 슬라이드 패널을 한데 쥔다(BpMastersScreen 과 같은 틀, 등록 · 수정 · 엑셀 없음).
// 상세는 회원코드를 누를 때마다 새로 받는다 — api 가 그때마다 열람 기록을 남긴다. 목록 조건이 바뀌면(브라우저 뒤로 가기 포함) 접힌다.
export function CustomersScreen({
  list,
  noneJoined,
  query,
}: {
  list: CustomerList;
  /** 전체 회원 수 0 — 「가입한 회원이 없습니다.」 */
  noneJoined: boolean;
  query: CustomersQuery;
}) {
  const router = useRouter();
  const detailTrigger = useRef<HTMLElement | null>(null);

  const open = useAction(openCustomerAction, { text: "회원 상세를 불러오는 중입니다." });
  const opening = useRef(false);
  /** 상세를 연 회원과 그때의 목록 주소 — 주소가 바뀌면 닫는다 */
  const [opened, setOpened] = useState<{ customerId: number; href: string } | null>(null);
  // 상세를 닫아도 패널이 밀려 나가는 동안(0.25초)은 마지막 내용을 그대로 보이고, 다 닫히면 가리지 않은 개인정보를 화면에서 비운다.
  const [shown, setShown] = useState<CustomerDetailResult | null>(null);
  const href = customersHref(query);
  if (opened && opened.href !== href) setOpened(null);
  const selected = opened?.href === href ? opened.customerId : undefined;
  useEffect(() => {
    if (selected !== undefined) return;
    const timer = setTimeout(() => setShown(null), 300);
    return () => clearTimeout(timer);
  }, [selected]);

  const go = (next: Partial<CustomersQuery>) => router.push(customersHref({ ...query, ...next }), { scroll: false });
  const openDetail = async (customerId: number, from: HTMLElement) => {
    // 빠르게 두 번 눌러도 열람 기록은 한 건
    if (opening.current) return;
    opening.current = true;
    detailTrigger.current = from;
    try {
      const result = await open(customerId).catch((error: unknown) => {
        console.error("회원 상세 조회 호출 실패", error);
        return { failed: "상세를 열지 못했습니다. 다시 시도해 주세요." };
      });
      if ("ok" in result) return; // 로그인 만료 — useAction 이 팝업으로 알린다
      setShown(result);
      setOpened({ customerId, href });
    } finally {
      opening.current = false;
    }
  };
  const closeDetail = () => setOpened(null);

  // 바탕창이 떠 있는 동안 목록 · 필터를 inert 로 뺀다(bp-masters-screen.tsx 와 같다)
  const backdropActive = useBackdropActive();

  return (
    <>
      <div className="contents" inert={backdropActive}>
        <PageBar title="회원 정보 관리" />
      </div>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <div className="contents" inert={backdropActive}>
          <CustomerFilter query={query} onApply={(next) => go({ ...next, page: 1 })} />
          <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-[12px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px] [&>:not([data-table-scroll])]:shrink-0">
            <ListToolbar total={list.total}>
              <div className="w-[80px] shrink-0">
                <Select
                  aria-label="페이지당 건수"
                  value={String(query.pageSize)}
                  onChange={(e) => go({ pageSize: Number(e.target.value) as CustomerPageSize, page: 1 })}
                >
                  {CUSTOMER_PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </Select>
              </div>
            </ListToolbar>
            <CustomerTable rows={list.items} selected={selected} onOpen={openDetail} noneJoined={noneJoined} />
            <div className="pt-[14px]">
              <Pagination page={query.page} totalPages={Math.max(1, Math.ceil(list.total / query.pageSize))} onPageChange={(page) => go({ page })} />
            </div>
          </main>
        </div>

        <CustomerDetailPanel open={selected !== undefined} detail={shown} onClose={closeDetail} trigger={detailTrigger} />
      </div>
    </>
  );
}
