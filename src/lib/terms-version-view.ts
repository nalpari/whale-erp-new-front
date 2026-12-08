// 이용약관 관리(/terms-versions) 화면 계산. next/* 를 import 하지 않는다 — node --test 로 바로 돌리기 위해서다.
// 결정은 목업 docs/mockup/system/terms.html 머리 주석 Q1~Q6 을 따른다. 상태(적용 중 · 시행 예정 · 지난 버전)는 api 가 셈해 주므로 여기서 셈하지 않는다.
import type { components } from "./api-types.generated";

type Schemas = components["schemas"];
type TypeSummary = Schemas["TermsTypeSummaryResponseDto"];
type Version = Schemas["ManagedTermsVersionResponseDto"];

/** 버전 번호 모양 — api CreateTermsVersionDto 와 같다(v + 숫자 1~4자리 . 숫자 1~4자리) */
export const VERSION_PATTERN = /^v(\d{1,4})\.(\d{1,4})$/;
export const TITLE_MAX = 100;
/** 본문 최대 길이 — api TERMS_CONTENT_MAX(앞뒤 공백을 뺀 길이) */
export const CONTENT_MAX = 100_000;
/** 시행일까지 이보다 적게 남으면 경고만 한다 — 표준안 제3조 「적용일 7일 전부터 공지」(막지 않는다, 법무 확인 전) */
export const NOTICE_DAYS = 7;

/** 화면 주소 — ?type=유형&id=버전. 빈 값은 싣지 않는다(빠진 값을 어떻게 고르는지는 pickType · pickVersion) */
export function termsHref({ type, id }: { type?: string; id?: number }): string {
  const query = new URLSearchParams();
  if (type) query.set("type", type);
  if (id !== undefined) query.set("id", String(id));
  const search = query.toString();
  return search ? `/terms-versions?${search}` : "/terms-versions";
}

/** 주소의 버전 id — 양의 정수만. 아니면 undefined(적용 중 버전을 고른다) */
export function idParam(raw: string | string[] | undefined): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d{1,9}$/.test(value)) return undefined;
  const id = Number(value);
  return id > 0 ? id : undefined;
}

/** 주소의 유형 — 목록에 있는 것만, 아니면 첫 유형 */
export function pickType(types: TypeSummary[], raw: string | string[] | undefined): TypeSummary | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return types.find((t) => t.termsTypeCode === value) ?? types[0];
}

/** 고를 버전 — 주소의 id, 없거나 목록에 없으면 적용 중, 그것도 없으면 맨 위(번호가 가장 높은 것) */
export function pickVersion(versions: Version[], id: number | undefined): Version | undefined {
  return versions.find((v) => v.termsVersionId === id) ?? versions.find((v) => v.state === "ACTIVE") ?? versions[0];
}

/** 왼쪽 유형 줄의 버전 글자 — 「v1.0 적용 중」 · 「적용 버전 없음」 · 「등록된 약관 없음」 */
export function typeVersionText(type: TypeSummary): { version?: string; text: string } {
  if (type.activeVersion) return { version: type.activeVersion.version, text: "적용 중" };
  return { text: type.versionCount > 0 ? "적용 버전 없음" : "등록된 약관 없음" };
}

/** 왼쪽 유형 줄의 시행 예정 꼬리표 — 「v1.1 시행 예정 12-15」. 없으면 null */
export function scheduledTagText(type: TypeSummary): string | null {
  const next = type.scheduledVersion;
  return next ? `${next.version} 시행 예정 ${next.effectiveDate.slice(5)}` : null;
}

/** v1.9 → [1, 9]. 모양이 아니면 null */
function versionParts(version: string): [number, number] | null {
  const m = VERSION_PATTERN.exec(version);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** 번호 크기 비교 — v1.10 이 v1.9 보다 크다 */
function compareVersion(a: [number, number], b: [number, number]): number {
  return a[0] - b[0] || a[1] - b[1];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const utc = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));

/** YYYY-MM-DD 에 날수를 더한다 */
export function addDays(date: string, days: number): string {
  return new Date(utc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** from 에서 to 까지 날수(to 가 뒤면 양수) */
export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / DAY_MS);
}

/**
 * 등록 칸에 미리 채울 시행일 — 오늘 + 30일과 그 유형의 가장 늦은 시행일 다음 날 가운데 늦은 것(목업과 같다).
 * 30일은 불리한 개정의 공지 기간이라 넉넉히 둔 값이고, 고쳐 넣어도 된다.
 */
export function defaultEffectiveDate(today: string, versions: Pick<Version, "effectiveDate">[]): string {
  const latest = versions.reduce((max, v) => (v.effectiveDate > max ? v.effectiveDate : max), "");
  const afterLatest = latest ? addDays(latest, 1) : "";
  const inMonth = addDays(today, 30);
  return afterLatest > inMonth ? afterLatest : inMonth;
}

/** 시행일까지 7일이 안 남았을 때의 경고(저장은 된다). 날짜가 아니거나 지난 날이면 null — 그건 검사 문구가 말한다 */
export function noticeWarning(today: string, effectiveDate: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) || effectiveDate <= today) return null;
  const days = daysBetween(today, effectiveDate);
  return days < NOTICE_DAYS ? `시행일까지 ${days}일 남았습니다. 표준안 제3조는 적용일 7일 전부터 공지하도록 합니다. 저장은 됩니다.` : null;
}

/** 제목 · 본문의 NUL 문자 — api 가 같은 문구로 막는데(NO_NUL) 어느 칸 것인지 문구로 가를 수 없어 저장 전에 칸 아래로 먼저 막는다 */
const NUL_MESSAGE = "쓸 수 없는 문자가 있습니다.";

export type TermsForm = { version: string; title: string; effectiveDate: string; content: string; isReagreementRequired: boolean };
/** 검사하는 칸 — 화면 위→아래 순서(첫 오류 칸으로 옮길 때 이 순서로 찾는다) */
export const TERMS_FORM_FIELDS = ["version", "title", "effectiveDate", "content"] as const satisfies readonly (keyof TermsForm)[];
export type TermsFormField = (typeof TERMS_FORM_FIELDS)[number];
export type TermsFormErrors = Partial<Record<TermsFormField, string>>;

/**
 * 저장 전 검사 — api 와 같은 문구로 먼저 막는다(최종 판단은 api). 수정(editingId)은 버전을 보내지 않아 버전을 보지 않고,
 * 시행일 순서는 고치는 버전 자신을 빼고 본다. 같은 번호는 지금 목록만 본다 — 지운 번호는 목록에 없지만 늘 nextVersion 보다 낮아
 * 아래 하한 검사에 걸린다(nextVersion 을 넘기지 않으면 api 가 409 「이미 있는 버전입니다.」로 알린다).
 * nextVersion 은 유형의 다음 번호(api types 의 nextVersion — 지운 버전까지 포함한 가장 높은 번호의 다음)로, 번호의 하한이다.
 */
export function validateTermsForm(
  form: TermsForm,
  {
    today,
    versions,
    nextVersion,
    editingId,
  }: { today: string; versions: Pick<Version, "termsVersionId" | "version" | "effectiveDate">[]; nextVersion?: string; editingId?: number },
): TermsFormErrors {
  const errors: TermsFormErrors = {};
  if (editingId === undefined) {
    const version = form.version.trim();
    if (!version) errors.version = "버전을 입력해 주세요.";
    else if (!VERSION_PATTERN.test(version)) errors.version = "v1.1 처럼 입력해 주세요.";
    else if (versions.some((v) => v.version === version)) errors.version = "이미 있는 버전입니다.";
    else {
      // 번호는 그 유형의 (지운 것 포함) 가장 높은 번호보다 높아야 한다(api versionOrderError — 같은 번호 검사 다음에 본다).
      // 화면은 다음 번호를 하한으로 본다 — 지운 번호는 목록에 없어 「vX 보다 높게」라고 하면 보이지 않는 번호를 말하게 된다
      const parts = versionParts(version);
      const floor = nextVersion ? versionParts(nextVersion) : null;
      if (parts && floor && compareVersion(parts, floor) < 0) errors.version = `버전은 ${nextVersion} 이상으로 입력해 주세요.`;
    }
  }
  const title = form.title.trim();
  if (!title) errors.title = "제목을 입력해 주세요.";
  else if (title.includes("\u0000")) errors.title = NUL_MESSAGE;
  else if (title.length > TITLE_MAX) errors.title = `제목은 ${TITLE_MAX}자까지 입력할 수 있습니다.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.effectiveDate)) errors.effectiveDate = "시행일을 선택해 주세요.";
  else if (form.effectiveDate <= today) errors.effectiveDate = "시행일은 내일 이후로 선택해 주세요.";
  else {
    // api effectiveDateError 와 같다 — 번호가 낮은 버전들보다 뒤(가장 늦은 것을 문구에), 높은 버전들보다 앞(가장 이른 것을 문구에).
    // 등록은 늘 가장 높은 번호라(번호 검사가 따로 막는다) 다른 버전을 모두 낮은 쪽으로 본다. 시행 예정이 둘 이상일 때
    // 앞 버전을 고치면 「앞」도 걸린다 — 수정은 버전을 보내지 않아 고치는 행의 번호로 가른다
    const own = editingId === undefined ? null : versions.find((v) => v.termsVersionId === editingId);
    const ownParts = own ? versionParts(own.version) : null;
    const others = versions.filter((v) => v.termsVersionId !== editingId);
    const isHigher = (v: { version: string }) => {
      const parts = versionParts(v.version);
      return ownParts !== null && parts !== null && compareVersion(parts, ownParts) > 0;
    };
    const lowerLatest = others
      .filter((v) => !isHigher(v) && v.effectiveDate >= form.effectiveDate)
      .sort((a, b) => (a.effectiveDate < b.effectiveDate ? 1 : -1))[0];
    const higherEarliest = others
      .filter((v) => isHigher(v) && v.effectiveDate <= form.effectiveDate)
      .sort((a, b) => (a.effectiveDate < b.effectiveDate ? -1 : 1))[0];
    if (lowerLatest) errors.effectiveDate = `시행일은 ${lowerLatest.version} 시행일(${lowerLatest.effectiveDate}) 뒤로 선택해 주세요.`;
    else if (higherEarliest) errors.effectiveDate = `시행일은 ${higherEarliest.version} 시행일(${higherEarliest.effectiveDate}) 앞으로 선택해 주세요.`;
  }
  const content = form.content.trim();
  if (!content) errors.content = "본문을 입력해 주세요.";
  else if (content.includes("\u0000")) errors.content = NUL_MESSAGE;
  else if (content.length > CONTENT_MAX) errors.content = `본문은 ${CONTENT_MAX.toLocaleString("ko-KR")}자까지 입력할 수 있습니다.`;
  return errors;
}

/** api 400 · 409 문구가 어느 칸 것인지 — 칸 아래에 보인다. 칸에 묶이지 않으면 null(띠로 보인다) */
export function fieldOfMessage(message: string): TermsFormField | null {
  // 「버전을 입력해 주세요.」 · 「버전은 vX 보다 높게 입력해 주세요.」 · 「v1.1 처럼 …」 · 「이미 있는 버전입니다.」
  if (message.startsWith("버전") || message.startsWith("v1.1 처럼") || message === "이미 있는 버전입니다.") return "version";
  if (message.startsWith("제목")) return "title";
  if (message.startsWith("시행일")) return "effectiveDate";
  if (message.startsWith("본문")) return "content";
  return null;
}

/** 시행 예정 버전만 고치고 지울 수 있다(api 409 「시행 예정 버전만 …」). 그 문구면 목록을 다시 받는다 — 시행일이 되어 전환 배치(매시)가 이미 적용했을 수 있다 */
export const isStaleStateMessage = (message: string) => message.startsWith("시행 예정 버전만");

/**
 * 서버 액션 호출 자체가 예외로 끝났을 때의 문구 — 요청이 서버에 닿지 못했을 수도, 처리한 뒤 응답만 끊겼을 수도 있어 「결과 모름」이다.
 * 부르는 쪽은 목록을 새로 받는다(그래서 「새로 불러왔으니」).
 */
export const unknownResultOf = (what: string) => `${what} 결과를 확인하지 못했습니다. 목록을 새로 불러왔으니 다시 확인해 주세요.`;

/** 동의 이력 검색어 최대 길이 */
export const AGREEMENT_KEYWORD_MAX = 50;
type AgreementChannel = Schemas["TermsAgreementChannel"];
const AGREEMENT_CHANNELS: readonly AgreementChannel[] = ["SIGNUP", "FIRST_LOGIN", "REAGREEMENT", "TERMS_CHANGED"];

/**
 * 동의 이력 조회 조건 정리 — 서버 액션은 공개 엔드포인트라 어떤 값이든 올 수 있다. 쪽은 양의 정수(아니면 1), 경로는 enum 값만,
 * 검색어는 앞뒤 공백을 빼고 50자까지(비거나 글자가 아니면 뺀다). 쪽 크기는 historyPageSizeOf 가 본다.
 */
export function agreementQueryOf(query: { page?: unknown; keyword?: unknown; channel?: unknown }): {
  page: number;
  keyword?: string;
  channel?: AgreementChannel;
} {
  const page = typeof query.page === "number" && Number.isInteger(query.page) && query.page >= 1 ? query.page : 1;
  const keyword = typeof query.keyword === "string" ? query.keyword.trim().slice(0, AGREEMENT_KEYWORD_MAX) || undefined : undefined;
  const channel = AGREEMENT_CHANNELS.find((c) => c === query.channel);
  return { page, keyword, channel };
}

/**
 * 동의 이력 표의 모양 — 관리자 약관(BP 회원가입용 둘)은 아이디 · 권한, 직원 약관은 로그인 이메일 · 근무지.
 * 위치정보는 직원 열이지만 동의 경로 · 접속 IP 를 남기지 않아(늘 null) 경로 거르기를 두지 않는다.
 */
export type AgreementKind = "admin" | "staff" | "location";
const ADMIN_TYPES = new Set(["TERMS_SERVICE", "PRIVACY_COLLECT"]);
export function agreementKindOf(termsTypeCode: string): AgreementKind {
  if (ADMIN_TYPES.has(termsTypeCode)) return "admin";
  return termsTypeCode === "LOCATION" ? "location" : "staff";
}

/**
 * 시행 예정 버전이 시행될 때 지난 버전이 될 버전 — 시행일이 그보다 앞선 버전 가운데 가장 늦은 것. 지금 적용 중 버전이 아닐 수 있다
 * (v1.1 · v1.2 가 둘 다 시행 예정이면 v1.2 가 시행될 때 지난 버전이 되는 것은 v1.1). 없으면 undefined
 */
export function supersededVersion(versions: Pick<Version, "version" | "effectiveDate">[], effectiveDate: string): string | undefined {
  return versions.filter((v) => v.effectiveDate < effectiveDate).sort((a, b) => (a.effectiveDate < b.effectiveDate ? 1 : -1))[0]?.version;
}

/** 시행 예정 버전의 시행 줄 — 「2026-12-15 0시 · 12일 뒤 · v1.0 버전은 지난 버전이 됩니다」(앞선 버전이 없으면 마지막 마디를 뺀다). 「버전은」은 번호 끝 글자에 따라 조사가 바뀌지 않게 */
export function scheduleLine(today: string, effectiveDate: string, previousVersion: string | undefined): string {
  const days = daysBetween(today, effectiveDate);
  const when = days > 0 ? `${days}일 뒤` : days === 0 ? "오늘" : `${-days}일 지남`;
  return [`${effectiveDate} 0시`, when, ...(previousVersion ? [`${previousVersion} 버전은 지난 버전이 됩니다`] : [])].join(" · ");
}

/**
 * 재동의를 끌 수 없는 유형 — 위치정보는 동의를 버전 글자로 들고 있어 새 버전이 시행되면 모두 다시 동의해야 한다(api reagreementError).
 * 화면은 켠 채로 잠근다
 */
export const isReagreementLocked = (termsTypeCode: string) => agreementKindOf(termsTypeCode) === "location";

/**
 * 시행 예정 버전의 동의 방식 — 재동의 여부와 약관 종류로 가른다(Q1 · Q6, api 전환 배치).
 * - 재동의: 관리자 약관은 다음 login-info 때 관리자 웹 팝업으로 받는다. 직원 근무 앱 재동의는 api 에 아직 없어 직원 약관은 다시 묻지 않는다
 *   (간주 동의도 남지 않는다). 위치정보는 늘 재동의다(isReagreementLocked).
 * - 간주 동의: 시행일에 동의해 있던 계정을 동의로 본다 — 관리자는 사용 중 계정만(미사용으로 빠진 계정은 돌아와 로그인할 때 재동의 팝업),
 *   직원은 탈퇴 계정을 뺀다.
 */
export function agreementPlan(termsTypeCode: string, isReagreementRequired: boolean): { name: string; text: string } {
  const kind = agreementKindOf(termsTypeCode);
  if (kind === "location") return { name: "재동의", text: "새 버전이 시행되면 모든 직원에게 다시 동의받습니다." };
  if (isReagreementRequired)
    return kind === "admin"
      ? { name: "재동의", text: "시행 뒤 관리자 웹에서 다시 동의받습니다." }
      : { name: "재동의", text: "직원 근무 앱 재동의는 아직 없어 시행 뒤 직원에게 다시 묻지 않습니다." };
  return kind === "admin"
    ? { name: "간주 동의", text: "시행일에 동의해 있던 사용 중 관리자 계정을 동의한 것으로 봅니다." }
    : { name: "간주 동의", text: "시행일에 동의해 있던 직원(탈퇴 제외)을 동의한 것으로 봅니다." };
}
