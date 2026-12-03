"use server";

import { revalidatePath } from "next/cache";
import { actionFailure, type ActionResult } from "@/lib/api";
import { historyPageSizeOf } from "@/lib/history-paging";
import {
  createTermsVersion,
  deleteTermsVersion,
  getTermsAgreements,
  updateTermsVersion,
  type CreateTermsVersionInput,
  type TermsAgreementChannel,
  type TermsAgreementList,
  type UpdateTermsVersionInput,
} from "@/lib/terms-versions";

// 이용약관 관리 — 등록 · 수정 · 삭제 · 동의 이력. 메뉴 권한 · 플랫폼 계정 · 시행 예정만 고치고 지우기는 api 가 동작마다 본다.
// api 의 400 · 404 · 409 문구는 그대로 보인다(actionFailure). server action 은 공개 엔드포인트라 id 가 int4 양의 정수인지만 다시 본다.

const PATH = "/terms-versions";
const FEATURE = { feature: "약관 버전" };
const CHANNELS: readonly TermsAgreementChannel[] = ["SIGNUP", "FIRST_LOGIN", "REAGREEMENT", "TERMS_CHANGED"];
const KEYWORD_MAX = 50;

const validId = (id: number) => Number.isInteger(id) && id >= 1 && id <= 2_147_483_647;
const NOT_FOUND = { ok: false as const, status: 404, message: "약관 버전을 찾을 수 없습니다.", messages: ["약관 버전을 찾을 수 없습니다."] };

/** 저장이 끝났으면 유형 · 목록 · 상세를 새로 받는다. 무효화가 실패해도 저장은 끝났으므로 성공으로 돌려준다 — 못 마쳤으면 화면이 router.refresh 한다 */
function refresh(): boolean {
  try {
    revalidatePath(PATH);
    return true;
  } catch (error) {
    console.error("이용약관 관리 화면 갱신 실패", error);
    return false;
  }
}

export async function createTermsVersionAction(input: CreateTermsVersionInput): Promise<ActionResult<{ termsVersionId: number; refreshed: boolean }>> {
  try {
    const { termsVersionId } = await createTermsVersion(input);
    return { ok: true, termsVersionId, refreshed: refresh() };
  } catch (error) {
    return actionFailure(error, "등록", { ...FEATURE, termsTypeCode: input.termsTypeCode, version: input.version });
  }
}

export async function updateTermsVersionAction(id: number, input: UpdateTermsVersionInput): Promise<ActionResult<{ refreshed: boolean }>> {
  if (!validId(id)) return NOT_FOUND;
  try {
    await updateTermsVersion(id, input);
    return { ok: true, refreshed: refresh() };
  } catch (error) {
    return actionFailure(error, "수정", { ...FEATURE, id });
  }
}

export async function deleteTermsVersionAction(id: number): Promise<ActionResult<{ refreshed: boolean }>> {
  if (!validId(id)) return NOT_FOUND;
  try {
    await deleteTermsVersion(id);
    return { ok: true, refreshed: refresh() };
  } catch (error) {
    return actionFailure(error, "삭제", { ...FEATURE, id });
  }
}

/** 동의 이력 한 쪽. 쪽 크기는 20 · 50 만, 경로는 enum 값만, 검색어는 50자까지 — 그 밖은 기본값으로 바꿔 보낸다 */
export async function getTermsAgreementsAction(
  id: number,
  query: { page: number; pageSize: number; keyword: string; channel: string },
): Promise<ActionResult<TermsAgreementList>> {
  if (!validId(id)) return NOT_FOUND;
  const channel = CHANNELS.find((c) => c === query.channel);
  try {
    return {
      ok: true,
      ...(await getTermsAgreements(id, {
        page: Number.isInteger(query.page) && query.page >= 1 ? query.page : 1,
        pageSize: historyPageSizeOf(query.pageSize),
        keyword: query.keyword.trim().slice(0, KEYWORD_MAX) || undefined,
        channel,
      })),
    };
  } catch (error) {
    return actionFailure(error, "동의 이력 조회", { ...FEATURE, id });
  }
}
