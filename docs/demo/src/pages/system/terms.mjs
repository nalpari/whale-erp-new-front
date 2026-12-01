// 이용약관 관리. 목업 docs/mockup/system/terms.html(1팀 새 화면 제안, 2026-12-01 사용자 지정)을 플랫폼 관리자로 본 것(앱 화면 없음).
// 왼쪽 약관 유형 6종(공통코드 TERMS_TYPE), 오른쪽 고른 유형의 버전 목록(terms_versions) · 고른 버전의 정보와 본문.
// 상태는 저장값이 아니라 시행일로 가른다 — 적용 중(시행일이 지난 것 중 가장 최근) · 시행 예정 · 지난 버전. 실제로는 매일 0시 배치가 is_active 를 바꾼다(목업 Q2).
// 시행 예정 버전만 고치고 지운다. 적용 중 · 지난 버전은 동의 이력이 가리켜 읽기만 하고 [새 버전으로 복사]로 새 버전을 만든다.
// 정한 것(목업 머리 주석 Q1 ~ Q6, 2026-12-01 사용자):
//   개정은 기본이 공지 + 간주 동의(시행일 0시에 사용 상태인 계정을 동의로 보고 「약관변경」 이력). 거부는 시행일 전 회원 탈퇴(직원은 앱 탈퇴).
//   개인정보 · 마케팅 · 위치정보만 「다시 동의 필요」 체크 — 수집 항목 · 목적 · 보유 기간 · 제3자 제공이 늘 때. 체크한 버전은 시행 뒤 다음 로그인(앱 실행) 때 「재동의」.
//   「회원에게 불리한 개정」 체크 — 시행일 30일 뒤 이후만, 개정 사유 · 개정 전 · 개정 후 내용을 받아 시행 30일 전 안내 메일(제안 EMAIL_TERMS_CHANGE_NOTICE, 3팀).
//   동의 현황 — BP 회원가입용 둘은 관리자 계정 동의 이력(terms_agreement_logs), 직원 앱 넷은 3팀에 요청한 직원 동의 이력(이름 미정).
// 목업의 「목업 권한 · 목업 오늘」 줄은 데모에 두지 않는다(오늘은 2026-12-01 로 고정).
import * as ui from "../../ui.mjs";
import * as x from "../../extra.mjs";
import { platformHeader } from "../../site.mjs";

const TODAY = "2026-12-01";
const REQ = ' <span aria-hidden="true" class="text-[#e93737]">*</span><span class="sr-only">(필수)</span>';
const lbl = (id, text) => `<label for="${id}" class="text-[14px] font-medium text-erp-label">${text}</label>`;
const errP = (key) => `<p data-f-${key}-err hidden role="alert" class="text-[13px] text-erp-off"></p>`;
const col = (html, w = "min-w-0 flex-1") => `<div class="flex ${w} flex-col gap-[8px]">${html}</div>`;
const helpList = (items) => `<ul class="ml-[28px] flex list-disc flex-col gap-[2px] pl-[16px] text-[13px] leading-[1.6] text-erp-label">${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
const ercTag = (t) => `<span class="ml-[6px] inline-flex h-[20px] items-center rounded-[2px] border border-erp-on/40 bg-erp-on-bg px-[6px] text-[12px] font-medium text-erp-on">${t}</span>`;

// 새 버전 등록 · 시행 예정 버전 수정 팝업
function formDialog(A, R) {
  const body =
    `<div class="flex flex-col gap-[18px]">` +
    `<div class="flex items-start gap-[18px]">` +
    col(lbl("tm-ver", `버전${REQ}`) + ui.textField({ id: "tm-ver", maxlength: "10", placeholder: "v1.1", autocomplete: "off", "data-f-ver": true }) + errP("ver"), "w-[160px] shrink-0") +
    col(lbl("tm-title", `제목${REQ}`) + ui.textField({ id: "tm-title", maxlength: "100", autocomplete: "off", "data-f-title": true }) + errP("title")) +
    col(lbl("tm-date", `시행일${REQ}`) + ui.textField({ id: "tm-date", type: "date", "data-f-date": true }) + errP("date"), "w-[180px] shrink-0") +
    `</div>` +
    `<p data-f-date-warn hidden class="-mt-[10px] text-[13px] leading-[1.5] text-[#956013]"></p>` +
    // 회원에게 불리한 개정
    `<div class="flex flex-col gap-[6px]">${ui.checkbox(A, `<span class="font-medium">회원에게 불리한 개정</span>${ercTag("ERD 칸 제안 · is_unfavorable_change")}`, false, { "data-f-adv": true })}` +
    helpList([
      "시스템이 가리지 못해 등록하는 사람이 판단합니다(법무 검토 권장).",
      "해당 — 요금 인상 · 새 유료 항목, 회사 책임 축소(손해배상 한도 · 면책), 회원 권리 제한(해지 조건 · 데이터 내려받기 기간), 개인정보 수집 항목 · 목적 확대 · 제3자 제공 추가.",
      "해당 없음 — 오탈자 · 조문 정리, 회원에게 유리한 변경.",
      "체크하면 시행일이 30일 뒤 이후여야 하고, 시행 30일 전에 사용 계정 이메일로 개정 안내 메일이 갑니다.",
    ]) +
    `<div data-f-advbox hidden class="mt-[6px] ml-[28px] flex flex-col gap-[14px] rounded-[4px] border border-erp-off/35 bg-[#fffafa] px-[16px] py-[14px]">` +
    col(lbl("tm-reason", `개정 사유${REQ}`) + ui.textField({ id: "tm-reason", maxlength: "200", placeholder: "예: 유료 요금제 도입에 따른 요금 · 결제 조항 정비", autocomplete: "off", "data-f-reason": true }) + errP("reason"), "w-full") +
    `<div class="grid grid-cols-2 items-start gap-[12px]">` +
    col(lbl("tm-before", "개정 전 내용") + ui.textarea({ id: "tm-before", rows: 6, "data-f-before": true, placeholder: "지금 약관에서 바뀌는 부분을 적습니다. 새로 생기는 조항이면 비워 둡니다." })) +
    col(lbl("tm-after", `개정 후 내용${REQ}`) + ui.textarea({ id: "tm-after", rows: 6, "data-f-after": true, placeholder: "바뀐 뒤의 내용을 적습니다." }) + errP("after")) +
    `</div>` +
    `<button type="button" data-f-mailpv class="self-start text-[13px] text-erp-link underline">안내 메일 미리보기</button><div data-f-mail hidden></div>` +
    `</div></div>` +
    // 다시 동의 필요 — 개인정보 · 선택 동의 유형만
    `<div data-f-re-wrap class="flex flex-col gap-[6px]">${ui.checkbox(A, `<span class="font-medium">다시 동의 필요</span>${ercTag("ERD 칸 제안 · is_reagreement_required")}`, false, { "data-f-re": true })}` +
    helpList([
      "개인정보 · 마케팅 · 위치정보처럼 법이 동의를 요구하는 약관에만 있습니다. 이용약관은 늘 공지 + 간주 동의입니다.",
      "체크 — 수집 항목 · 수집 목적이 늘거나, 보유 기간이 길어지거나, 제3자 제공이 생길 때. 예전 동의가 늘어난 범위를 덮지 못합니다.",
      "체크 안 함 — 문구 정리, 위탁사 · 연락처 변경처럼 동의 범위가 그대로일 때. 공지만 하고 간주 동의합니다.",
    ]) +
    `</div>` +
    `<p data-f-agree class="rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[12px] text-[14px] leading-[1.6]"></p>` +
    // 본문
    `<div class="flex flex-col gap-[8px]"><p class="text-[14px] font-medium text-erp-label">본문${REQ} <span class="font-normal">Markdown — ## 조 제목, 1. 항, - 목록, | 표 |</span></p>` +
    `<div role="group" aria-label="본문 보기" class="flex w-fit overflow-hidden rounded-[2px] border border-erp-button-line">` +
    `<button type="button" data-f-tab="write" aria-pressed="true" class="h-[30px] px-[12px] text-[13px] text-erp-label aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink">쓰기</button>` +
    `<button type="button" data-f-tab="preview" aria-pressed="false" class="h-[30px] border-l border-erp-button-line px-[12px] text-[13px] text-erp-label aria-pressed:bg-erp-subtle aria-pressed:font-semibold aria-pressed:text-erp-ink">미리보기</button></div>` +
    ui.textarea({ rows: 14, "data-f-md": true, "aria-label": "본문" }).replace("resize-none", "resize-y font-mono text-[13px]") +
    `<div data-f-pv hidden class="tm-doc min-h-[300px]"></div>` +
    errP("md") +
    `</div>` +
    `<p class="rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[12px] text-[14px] leading-[1.6]">공지는 따로 올립니다 — 커뮤니티 관리 공지사항에서 유형 「약관」으로 시행일 7일 전(불리한 개정은 30일 전)부터 게시합니다. ${ui.link("공지사항 관리 ›", `${R}support/community-notices.html`)}</p>` +
    `</div>`;
  const foot = ui.button("취소", { variant: "off", "data-close": true }) + ui.button("등록", { "data-f-save": true, "data-toast": "" });
  return x.dialog("tm-form", "새 버전 등록", body, foot, "w-[900px]").replace('<h2 id="tm-form-title" class="text-[18px] font-semibold">', '<h2 id="tm-form-title" class="flex items-center gap-[8px] text-[18px] font-semibold">');
}

// 동의 현황 팝업 — 그 버전의 동의 이력
function logsDialog() {
  const body =
    `<div class="flex flex-col gap-[12px]">` +
    `<dl data-l-sum class="flex flex-wrap gap-x-[24px] gap-y-[6px] rounded-[8px] border border-[#c9d1de] px-[16px] py-[12px] text-[14px]"></dl>` +
    `<p data-l-staffnote hidden class="rounded-[2px] border border-[#956013]/30 bg-[#fff6e5] px-[16px] py-[10px] text-[13px] leading-[1.6] text-[#956013]">직원 동의 기록은 3팀 ERD 에 아직 없어 요청한 테이블입니다 — terms_agreement_logs 와 같은 모양(직원 계정 account_id · terms_version_id · 동의 일시 · 경로 · 접속 IP)이고 이름 · 경로 값은 3팀이 정합니다.</p>` +
    `<div class="flex items-center gap-[6px]"><div class="w-[260px]">${ui.textField({ type: "search", placeholder: "아이디 · 이름 · BP 로 찾기", autocomplete: "off", "aria-label": "찾기", "data-l-q": true })}</div>` +
    `<div class="w-[180px]"><select data-l-ch aria-label="동의 경로" class="${ui.FIELD} appearance-none bg-[url(/icons/select-arrow.svg)] bg-[length:30px_30px] bg-[position:right_center] bg-no-repeat pr-[30px]"></select></div>` +
    `<p data-l-n class="ml-auto text-[14px] text-erp-ink"></p></div>` +
    `<div class="max-h-[360px] overflow-y-auto border-y border-erp-thead-line [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-[1] [&_thead]:shadow-[0_1px_0_var(--color-erp-thead-line)] [&_thead_tr]:border-y-0">` +
    `<table class="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]"><colgroup><col class="w-[170px]"><col class="w-[90px]"><col><col class="w-[140px]"><col class="w-[150px]"><col class="w-[100px]"><col class="w-[120px]"></colgroup>` +
    `<thead><tr class="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg">${["<span data-l-h1>아이디</span>", "이름", "<span data-l-h3>권한</span>", "BP", "동의 일시", "동의 경로", "접속 IP"].map((h) => `<th scope="col" class="px-[10px] font-medium text-erp-thead-text">${h}</th>`).join("")}</tr></thead>` +
    `<tbody data-l-rows class="text-erp-ink"></tbody></table></div></div>`;
  return x.dialog("tm-logs", '동의 현황 <span data-l-ver class="ml-[8px] inline-flex h-[22px] items-center rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[6px] align-middle text-[12px] font-medium text-erp-sub"></span>', body, ui.button("닫기", { variant: "off", "data-close": true }), "w-[920px]");
}

const mailDialog = () => x.dialog("tm-mail", "개정 안내 메일 미리보기", `<div data-mail-body></div>`, ui.button("닫기", { variant: "off", "data-close": true }), "w-[760px]");
const delDialog = () =>
  x.dialog("tm-del", "버전 삭제", `<p data-del-text></p><p class="mt-[6px] text-erp-label">시행 전이라 동의한 사람이 없습니다. 삭제한 버전 번호는 다시 쓸 수 없습니다.</p>`, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { "data-del-confirm": true, "data-toast": "" }));

export default ({ A, R }) => {
  const left =
    `<section class="flex w-[380px] shrink-0 flex-col overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white">` +
    `<div class="flex h-[60px] shrink-0 items-center gap-[8px] border-b border-erp-panel-line px-[20px]"><h2 class="text-[16px] font-semibold text-erp-ink">약관 유형</h2><span class="text-[14px] text-erp-label">6개</span>` +
    `<span class="ml-auto text-[13px] text-erp-label">공통코드 ${ui.link("TERMS_TYPE", `${R}system/codes.html`)}</span></div>` +
    `<ul data-types class="flex flex-col"></ul></section>`;
  const vHead = ["버전", "제목", "시행일", "상태", "동의", "최종수정"];
  const vCols = ["w-[80px]", "", "w-[120px]", "w-[100px]", "w-[120px]", "w-[150px]"];
  const right =
    `<main class="flex min-h-0 min-w-0 flex-1 flex-col gap-[24px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px]">` +
    `<section class="flex flex-col gap-[12px]">${ui.sectionHead(`<span data-vtitle></span><span data-vcount class="ml-[10px] text-[14px] font-normal text-erp-label"></span>`)}` +
    `<table class="w-full table-fixed border-collapse border-x border-erp-thead-line text-[14px]"><colgroup>${vCols.map((c) => (c ? `<col class="${c}">` : "<col>")).join("")}</colgroup>` +
    `<thead><tr class="h-[42px] border-y border-erp-thead-line bg-erp-thead-bg">${vHead.map((h) => `<th scope="col" class="px-[10px] font-medium text-erp-thead-text">${h}</th>`).join("")}</tr></thead><tbody data-rows class="text-erp-ink"></tbody></table></section>` +
    `<section class="flex flex-col gap-[12px]">` +
    `<div class="flex flex-wrap items-center gap-[6px]"><h2 data-dtitle class="text-[18px] font-semibold text-erp-ink"></h2><span data-dstate class="mr-auto ml-[6px]"></span>` +
    `<a data-open-public class="inline-flex h-[34px] items-center px-[12px] text-[14px] text-erp-link hover:underline" href="${R}auth/terms.html">전문 화면에서 보기</a>` +
    ui.button("새 버전으로 복사", { variant: "outline", "data-copy": true }) +
    ui.button("삭제", { variant: "soft", "data-del": true }) +
    ui.button("수정", { "data-edit": true }) +
    `</div>` +
    `<dl class="flex flex-wrap gap-x-[28px] gap-y-[6px] rounded-[8px] border border-[#c9d1de] px-[16px] py-[12px] text-[14px]"><div class="flex gap-[10px]"><dt class="text-erp-label">약관 유형</dt><dd data-d-code class="font-medium"></dd></div><div class="flex gap-[10px]"><dt class="text-erp-label">등록</dt><dd data-d-reg class="font-medium"></dd></div><div class="flex gap-[10px]"><dt class="text-erp-label">최종수정</dt><dd data-d-mod class="font-medium"></dd></div></dl>` +
    `<dl data-d-plan hidden class="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-[12px] gap-y-[8px] rounded-[4px] border border-[#956013]/30 bg-[#fff6e5] px-[16px] py-[12px] text-[14px]"></dl>` +
    `<p data-d-note hidden class="rounded-[2px] border border-erp-panel-line bg-erp-thead-bg px-[16px] py-[12px] text-[14px] leading-[1.6]"></p>` +
    `<div data-d-body class="tm-doc max-h-[420px] overflow-y-auto"></div>` +
    `</section></main>`;
  const body = `<div class="flex min-h-0 flex-1 gap-[12px] p-[24px]">${left}${right}</div>`;
  return {
    title: "이용약관 관리",
    html:
      ui.erpFrame({ header: platformHeader(A, R), title: "이용약관 관리", titleRight: `<div class="flex gap-[6px]"><a class="${"inline-flex h-[34px] items-center rounded-[2px] border border-erp-brand bg-white px-[24px] text-[14px] font-medium text-erp-ink hover:bg-erp-subtle"}" href="${R}auth/terms.html">약관 전문 화면</a>` + ui.button("새 버전 등록", { "data-new": true }) + "</div>", body }) +
      formDialog(A, R) + logsDialog() + mailDialog() + delDialog() +
      script(R),
  };
};

// 화면 동작 — 목업 terms.html 의 스크립트를 데모 모양(ERP 토큰)으로 옮겼다. 데이터 · 규칙은 목업과 같다.
const script = (R) => `<style>
.tm-doc{border:1px solid var(--color-erp-panel-line);border-radius:2px;padding:18px 22px;font-size:14px;line-height:1.7;background:#fff}
.tm-doc h3{font-size:14.5px;font-weight:600;margin:14px 0 4px}.tm-doc h3:first-child{margin-top:0}
.tm-doc p,.tm-doc ol,.tm-doc ul{margin:0 0 6px}.tm-doc ol{list-style:decimal;padding-left:20px}.tm-doc ul{list-style:disc;padding-left:20px}
.tm-doc table{border-collapse:collapse;margin:6px 0;font-size:13px}.tm-doc th,.tm-doc td{border:1px solid var(--color-erp-thead-line);padding:4px 8px;text-align:left}.tm-doc th{background:var(--color-erp-thead-bg);font-weight:500}
</style><script>
(() => {
  const TODAY = "${TODAY}", R = "${R}";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const toast = (t) => window.erpToast && window.erpToast(t);
  const TAG = "inline-flex h-[22px] items-center rounded-[2px] border px-[6px] text-[12px] font-medium whitespace-nowrap";
  const tag = (t, tone) => '<span class="' + TAG + " " + (tone === "red" ? "border-erp-off/40 bg-erp-off-bg text-erp-off" : tone === "blue" ? "border-erp-on/40 bg-erp-on-bg text-erp-on" : "border-erp-thead-line bg-erp-thead-bg text-erp-sub") + '">' + t + "</span>";

  const TYPES = [
    { code: "TERMS_SERVICE", name: "플랫폼 이용약관 (BP사업자 회원가입용)", where: "BP 회원가입 · 1팀", req: "필수", logs: "admin", deem: true },
    { code: "PRIVACY_COLLECT", name: "개인정보 수집·이용 동의", where: "BP 회원가입 · 1팀", req: "필수", logs: "admin" },
    { code: "STAFF_TERMS_SERVICE", name: "플랫폼 이용약관 (직원앱 회원가입용)", where: "직원 근무 앱 가입 · 3팀", req: "필수", logs: "staff", deem: true },
    { code: "STAFF_PRIVACY", name: "직원 개인정보 수집·이용 동의", where: "직원 근무 앱 가입 · 3팀", req: "필수(안)", logs: "staff", draft: true },
    { code: "MARKETING", name: "마케팅 수신을 위한 개인정보 이용 동의", where: "직원 근무 앱 · 3팀", req: "선택", logs: "staff" },
    { code: "LOCATION", name: "위치정보 수집·이용 동의", where: "직원 근무 앱 · 첫 출퇴근 · 3팀", req: "GPS 출퇴근 필수", logs: "staff" },
  ];
  const MD_SERVICE = "## 제1조 (목적)\\n이 약관은 주식회사 인터플러그(이하 \\u201c회사\\u201d)가 제공하는 웨일ERP 서비스(이하 \\u201c서비스\\u201d)의 이용과 관련하여 회사와 회원 사이의 권리, 의무 및 책임사항과 그 밖에 필요한 사항을 정합니다.\\n\\n## 제2조 (정의)\\n1. \\u201c서비스\\u201d란 회사가 클라우드 방식으로 제공하는 점포·직원·근태·급여 관리 등 웨일ERP 의 모든 기능을 말합니다.\\n2. \\u201c회원\\u201d이란 이 약관에 동의하고 회사와 이용계약을 체결한 사업자를 말합니다.\\n\\n## 제3조 (약관의 게시와 개정)\\n1. 회사는 이 약관을 서비스 초기 화면과 홈페이지에 게시합니다.\\n2. 회사는 관련 법령을 위반하지 않는 범위에서 약관을 개정할 수 있으며, 적용일 7일 전부터 공지합니다. 회원에게 불리한 개정은 적용일 30일 전부터 공지하고, 등록된 이메일로 따로 알립니다.\\n3. 회원이 적용일까지 거부 의사를 밝히지 않으면 개정 약관에 동의한 것으로 봅니다. 동의하지 않는 회원은 이용계약을 해지할 수 있습니다.\\n\\n## 제10조 (이용 요금)\\n1. 서비스의 요금과 결제 방법은 홈페이지의 요금 안내에 따릅니다. [요금 체계·결제 방식은 아직 확정 전]\\n\\n(… 제22조까지 — 전문은 약관 전문 화면에서 봅니다)";
  const MD_SERVICE_11 = MD_SERVICE.replace("[요금 체계·결제 방식은 아직 확정 전]", "기본 요금은 매월 1일에 지난달 이용분을 등록된 결제 수단으로 청구합니다.\\n2. 부가서비스 요금은 부가서비스 주문 때 따로 안내합니다.");
  const MD_PRIVACY = "## 개인정보 수집·이용 동의 (BP 회원가입)\\n회사는 회원가입과 서비스 제공을 위해 아래와 같이 개인정보를 수집·이용합니다.\\n\\n| 항목 | 목적 | 보유 기간 |\\n|---|---|---|\\n| 아이디, 이름, 연락처, 이메일 | 회원 식별, 계정 관리, 공지 전달 | 회원 탈퇴 시까지 |\\n| 사업자등록번호, 상호, 대표자명 | 사업자 확인 | 회원 탈퇴 시까지 |\\n\\n- 동의를 거부할 수 있으나, 거부하면 회원가입을 할 수 없습니다.\\n- 선택 항목은 입력한 경우에만 수집합니다.";
  const MD_GENERIC = (t) => "## " + t + "\\n이 문구는 데모 표본입니다. 실제 v1.0 문구는 api DB terms_versions 에 있고 약관 전문 화면에서 볼 수 있습니다.\\n\\n1. 수집 항목\\n2. 수집·이용 목적\\n3. 보유 및 이용 기간\\n4. 동의를 거부할 권리와 거부 시 불이익";

  const PEOPLE = [["kimbp01", "김민준", "BP 마스터", "㈜고래커피"], ["leebp22", "이서연", "BP 마스터", "한빛베이커리"], ["parkadm", "박지훈", "BP 관리자", "㈜고래커피"], ["choi_fm", "최유진", "가맹 마스터", "㈜고래커피"], ["jung77", "정하늘", "BP 마스터", "바다식당"], ["kang01", "강도윤", "BP 관리자", "한빛베이커리"], ["yoon_s", "윤소희", "가맹 관리자", "㈜고래커피"], ["han99", "한지우", "BP 마스터", "온기분식"], ["seo_bm", "서현우", "BP 마스터", "㈜한강푸드시스템"], ["moon12", "문채원", "BP 관리자", "바다식당"], ["shin_a", "신예린", "가맹 마스터", "온기분식"], ["oh_bp", "오세라", "BP 마스터", "새벽정육"]];
  const STAFF = [["seo.jian@mail.com", "서지안", "고래커피 강남점", "㈜고래커피"], ["oh.sera@mail.com", "오세라", "고래커피 강남점", "㈜고래커피"], ["kim.do@mail.com", "김도현", "고래커피 역삼점", "㈜고래커피"], ["lee.ha@mail.com", "이하린", "한빛베이커리 본점", "한빛베이커리"], ["park.min@mail.com", "박민서", "한빛베이커리 본점", "한빛베이커리"], ["choi.yu@mail.com", "최유나", "바다식당 해운대점", "바다식당"], ["jung.so@mail.com", "정소율", "바다식당 해운대점", "바다식당"], ["kang.ji@mail.com", "강지호", "온기분식 신촌점", "온기분식"], ["yoon.ar@mail.com", "윤아름", "온기분식 신촌점", "온기분식"], ["han.se@mail.com", "한세진", "고래커피 역삼점", "㈜고래커피"], ["moon.ye@mail.com", "문예준", "새벽정육 마포점", "새벽정육"], ["shin.da@mail.com", "신다온", "새벽정육 마포점", "새벽정육"], ["lim.ga@mail.com", "임가은", "고래커피 강남점", "㈜고래커피"], ["song.ri@mail.com", "송리아", "한빛베이커리 본점", "한빛베이커리"], ["bae.jun@mail.com", "배준서", "바다식당 해운대점", "바다식당"], ["jo.hyun@mail.com", "조현우", "온기분식 신촌점", "온기분식"]];
  const TOTAL_ACCOUNTS = 14, TOTAL_STAFF = 20;
  const CH = { SIGNUP: "회원가입", FIRST_LOGIN: "최초 로그인", REAGREEMENT: "재동의", TERMS_CHANGED: "약관변경" };
  const CH_STAFF = { SIGNUP: "앱 가입", FIRST_CHECK_IN: "첫 출퇴근", APP_SETTING: "앱 설정", TERMS_CHANGED: "약관변경" };
  const chOf = (kind) => (kind === "staff" ? CH_STAFF : CH);
  function seedLogs(day0, chs, kind, n) {
    const src = kind === "staff" ? STAFF : PEOPLE;
    return src.slice(0, n || src.length).map((p, i) => {
      const d = new Date(day0); d.setDate(d.getDate() + i * 3);
      return { id: p[0], name: p[1], role: p[2], bp: p[3], at: d.toISOString().slice(0, 10) + " " + String(9 + (i % 9)).padStart(2, "0") + ":" + String((i * 7) % 60).padStart(2, "0"), ch: chs[i % chs.length], ip: (kind === "staff" ? "223.38." : "211.36.") + (10 + i) + "." + (100 + i * 3) };
    });
  }
  const VERS = {};
  TYPES.forEach((t) => {
    const body = t.code === "TERMS_SERVICE" ? MD_SERVICE : t.code === "PRIVACY_COLLECT" ? MD_PRIVACY : MD_GENERIC(t.name);
    VERS[t.code] = [{ ver: "v1.0", title: t.code === "TERMS_SERVICE" ? "웨일ERP 서비스 이용약관" : t.name, date: "2026-10-01", md: body, reg: "2026-10-19 10:12 · 시스템(마이그레이션)", mod: "",
      logs: t.logs === "admin" ? seedLogs("2026-10-02", ["SIGNUP", "FIRST_LOGIN", "SIGNUP", "FIRST_LOGIN", "SIGNUP"], "admin") : seedLogs("2026-10-05", [t.code === "LOCATION" ? "FIRST_CHECK_IN" : t.code === "MARKETING" ? "APP_SETTING" : "SIGNUP"], "staff", t.code === "MARKETING" ? 7 : t.code === "LOCATION" ? 13 : 16) }];
  });
  VERS.TERMS_SERVICE.push({ ver: "v1.1", title: "웨일ERP 서비스 이용약관", date: "2026-12-15", md: MD_SERVICE_11, reg: "2026-11-28 15:40 · 김지영", mod: "2026-11-30 11:02 · 김지영", logs: [] });

  let cur = "TERMS_SERVICE", sel = null, editing = null;
  const typeOf = (c) => TYPES.find((t) => t.code === c);
  const vnum = (v) => { const m = /^v(\\d+)\\.(\\d+)$/.exec(v) || [0, 0, 0]; return +m[1] * 1000 + +m[2]; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const daysTo = (d) => Math.round((new Date(d) - new Date(TODAY)) / 864e5);
  // 상태 — 시행일이 지난 것 중 가장 최근이 적용 중(실제로는 0시 배치가 is_active 를 바꾼다)
  function stateOf(code, v) {
    if (v.date > TODAY) return "next";
    const past = VERS[code].filter((x) => x.date <= TODAY).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : vnum(b.ver) - vnum(a.ver)));
    return past[0] === v ? "on" : "past";
  }
  const active = (code) => VERS[code].find((v) => stateOf(code, v) === "on");
  const ST = { on: ["min-w-[44px] bg-erp-on-bg text-erp-on", "적용 중"], next: ["bg-[#fff6e5] text-[#956013]", "시행 예정"], past: ["bg-erp-thead-bg text-erp-sub", "지난 버전"] };
  const stBadge = (s) => '<span class="inline-block rounded-[2px] px-[4px] py-[2px] text-center text-[14px] font-medium ' + ST[s][0] + '">' + ST[s][1] + "</span>";

  // 개정 때 동의 방식 — [꼬리표, 설명, 덧붙임]
  function agreeShort(t, re) {
    const quit = t.logs === "staff" ? "앱 탈퇴" : "회원 탈퇴";
    if (!re || t.deem) return [tag("간주 동의"), "시행일까지 " + quit + "하지 않으면 동의로 봅니다", "다시 묻지 않음"];
    const no = t.code === "MARKETING" ? "마케팅 수신이 꺼집니다" : t.code === "LOCATION" ? "GPS 출퇴근을 쓸 수 없습니다" : t.logs === "staff" ? "앱을 쓸 수 없습니다" : "로그아웃만 할 수 있습니다";
    return [tag("재동의", "blue"), "시행 뒤 다음 " + (t.logs === "staff" ? "앱 실행" : "로그인") + " 때 다시 동의받습니다", "거부하면 " + no];
  }
  function agreeText(t, re) {
    const quit = "회원 탈퇴" + (t.logs === "staff" ? "(직원은 앱 탈퇴)" : "");
    if (!re || t.deem) return "다시 동의받지 않습니다 — 시행일 0시에 사용 상태로 남아 있는 계정은 동의한 것으로 보고 「약관변경」 동의 이력을 남깁니다. 거부는 시행일 전 " + quit + "입니다" + (t.deem ? "(표준안 제3조 3항)." : " — 수집 항목 · 목적이 늘지 않아 예전 동의가 그대로 유효합니다.");
    const a = agreeShort(t, true);
    return "다시 동의받습니다 — 예전 동의가 늘어난 범위를 덮지 못해 " + a[1].replace("받습니다", "받고") + " 「재동의」 이력을 남깁니다. " + a[2] + ".";
  }

  // Markdown 아주 작은 그리기(앱은 TermsMarkdown)
  function md(src) {
    const out = []; let list = null, tbl = null;
    const flush = () => { if (list) { out.push("<" + list.t + ">" + list.items.join("") + "</" + list.t + ">"); list = null; } if (tbl) { out.push("<table>" + tbl.join("") + "</table>"); tbl = null; } };
    src.split("\\n").forEach((ln) => {
      let m;
      if (/^\\|/.test(ln)) {
        if (/^\\|[\\s\\-|]+\\|$/.test(ln)) return;
        const cells = ln.replace(/^\\||\\|$/g, "").split("|");
        if (!tbl) { flush(); tbl = ["<tr>" + cells.map((c) => "<th>" + esc(c.trim()) + "</th>").join("") + "</tr>"]; }
        else tbl.push("<tr>" + cells.map((c) => "<td>" + esc(c.trim()) + "</td>").join("") + "</tr>");
        return;
      }
      if ((m = /^##\\s+(.*)/.exec(ln))) { flush(); out.push("<h3>" + esc(m[1]) + "</h3>"); return; }
      if ((m = /^\\d+\\.\\s+(.*)/.exec(ln))) { if (!list || list.t !== "ol") { flush(); list = { t: "ol", items: [] }; } list.items.push("<li>" + esc(m[1]) + "</li>"); return; }
      if ((m = /^-\\s+(.*)/.exec(ln))) { if (!list || list.t !== "ul") { flush(); list = { t: "ul", items: [] }; } list.items.push("<li>" + esc(m[1]) + "</li>"); return; }
      if (!ln.trim()) { flush(); return; }
      flush(); out.push("<p>" + esc(ln) + "</p>");
    });
    flush();
    return out.join("") || '<p class="text-erp-muted">본문이 없습니다.</p>';
  }

  // 개정 안내 메일(불리한 개정만, 시행 30일 전)
  function mailHtml(t, v) {
    const staff = t.logs === "staff", d = v.date.split("-");
    const how = v.re && !t.deem
      ? "시행 뒤 처음 " + (staff ? "앱을 실행" : "로그인") + "할 때 개정 내용에 다시 동의를 받습니다. " + agreeShort(t, true)[2] + "."
      : "시행일까지 " + (staff ? "앱 탈퇴" : "회원 탈퇴") + "를 하지 않으면 개정 약관에 동의한 것으로 봅니다. 동의하지 않으시면 시행일 전에 " + (staff ? "[앱 > 설정 > 탈퇴]" : "[마이페이지 > 회원 탈퇴]") + "로 이용계약을 해지할 수 있습니다.";
    const C = "border border-erp-thead-line px-[8px] py-[6px] text-left align-top";
    return '<div class="rounded-[4px] border border-erp-button-line bg-white text-[14px] leading-[1.7]">' +
      '<div class="border-b border-erp-divider bg-erp-thead-bg px-[16px] py-[10px] text-[13px] text-erp-label">제목 <b class="font-semibold text-erp-ink">[웨일ERP] ' + esc(t.name) + " 개정 안내 (" + v.date + " 시행)</b><br>받는 사람 이 약관을 받는 사용 계정 전체 · 보내는 날 " + addDays(v.date, -30) + "</div>" +
      '<div class="flex flex-col gap-[12px] px-[22px] py-[18px]"><div>안녕하세요, ' + (staff ? "서지안님" : "㈜고래커피 김민준님") + ".<br>웨일ERP " + esc(t.name) + "이(가) <b class=\\"font-semibold\\">" + d[0] + "년 " + +d[1] + "월 " + +d[2] + "일</b>부터 아래와 같이 바뀝니다.</div>" +
      '<div><b class="font-semibold">개정 사유</b> ' + esc(v.reason || "-") + "</div>" +
      '<table class="w-full border-collapse text-[13px]"><thead><tr><th class="' + C + ' w-1/2 bg-erp-thead-bg font-medium text-erp-thead-text">개정 전</th><th class="' + C + ' bg-erp-thead-bg font-medium text-erp-thead-text">개정 후</th></tr></thead><tbody><tr><td class="' + C + ' whitespace-pre-line">' + (v.before ? esc(v.before) : '<span class="text-erp-muted">새로 생기는 내용</span>') + '</td><td class="' + C + ' whitespace-pre-line text-erp-off">' + esc(v.after || "-") + "</td></tr></tbody></table>" +
      "<div>" + how + "</div>" +
      '<span class="self-start rounded-[2px] bg-erp-brand px-[16px] py-[8px] text-[13px] text-white">개정 약관 전문 보기</span>' +
      '<div class="text-[12.5px] text-erp-label">이 메일은 회원에게 불리한 약관 개정을 알리기 위해 수신 동의와 관계없이 보내는 안내입니다. 문의: 고객지원 &gt; 문의하기</div></div></div>';
  }

  // ── 왼쪽 유형 ──
  function drawTypes() {
    $("[data-types]").innerHTML = TYPES.map((t) => {
      const a = active(t.code), n = VERS[t.code].filter((v) => stateOf(t.code, v) === "next");
      const on = t.code === cur;
      return '<li><button type="button" data-type="' + t.code + '" aria-current="' + on + '" class="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-[10px] gap-y-[4px] border-b border-erp-divider px-[17px] py-[12px] text-left transition-colors duration-150 ease-out hover:bg-erp-thead-bg ' + (on ? "bg-erp-subtle shadow-[inset_3px_0_0_var(--color-erp-brand)]" : "") + '">' +
        '<span class="truncate text-[14px] font-semibold text-erp-ink">' + esc(t.name) + "</span>" +
        '<span class="text-[13px] whitespace-nowrap text-erp-ink">' + (a ? '<b class="font-semibold">' + a.ver + "</b> 적용 중" : '<span class="text-erp-muted">적용 버전 없음</span>') + "</span>" +
        '<span class="col-span-2 flex flex-wrap items-center gap-[6px] text-[12.5px] text-erp-label"><span class="font-mono text-[12px] text-erp-thead-text">' + t.code + "</span>" + tag(t.req, t.req.indexOf("필수") === 0 ? "red" : "") + "<span>" + esc(t.where) + "</span>" +
        (t.draft ? tag("초안 · 법무 검토 전") : "") + (n.length ? tag(n[0].ver + " 시행 예정 " + n[0].date.slice(5), "blue") : "") + "</span></button></li>";
    }).join("");
  }
  // ── 오른쪽 버전 목록 ──
  function agreeCell(t, v) {
    if (stateOf(t.code, v) === "next") return '<span class="text-erp-muted">시행 전</span>';
    return '<button type="button" data-logs="' + v.ver + '" class="inline-flex h-[26px] items-center rounded-full border border-dashed border-erp-brand px-[10px] text-[13px] font-medium whitespace-nowrap text-erp-ink hover:bg-erp-thead-bg">' + (v.logs || []).length + "명 보기</button>";
  }
  function drawVers() {
    const t = typeOf(cur), list = VERS[cur].slice().sort((a, b) => vnum(b.ver) - vnum(a.ver));
    if (!sel || !list.includes(sel)) sel = active(cur) || list[0];
    $("[data-vtitle]").textContent = t.name;
    $("[data-vcount]").textContent = list.length + "개 버전";
    $("[data-rows]").innerHTML = list.map((v) => {
      const on = v === sel;
      return '<tr data-ver="' + v.ver + '" class="cursor-pointer border-b border-erp-thead-line hover:bg-erp-thead-bg ' + (on ? "bg-erp-subtle [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-erp-brand)]" : "") + '">' +
        '<td class="h-[46px] px-[10px] text-center font-mono font-semibold">' + v.ver + "</td>" +
        '<td class="px-[10px] py-[8px] text-left leading-[1.8]"><span class="mr-[6px] whitespace-nowrap">' + esc(v.title) + "</span>" + (v.adv ? '<span class="mr-[6px]">' + tag("불리한 개정", "red") + "</span>" : "") + (v.re ? tag("재동의", "blue") : "") + "</td>" +
        '<td class="px-[10px] text-center font-mono whitespace-nowrap">' + v.date + "</td>" +
        '<td class="px-[10px] text-center">' + stBadge(stateOf(cur, v)) + "</td>" +
        '<td class="px-[10px] text-center">' + agreeCell(t, v) + "</td>" +
        '<td class="px-[10px] text-center font-mono whitespace-nowrap">' + (v.mod ? esc(v.mod.split(" · ")[0]) : '<span class="text-erp-muted">-</span>') + "</td></tr>";
    }).join("");
    drawDetail();
  }
  function drawDetail() {
    const t = typeOf(cur), v = sel, s = stateOf(cur, v);
    $("[data-dtitle]").textContent = v.ver + " · " + v.title;
    $("[data-dstate]").innerHTML = stBadge(s);
    $("[data-d-code]").textContent = cur;
    $("[data-d-reg]").textContent = v.reg;
    $("[data-d-mod]").innerHTML = v.mod ? esc(v.mod) : '<span class="text-erp-muted">-</span>';
    $("[data-d-body]").innerHTML = md(v.md);
    $("[data-open-public]").href = R + "auth/terms.html#" + cur;
    let msg = "", plan = "";
    if (s === "next") {
      const ag = agreeShort(t, v.re), mailDay = addDays(v.date, -30), cur0 = active(cur);
      const sub = (x) => '<span class="text-[13px] text-erp-label">' + x + "</span>";
      const dt = (x) => '<dt class="text-[13px] font-semibold text-[#956013]">' + x + "</dt>";
      const dd = (x) => '<dd class="flex flex-wrap items-center gap-[8px] text-erp-ink">' + x + "</dd>";
      plan = dt("시행") + dd('<b class="font-mono font-semibold">' + v.date + "</b> 0시 " + sub(daysTo(v.date) + "일 뒤" + (cur0 ? " · " + cur0.ver + " 은 지난 버전이 됩니다" : ""))) +
        dt("동의") + dd(ag[0] + "<span>" + ag[1] + "</span>" + sub(ag[2])) +
        dt("안내 메일") + dd(v.adv ? tag("불리한 개정", "red") + '<b class="font-mono font-semibold">' + mailDay + "</b>" + (mailDay <= TODAY ? " 보냄" : " 보낼 예정") + ' <button type="button" data-mail-pv class="text-[13px] text-erp-link underline">메일 미리보기</button>' : sub("보내지 않음 · 공지사항으로만 알립니다"));
    } else if (s === "on" && t.logs === "staff") {
      const sn = (v.logs || []).length, left = TOTAL_STAFF - sn;
      msg = "가입한 직원 계정 " + TOTAL_STAFF + "개 가운데 " + sn + "개가 이 버전에 동의했습니다." +
        (t.code === "MARKETING" ? " 선택 약관이라 동의하지 않은 " + left + "개도 앱을 그대로 씁니다." : t.code === "LOCATION" ? " 아직 동의하지 않은 " + left + "개는 첫 출퇴근 등록 전입니다 — GPS 출퇴근을 하려면 그때 동의합니다." : left > 0 ? " 아직 동의하지 않은 " + left + "개는 초대를 받고 아직 앱에 가입하지 않은 계정입니다." : "") +
        " 직원 동의 기록은 3팀에 요청한 테이블입니다.";
    } else if (s === "on") {
      const left = TOTAL_ACCOUNTS - (v.logs || []).length;
      msg = "관리자 계정 " + TOTAL_ACCOUNTS + "개 가운데 " + (v.logs || []).length + "개가 이 버전에 동의했습니다." + (left > 0 ? " 아직 동의하지 않은 " + left + "개는 " + (!v.re ? "플랫폼이 만들어 첫 로그인 전인 계정입니다 — 첫 로그인 때 강제 비밀번호 변경 팝업에서 동의합니다." : "시행 뒤 아직 로그인하지 않은 계정입니다 — 다음 로그인 때 다시 동의받습니다.") : "");
    } else msg = "지난 버전입니다.";
    const canEdit = s === "next";
    if (!canEdit) msg += " 적용 중 · 지난 버전은 동의 이력이 가리켜 고치거나 지울 수 없습니다 — 바꾸려면 [새 버전으로 복사]로 새 버전을 등록합니다.";
    $("[data-d-note]").hidden = !msg; $("[data-d-note]").textContent = msg;
    $("[data-d-plan]").hidden = !plan; $("[data-d-plan]").innerHTML = plan;
    $("[data-edit]").hidden = !canEdit; $("[data-del]").hidden = !canEdit;
  }
  const draw = () => { drawTypes(); drawVers(); };

  // ── 등록 · 수정 팝업 ──
  const setErr = (k, m) => { const e = $("[data-f-" + k + "-err]"); e.hidden = !m; e.textContent = m || ""; };
  const nextVer = () => { const max = VERS[cur].reduce((m, v) => Math.max(m, vnum(v.ver)), 0); return "v" + Math.floor(max / 1000) + "." + (max % 1000 + 1); };
  const syncAdv = () => { $("[data-f-advbox]").hidden = !$("[data-f-adv]").checked; $("[data-f-mail]").hidden = true; $("[data-f-mailpv]").textContent = "안내 메일 미리보기"; };
  function setTab(k) {
    $$("[data-f-tab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fTab === k)));
    $("[data-f-md]").hidden = k !== "write"; $("[data-f-pv]").hidden = k !== "preview";
    if (k === "preview") $("[data-f-pv]").innerHTML = md($("[data-f-md]").value);
  }
  function dateWarn() {
    const d = $("[data-f-date]").value, w = $("[data-f-date-warn]"), adv = $("[data-f-adv]").checked;
    if (!d || d <= TODAY) { w.hidden = true; return; }
    const days = daysTo(d);
    if (adv) { w.hidden = false; w.textContent = days < 30 ? "불리한 개정은 시행일을 " + addDays(TODAY, 30) + " 이후로 골라야 합니다(30일 전 공지 · 메일 안내)." : "시행 30일 전인 " + addDays(d, -30) + " 에 사용 계정 이메일로 개정 안내 메일을 보냅니다. 공지사항(유형 「약관」)도 그날부터 게시해 주세요."; return; }
    w.hidden = days >= 7;
    w.textContent = "시행일까지 " + days + "일 남았습니다. 표준안 제3조는 적용일 7일 전부터 공지하도록 합니다 — 저장은 됩니다.";
  }
  function openForm(mode, from) {
    editing = mode === "edit" ? sel : null;
    const t = typeOf(cur), src = from || sel, edit = mode === "edit";
    $("#tm-form-title").innerHTML = (edit ? "시행 예정 버전 수정" : "새 버전 등록") + ' <span class="inline-flex h-[22px] items-center rounded-[2px] border border-erp-thead-line bg-erp-thead-bg px-[6px] text-[12px] font-medium text-erp-sub">' + cur + "</span>";
    $("[data-f-ver]").value = edit ? sel.ver : nextVer();
    $("[data-f-ver]").readOnly = edit;
    $("[data-f-ver]").classList.toggle("bg-erp-thead-bg", edit);
    $("[data-f-title]").value = src.title;
    const last = VERS[cur].reduce((m, v) => (v.date > m ? v.date : m), TODAY);
    $("[data-f-date]").value = edit ? sel.date : [addDays(TODAY, 30), addDays(last, 1)].sort()[1];
    $("[data-f-date]").min = addDays(TODAY, 1);
    $("[data-f-md]").value = src.md;
    $("[data-f-adv]").checked = edit ? !!sel.adv : false;
    $("[data-f-reason]").value = edit ? sel.reason || "" : "";
    $("[data-f-before]").value = edit ? sel.before || "" : "";
    $("[data-f-after]").value = edit ? sel.after || "" : "";
    $("[data-f-re-wrap]").hidden = !!t.deem;
    $("[data-f-re]").checked = edit ? !!sel.re : false;
    $("[data-f-agree]").textContent = agreeText(t, $("[data-f-re]").checked);
    $("[data-f-save]").textContent = edit ? "저장" : "등록";
    ["ver", "title", "date", "md", "reason", "after"].forEach((k) => setErr(k, ""));
    syncAdv(); setTab("write"); dateWarn();
    $("#tm-form").showModal();
  }
  function saveForm() {
    const ver = $("[data-f-ver]").value.trim(), title = $("[data-f-title]").value.trim(), date = $("[data-f-date]").value, body = $("[data-f-md]").value.trim();
    const adv = $("[data-f-adv]").checked, reason = $("[data-f-reason]").value.trim(), before = $("[data-f-before]").value.trim(), after = $("[data-f-after]").value.trim();
    let ok = true;
    ["ver", "title", "date", "md", "reason", "after"].forEach((k) => setErr(k, ""));
    if (!editing) {
      if (!ver) { setErr("ver", "버전을 입력해 주세요."); ok = false; }
      else if (!/^v\\d+\\.\\d+$/.test(ver)) { setErr("ver", "v1.1 처럼 입력해 주세요."); ok = false; }
      else if (VERS[cur].some((v) => v.ver === ver)) { setErr("ver", "이미 있는 버전입니다."); ok = false; }
    }
    if (!title) { setErr("title", "제목을 입력해 주세요."); ok = false; }
    if (!date) { setErr("date", "시행일을 선택해 주세요."); ok = false; }
    else if (date <= TODAY) { setErr("date", "시행일은 내일 이후로 선택해 주세요."); ok = false; }
    else if (adv && date < addDays(TODAY, 30)) { setErr("date", "회원에게 불리한 개정은 시행일을 " + addDays(TODAY, 30) + " 이후로 선택해 주세요."); ok = false; }
    else {
      const later = VERS[cur].filter((v) => v !== editing && v.date >= date).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      if (later) { setErr("date", "시행일은 " + later.ver + " 시행일(" + later.date + ") 뒤로 선택해 주세요."); ok = false; }
    }
    if (adv && !reason) { setErr("reason", "개정 사유를 입력해 주세요."); ok = false; }
    if (adv && !after) { setErr("after", "개정 후 내용을 입력해 주세요."); ok = false; }
    if (!body) { setErr("md", "본문을 입력해 주세요."); ok = false; setTab("write"); }
    if (!ok) { const f = $$("#tm-form [role=alert]").find((e) => !e.hidden); const i = f && f.parentNode.querySelector("input, textarea"); if (i) i.focus(); return; }
    const re = !typeOf(cur).deem && $("[data-f-re]").checked, now = TODAY + " " + new Date().toTimeString().slice(0, 5) + " · 김지영";
    const vals = { title, date, md: body, adv, re, reason: adv ? reason : "", before: adv ? before : "", after: adv ? after : "" };
    if (editing) { Object.assign(editing, vals, { mod: now }); sel = editing; }
    else { sel = Object.assign({ ver, reg: now, mod: "", logs: [] }, vals); VERS[cur].push(sel); }
    $("#tm-form").close(); draw(); toast(editing ? "저장되었습니다." : "등록되었습니다.");
  }

  // ── 동의 현황 ──
  let logVer = null;
  function openLogs(ver) {
    logVer = VERS[cur].find((v) => v.ver === ver);
    const kind = typeOf(cur).logs, chm = chOf(kind), n = (logVer.logs || []).length, cnt = {};
    (logVer.logs || []).forEach((l) => (cnt[l.ch] = (cnt[l.ch] || 0) + 1));
    const changed = (cnt.REAGREEMENT || 0) + (cnt.TERMS_CHANGED || 0);
    const item = (k, v) => '<div class="flex gap-[10px]"><dt class="text-erp-label">' + k + '</dt><dd class="font-medium">' + v + "</dd></div>";
    $("[data-l-ver]").textContent = cur + " · " + ver;
    $("[data-l-sum]").innerHTML = item("동의", n + "명") + item(kind === "staff" ? "가입 · 첫 출퇴근 · 앱 설정" : "회원가입 · 최초 로그인", n - changed + "명") + item("약관변경 · 재동의", changed + "명");
    $("[data-l-staffnote]").hidden = kind !== "staff";
    $("[data-l-h1]").textContent = kind === "staff" ? "로그인 이메일" : "아이디";
    $("[data-l-h3]").textContent = kind === "staff" ? "근무지" : "권한";
    $("[data-l-q]").placeholder = kind === "staff" ? "이메일 · 이름 · 근무지로 찾기" : "아이디 · 이름 · BP 로 찾기";
    $("[data-l-q]").value = "";
    $("[data-l-ch]").innerHTML = '<option value="">동의 경로 전체</option>' + Object.keys(chm).map((k) => '<option value="' + k + '">' + chm[k] + "</option>").join("");
    drawLogs(); $("#tm-logs").showModal();
  }
  function drawLogs() {
    const q = $("[data-l-q]").value.trim().toLowerCase(), ch = $("[data-l-ch]").value, chm = chOf(typeOf(cur).logs);
    const rows = (logVer.logs || []).filter((l) => (!ch || l.ch === ch) && (!q || (l.id + l.name + l.role + l.bp).toLowerCase().includes(q)));
    $("[data-l-n]").innerHTML = '총 <b class="font-semibold">' + rows.length + "</b> 건";
    const td = (x, cls = "") => '<td class="truncate px-[10px] text-center ' + cls + '">' + x + "</td>";
    $("[data-l-rows]").innerHTML = rows.length
      ? rows.slice().reverse().map((l) => '<tr class="h-[46px] border-b border-erp-thead-line">' + td(l.id, "font-mono text-left") + td(l.name) + td(l.role) + td(l.bp) + td(l.at, "font-mono") + td(chm[l.ch]) + td(l.ip, "font-mono") + "</tr>").join("")
      : '<tr class="h-[92px] border-b border-erp-thead-line"><td colspan="7" class="text-center text-erp-muted">' + ((logVer.logs || []).length ? "조건에 맞는 동의 이력이 없습니다." : "동의 이력이 없습니다.") + "</td></tr>";
  }

  document.addEventListener("click", (e) => {
    const t = e.target; let b;
    if ((b = t.closest("[data-type]"))) { cur = b.dataset.type; sel = null; draw(); return; }
    if ((b = t.closest("[data-logs]"))) { e.stopPropagation(); openLogs(b.dataset.logs); return; }
    if ((b = t.closest("tr[data-ver]"))) { sel = VERS[cur].find((v) => v.ver === b.dataset.ver); drawVers(); return; }
    if (t.closest("[data-new]")) return openForm("new", active(cur) || sel);
    if (t.closest("[data-copy]")) return openForm("new", sel);
    if (t.closest("[data-edit]")) return openForm("edit");
    if (t.closest("[data-del]")) { $("[data-del-text]").textContent = sel.ver + " 버전을 삭제할까요?"; $("#tm-del").showModal(); return; }
    if (t.closest("[data-del-confirm]")) { VERS[cur].splice(VERS[cur].indexOf(sel), 1); sel = null; $("#tm-del").close(); draw(); toast("삭제되었습니다."); return; }
    if (t.closest("[data-f-save]")) return saveForm();
    if ((b = t.closest("[data-f-tab]"))) return setTab(b.dataset.fTab);
    if ((b = t.closest("[data-f-mailpv]"))) {
      const box = $("[data-f-mail]"); box.hidden = !box.hidden;
      if (!box.hidden) box.innerHTML = mailHtml(typeOf(cur), { date: $("[data-f-date]").value || addDays(TODAY, 30), reason: $("[data-f-reason]").value.trim(), before: $("[data-f-before]").value.trim(), after: $("[data-f-after]").value.trim(), re: $("[data-f-re]").checked });
      b.textContent = box.hidden ? "안내 메일 미리보기" : "미리보기 닫기"; return;
    }
    if (t.closest("[data-mail-pv]")) { $("[data-mail-body]").innerHTML = mailHtml(typeOf(cur), sel); $("#tm-mail").showModal(); }
  });
  document.addEventListener("input", (e) => {
    const m = (s) => e.target.matches(s);
    if (m("[data-f-date]")) { dateWarn(); setErr("date", ""); }
    if (m("[data-f-ver]")) setErr("ver", "");
    if (m("[data-f-title]")) setErr("title", "");
    if (m("[data-f-md]")) setErr("md", "");
    if (m("[data-f-reason]")) setErr("reason", "");
    if (m("[data-f-after]")) setErr("after", "");
    if (m("[data-l-q]")) drawLogs();
  });
  document.addEventListener("change", (e) => {
    if (e.target.matches("[data-f-adv]")) { dateWarn(); setErr("date", ""); setErr("reason", ""); setErr("after", ""); syncAdv(); }
    if (e.target.matches("[data-f-re]")) $("[data-f-agree]").textContent = agreeText(typeOf(cur), e.target.checked);
    if (e.target.matches("[data-f-date]")) dateWarn();
    if (e.target.matches("[data-l-ch]")) drawLogs();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.closest("#tm-form") && e.target.matches("input:not([type=checkbox])")) { e.preventDefault(); saveForm(); }
  });
  draw();
})();
</script>`;
