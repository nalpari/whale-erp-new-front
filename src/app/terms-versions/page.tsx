import { unstable_rethrow } from "next/navigation";
import { deniedMessageOf, getEnum } from "@/lib/api";
import { kstToday } from "@/lib/staff-members";
import { getTermsTypes, getTermsVersion, getTermsVersions } from "@/lib/terms-versions";
import { idParam, pickType, pickVersion } from "@/lib/terms-version-view";
import { TermsScreen } from "./terms-screen";

// 이용약관 관리(/terms-versions, 플랫폼 시스템관리 · F-OFBCVL). 목업 docs/mockup/system/terms.html · 데모 system/terms.mjs 를 옮겼다(결정은 목업 머리 주석 Q1~Q6).
// 왼쪽은 약관 유형(공통코드 TERMS_TYPE), 오른쪽 위는 고른 유형의 버전 목록, 아래는 고른 버전의 정보 · 본문이다. 고른 유형 · 버전은 주소(?type · ?id)에 둔다.
// 플랫폼 계정(PM · PA)만 들어온다 — BP 계정 · 메뉴 권한 없음은 api 가 403 을 주고 error.tsx 가 받는다. 메뉴는 api 마이그레이션이 넣는다.
// 상태(적용 중 · 시행 예정 · 지난 버전)는 api 가 시행일로 셈해 주고 한글은 GET /enums/TermsVersionState 다. 새 버전은 시행일에 전환 배치(매시 정각)가 켠다.
export default async function TermsVersionsPage({ searchParams }: PageProps<"/terms-versions">) {
  const params = await searchParams;
  const [types, states, channels] = await Promise.all([getTermsTypes(), getEnum("TermsVersionState"), getEnum("TermsAgreementChannel")]);
  const type = pickType(types.items, params.type);
  const versions = type ? await getTermsVersions(type.termsTypeCode) : { items: [], total: 0 };
  const selected = pickVersion(versions.items, idParam(params.id));
  // 고른 버전의 본문만 못 불러오면 화면 전체를 오류로 넘기지 않는다 — 목록은 그대로 그리고 아래 칸만 실패를 보인다(공통코드 관리와 같다).
  // 다시 해도 같은 거절(404 그사이 지워짐 · 403 권한 빠짐)은 api 문구를, 그 밖(5xx · 끊김)은 「잠시 후 다시」를 보인다.
  let detailError: string | null = null;
  const detail = selected
    ? await getTermsVersion(selected.termsVersionId).catch((error: unknown) => {
        unstable_rethrow(error); // 로그인 만료 이동(request())은 삼키지 않는다
        console.error("약관 버전 상세 조회 실패", selected.termsVersionId, error);
        detailError = deniedMessageOf(error) ?? "약관 본문을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
        return null;
      })
    : null;

  return (
    <TermsScreen
      // 유형 · 버전을 바꾸면 열려 있던 팝업 · 실패 띠를 남기지 않는다
      key={`${type?.termsTypeCode}|${selected?.termsVersionId}`}
      today={kstToday()}
      types={types.items}
      type={type}
      versions={versions.items}
      selected={selected}
      detail={detail}
      detailError={detailError}
      states={states}
      channels={channels}
    />
  );
}
