import { unstable_rethrow } from "next/navigation";
import { authHeaders, deniedMessageOf, getEnum, request } from "@/lib/api";
import type { ContractFormLabels } from "./contract-form";
import type { MinimumWage, TaxFreeLimits } from "./contract-form-model";

/** 근무지 선택지 — isHq 는 본사 점포(2026-11-17 본사 점포 설계, 권한이 있는 계정에만 온다). 선택칸에 「[본사] 상호」로 보인다 */
export type StoreOption = { storeId: number; name: string; isHq?: boolean };

/**
 * 작성 · 이어 쓰기 화면이 같이 쓰는 선택지. 근무지 · 최저임금은 관리자 토큰으로만 받는다 — 근무지는 탭 BP 의 점포다
 * (GET /contracts/store-options, WHALEERP-638. authHeaders 가 X-Bp-Code-Id 를 싣는다).
 * 세션이 없으면 빈 목록과 signedIn=false 로 그리고 저장을 막는다(로그인 만료는 request() 가 로그인 화면으로 보낸다). api 의 거절(BP 를 고르지 않은 플랫폼 계정 400 ·
 * 작성 · 수정 권한 없음 403 · 없는 BP 404)은 오류 화면 대신 그 문장(denied)을 화면이 폼 자리에 보인다. 이어 쓰기 · 재계약은
 * 같은 탭 BP 로 계약을 먼저 읽어, 없는 BP 면 그 404 로 찾을 수 없음 화면이 된다.
 * 지금 최저임금(공통코드 하나, WHALEERP-595)은 시급 칸 도움말 · 수습 중 시급 확인에만 쓴다 — 받지 못하면(권한 없음 403 · 그 밖의
 * 실패) null 로 화면을 그대로 그리고, 저장하면 api 가 같은 값으로 다시 본다. 식대 · 자가운전보조금 비과세 상한(공통코드,
 * WHALEERP-817)도 같다 — 두 칸의 입력 상한에만 쓴다.
 */
export async function loadFormData(): Promise<{
  stores: StoreOption[];
  labels: ContractFormLabels;
  signedIn: boolean;
  denied: string | null;
  minimumWage: MinimumWage | null;
  taxFreeLimits: TaxFreeLimits | null;
}> {
  const [employmentType, weekday, payMonth, payMethod, contractStatus, contractMethod, attachmentFileType, gender, headers] = await Promise.all([
    getEnum("EmploymentType"),
    getEnum("Weekday"),
    getEnum("PayMonth"),
    getEnum("PayMethod"),
    getEnum("ContractStatus"),
    getEnum("ContractMethod"),
    getEnum("AttachmentFileType"),
    getEnum("Gender"),
    authHeaders(),
  ]);
  const labels = { employmentType, weekday, payMonth, payMethod, contractStatus, contractMethod, attachmentFileType, gender };
  if (!headers.Authorization) return { stores: [], labels, signedIn: false, denied: null, minimumWage: null, taxFreeLimits: null };
  try {
    // api 의 거절(BP 를 고르지 않음 400 · 권한 403 · 없는 BP 404)은 근무지 선택지와 같은 안내가 그려진다. 그 밖의 실패는
    // 검사 · 도움말 · 입력 상한이 조용히 빠지므로 남긴다
    const optional =
      (what: string) =>
      (e: unknown): null => {
        unstable_rethrow(e); // 로그인 만료 이동(request())은 삼키지 않는다
        if (deniedMessageOf(e) === null) console.error(`[contracts] ${what} 조회 실패`, e);
        return null;
      };
    const [{ items }, minimumWage, taxFreeLimits] = await Promise.all([
      request<{ items: StoreOption[] }>("/contracts/store-options?pageSize=200", { headers }),
      request<MinimumWage>("/contracts/minimum-wage", { headers }).catch(optional("최저임금")),
      request<TaxFreeLimits>("/contracts/tax-free-limits", { headers }).catch(optional("비과세 상한")),
    ]);
    return { stores: items, labels, signedIn: true, denied: null, minimumWage, taxFreeLimits };
  } catch (e) {
    const denied = deniedMessageOf(e);
    if (denied !== null) return { stores: [], labels, signedIn: true, denied, minimumWage: null, taxFreeLimits: null };
    throw e;
  }
}
