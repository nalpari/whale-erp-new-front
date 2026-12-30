// 점포 화면(stores/*)만 쓰는 조각. 앱 src/app/stores/store-parts.tsx · src/components/address-field.tsx 등을 옮겼다(2026-10-30 「front대로」 재영).
// 다른 화면이 쓰는 biz-form.mjs 의 address · disabledButton 은 그대로 두고, 점포 화면은 여기 것을 쓴다.
import { roundButton, roundLink } from "./staff-parts.mjs";
import * as ui from "./ui.mjs";
import * as x from "./extra.mjs";
import { ICON } from "./extra.mjs";
import { pickupBanner } from "./pickup-preview.mjs";
import { req } from "./biz-form.mjs";
import { helpTip, floatingHelpTip } from "./role-side.mjs";

// 폐점 견본 점포 — 목록 · 폐점 상세만 쓴다. site.mjs STORES 에 넣으면 헤더 범위(전체 N개점)가 모든 화면에서 바뀌어 여기 따로 둔다.
// 점포코드는 등록 순서라 가장 큰 번호다(앞 번호는 모두 쓰였다).
export const CLOSED_STORE = ["ST000012", "모리커피 해운대점", "가맹점포", "폐점", "617-24-55012", "051-746-2210", 0, "2026-09-22", "부산 해운대구", ""];

// 상세 화면 주소 — 견본 상태마다 화면이 따로 있다
export const detailPageOf = (code) =>
  code === "ST000007" ? "stores/detail-not-operating.html" : code === CLOSED_STORE[0] ? "stores/detail-closed.html" : "stores/detail.html";

// 점포상태 배지 — 운영 파랑 · 미운영 빨강 · 폐점 회색(앱 StoreStatusBadge)
export const statusBadge = (state) => ui.badge(state === "운영" ? "on" : state === "폐점" ? "closed" : "off", state);

// 막힌 버튼의 이유 — 공통 Blocked(blocked.tsx)와 같다. 점포 상세 제목 줄이라 말풍선을 아래로 띄운다(앱 place="bottom")
export const blocked = (label, why, variant = "soft") => ui.blocked(ui.button(label, { variant, disabled: true }), why, { place: "bottom" });

// 화면 위 안내 띠(공통 NoticeBand). risk 는 빨강 · info 는 표 머리 바탕, detail 은 아랫줄 설명(risk 는 빨강, info 는 먹색 — 2026-11-06 사용자 지정)
export const noticeBand = (tone, title, detail = "") =>
  `<div role="${tone === "risk" ? "alert" : "status"}" class="rounded-[2px] border px-[16px] py-[12px] text-[14px] leading-[1.6] ${
    tone === "risk" ? "border-erp-off bg-erp-off-bg text-erp-off" : "border-erp-panel-line bg-erp-thead-bg text-erp-ink"
  }"><p class="font-medium">${title}</p>${detail ? `<div${tone === "risk" ? "" : ' class="text-erp-ink"'}>${detail}</div>` : ""}</div>`;

// 대표 이미지 자리(앱 StoreImage) — 주소가 없으면 점포 아이콘. 48 목록 카드 · 72 상세 머리 카드 · 184 등록 · 수정
export const storeImage = (size, url, name) => {
  const box = `size-[${size}px]`;
  if (url) return `<img src="${url}" alt="${name ? `${name} 대표 이미지` : "대표 이미지"}" class="shrink-0 rounded-[8px] border border-erp-panel-line bg-white object-cover ${box}">`;
  const icon = size === 184 ? 48 : size === 72 ? 28 : 20;
  return `<span role="img" aria-label="대표 이미지 없음" class="grid shrink-0 place-items-center rounded-[8px] text-erp-label bg-erp-thead-bg ${box}"><svg viewBox="0 0 24 24" width="${icon}" height="${icon}" class="shrink-0 fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON.store}</svg></span>`;
};

// 입력칸 아래 안내(앱 store-form-view.tsx Note)
export const note = (t) => `<p class="text-[13px] leading-[1.6] text-erp-label">${t}</p>`;

// 대표 이미지 안내 — 형식은 api 가 주는 목록(JPG · PNG)이다
export const IMAGE_NOTE = "점포 사진 1장을 등록할 수 있습니다. (JPG · PNG, 5MB까지)<br>이미지를 선택한 뒤 ‘저장’ 버튼을 눌러야 적용됩니다.";

// 위치 도움말 세 줄(등록 · 수정 같다)
export const LOCATION_NOTE = note(
  `점포주소가 입력되면 <b class="font-semibold">위도</b> · <b class="font-semibold">경도</b> 좌표값이 자동으로 표시됩니다.<br>` +
    `위도 · 경도가 없으면 <b class="font-semibold">출퇴근 위치적용</b>을 사용으로 바꿀 수 없습니다.`,
);

// 「출퇴근 위치적용」 칸 — 이름은 두고 라벨 옆 도움말 i 로 뜻을 알린다(앱 site/location-apply-field.tsx, 2026-11-17 사용자 지정).
// 상자는 제목 + 사용 · 미사용 두 줄 표이고, 왼쪽 끝을 이 칸 묶음 왼쪽에 맞춘다(앱 HelpTip alignGroup).
const LOCATION_TIP_SHOW =
  "const t=this.nextElementSibling,r=this.getBoundingClientRect(),g=this.closest('[role=group]');if(!t.showPopover||t.matches(':popover-open'))return;t.style.top=(r.bottom+6)+'px';const s=g?g.getBoundingClientRect().left:r.left-8;t.style.left=s+'px';t.showPopover();const o=t.getBoundingClientRect().right-(document.documentElement.clientWidth-8);if(o>0)t.style.left=Math.max(8,s-o)+'px'";
const LOCATION_TIP_HIDE = "const t=this.nextElementSibling;if(t.matches(':popover-open'))t.hidePopover()";
const LOCATION_TIP =
  `<span class="flex flex-col gap-[8px]"><span class="font-semibold text-erp-ink">출퇴근 위치적용</span><table class="border-collapse text-[14px]"><tbody>` +
  [
    ["사용", "출퇴근 위치가 근무지 반경 밖이면 「확인 필요」로 표시됩니다."],
    ["미사용", "위치 확인 없이 어디서나 출퇴근할 수 있습니다."],
  ]
    .map(
      ([n, t]) =>
        `<tr class="border border-erp-thead-line"><th scope="row" class="border-r border-erp-thead-line bg-erp-thead-bg px-[10px] py-[6px] text-left font-semibold whitespace-nowrap text-erp-ink">${n}</th><td class="px-[10px] py-[6px] font-normal break-keep text-erp-ink">${t}</td></tr>`,
    )
    .join("") +
  `</tbody></table></span>`;
// 도움말 i 하나 — 칸(locationApplyField)과 점포 상세 위치정보 줄이 같이 쓴다(앱 LocationApplyHelp)
export const locationApplyHelp = `<span class="relative inline-flex shrink-0"><button type="button" aria-label="출퇴근 위치적용 도움말" onmouseenter="${LOCATION_TIP_SHOW}" onmouseleave="${LOCATION_TIP_HIDE}" class="grid size-[16px] place-items-center rounded-full text-erp-muted transition-colors duration-150 hover:text-erp-brand"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor"/><rect x="7.3" y="7" width="1.4" height="5" rx="0.7" fill="#fff"/><circle cx="8" cy="4.8" r="0.9" fill="#fff"/></svg></button>` +
  `<span popover="manual" role="tooltip" class="pointer-events-none fixed inset-auto m-0 w-max max-w-[360px] rounded-[6px] border border-erp-brand bg-white px-[12px] py-[8px] text-left text-[14px] leading-[1.6] font-medium text-erp-ink">${LOCATION_TIP}</span></span>`;
export const locationApplyField = (control) =>
  `<div role="group" aria-label="출퇴근 위치적용" class="flex w-[150px] flex-col justify-center gap-[8px]"><span class="flex items-center gap-[4px] text-[14px] font-medium text-erp-label">출퇴근 위치적용${locationApplyHelp}</span>${control}</div>`;

// 본사 점포 좌표 줄 — 마이페이지 사업자정보 · 플랫폼 BP 마스터 등록 · 수정의 사업자주소 바로 아래(앱 site/coordinate-fields.tsx, 2026-11-17 본사 점포 설계).
// 점포 등록 좌표 줄과 같은 칸이지만 패널 폭(464)에도 들어가게 두 줄이다: 위도 · 경도 / 출퇴근 위치적용 · [주소로 다시 계산].
// 이 좌표가 본사 점포의 좌표다 — 좌표가 없으면 위치적용은 미사용으로 막히고, 사업자주소가 없으면 [주소로 다시 계산]도 막힌다.
export const hqCoordinateFields = ({ latitude = "", longitude = "", applied = false, hasAddress = !!(latitude && longitude) } = {}) => {
  const has = !!(latitude && longitude);
  return (
    `<div class="flex flex-col gap-[8px]">` +
    ui.formRow(
      ui.field("위도", ui.textField({ value: latitude, inputmode: "decimal", placeholder: "예: 37.556312" })),
      ui.field("경도", ui.textField({ value: longitude, inputmode: "decimal", placeholder: "예: 126.901845" })),
    ) +
    ui.formRow(
      locationApplyField(
        ui.select(["사용", "미사용"], {
          "aria-label": "출퇴근 위치적용",
          value: has && applied ? "사용" : "미사용",
          disabled: !has,
          title: has ? undefined : "위도 · 경도가 있어야 사용으로 바꿀 수 있습니다.",
        }),
      ),
      `<div class="self-end">${ui.button("주소로 다시 계산", { variant: "soft", disabled: !hasAddress })}</div>`,
    ) +
    note(
      `사업자주소가 입력되면 <b class="font-semibold">위도</b> · <b class="font-semibold">경도</b> 좌표값이 자동으로 표시됩니다. 본사근무 직원의 출퇴근 위치 확인 기준입니다.<br>` +
        `위도 · 경도가 없으면 <b class="font-semibold">출퇴근 위치적용</b>을 사용으로 바꿀 수 없습니다.<br>` +
        `위치값이 없으면 본사 직원을 등록할 수 없습니다.`,
    ) +
    `</div>`
  );
};

// 주소(앱 AddressField). [주소 검색] 버튼 없이 돋보기 검색칸에 치면 바로 아래 목록이 뜬다. 우편번호 80px, 값이 있으면 [지우기].
// disabled: 다른 값(점포 주소)과 같아 보여 주기만 한다 — 검색칸 · 지우기를 숨기고 상세주소는 읽기 전용.
// hideClear: 비운 채로 둘 수 없는 값(운영 점포의 점포 주소)이라 [지우기]만 숨긴다. 상세주소는 주소를 고르기 전에는 막힌다.
export const address = (A, label, { zip = "", base = "", detail = "" } = {}, { labelExtra = "", disabled = false, hideClear = false } = {}) =>
  `<div role="group" aria-label="${label}" class="flex flex-col gap-[8px]"><span class="flex items-center gap-[10px] text-[14px] font-medium text-erp-label"><span>${label}</span>${labelExtra}</span>` +
  (disabled ? "" : ui.searchField(A, { placeholder: "지번/도로명을 입력해 주세요.", label: `${label} 검색어` })) +
  `<div class="flex gap-[6px]"><div class="w-[80px] shrink-0 text-center">${ui.textField({ value: zip, readonly: true, placeholder: "우편번호", "aria-label": `${label} 우편번호` })}</div>${ui.textField({ value: base, readonly: true, placeholder: "기본주소", "aria-label": `${label} 기본주소` })}${
    !disabled && !hideClear && (zip || base || detail) ? ui.button("지우기", { variant: "off" }) : ""
  }</div>` +
  ui.textField({
    value: detail,
    maxlength: 100,
    readonly: disabled,
    disabled: !disabled && !base && !detail,
    placeholder: base ? "상세주소" : "상세주소를 입력하세요.",
    "aria-label": `${label} 상세주소`,
  }) +
  `</div>`;

// 점포유형 큰 선택 카드(앱 StoreTypeCards) — 기본 선택 없음, 위아래 24px
export const typeCards = () =>
  `<div role="radiogroup" aria-label="점포유형" class="grid grid-cols-2 gap-[12px]">${[
    ["직영점포", "직접 운영하는 점포"],
    ["가맹점포", "가맹 계약으로 운영하는 점포"],
  ]
    .map(
      ([label, desc]) =>
        `<label class="group flex cursor-pointer flex-col items-center gap-[10px] rounded-[4px] border bg-white px-[18px] py-[24px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:focus-visible]:border-erp-brand border-erp-panel-line"><input type="radio" name="storeTypeCode" class="sr-only"><b class="text-[16px] font-semibold text-erp-ink">${label}</b><span class="text-[13px] text-erp-label">${desc}</span></label>`,
    )
    .join("")}</div>`;

// ── 픽업오더 매장정보의 값(2026-11-27 류제영 검토 · spec-store S-STRINF) ──
// 영업시간 · 정기휴무 · 점포 소개 · 편의시설과 서브 이미지. 모두 선택 입력이고 운영 전환 조건이 아니다.
const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
// 편의시설은 api 고정 목록(enum StoreAmenity) — 아이콘은 앱이 값마다 갖는다(공통코드 아님).
// 목록 17개는 2026-11-30 사용자 결정(구글 · 캐치테이블 · 네이버 · 카카오 조사 기반, 「추천 14 + 음식점 3」). 순서는 화면 순서다.
// 서로 맞지 않는 값(유아의자 · 노키즈존)도 함께 고를 수 있다 — 막지 않는다(2026-11-30 사용자 결정). 아이콘은 데모 견본이다.
const AMENITY_DEFS = [
  ["PARKING", "주차", '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>'],
  ["VALET_PARKING", "발렛파킹", '<path d="M5 16l1.5-5h11L19 16"/><rect x="3.5" y="16" width="17" height="3" rx="1"/><circle cx="12" cy="5" r="2"/>'],
  ["WIFI", "무선 인터넷", '<path d="M2 9a15 15 0 0 1 20 0"/><path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>'],
  ["RESTROOM", "화장실", '<circle cx="7" cy="4.5" r="1.8"/><path d="M5 9h4l1 6H8v6H6v-6H4z"/><circle cx="17" cy="4.5" r="1.8"/><path d="M15 9h4v12h-4z"/>'],
  ["SEPARATE_RESTROOMS", "남녀 화장실 구분", '<circle cx="7" cy="4.5" r="1.8"/><path d="M5 9h4l1 6H8v6H6v-6H4z"/><path d="M12 3v18"/><circle cx="17" cy="4.5" r="1.8"/><path d="M15 9h4v12h-4z"/>'],
  ["POWER_OUTLET", "콘센트", '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9v3M14.5 9v3M9 15.5h6"/>'],
  ["GROUP_SEATING", "단체석", '<circle cx="7" cy="7" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="7" r="2"/><path d="M3 13h18M5 13v6M19 13v6"/>'],
  ["OUTDOOR_SEATING", "야외 좌석", '<path d="M12 3v15M4 9l8-6 8 6z"/><path d="M6 21h12M9 18h6"/>'],
  ["HIGH_CHAIR", "유아의자", '<path d="M7 3v9h10"/><path d="M7 12l-2 9M17 12l2 9M9 16h6"/>'],
  ["PET_FRIENDLY", "반려동물 동반", '<circle cx="6" cy="10" r="1.8"/><circle cx="10" cy="6" r="1.8"/><circle cx="14" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5-2 3-4 3-4 0-4-3z"/>'],
  ["NO_KIDS_ZONE", "노키즈존", '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/><circle cx="12" cy="9" r="1.6"/><path d="M10 16v-3h4v3"/>'],
  ["WHEELCHAIR_ACCESSIBLE", "휠체어 이용", '<circle cx="11" cy="4" r="1.8"/><path d="M11 7v6h5l2 5"/><path d="M8 10a5 5 0 1 0 6 7"/>'],
  ["DELIVERY", "배달", '<path d="M3 7h10v8H3zM13 10h4l3 3v2h-7"/><circle cx="7" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/>'],
  ["DRIVE_THROUGH", "드라이브스루", '<path d="M5 15l1.5-5h11L19 15"/><rect x="3.5" y="15" width="17" height="3" rx="1"/><path d="M8 6h8M14 4l2 2-2 2"/>'],
  ["RESERVATION", "예약", '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>'],
  ["CORKAGE", "콜키지", '<path d="M10 3h4v4l1.5 3v11h-7V10L10 7z"/><path d="M8.5 14h7"/>'],
  ["PRIVATE_ROOM_RENTAL", "대관", '<path d="M4 21V5l8-2 8 2v16"/><path d="M10 21v-5h4v5M9 9h6"/>'],
];
const AMENITY_ICON = Object.fromEntries(AMENITY_DEFS.map(([, name, icon]) => [name, icon]));
export const AMENITIES = AMENITY_DEFS.map(([, name]) => name);
const amenityIcon = (name) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" class="shrink-0 fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AMENITY_ICON[name]}</svg>`;

// 견본 값 — 정의서 12장 예시(「월화수목 07:30~21:00 · 토 12:00~18:30」 · 휴무 「금, 일」). 정기휴무는 표시용이라 금 · 일에도 영업시간이 있다(2026-12-01 사용자 지정)
// 24시간 영업은 00:00 ~ 00:00, 끝이 시작보다 이르면 익일마감이다(따로 고르지 않는다, 2026-12-10 사용자 결정). 금 · 토가 그 예시다
// 아직 입력하지 않은 점포
export const EMPTY_OPERATION = { closed: [], hours: {}, breaks: { weekday: ["", ""], weekend: ["", ""] }, intro: "", sns: "", amenities: [], subImages: 0 };
export const SAMPLE_OPERATION = {
  notice: { from: "2026-12-16", to: "2026-12-31", text: "12월 25일(금)은 오후 3시부터 문을 엽니다.\n연말에는 주문이 몰려 준비 시간이 평소보다 길어질 수 있습니다." },
  sns: "https://www.instagram.com/moricoffee.example",
  closed: ["일"],
  hours: { 월: ["07:30", "21:00"], 화: ["07:30", "21:00"], 수: ["07:30", "21:00"], 목: ["07:30", "21:00"], 금: ["18:00", "02:00"], 토: ["00:00", "00:00"], 일: ["12:00", "18:30"] },
  // 브레이크 타임은 평일 · 주말 두 묶음으로 받는다(2026-12-01 사용자 결정) — 저장은 그 묶음 요일들의 영업시간 행에 같은 값으로 들어간다.
  // 평일 묶음은 금 18:00 ~ 익일 02:00 과 월~목 07:30 ~ 21:00 이 겹치는 시간이 짧아 비우고, 주말(토 24시간 · 일 12:00 ~ 18:30)에 둔다
  breaks: { weekday: ["", ""], weekend: ["15:00", "16:00"] },
  intro: "신촌역 3번 출구 앞, 아침 7시 반부터 문을 여는 동네 커피집입니다.\n원두는 매주 직접 볶아 씁니다.",
  amenities: ["무선 인터넷", "화장실", "유아의자"],
  subImages: 3,
};

// 항목 제목 줄 — 14px 600 제목(+ 개수 · 도움말 i), 오른쪽 끝에 26px 버튼이나 글자 수. 안내 글은 칸 아래 대신 도움말에 모은다(2026-12-30 사용자 지정)
const itemHead = (title, { count = "", help, action = "", tip = helpTip } = {}) =>
  `<span class="flex h-[26px] items-center gap-[6px]"><span class="text-[14px] font-semibold text-erp-ink">${title}</span>${count && `<span class="text-[13px] text-erp-label">${count}</span>`}` +
  `${help ? tip(`<span class="flex flex-col gap-[6px] font-normal">${help.map((t) => `<span class="flex gap-[6px]"><span aria-hidden="true">·</span><span>${t}</span></span>`).join("")}</span>`, title) : ""}${action && `<span class="ml-auto flex shrink-0">${action}</span>`}</span>`;

// 시작 ~ 종료를 한 칸에서 고르는 시간 칸(time-range-field.tsx) — 시계 버튼을 누르면 assets/erp.js 가 시작 · 종료의 시 · 분을 나란히 띄운다(2026-12-30 사용자 지정)
const RANGE_INPUT = "w-[52px] bg-transparent text-center text-[14px] tabular-nums text-erp-ink outline-none! placeholder:text-erp-label disabled:opacity-40";
const timeRange = ([s = "", e = ""], label) =>
  `<div data-time-range role="group" aria-label="${label}" class="relative flex h-[34px] w-[178px] items-center rounded-[2px] border border-erp-field-line bg-white pl-[6px] transition-[border-color] duration-150 ease-out focus-within:border-erp-brand has-disabled:bg-erp-thead-bg">` +
  `<input data-time value="${s}" inputmode="numeric" autocomplete="off" placeholder="HH:MM" aria-label="${label} 시작" class="${RANGE_INPUT}"><span aria-hidden="true" class="px-[4px] text-[14px] text-erp-label">~</span><input data-time value="${e}" inputmode="numeric" autocomplete="off" placeholder="HH:MM" aria-label="${label} 종료" class="${RANGE_INPUT}">` +
  `<button type="button" data-time-open aria-label="${label} 시간 선택" aria-haspopup="dialog" class="ml-auto grid h-full w-[30px] shrink-0 place-items-center text-erp-label"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true" class="size-[15px]"><circle cx="8" cy="8" r="6.25" stroke="currentColor" stroke-width="1.3"/><path d="M8 4.75V8l2.25 1.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
// 정기휴무 카드(day-toggle.tsx, 근로계약서 근무요일과 같은 모양) — 고른 요일이 없으면 「연중무휴」가 켜진다. 누르면 고른 요일을 모두 푼다
const DAY_CARD = "group relative grid h-[34px] shrink-0 place-items-center rounded-[4px] border border-erp-panel-line bg-white text-[14px] text-erp-ink transition-colors duration-150 ease-out hover:border-erp-brand aria-pressed:border-erp-brand aria-pressed:bg-erp-thead-bg aria-pressed:font-medium";
const DAY_CHECK = '<span aria-hidden="true" class="absolute -top-[5px] -right-[5px] hidden size-[12px] place-items-center rounded-full bg-erp-brand group-aria-pressed:grid"><svg width="8" height="8" viewBox="0 0 8 8"><path d="M1.5 4.2 3.3 6 6.5 2.3" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
const HOLIDAY_CLICK =
  "const b=[...this.parentElement.children],on=(x)=>x.getAttribute('aria-pressed')==='true',set=(x,v)=>x.setAttribute('aria-pressed',v);if(this===b[0])b.slice(1).forEach((x)=>set(x,false));else set(this,!on(this));set(b[0],!b.slice(1).some(on));storeHolidaySync();";
const dayCard = (label, on, wide) => `<button type="button" aria-pressed="${on}" onclick="${HOLIDAY_CLICK}" class="${DAY_CARD} ${wide ? "px-[12px]" : "w-[34px]"}">${label}${DAY_CHECK}</button>`;

// 24시간 · 익일마감 — 시각으로 가른다(2026-12-10): 00:00 ~ 00:00 은 24시간, 끝 < 시작은 다음 날 마감
const allDay = (s, e) => s === "00:00" && e === "00:00";
const nextDay = (s, e) => Boolean(s && e) && !allDay(s, e) && e < s;
// 영업시간 한 줄 표기 — 상세 · 요일 묶음 요약이 같이 쓴다: 「07:30 ~ 21:00」 · 「18:00 ~ 익일 02:00」 · 「24시간 영업」, 없으면 null
export const hoursText = ([s = "", e = ""] = []) => (allDay(s, e) ? "24시간 영업" : s && e ? `${s} ~ ${nextDay(s, e) ? "익일 " : ""}${e}` : null);
const hoursHint = (s, e) => (allDay(s, e) ? "24시간 영업" : nextDay(s, e) ? "익일마감" : "");

// 영업시간 표 검사 — 칸 오른쪽 회색 안내(「24시간 영업」 · 「익일마감」)를 고치고, 막는 문구를 띄운다(문구는 front · api 와 같다).
// 00:00 이 아닌 같은 시각은 오타일 수 있어 막고, 전날 익일마감이 오늘 시작보다 늦으면 막는다(일 → 월도, 오늘이 24시간이면 보지 않는다)
const HOURS_SCRIPT =
  "<script>window.storeHoursCheck=window.storeHoursCheck||((g)=>{const all=(h)=>h.s==='00:00'&&h.e==='00:00',next=(h)=>h.s&&h.e&&!all(h)&&h.e<h.s;" +
  "const v=[...g.querySelectorAll('[data-hours-row]')].map((r)=>{const t=r.querySelectorAll('input[data-time]'),h={d:r.dataset.hoursRow,s:t[0].value,e:t[1].value};r.querySelector('[data-hours-hint]').textContent=r.hasAttribute('data-closed')?'정기휴무':all(h)?'24시간 영업':next(h)?'익일마감':'';return h;}),m=g.querySelector('[data-hours-msg]');let msg='';" +
  "for(const h of v){if(h.s&&h.e&&h.s===h.e&&!all(h)){msg=h.d+'요일 — 시작과 끝이 같습니다. 24시간 영업이면 00:00 ~ 00:00 으로 입력해 주세요.';break;}}" +
  "if(!msg)v.forEach((p,i)=>{const c=v[(i+1)%7];if(msg||!next(p)||!c.s||!c.e||all(c))return;if(p.e>c.s)msg=p.d+'요일 마감(익일 '+p.e+')이 '+c.d+'요일 영업 시작보다 늦습니다.';});" +
  "m.textContent=msg;m.hidden=!msg;});</script>";

// 점포 공지 — 상세 「픽업오더 매장정보」 첫 줄에서 상태 · 내용을 바로 보고 등록 · 수정 · 삭제한다(2026-12-30 사용자 지정).
// 버튼에는 할 일([공지 등록] · [공지 수정])만 적고, 상태는 버튼과 같은 줄에 「공지 게시 중 2026-12-31까지」 전체를 한 색 상자로 둔다 — 버튼 안 「게시 중」은 뜻이 안 통했다.
// 팝업의 [저장]이 바로 저장이다.
// 폐점 · BP 탈퇴 · 미사용이면(editable false) 버튼 없이 내용만 보인다. 상태는 견본의 오늘(2026-12-16)로 가른다
const NOTICE_TODAY = "2026-12-16";
const NOTICE_MAX = 200;
// 게시 예정은 이용약관 「시행 예정」과 같은 연한 노랑이다(2026-12-16 사용자 지정 — 상태를 바탕색으로 가른다)
const noticeBadges = (before = "", after = "") => ({
  on: ui.badge("on", `${before}게시 중${after}`),
  wait: ui.badge("closed", `${before}게시 예정${after}`).replace("bg-erp-thead-bg text-erp-sub", "bg-[#fff6e5] text-[#956013]"),
  end: ui.badge("closed", `${before}게시 종료${after}`),
});
const NOTICE_LINE = noticeBadges("공지 ", ' <span data-notice-date class="ml-[2px] empty:hidden"></span>');
// 구독 전 · 종료는 앱에 표시되지 않으므로 「게시 중」 대신 기간만 보인다
const NOTICE_PLAIN = Object.fromEntries(["on", "wait", "end"].map((k) => [k, "<span data-notice-date></span>"]));
const noticeState = ({ from, to }) => (from > NOTICE_TODAY ? "wait" : to < NOTICE_TODAY ? "end" : "on");
const noticePeriod = ({ from, to }) => `${from} ~ ${to}`;
const fieldError = (key, text) => `<p data-error="${key}" role="alert" hidden class="text-[13px] text-erp-off">${text}</p>`;
const dateCell = (A, attr, label) =>
  `<div ${attr} class="flex min-w-px flex-1 flex-col gap-[8px]"><span class="text-[14px] font-medium text-erp-label">${req(label)}</span>${ui.dateField(A, { label })}</div>`;
// 점포코드 줄의 공지 날짜 문구 — 팝업 스크립트도 이 함수를 그대로 쓴다
const noticeDate = ({ from, to }, state) => (state === "wait" ? `${from}부터` : `${to}까지`);
// 표 안의 작은 동작이라 변경이력 [전체 보기]와 같은 점선 알약 — 34px 색 버튼은 공지 내용보다 먼저 보였다(2026-12-30 사용자 지적)
const noticeButton = (id, label) => roundButton(label, id).replace("<button ", `<button data-notice="${id}" `);
const noticeStatus = (v, live = true) =>
  `<span data-notice-status class="flex items-center gap-[10px]"${v.text ? "" : " hidden"}><span data-notice-badge>${(live ? NOTICE_LINE : NOTICE_PLAIN)[noticeState(v)].replace("></span>", `>${live ? noticeDate(v, noticeState(v)) : noticePeriod(v)}</span>`)}</span></span>`;
const noticeView = (n) => ({ button: "", status: noticeStatus(n), dialogs: "" });
const noticeEditor = (A, v = { from: "", to: "", text: "" }, live = true) => {
  const id = x.dialogId();
  const delId = x.dialogId();
  const form =
    `<div class="flex flex-col gap-[18px] pt-[6px]"><div class="flex flex-col gap-[8px]">${ui.formRow(dateCell(A, "data-from", "공지 시작일"), dateCell(A, "data-to", "공지 종료일"))}` +
    fieldError("dates", "공지 시작일과 종료일을 입력해 주세요.") +
    fieldError("period", "공지 종료일은 시작일 이후로 선택해 주세요.") +
    `</div><div class="flex flex-col gap-[8px]">${ui.field(req("공지 내용"), ui.textarea({ rows: 3, maxlength: NOTICE_MAX, placeholder: `${NOTICE_MAX}자 이내로 입력해 주세요.` }))}` +
    `<div class="flex items-center gap-[12px]">${fieldError("text", "공지 내용을 입력해 주세요.")}<span class="ml-auto shrink-0 text-[13px] text-erp-label"><span data-count>0</span> / ${NOTICE_MAX}</span></div></div></div>`;
  // [저장]은 검사를 통과해야 닫히고 알린다 — erp.js 의 「저장」 공통 알림은 data-toast 로 끈다
  const script =
    `<script>(()=>{const d=document.getElementById("${id}"),g=document.querySelector('[data-notice="${id}"]'),q=(s)=>d.querySelector(s),S=document.querySelector("[data-notice-status]"),B=${JSON.stringify(live ? NOTICE_LINE : NOTICE_PLAIN)},date=${live ? noticeDate : noticePeriod},T="${NOTICE_TODAY}";` +
    `let v=${JSON.stringify(v)};const from=q("[data-from] input"),to=q("[data-to] input"),t=q("textarea"),count=()=>{q("[data-count]").textContent=t.value.length;},err=(k,on)=>{q("[data-error="+k+"]").hidden=!on;return on;};` +
    `const draw=()=>{g.textContent=v.text?"공지 수정":"공지 등록";S.hidden=!v.text;const k=v.from>T?"wait":v.to<T?"end":"on";S.querySelector("[data-notice-badge]").innerHTML=B[k];S.querySelector("[data-notice-date]").textContent=date(v,k);const X=document.querySelector("[data-notice-text]");X.textContent=v.text;X.hidden=!v.text;document.querySelector("[data-notice-empty]").hidden=!!v.text;};` +
    `g.addEventListener("click",()=>{from.value=v.from;to.value=v.to;t.value=v.text;count();err("dates",false);err("period",false);err("text",false);q("[data-notice-del]").hidden=!v.text;});t.addEventListener("input",count);` +
    `q("[data-notice-save]").addEventListener("click",()=>{const n={from:from.value.trim(),to:to.value.trim(),text:t.value.trim()};const bad=[err("dates",!n.from||!n.to),err("period",n.from&&n.to&&n.to<n.from),err("text",!n.text)];if(bad[0])return (n.from?to:from).focus();if(bad[1])return to.focus();if(bad[2])return t.focus();v=n;draw();d.close();erpToast("저장되었습니다.");});` +
    `const c=document.getElementById("${delId}");c.querySelector("[data-notice-remove]").addEventListener("click",()=>{v={from:"",to:"",text:""};draw();c.close();erpToast("삭제되었습니다.");});})();</script>`;
  return {
    button: noticeButton(id, v.text ? "공지 수정" : "공지 등록"),
    status: noticeStatus(v, live),
    dialogs:
      x.dialog(
        id,
        "점포 공지",
        form,
        `<span data-notice-del class="mr-auto">${ui.button("삭제", { variant: "soft", "data-dialog": delId, "data-close": true })}</span>` + ui.button("취소", { variant: "off", "data-close": true }) + ui.button("저장", { "data-notice-save": true, "data-toast": "none" }),
        "w-[520px]",
      ).replace('data-toast="none"', 'data-toast=""') +
      x.dialog(delId, "점포 공지를 삭제하시겠습니까?", "<p>삭제한 공지는 복구할 수 없습니다.</p>", ui.button("취소", { variant: "off", "data-close": true }) + ui.button("삭제", { "data-notice-remove": true })) +
      script,
  };
};

export const noticeControl = (A, v, editable, live = true) => (editable ? noticeEditor(A, v, live) : v ? noticeView(v) : { button: "", status: "", dialogs: "" });

// 등록 · 수정 폼 묶음. v 를 주지 않으면 빈 칸(등록 화면)이다.
export const operationFields = (A, v = { closed: [], hours: {}, breaks: { weekday: ["", ""], weekend: ["", ""] }, intro: "", amenities: [] }) => {
  const closed = `<div class="flex flex-col gap-[10px]">${itemHead("정기휴무", { help: ["정기휴무로 선택한 요일은 영업시간을 입력할 수 없습니다.", "저장하면 정기휴무 요일에 등록된 영업시간은 삭제됩니다."] })}` + `<div role="group" aria-label="정기휴무 요일" class="flex flex-wrap gap-[6px]">${dayCard("연중무휴", !v.closed.length, true)}${DAYS.map((d) => dayCard(d, v.closed.includes(d))).join("")}</div>` + "</div>";
  // [모든 요일에 적용] — 휴무가 아닌 맨 위 요일 줄 끝에 둔다(assets/erp.js 가 휴무를 바꾸면 옮긴다). 그 요일의 영업 시작 · 끝을 아래 모든 요일에 복사한다(2026-11-30 사용자 지정). 24시간 · 익일마감도 시각이라 함께 간다.
  // 맨 위 요일의 영업 시작 · 끝이 비어 있으면 복사하지 않고 안내한다.
  const COPY_HOURS =
    "const g=this.closest('[aria-label=영업시간]'),r=[...g.querySelectorAll('[data-hours-row]:not([data-closed])')],m=g.querySelector('[data-copy-msg]');if(!r.length){m.textContent='모든 요일이 정기휴무로 선택되어 있습니다.';m.hidden=false;return;}" +
    "const f=[...r[0].querySelectorAll('input[data-time]')].map((i)=>i.value);if(!f[0]||!f[1]){m.textContent=r[0].dataset.hoursRow+'요일 영업 시작 · 종료 시간을 먼저 입력해 주세요.';m.hidden=false;return;}" +
    "m.hidden=true;r.slice(1).forEach((x)=>x.querySelectorAll('input[data-time]').forEach((i,k)=>{i.value=f[k];}));storeHoursCheck(g);";
  // 일곱 요일을 모두 두고, 정기휴무로 고른 요일은 칸을 비워 막는다(assets/erp.js storeHolidaySync, 2026-12-30 사용자 지정).
  // 요일 줄은 「월 [07:30 ~ 21:00]」 — 24시간 · 익일마감은 따로 고르지 않고 시각으로 가른다. 줄 끝에 「24시간 영업」 · 「익일마감」을 회색으로 붙인다(2026-12-10)
  const rows = DAYS.map((d) => {
    const [s = "", e = ""] = v.hours[d] ?? [];
    return (
      `<div data-hours-row="${d}" class="flex min-h-[46px] items-center border-b border-erp-thead-line" onchange="storeHoursCheck(this.closest('[aria-label=영업시간]'))"><span class="flex w-[40px] shrink-0 items-center justify-center self-stretch border-r border-erp-thead-line text-[14px] font-medium text-erp-ink">${d}</span>` +
      `<div class="flex min-w-0 flex-1 pl-[12px]"><div class="relative">${timeRange([s, e], `${d} 영업`)}<span data-hours-hint class="absolute inset-y-0 left-[calc(100%+6px)] flex items-center text-[13px] whitespace-nowrap text-erp-label">${hoursHint(s, e)}</span></div></div></div>`
    );
  });
  // 브레이크 타임 — 요일마다가 아니라 평일(월~금) · 주말(토 · 일) 두 줄로 받는다(2026-12-01 사용자 결정 — 실제 매장은 대부분 평일 · 주말로 갈린다).
  // 따로 테이블을 두지 않고 저장할 때 그 묶음의 각 요일 영업시간 행(store_business_hours)에 같은 값을 넣는다.
  const b = v.breaks ?? { weekday: ["", ""], weekend: ["", ""] };
  // 영업시간 · 브레이크 타임을 한 표로(2026-12-30 사용자 지정) — 브레이크 칸은 월~금 · 토일 줄 옆에 이어져 어느 요일에 적용되는지 보인다
  const breakCell = (key, label) =>
    `<div data-break-row="${key}" class="flex w-[38%] min-w-[202px] shrink-0 flex-col items-center justify-center gap-[6px] border-b border-l border-erp-thead-line px-[12px] py-[6px]"><span class="flex items-center gap-[8px] text-[14px] font-medium text-erp-ink">${label}<span data-break-hint class="text-[13px] font-normal text-erp-label"></span></span>${timeRange(b[key], `${label} 브레이크`)}</div>`;
  const group = (lines, key, label) => `<div class="flex"><div class="min-w-0 flex-1">${lines.join("")}</div>${breakCell(key, label)}</div>`;
  const first = DAYS.find((d) => !v.closed.includes(d));
  const headCell = (title, help) => itemHead(title, { help, tip: floatingHelpTip });
  const hours =
    `<div role="group" aria-label="영업시간" class="flex flex-col gap-[10px]">${itemHead("영업시간 · 브레이크 타임", { action: `<span data-copy-hours${first ? "" : " hidden"}>${ui.rowButton(`<span data-copy-day>${first ?? ""}</span>요일 시간을 모든 요일에 적용`, { onclick: COPY_HOURS })}</span>` })}` +
    `<div class="rounded-[2px] border border-b-0 border-erp-thead-line">` +
    `<div class="flex h-[42px] items-center border-b border-erp-thead-line bg-erp-thead-bg"><span class="flex w-[40px] shrink-0 items-center justify-center self-stretch border-r border-erp-thead-line text-[14px] font-semibold text-erp-ink">요일</span><span class="flex min-w-0 flex-1 justify-center">${headCell("영업시간", ["영업 시작 및 종료 시간은 10분 단위로 설정할 수 있습니다. (선택사항)","24시간 영업하는 경우 00:00 ~ 00:00으로 설정해 주세요.","다음 날 마감하는 경우 종료 시간을 시작 시간보다 이르게 설정해 주세요. (예: 18:00 ~ 02:00)","영업시간을 등록해야 앱에 정기휴무와 브레이크 타임도 표시됩니다."])}</span><span class="flex w-[38%] min-w-[202px] shrink-0 justify-center">${headCell("브레이크 타임", ["입력하지 않으면 브레이크 타임이 없는 것으로 표시됩니다.","자정을 넘기는 경우 종료 시간을 시작 시간보다 이르게 설정해 주세요. (예: 23:30 ~ 00:30)","자정을 넘기는 브레이크 타임은 해당 요일의 영업시간이 모두 익일마감 또는 24시간 영업인 경우에만 설정할 수 있습니다.", "24시간 영업인 경우 다음 날도 00:00부터 영업을 시작해야 합니다."])}</span></div>` +
    `${group(rows.slice(0, 5), "weekday", "평일")}${group(rows.slice(5), "weekend", "주말")}</div>` +
    `<p data-copy-msg hidden class="text-[13px] text-erp-off"></p>` +
    `<p data-hours-msg hidden class="text-[13px] text-erp-off"></p>` +
    HOURS_SCRIPT +
    `</div>`;
  return { closed, hours };
};

// 편의시설 — 폼에는 고른 것만 칩(× 로 빼기)으로 두고, [편의시설 추가] 팝업에서 전체 목록을 보며 검색 · 골라 더한다(2026-11-30 사용자 지정).
// 팝업은 지금 고른 것을 체크한 채 열리고, [추가]를 누르면 체크한 것으로 칩을 다시 그린다. 검색은 이름에 들어 있는 글자로 거른다.
const AMENITY_CHIP = (n) =>
  `<span data-amenity-chip="${n}" class="flex h-[34px] items-center gap-[6px] rounded-[2px] border border-erp-brand bg-erp-thead-bg pr-[6px] pl-[12px] text-[14px] font-medium text-erp-ink">${amenityIcon(n)}${n}<button type="button" aria-label="${n} 빼기" class="grid size-[22px] place-items-center rounded-[2px] text-[16px] leading-none text-erp-label hover:text-erp-ink">×</button></span>`;
export const amenityPicker = (A, selected = []) => {
  const id = x.dialogId();
  const chips = selected.map(AMENITY_CHIP).join("");
  const options = AMENITIES.map(
    (n) =>
      `<label data-amenity-option="${n}" class="flex h-[42px] cursor-pointer items-center gap-[8px] rounded-[2px] border border-erp-field-line bg-white px-[12px] text-[14px] text-erp-ink transition-colors duration-150 hover:border-erp-brand has-[:checked]:border-erp-brand has-[:checked]:bg-erp-thead-bg has-[:checked]:font-medium"><input type="checkbox" value="${n}" class="size-[16px] accent-erp-brand">${amenityIcon(n)}${n}</label>`,
  ).join("");
  const body =
    `<div class="flex flex-col gap-[12px]">${ui.searchField(A, { placeholder: "편의시설 이름으로 찾기", label: "편의시설 검색" })}` +
    `<div data-amenity-list class="grid max-h-[320px] grid-cols-2 gap-[6px] overflow-y-auto">${options}</div>` +
    `<p data-amenity-empty hidden class="py-[24px] text-center text-[14px] text-erp-muted">조건에 맞는 편의시설이 없습니다.</p></div>`;
  const dialog = x.dialog(id, "편의시설 추가", body, ui.button("취소", { variant: "off", "data-close": true }) + ui.button("추가", { "data-amenity-apply": true, "data-close": true }), "w-[520px]");
  const script =
    `<script>(()=>{const d=document.getElementById("${id}"),box=d.previousElementSibling.querySelector("[data-amenity-chips]"),empty=d.previousElementSibling.querySelector("[data-amenity-none]"),T=${JSON.stringify(
      Object.fromEntries(AMENITIES.map((n) => [n, AMENITY_CHIP(n)])),
    )};` +
    `const sync=()=>{empty.hidden=box.children.length>0;};` +
    `box.addEventListener("click",(e)=>{const b=e.target.closest("button");if(b){b.parentElement.remove();sync();}});` +
    // 열 때마다 지금 칩을 체크로 옮기고 검색을 비운다
    `new MutationObserver(()=>{if(!d.open)return;const has=new Set([...box.children].map((c)=>c.dataset.amenityChip));d.querySelectorAll("[data-amenity-option] input").forEach((i)=>{i.checked=has.has(i.value);});const s=d.querySelector("input[type=search],input:not([type=checkbox])");if(s){s.value="";s.dispatchEvent(new Event("input",{bubbles:true}));}}).observe(d,{attributes:true,attributeFilter:["open"]});` +
    `d.addEventListener("input",(e)=>{if(e.target.type==="checkbox")return;const q=e.target.value.trim();let n=0;d.querySelectorAll("[data-amenity-option]").forEach((o)=>{const hit=!q||o.dataset.amenityOption.includes(q);o.hidden=!hit;if(hit)n++;});d.querySelector("[data-amenity-empty]").hidden=n>0;});` +
    `d.querySelector("[data-amenity-apply]").addEventListener("click",()=>{box.innerHTML=[...d.querySelectorAll("[data-amenity-option] input:checked")].map((i)=>T[i.value]).join("");sync();});sync();})();</script>`;
  return (
    `<div role="group" aria-label="편의시설 및 서비스" class="flex flex-col gap-[10px]">${itemHead("편의시설 및 서비스", { action: ui.rowButton("편의시설 추가", { "data-dialog": id }) })}` +
    `<div data-amenity-chips class="flex flex-wrap gap-[6px]">${chips}</div>` +
    `<p data-amenity-none class="text-[14px] text-erp-muted"${selected.length ? " hidden" : ""}>선택한 편의시설이 없습니다.</p></div>` +
    dialog +
    script
  );
};

// 점포 소개 — 점포 기본정보 묶음의 대표 이미지 위(2026-11-30 사용자 지정)
export const introField = (intro = "") =>
  `<label class="flex flex-col gap-[10px]">${itemHead("점포 소개", { action: `<span class="text-[13px] text-erp-label">${intro.length} / 500</span>` })}${ui.textarea({ rows: 4, value: intro, maxlength: 500, placeholder: "500자 이내로 입력해 주세요." })}</label>`;

// SNS 링크 — 서브 이미지 아래(2026-12-30 사용자 지정). http(s) 로 시작하지 않으면 칸을 떠날 때 아래에 빨간 문구를 띄운다
export const snsField = (sns = "") =>
  `<div class="flex flex-col gap-[10px]">${itemHead("SNS 링크")}${ui.textField({ type: "url", value: sns, "aria-label": "SNS 링크", placeholder: "예: https://www.instagram.com/계정이름", onchange: "const v=this.value.trim();this.parentElement.querySelector('[data-error]').hidden=!v||/^https?:\\/\\/\\S+$/i.test(v)" })}${fieldError("sns", "http:// 또는 https://로 시작하는 링크를 입력해 주세요.")}</div>`;

// 서브 이미지 칸 — 점포 소개 아래(최대 9장 · 끌어서 순서). 견본은 점포 아이콘 상자로 장수만 보인다.
const thumb = (i, editable = true) =>
  `<span class="relative grid size-[72px] shrink-0 place-items-center rounded-[8px] bg-erp-thead-bg text-erp-label ${editable ? "cursor-grab" : ""}" aria-label="추가 이미지 ${i}"><svg viewBox="0 0 24 24" width="22" height="22" class="fill-none stroke-current" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON.store}</svg>` +
  `<span class="absolute left-[4px] top-[4px] rounded-[2px] bg-white/90 px-[4px] text-[11px] font-semibold text-erp-ink">${i}</span>` +
  (editable ? `<button type="button" aria-label="추가 이미지 ${i} 삭제" class="absolute right-[4px] top-[4px] grid size-[18px] place-items-center rounded-full bg-white/90 text-[12px] leading-none text-erp-ink">×</button>` : "") +
  `</span>`;
export const subImagesField = (count = 0) =>
  `<div role="group" aria-label="추가 이미지" class="flex flex-col gap-[10px]">${itemHead("추가 이미지", { count: `${count} / 9`, help: ["추가 이미지는 최대 9장까지 등록할 수 있습니다. (JPG·PNG, 장당 최대 5MB)","앱에서 대표 이미지 다음에 표시되며, 드래그하여 표시 순서를 변경할 수 있습니다."], action: count < 9 ? ui.rowButton("이미지 올리기") : "" })}` +
  (count ? `<div class="flex flex-wrap items-center gap-[6px]">${Array.from({ length: count }, (_, i) => thumb(i + 1)).join("")}</div>` : '<p class="text-[14px] text-erp-muted">등록한 추가 이미지가 없습니다.</p>') +
  `</div>`;

// 상세의 점포 소개 줄 — 「픽업오더 매장정보」 점포 공지 아래(2026-12-30 사용자 지정)
export const introRow = (intro = "") => ["점포 소개", intro ? `<span class="whitespace-pre-line py-[4px]">${intro}</span>` : '<span class="text-erp-label">-</span>', true];

// 상세의 SNS 링크 줄 — 서브 이미지 아래, 새 창으로 연다(2026-12-16 사용자 지정)
export const snsRow = (sns = "") => [
  "SNS 링크",
  sns ? `<a href="${sns}" target="_blank" rel="noopener noreferrer" class="min-w-0 truncate text-erp-link hover:underline">${sns}</a>` : '<span class="text-erp-label">-</span>',
];

// 상세 표 — 값이 없으면 「-」, 정기휴무가 없으면 「연중무휴」
export const operationRows = (v = SAMPLE_OPERATION) => {
  const dash = '<span class="text-erp-label">-</span>';
  // 일곱 요일을 모두 보이고 휴무 요일은 「정기휴무」로 적는다(2026-12-30 사용자 지정)
  // 「금 18:00 ~ 익일 02:00」 · 「토 24시간 영업」(2026-12-10)
  const hourLine = DAYS.map((d) => `<span class="flex items-center gap-[12px]"><b class="w-[20px] font-medium">${d}</b>${v.closed.includes(d) ? '<span class="text-erp-label">정기휴무</span>' : (hoursText(v.hours[d]) ?? dash)}</span>`).join("");
  // 브레이크 타임은 평일 · 주말 두 값으로 따로 한 줄(2026-12-01 사용자 결정). 없으면 「없음」
  const b = v.breaks ?? { weekday: ["", ""], weekend: ["", ""] };
  const breakVal = ([s, e]) => (s ? `${s} ~ ${e < s ? "익일 " : ""}${e}` : '<span class="text-erp-label">없음</span>');
  const breakLine = ui.detailValues([
    `<span><span class="mr-[10px] text-erp-label">평일</span>${breakVal(b.weekday)}</span>`,
    `<span><span class="mr-[10px] text-erp-label">주말</span>${breakVal(b.weekend)}</span>`,
  ]);
  const chips = v.amenities.length
    ? `<span class="flex flex-wrap gap-[12px]">${v.amenities.map((n) => `<span class="flex items-center gap-[4px]">${amenityIcon(n)}${n}</span>`).join("")}</span>`
    : dash;
  return [
    ["정기휴무", v.closed.length ? DAYS.filter((d) => v.closed.includes(d)).map((d) => `${d}요일`).join(", ") : "연중무휴"],
    ["영업시간", `<span class="flex flex-col gap-[4px] py-[4px]">${hourLine}</span>`, true],
    ["브레이크 타임", breakLine],
    ["편의시설 및 서비스", chips, true],
    // 서브 이미지 줄은 pickupDetail 이 따로 넣는다(2026-12-30 사용자 지정)
  ];
};

// ── 픽업오더 매장정보(2026-12-30 사용자 지정) ──
// 구독 상태 · [구독하기] · [구독 관리]는 api 에 구독 정보가 생기면 개발 화면에 넣는다 — 지금은 데모에만 있다
// 구독은 점포마다 한다. on 구독중 · ended 구독 종료(저장된 값 있음) · off 미구독(운영 점포) · none 아직 구독할 수 없는 점포(등록 화면 · 미운영)
const PICKUP_TITLE = "픽업오더 매장정보";
// 안내 문구는 구독 상태와 상관없이 하나다(2026-12-30 사용자 지정) — 구독 상태는 제목 옆 배지가 알린다
export const pickupBadge = (state) =>
  state === "on" ? ui.badge("on", "구독중 · 2999-12-31까지") : state === "ended" ? ui.badge("closed", "구독 종료") : ui.badge("closed", "미구독");
// 상세 탭 이름 옆 뱃지 — 상태만 짧게, 기간은 표 제목 줄에 있다(2026-12-30 사용자 지정)
// 1차는 모든 점포가 구독중이다. 구독중에도 [구독 관리]를 둔다 — 구독 취소하러 가는 길이다(2026-12-30 사용자 지정)
export const pickupTabBadge = (state) => {
  if (state === "none") return "";
  const [tone, text] = { on: ["bg-erp-on-bg text-erp-on", "구독중"], ended: ["bg-erp-thead-bg text-erp-sub", "구독 종료"] }[state] ?? ["bg-erp-thead-bg text-erp-sub", "미구독"];
  return `<span class="ml-[6px] rounded-[2px] px-[4px] py-[2px] text-[12px] leading-[16px] font-medium ${tone}">${text}</span>`;
};
const pickupTitle = (state) => state === "none" ? PICKUP_TITLE : `${PICKUP_TITLE}<span class="ml-[10px] inline-flex align-middle">${pickupBadge(state)}</span>`;
const pickupNote = `<p class="font-medium text-erp-ink">픽업오더 앱에서 손님에게 보여줄 '점포 소개, 편의시설, 영업시간' 등의 정보를 관리합니다.</p>`;
// 구독 버튼은 상세 제목 줄에만 둔다(입력 중에 화면을 떠나지 않게)
// 구독중은 [구독 관리] — 기간 중간 해지가 없는 정책이라(목업 addons) 「해지」라고 하지 않는다
const PICKUP_ACTION = { on: "구독 관리", off: "구독하기", ended: "구독하기" };
// 구독 관리 화면이 아직 없어 누르면 토스트로 알린다(2026-12-30 사용자 지정)
const pickupSubscribe = (state, editable) => (editable && PICKUP_ACTION[state] ? ui.rowButton(PICKUP_ACTION[state], { variant: state === "on" ? "outline" : "primary", "data-toast": "구독 관리 화면은 준비 중입니다." }) : "");
// 등록 · 수정 — 구독 상태와 상관없이 입력칸을 늘 연다(왼쪽 소개 · 사진 · 편의시설, 오른쪽 시간)
export const pickupGroup = (A, state, v = EMPTY_OPERATION) => {
  const { closed, hours } = operationFields(A, v);
  const col = (line, ...c) => `<div class="flex min-w-0 flex-col gap-[32px] ${line}">${c.join("")}</div>`;
  // 안내 배너는 제목과 입력 상자 사이에 따로 둔다(2026-12-30 사용자 지정)
  return ui.formGroupBanner(
    pickupTitle(state),
    pickupBanner(A, pickupNote, SAMPLE_OPERATION),
    `<div class="grid grid-cols-2">${col("pr-[29px]", introField(v.intro), subImagesField(v.subImages), amenityPicker(A, v.amenities), snsField(v.sns))}${col("border-l border-erp-divider pl-[28px]", closed, hours)}</div>`,
  );
};
// 상세 — 구독 상태와 상관없이 입력한 값을 모두 보인다
// 상세 탭 맨 위, 두 단 전체 폭의 안내 배너(2026-12-30 사용자 지정)
// 배너를 세로선으로 나눈다 — 왼쪽 앱 안내 · [미리보기], 오른쪽 구독 상태 · 구독 버튼(2026-12-30 사용자 지정)
const PICKUP_STATE = { on: ["on", "구독중", "2999-12-31까지"], ended: ["closed", "구독 종료", "이용 기간이 종료되었습니다."] };
export const pickupGuide = (A, state, editable) => {
  if (state === "none") return pickupBanner(A, pickupNote, SAMPLE_OPERATION);
  const [tone, name, detail] = PICKUP_STATE[state] ?? ["closed", "미구독", "이용 중인 구독이 없습니다."];
  return pickupBanner(A, pickupNote, SAMPLE_OPERATION, {
    side: `<div class="flex flex-1 items-center gap-[16px] border-l border-erp-bar-line pl-[24px]"><div class="flex flex-1 flex-col items-start justify-between self-stretch text-[14px]"><span class="flex h-[22px] items-center">${ui.badge(tone, name)}</span><span class="flex h-[26px] items-center px-[4px] text-erp-label">${detail}</span></div>${pickupSubscribe(state, editable)}</div>`,
  });
};
// 제목 줄(42px) — 제목 뒤에 게시 상태 · 버튼이나 안내 글자를 붙인다
const boxHead = (title, tail = "") => `<div class="flex h-[42px] items-center gap-[12px] rounded-t-[2px] border border-erp-thead-line bg-erp-thead-bg px-[10px]"><h3 class="shrink-0 text-[15px] font-semibold text-erp-ink">${title}</h3>${tail}</div>`;
// 제목 줄 오른쪽 끝 [펼치기] · [접기] — 자주 고치지 않는 정산정보에만 쓴다(2026-12-30 사용자 지정)
const FOLD_LABEL =
  '<span class="flex shrink-0 items-center gap-[4px] text-[13px] font-medium text-erp-label"><span class="group-open/fold:hidden">펼치기</span><span class="hidden group-open/fold:inline">접기</span><svg aria-hidden="true" viewBox="0 0 12 12" class="size-[12px] transition-transform duration-150 group-open/fold:rotate-180" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 4.5 6 7.5 9 4.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
// 한 상자 안 두 단 표. fold 를 주면 접힌 채로 시작한다. 바깥 선은 상자가 긋고 표의 바깥 선은 지운다 — 짧은 단 아래에 선이 겹치지 않게
export const splitTable = (title, tail, left, right, { fold = false } = {}) => {
  const half = (list, line = "") => `<div class="min-w-0 ${line} [&_dt]:border-l-0 [&_dd]:border-r-0 [&_dl>div:last-child>*]:border-b-0">${ui.detailTable(null, list).replaceAll("w-[110px]", "w-[140px]")}</div>`;
  const [box, end, head] = fold
    ? ['<details class="group/fold">', "</details>", `<summary class="cursor-pointer list-none [&::-webkit-details-marker]:hidden">${boxHead(title, tail + FOLD_LABEL)}</summary>`]
    : ["<section>", "</section>", boxHead(title, tail)];
  return `${box}${head}<div class="grid grid-cols-2 rounded-b-[2px] border-x border-b border-erp-thead-line bg-white">${half(left)}${half(right, "border-l border-erp-thead-line")}</div>${end}`;
};
export const pickupDetail = (A, v, notice) => {
  const rows = operationRows(v);
  // 아직 입력하지 않았으면 요일 일곱 줄 · 「연중무휴」 대신 「-」 하나로 보인다
  const blank = !Object.keys(v.hours).length;
  const dash = '<span class="text-erp-label">-</span>';
  const [closedRow, hoursRow, breakRow] = blank ? rows.slice(0, 3).map(([label]) => [label, dash]) : rows;
  const subs = v.subImages ? `<span class="flex flex-wrap gap-[6px] py-[12px]">${Array.from({ length: v.subImages }, (_, i) => thumb(i + 1, false)).join("")}</span>` : '<span class="text-erp-label">-</span>';
  // 점포 공지는 매장정보 왼쪽 단 맨 위 — 첫 줄 게시 상태 · 버튼, 그 아래 공지 내용. 이 화면에서 바로 등록 · 수정한다(2026-12-30 사용자 지정)
  const text = v.notice?.text ?? "";
  const noticeRow = ["점포 공지", `<span class="flex w-full flex-col gap-[6px]"><span class="flex min-h-[26px] items-center gap-[12px]"><span class="min-w-0 flex-1">${notice.status}<span data-notice-empty class="text-erp-muted"${text ? " hidden" : ""}>등록된 공지가 없습니다.</span></span>${notice.button ? `<span class="shrink-0">${notice.button}</span>` : ""}</span><span data-notice-text class="block break-keep whitespace-pre-line [&[hidden]]:hidden"${text ? "" : " hidden"}>${text}</span></span>`, true];
  return splitTable(PICKUP_TITLE, "", [noticeRow, introRow(v.intro), ["추가 이미지", subs, true], rows[3], snsRow(v.sns)], [closedRow, hoursRow, breakRow]);
};
