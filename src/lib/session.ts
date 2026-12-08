// next/* 를 import 하지 않는다 — proxy 도 이 파일을 쓴다. api.ts 가 다시 export 한다.
import type { components } from "./api-types.generated";

export const SESSION_COOKIE = "session";

/** 로그인마다 새로 만드는 값. 브라우저 저장소(browser-storage.ts)가 이 로그인 것인지 가른다. 화면이 읽어야 해서 httpOnly 가 아니다. */
export const LOGIN_KEY_COOKIE = "login-key";

/** api 접근 토큰 수명. 응답에 만료 시각이 없어 발급 시각 + 이 값으로 잡는다. */
export const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;

/**
 * 쿠키에 담는 값. 토큰은 Next 서버만 읽는다(httpOnly). 계정 이름·BP 상호는 login-info 로 그리므로 여기 두지 않는다.
 * 권한 유형 · 소속 BP 는 어디로 보낼지 고르는 데만 쓴다(자기 홈 — proxy · 공개 화면 링크, BP · 가맹 계정의 남의 BP 주소 → 소속 BP) — 데이터 권한은 api 가 토큰으로 다시 확인한다.
 */
export interface Session {
  accessToken: string;
  refreshToken: string;
  /** 접근 토큰이 끝나는 시각(ms). proxy 가 이보다 50분 앞서(받은 지 10분 뒤부터) 갱신한다. */
  accessTokenExpiresAt: number;
  roleTypeCode: string;
  /** 소속 BP. 이 칸이 생기기 전(2026-10-21)에 로그인한 세션에는 없다 — 그때는 SessionGate 가 보낸다. */
  bpCodeId?: number;
}

// shortcut: 생성 타입(api-types.generated.ts)에 /auth/admin/* · code-items 가 아직 없어 api 응답 타입을 손으로 적었다. api openapi.json 에 들어오면 생성 타입으로 바꾼다.
/** account.bp — 소속 BP. 로그인 뒤 브라우저에 두는 BP 데이터는 bpCodeId 로 구분한다. */
export interface AccountBp {
  bpCodeId: number;
  bpCode: string;
  tradeName: string;
  isPlatform: boolean;
}

/** POST /auth/admin/login 200 */
export interface AdminLoginResponse {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  account: {
    adminAccountId: number;
    loginId: string;
    name: string | null;
    roleTypeCode: string;
    bp: AccountBp;
    isPasswordChangeRequired: boolean;
  };
}

/** POST /auth/admin/refresh 200 */
export interface AdminRefreshResponse {
  accessToken: string;
  refreshTokenExpiresAt: string;
}

/** GET /auth/admin/login-info 200 — 부른 시점의 현재 값. 로그인마다 한 번만 부른다. */
export interface LoginInfo {
  account: LoginInfoAccount;
  /** 조회 권한이 있는 메뉴 트리(최대 3단계). 표시 순서대로. */
  menus: AdminMenu[];
  /** 관리 점포. 플랫폼 계정은 빈 목록. */
  stores: AdminStore[];
  codes: Codes;
}

export interface LoginInfoAccount {
  adminAccountId: number;
  loginId: string;
  name: string | null;
  email: string | null;
  roleTypeCode: string;
  bp: AccountBp;
  isPasswordChangeRequired: boolean;
  temporaryPasswordExpiresAt: string | null;
  isTermsAgreementRequired: boolean;
  /**
   * 다시 동의할 약관(이용약관 · 개인정보 수집·이용 순) — 동의한 버전이 지금 적용 중인 버전과 다른 것. 비어 있지 않으면 재동의 팝업을 띄운다
   * (TermsReagreementDialog). 첫 로그인 동의 대상(isTermsAgreementRequired)이면 api 가 늘 [] 를 준다.
   * 이 칸이 생기기 전에 저장한 로그인 정보(브라우저 저장소)에는 없어 선택 칸으로 둔다 — 없으면 [] 로 읽는다(reagreementTermsOf).
   */
  reagreementTerms?: ReagreementTerm[];
}

/** login-info account.reagreementTerms 의 한 줄 — api openapi 의 AdminReagreementTermsDto 그대로(칸이 바뀌면 컴파일이 알린다) */
export type ReagreementTerm = components["schemas"]["AdminReagreementTermsDto"];

export interface AdminMenu {
  /** MN+6자리. 업무 API 의 메뉴 권한 판정도 이 코드로 한다. */
  menuCode: string;
  /** 이 메뉴가 속한 서비스 — 공통코드 SERVICE(WHALE_ERP · PLATFORM). 탭의 서비스에 맞는 메뉴만 보일 때 쓴다. */
  serviceCode: string;
  name: string;
  url: string | null;
  depth: number;
  /** 하위 메뉴로 가는 길로만 들어간 상위 메뉴는 모두 false. */
  permission: { read: boolean; create: boolean; update: boolean; delete: boolean };
  children: AdminMenu[];
}

/**
 * GET /bp-codes 의 items — 플랫폼 계정이 고를 고객 BP(사용 · 미사용 · 탈퇴, 삭제 · 플랫폼 BP 제외).
 * shortcut: api #72 가 openapi.json 에 싣기 전이라 손으로 적었다. 실린 뒤에는 api-types.generated.ts 의 타입으로 바꾼다.
 */
export interface BpOption {
  bpCodeId: number;
  bpCode: string;
  tradeName: string;
  accountStatusCode: string;
}

/** login-info 의 stores · GET /bp-codes/{bpCodeId}/stores 의 items */
export interface AdminStore {
  storeId: number;
  storeCode: string;
  name: string;
  storeTypeCode: string;
  storeStatusCode: string;
  /**
   * 본사 점포 — BP 가입 때 api 가 만드는 가상의 점포(직영, BP 마다 하나). 다른 점포처럼 권한 · 매칭으로 온다 — BP 마스터 · 플랫폼 계정과 본사에 매칭된(또는 전체 점포) BP 관리자(2026-11-17 사용자 결정).
   * 점포 수 · 점포 없음 판정 · 직영 범위와 상단 점포 범위 선택(헤더)에서 빼고, 점포를 고르는 칸에는 「[본사] 상호」로 보인다(store-scope.ts). 칸이 없는 응답은 본사가 아니다.
   */
  isHq?: boolean;
}

/** GET /public-code-items?groups= · GET /bp-codes/{bpCodeId}/code-items 의 codes 값 */
export interface CodeValue {
  value: string;
  label: string;
  order: number;
}

/** 그룹 코드 → 상세 코드 목록. 없거나 사용하지 않는 그룹은 [] */
export type Codes = Record<string, CodeValue[]>;

/** 쿠키 값 → Session. 손상됐거나 모양이 다르면 로그아웃으로 본다. */
export function parseSession(raw: string | undefined): Session | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<Session>;
    // 만료 시각이 숫자가 아니면 proxy 의 갱신 비교가 NaN 이 되어 끝난 토큰을 그대로 통과시킨다.
    if (
      !(
        typeof s.accessToken === "string" &&
        typeof s.refreshToken === "string" &&
        typeof s.roleTypeCode === "string" &&
        typeof s.accessTokenExpiresAt === "number"
      )
    )
      return null;
    // 소속 BP 가 없거나 모양이 틀리면 그 칸만 버린다 — 옛 세션도 로그아웃시키지 않는다(SessionGate 가 대신 보낸다).
    const { bpCodeId, ...rest } = s as Session;
    return Number.isInteger(bpCodeId) && bpCodeId! > 0 ? { ...rest, bpCodeId } : rest;
  } catch {
    return null;
  }
}

export function sessionCookie(session: Session) {
  return {
    name: SESSION_COOKIE,
    value: JSON.stringify(session),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // maxAge 를 두지 않는다 — 브라우저를 닫으면 로그아웃된다. 1시간 만료는 api 가 지키고, 끊기면 proxy 가 갱신 401 로 /login 에 보낸다.
  };
}

export const DEVICE_COOKIE = "device-id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * 로그인 때 api 에 넘기는 기기 구분값(deviceInformation). api 는 같은 값으로 다시 로그인하면 그 기기의 앞 세션을 끊는다.
 * user-agent 를 넘기면 같은 OS · 브라우저 버전의 다른 PC 끼리 값이 같아 서로의 세션을 끊는다 — 여러 브라우저 동시 로그인(S-XJDKSI).
 * 쿠키에 있던 값이 UUID 가 아니면(고쳤거나 비었으면) 새로 만든다.
 */
export function deviceIdOf(stored: string | undefined): string {
  return stored && UUID.test(stored) ? stored : crypto.randomUUID();
}

/** 로그아웃해도 지우지 않는다 — 같은 브라우저의 다음 로그인이 앞 세션을 끊어야 한다. 400일은 브라우저 쿠키 수명 상한이다. */
export function deviceCookie(value: string) {
  return {
    name: DEVICE_COOKIE,
    value,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 400 * 24 * 60 * 60,
  };
}

export function loginKeyCookie(value: string) {
  return { name: LOGIN_KEY_COOKIE, value, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
}
