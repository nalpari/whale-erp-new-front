// 이용약관 관리 데이터 접근(/terms-versions, 플랫폼 시스템관리). api 는 whale-erp-api `/terms-versions` 다.
// 플랫폼 계정(PM · PA)만 부를 수 있다 — BP 계정 · 메뉴 권한 없음은 api 가 403 을 준다. 토큰은 authHeaders() 가 붙인다.
// 타입은 손으로 짓지 않고 api 의 openapi.json 에서 만든 것(api-types.generated.ts)을 쓴다.
// 상태(적용 중 · 시행 예정 · 지난 버전)는 api 가 시행일로 셈해 준다 — 화면이 다시 셈하지 않는다.
import type { components } from "./api-types.generated";
import { authHeaders, request, send } from "./api";

type Schemas = components["schemas"];
export type TermsTypeSummary = Schemas["TermsTypeSummaryResponseDto"];
export type TermsTypeList = Schemas["TermsTypeListResponseDto"];
export type TermsVersionBrief = Schemas["TermsVersionBriefResponseDto"];
export type ManagedTermsVersion = Schemas["ManagedTermsVersionResponseDto"];
export type ManagedTermsVersionList = Schemas["ManagedTermsVersionListResponseDto"];
export type ManagedTermsVersionDetail = Schemas["ManagedTermsVersionDetailResponseDto"];
export type TermsVersionState = Schemas["TermsVersionState"];
export type TermsAgreement = Schemas["TermsAgreementResponseDto"];
export type TermsAgreementList = Schemas["TermsAgreementListResponseDto"];
export type TermsAgreementChannel = Schemas["TermsAgreementChannel"];
export type CreateTermsVersionInput = Schemas["CreateTermsVersionDto"];
export type UpdateTermsVersionInput = Schemas["UpdateTermsVersionDto"];

const get = async <T>(path: string): Promise<T> => request<T>(path, { headers: await authHeaders() });

/** GET /terms-versions/types — 왼쪽 약관 유형(공통코드 TERMS_TYPE 순서), 유형마다 적용 중 · 가장 이른 시행 예정 버전 */
export async function getTermsTypes(): Promise<TermsTypeList> {
  return get("/terms-versions/types");
}

/** GET /terms-versions?termsTypeCode= — 한 유형의 버전 모두, 버전 번호가 높은 것부터. 없는 유형이면 400 */
export async function getTermsVersions(termsTypeCode: string): Promise<ManagedTermsVersionList> {
  return get(`/terms-versions?${new URLSearchParams({ termsTypeCode })}`);
}

/** GET /terms-versions/:id — 목록 한 줄 + 본문(Markdown). 없거나 지운 버전이면 404 */
export async function getTermsVersion(id: number): Promise<ManagedTermsVersionDetail> {
  return get(`/terms-versions/${id}`);
}

export type TermsAgreementQuery = { page: number; pageSize: number; keyword?: string; channel?: TermsAgreementChannel };

/** GET /terms-versions/:id/agreements — 그 버전의 동의 이력, 늦게 동의한 것부터. 빈 검색어 · 경로는 보내지 않는다 */
export async function getTermsAgreements(id: number, { page, pageSize, keyword, channel }: TermsAgreementQuery): Promise<TermsAgreementList> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (keyword) query.set("keyword", keyword);
  if (channel) query.set("channel", channel);
  return get(`/terms-versions/${id}/agreements?${query}`);
}

/** POST /terms-versions — 꺼진 채로 들어가고 시행일 0시 배치가 켠다 */
export async function createTermsVersion(body: CreateTermsVersionInput): Promise<{ termsVersionId: number }> {
  return send("/terms-versions", "POST", body);
}

/** PUT /terms-versions/:id — 시행 예정 버전만(아니면 409). 제목 · 시행일 · 본문 · 재동의 여부를 통째로 바꾼다 */
export async function updateTermsVersion(id: number, body: UpdateTermsVersionInput): Promise<void> {
  await send(`/terms-versions/${id}`, "PUT", body);
}

/** DELETE /terms-versions/:id — 시행 예정 버전만(아니면 409). 삭제 표시만 하고 그 번호는 다시 쓰지 않는다 */
export async function deleteTermsVersion(id: number): Promise<void> {
  await send(`/terms-versions/${id}`, "DELETE");
}
