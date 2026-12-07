import { NextResponse, type NextRequest } from "next/server";
import { authHeaders, requestRaw, SESSION_COOKIE } from "@/lib/api";
import { sameOrigin } from "@/lib/paper-request";
import { inProgressOf, signedOverlapOf } from "../new/contract-form-model";
import { paperOutcomeOf } from "../[contractId]/send-model";

// 종이 계약 등록(CTR-23)의 창구. 화면이 multipart(data = 근로계약서 JSON, employmentContract 필수 · wageContract 선택)를 보내면
// 쿠키의 접근 토큰을 붙여 api 의 POST /contracts/paper(이어 쓰기면 contractId 를 실어 PUT /contracts/:contractId/paper)로 넘긴다.
// 서버 액션이 아니라 라우트 핸들러인 것은 본문 크기 때문이다 — 날인본은 하나에 10MB 라 서버 액션 한도(next.config 6MB)를 넘는다.
// 성공하면 { ok: true }, 실패하면 화면에 보일 { error, inProgress?, signedOverlap? } 를 api 와 같은 상태 코드로 준다(같은 점포 진행 중
// 계약은 409 CONTRACT_IN_PROGRESS, 기간이 겹치는 체결 완료는 409 SIGNED_CONTRACT_OVERLAP — WHALEERP-156).
// 등록은 됐는데 가입 초대 알림톡이 나가지 못했으면(502 SEND_FAILED · SEND_UNCONFIRMED, WHALEERP-803) { ok: false, sendFailed: 상세 주소 },
// 결과를 모르면(응답 전에 끊김 · 503 이 아닌 그 밖의 5xx) { ok: false, unknown: true } 로 답한다.

// 경로에 넣는 id — 1..2147483647 정수만. 화면 밖에서 직접 부를 수 있어 api 의 다른 경로로 새지 않게 막는다.
const isContractId = (raw: string) => /^[1-9][0-9]{0,9}$/.test(raw) && Number(raw) <= 2_147_483_647;

export async function POST(req: NextRequest) {
  // 상태를 바꾸는 라우트 핸들러라 다른 출처의 요청은 막는다. 쿠키 sameSite lax 는 교차 사이트만 막고, 같은 등록 도메인의 다른 서브도메인은
  // 막지 못한다(서버 액션이면 Next 가 하는 검사). 기준은 서버 액션과 같다 — lib/paper-request.ts.
  if (!sameOrigin(req.headers.get("origin"), req.headers.get("x-forwarded-host"), req.headers.get("host"))) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  const headers = await authHeaders();
  if (!headers.Authorization) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "보낸 내용을 읽지 못했습니다." }, { status: 400 });
  }
  const contractId = form.get("contractId");
  form.delete("contractId");
  if (contractId !== null && (typeof contractId !== "string" || !isContractId(contractId)))
    return NextResponse.json({ error: "근로계약을 찾을 수 없습니다." }, { status: 404 });

  let response: Response;
  try {
    response = await requestRaw(contractId ? `/contracts/${contractId}/paper` : "/contracts/paper", {
      method: contractId ? "PUT" : "POST",
      headers,
      body: form,
    });
  } catch (e) {
    // 응답 전에 끊겼다 — 등록 = 초대 발송이라(WHALEERP-803) 이미 등록 · 발송됐을 수 있다. 결과 모름으로 답해 화면이 다시 등록하지 않게 한다
    console.error("종이 계약 등록 연결 실패", e);
    return NextResponse.json({ ok: false, unknown: true });
  }
  // 저장 응답(status · draftAction)을 넘겨 화면이 저장 뒤 안내를 고른다(savedKindOf, WHALEERP-132)
  if (response.ok) {
    const saved = (await response.json().catch(() => null)) as { contractId?: unknown; status?: unknown; draftAction?: unknown } | null;
    // contractId — 등록한 계약 상세로 옮겨 가려고(2026-12-02 사용자 지정, 전엔 목록)
    return NextResponse.json({ ok: true, contractId: typeof saved?.contractId === "number" ? saved.contractId : null, status: saved?.status ?? null, draftAction: saved?.draftAction ?? null });
  }

  const body: unknown = await response.json().catch(() => null);
  // 등록은 됐는데 가입 초대 알림톡이 나가지 못했다(502 SEND_FAILED · SEND_UNCONFIRMED, WHALEERP-803) — 저장 실패가 아니다. 그 계약 상세로
  // 옮겨 알린다(서버 액션 저장과 같은 sendFailedTarget). 여기서 실패로 답하면 화면이 다시 등록해 같은 계약서를 두 번 올리게 된다
  // 그 밖의 5xx(발송 설정 없음 503 은 빼고)는 결과 모름이다 — 서버 액션 저장(saveFailureOf 의 unknown)과 같다(paperOutcomeOf)
  const outcome = paperOutcomeOf(response.status, body);
  if (outcome) {
    console.error(outcome.kind === "sendFailed" ? "종이 계약은 등록했지만 가입 초대를 보내지 못함" : "종이 계약 등록 결과 모름", response.status, body);
    return NextResponse.json(outcome.kind === "sendFailed" ? { ok: false, sendFailed: outcome.target } : { ok: false, unknown: true });
  }
  const message = (body as { message?: unknown } | null)?.message;
  const text = Array.isArray(message) ? message.join(", ") : typeof message === "string" ? message : null;
  // 여기 오는 5xx 는 api 의 발송 설정 없음 503 뿐이다(그 밖의 5xx 는 위 paperOutcomeOf 가 결과 모름으로 돌려보냈다) — api 문장이 한글이라 그대로 둔다
  const error = text ?? `요청이 실패했습니다 (HTTP ${response.status})`;
  if (response.status >= 500) console.error("종이 계약 등록 실패", response.status, body);
  const inProgress = response.status === 409 ? inProgressOf(body) : undefined;
  const signedOverlap = response.status === 409 ? signedOverlapOf(body) : undefined;
  // refusal — api 가 발송 설정이 없어 등록째 되돌린 503 이라고 라우트가 확인했다(화면은 이 표시가 없는 5xx 를 결과 모름으로 다룬다)
  const refusal = response.status === 503;
  const res = NextResponse.json({ error, ...(refusal && { refusal }), ...(inProgress && { inProgress }), ...(signedOverlap && { signedOverlap }) }, { status: response.status });
  // 토큰이 끊겼다. 지워야 /login 이 「로그인한 채 오면 홈으로」로 되돌려 보내지 않는다(BFF 와 같다).
  if (response.status === 401) res.cookies.delete(SESSION_COOKIE);
  return res;
}
