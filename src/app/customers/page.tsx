import { unstable_rethrow } from "next/navigation";
import { getCustomer, getCustomers, type CustomerDetail, type CustomerList } from "@/lib/customers";
import { isJoinedPeriodReversed } from "@/lib/customer-paging";
import { parseCustomersQuery } from "./customers-href";
import { CustomersScreen } from "./customers-screen";

// 픽업오더 회원 정보 관리(MN000202 · 목록 S-CUSTLS · 상세 S-CUSTDT). BP 마스터 계정 관리와 같은 틀 — 왼쪽 필터, 오른쪽 목록,
// 상세는 목록 위로 밀려 나오는 슬라이드 패널이다. 조회 전용(등록 · 엑셀 없음).
// 목록 조건과 연 상세는 주소에 둔다(customers-href.ts). 상세만 못 불러오면 목록은 그대로 두고 패널에서 알린다.
export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const query = parseCustomersQuery(await searchParams);
  // 가입일 끝이 시작보다 앞이면 api 를 부르지 않는다 — 필터 칸 아래에 알린다(가격 변경 이력과 같다)
  const reversed = isJoinedPeriodReversed(query);
  const skipped: CustomerList = { items: [], total: 0, totalCount: 0 };
  const [list, detail] = await Promise.all([reversed ? skipped : getCustomers(query), query.customer ? loadDetail(query.customer) : null]);
  // 빈 목록 문구는 api 의 전체 회원 수(totalCount)로 가른다 — 기간이 뒤집혀 부르지 않았으면 「조건에 맞는 …」
  return <CustomersScreen list={list} noneJoined={!reversed && list.totalCount === 0} query={query} detail={detail} />;
}

/** 상세를 못 불러오면 패널은 열되 실패 띠로 알린다(S-CUSTDT — 열람 기록을 남기지 못한 경우도 같다). */
async function loadDetail(customerId: number): Promise<{ customer: CustomerDetail } | { failed: string }> {
  try {
    return { customer: await getCustomer(customerId) };
  } catch (error) {
    unstable_rethrow(error); // 로그인 만료 이동(request())은 삼키지 않는다
    console.error("회원 상세 조회 실패", customerId, error);
    return { failed: "상세를 열지 못했습니다. 다시 시도해 주세요." };
  }
}
