// 픽업오더 앱 미리보기 — 점포 메인 · 매장정보 화면을 앱 코드(whale-erp-pickup lib/store/store_main_screen.dart · store_info_screen.dart)의
// 글자 크기 · 색 · 순서대로 그린 견본이다(2026-12-30 사용자 요청). 색은 앱 색이라 erp 토큰을 쓰지 않는다. 아이콘은 앱 assets/icons 사본이다.
import * as ui from "./ui.mjs";
import * as x from "./extra.mjs";

// 앱 hours_text.dart 와 같은 표기 — 같은 시간의 요일을 모은다(「월화수목 07:30~21:00」)
const hoursLines = (v) => {
  const byTime = new Map();
  for (const [d, [s, e]] of Object.entries(v.hours)) {
    if (v.closed.includes(d) || !s) continue;
    const t = s === "00:00" && e === "00:00" ? "24시간" : `${s}~${e < s ? "익일 " : ""}${e}`;
    byTime.set(t, (byTime.get(t) ?? "") + d);
  }
  return [...byTime].map(([t, d]) => `${d} ${t}`);
};
const breakLines = (v) => [["평일", v.breaks.weekday], ["주말", v.breaks.weekend]].filter(([, [s]]) => s).map(([n, [s, e]]) => `${n} ${s}~${e}`);

const STORE = { name: "모리커피 연남점", ceo: "박서윤", biz: "105-22-81934", address: "서울 마포구 동교로 256 1층", phone: "02-322-1180" };
const icon = (A, name, size) => `<img src="${A}img/pickup/${name}.png" alt="" width="${size}" height="${size}" class="shrink-0">`;
const SUB = "text-[14px] leading-[1.5] text-[#526077]";
const ITEM = "text-[15px] leading-[1.5] text-[#172236]";

const phone = (title, body) =>
  `<figure class="flex min-w-0 flex-1 flex-col items-center gap-[10px]"><figcaption class="text-[14px] font-semibold text-erp-ink">${title}</figcaption>` +
  `<div class="w-[320px] overflow-hidden rounded-[28px] border-[6px] border-erp-nav bg-white"><div tabindex="0" data-preview="${title}" aria-label="${title} 화면" class="h-[540px] overflow-y-auto break-keep">${body}</div></div></figure>`;

const mainScreen = (A, v) => {
  const btn = (name, label) => `<span class="flex h-[40px] flex-1 items-center justify-center gap-[4px] rounded-[12px] border border-[#d8dde8] text-[14px] font-medium text-[#172236]">${icon(A, name, 18)}${label}</span>`;
  const round = (name, size) => `<span class="grid size-[36px] place-items-center rounded-full bg-white/90">${icon(A, name, size)}</span>`;
  return (
    `<div class="relative"><img src="${A}img/pickup/store.jpg" alt="점포 사진" class="block h-[265px] w-full object-cover"><span class="absolute inset-x-[16px] top-[14px] flex justify-between">${round("back", 19)}${round("cart", 24)}</span>` +
    `<span class="absolute right-[16px] bottom-[12px] rounded-full bg-black/50 px-[8px] py-[1px] text-[12px] text-white">1 / <b class="font-semibold">${v.subImages + 1}</b></span></div>` +
    `<div class="border-b border-[#f2f0f0] px-[20px] pt-[25px]"><p class="text-[18px] leading-[1.5] font-semibold text-[#172236]">${STORE.name}</p><p class="mt-[7px] whitespace-pre-line ${SUB}">${v.intro}</p>` +
    `<p class="flex items-center gap-[8px] ${SUB}">주문수 : 128<span class="flex items-center gap-[4px]">${icon(A, "fav", 15)}42</span></p><div class="mt-[13px] flex gap-[8px]">${btn("map_large", "매장정보")}${btn("fav_large", "찜")}</div>` +
    `<p class="flex items-center gap-[14px] py-[18px]"><span class="line-clamp-2 min-w-0 flex-1 ${SUB}">${v.notice.text}</span>${icon(A, "next", 14)}</p></div>`
  );
};

const infoScreen = (A, v) => {
  const row = (name, ...lines) => `<div class="py-[6px]"><p class="font-semibold ${ITEM}">${name}</p>${lines.map((l) => `<p class="${ITEM}">${l}</p>`).join("")}</div>`;
  const head = (t, gap) => `<p class="${gap} border-b border-[#dae1ea] pb-[7px] text-[20px] leading-[1.5] font-semibold text-[#172236]">${t}</p>`;
  return (
    `<div class="flex h-[52px] items-center px-[16px]">${icon(A, "back", 19)}<span class="flex-1 pr-[19px] text-center text-[17px] font-semibold text-[#172236]">매장정보</span></div><div class="px-[20px] pt-[15px] pb-[30px]">` +
    `<p class="mb-[13px] text-[18px] leading-[1.5] font-semibold text-[#172236]">${STORE.name}</p>` +
    row("대표자명", STORE.ceo) + row("사업자번호", STORE.biz) + row("매장위치", STORE.address) + row("매장전화", `<u>${STORE.phone}</u>`) +
    row("영업시간", ...hoursLines(v)) + row("브레이크 타임", ...breakLines(v)) + row("휴무일", v.closed.join(", ")) +
    `${head("매장소개/공지", "mt-[24px]")}<p class="mt-[18px] whitespace-pre-line ${ITEM}">${v.intro}</p><p class="mt-[25px] flex items-center gap-[5px] font-medium ${ITEM}">${icon(A, "bell", 22)}공지사항</p><p class="mt-[11px] text-[14px] leading-[1.5] whitespace-pre-line text-[#172236]">${v.notice.text}</p>` +
    `${head("편의시설 및 서비스", "mt-[30px]")}<p class="mt-[18px] flex flex-wrap gap-x-[12px] font-medium ${ITEM}">${v.amenities.map((a) => `<span>${a}</span>`).join("")}</p>` +
    `${head("SNS", "mt-[18px]")}<p class="mt-[12px] flex items-center gap-[6px] break-all ${ITEM}">${icon(A, "instagram", 22)}${v.sns}</p></div>`
  );
};

// 안내 배너 — 작은 앱 화면 · 안내 두 줄 · [미리보기]. 미리보기 값은 늘 견본이다
// bare — 상세 표의 첫 칸 안이라 상자 없이 내용만 둔다
export const pickupBanner = (A, lines, v, { bare = false } = {}) => {
  const id = x.dialogId();
  const thumb =
    `<span aria-hidden="true" data-preview="thumb" class="relative h-[60px] w-[72px] shrink-0 self-end overflow-hidden rounded-t-[10px] border-x-[3px] border-t-[3px] border-erp-nav bg-white"><img src="${A}img/pickup/store.jpg" alt="" class="block h-[34px] w-full object-cover"><span class="block px-[5px] pt-[4px] text-[7px] leading-[1.3] font-semibold whitespace-nowrap text-erp-ink">${STORE.name}</span><span class="mx-[5px] mt-[3px] block h-[3px] w-[38px] rounded-full bg-erp-bar-line"></span></span>`;
  return (
    `<div class="flex min-h-[72px] items-center gap-[16px] pt-[12px] ${bare ? "px-[12px]" : "rounded-[8px] border border-erp-panel-line bg-erp-thead-bg px-[16px]"}">${thumb}<div class="min-w-0 flex-1 pb-[12px] text-[14px] leading-[1.6] break-keep">${lines}</div><span class="shrink-0 pb-[12px]">${ui.button("미리보기", { variant: "outline", "data-dialog": id })}</span></div>` +
    x.dialog(id, "픽업오더 앱 미리보기", `<p class="text-erp-label">손님에게 보이는 앱 화면의 예시입니다.</p><div class="mt-[16px] flex gap-[24px]">${phone("점포 메인", mainScreen(A, v))}${phone("매장정보", infoScreen(A, v))}</div>`, ui.button("닫기", { variant: "off", "data-close": true }), "w-[760px]")
  );
};
