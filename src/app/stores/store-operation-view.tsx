// 「픽업오더 앱 매장정보」(픽업오더 앱이 읽는 값)의 보기 조각 — 편의시설 아이콘 · 안내 · 상세 표. 서버 · 클라이언트 화면이 같이 쓴다(훅 없음).
// 정책은 okf stores.md 「픽업오더 앱 매장정보」 · 데모 docs/demo/src/store-parts.mjs(pickupDetail).
import type { ReactNode } from "react";
import { DetailTable, DetailValues, GuideIcon } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import { BREAK_GROUP_LABEL, DAYS, DAY_LABEL, hasOperationTime, holidayText, hoursText, isSnsUrl, rangeText, type OperationForm } from "@/lib/store-operation";
import type { StoreAmenity } from "@/lib/store-types";

// 편의시설 아이콘 — 한글은 GET /enums/StoreAmenity 에서 받고, 아이콘은 화면이 값마다 갖는다(공통코드가 아닌 까닭, okf stores.md).
// 데모 견본 그림을 옮겼다. 값마다 적게 해 두어(satisfies Record) enum 에 값이 더해지면 컴파일이 깨진다
const AMENITY_PATH = {
  PARKING: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>',
  VALET_PARKING: '<path d="M5 16l1.5-5h11L19 16"/><rect x="3.5" y="16" width="17" height="3" rx="1"/><circle cx="12" cy="5" r="2"/>',
  WIFI: '<path d="M2 9a15 15 0 0 1 20 0"/><path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
  RESTROOM: '<circle cx="7" cy="4.5" r="1.8"/><path d="M5 9h4l1 6H8v6H6v-6H4z"/><circle cx="17" cy="4.5" r="1.8"/><path d="M15 9h4v12h-4z"/>',
  SEPARATE_RESTROOMS: '<circle cx="7" cy="4.5" r="1.8"/><path d="M5 9h4l1 6H8v6H6v-6H4z"/><path d="M12 3v18"/><circle cx="17" cy="4.5" r="1.8"/><path d="M15 9h4v12h-4z"/>',
  POWER_OUTLET: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9v3M14.5 9v3M9 15.5h6"/>',
  GROUP_SEATING: '<circle cx="7" cy="7" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="7" r="2"/><path d="M3 13h18M5 13v6M19 13v6"/>',
  OUTDOOR_SEATING: '<path d="M12 3v15M4 9l8-6 8 6z"/><path d="M6 21h12M9 18h6"/>',
  HIGH_CHAIR: '<path d="M7 3v9h10"/><path d="M7 12l-2 9M17 12l2 9M9 16h6"/>',
  PET_FRIENDLY: '<circle cx="6" cy="10" r="1.8"/><circle cx="10" cy="6" r="1.8"/><circle cx="14" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5-2 3-4 3-4 0-4-3z"/>',
  NO_KIDS_ZONE: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/><circle cx="12" cy="9" r="1.6"/><path d="M10 16v-3h4v3"/>',
  WHEELCHAIR_ACCESSIBLE: '<circle cx="11" cy="4" r="1.8"/><path d="M11 7v6h5l2 5"/><path d="M8 10a5 5 0 1 0 6 7"/>',
  DELIVERY: '<path d="M3 7h10v8H3zM13 10h4l3 3v2h-7"/><circle cx="7" cy="17" r="1.8"/><circle cx="17" cy="17" r="1.8"/>',
  DRIVE_THROUGH: '<path d="M5 15l1.5-5h11L19 15"/><rect x="3.5" y="15" width="17" height="3" rx="1"/><path d="M8 6h8M14 4l2 2-2 2"/>',
  RESERVATION: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
  CORKAGE: '<path d="M10 3h4v4l1.5 3v11h-7V10L10 7z"/><path d="M8.5 14h7"/>',
  PRIVATE_ROOM_RENTAL: '<path d="M4 21V5l8-2 8 2v16"/><path d="M10 21v-5h4v5M9 9h6"/>',
} satisfies Record<StoreAmenity, string>;

/** 편의시설 아이콘 18px — 모르는 값(enum 에 새로 더해진 값)이면 그리지 않는다 */
export function AmenityIcon({ value }: { value: string }) {
  const path = (AMENITY_PATH as Record<string, string>)[value];
  if (!path) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      className="shrink-0 fill-none stroke-current"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: path }}
    />
  );
}

const muted = (text: string) => <span className="text-erp-muted">{text}</span>;

/** 묶음 이름 — 등록 · 수정 · 상세가 같다(2026-12-30 사용자 지정, 전엔 「점포 운영정보」) */
export const PICKUP_INFO_TITLE = "픽업오더 앱 매장정보";

/** 묶음 맨 위 안내 — 구독 상태와 상관없이 한 문구다(2026-12-30 사용자 지정). 두 줄은 한 덩어리로 읽히게 줄 사이를 따로 띄우지 않는다 */
export function PickupInfoNote() {
  return (
    <div className="flex gap-[8px] text-[14px] leading-[1.5] break-keep">
      <GuideIcon offset />
      <div className="min-w-0">
        <p className="font-medium text-erp-ink">{"픽업오더 앱에서 손님에게 보여줄 '점포 소개, 편의시설, 영업시간' 등의 정보를 관리합니다."}</p>
        <p className="text-erp-label">구독 전에도 정보를 미리 등록할 수 있습니다.</p>
      </div>
    </div>
  );
}

/**
 * 상세 「픽업오더 앱 매장정보」 표 — 공지 · 소개 · 서브 이미지 · 편의시설 및 서비스 · SNS 링크 · 정기 휴무 · 영업시간(일곱 요일) · 브레이크 타임(평일 · 주말 한 줄).
 * 점포 기본정보와 같은 폭의 한 단 표다. 정기 휴무 · 영업시간 · 브레이크를 하나도 입력하지 않았으면 「연중무휴」 · 일곱 줄 대신 「-」 하나씩이다(데모와 같다)
 */
export function StorePickupInfoTable({ operation, amenityLabels, notice, subImages }: { operation: OperationForm; amenityLabels: EnumValue[]; notice: ReactNode; subImages: ReactNode }) {
  const hasTime = hasOperationTime(operation);
  const breakValue = (text: string | null): ReactNode => text ?? <span className="text-erp-label">없음</span>;
  return (
    <section>
      <DetailTable title={PICKUP_INFO_TITLE} rows={[]} />
      <div className="border-x border-b border-erp-thead-line bg-white p-[12px]">
        <PickupInfoNote />
      </div>
      <DetailTable
        attached
        labelWidth="w-[140px]"
        rows={[
        { label: "점포 공지", multiline: true, value: notice },
        // 줄바꿈 그대로
        {
          label: "점포 소개",
          multiline: true,
          value: operation.introduction ? <span className="min-w-0 py-[4px] break-words whitespace-pre-wrap">{operation.introduction}</span> : muted("-"),
        },
        { label: "점포 추가 이미지", multiline: true, value: subImages ?? muted("-") },
        {
          label: "편의시설 및 서비스",
          multiline: true,
          value: operation.amenities.length ? (
            <span className="flex flex-wrap gap-x-[12px] gap-y-[4px] py-[4px]">
              {operation.amenities.map((value) => (
                <span key={value} className="flex items-center gap-[4px]">
                  <AmenityIcon value={value} />
                  {labelOf(amenityLabels, value)}
                </span>
              ))}
            </span>
          ) : (
            muted("-")
          ),
        },
        // 새 창으로 연다. http(s) 가 아닌 값은 링크로 만들지 않는다
        {
          label: "SNS 링크",
          multiline: true,
          value: !operation.snsUrl ? (
            muted("-")
          ) : isSnsUrl(operation.snsUrl) ? (
            <a href={operation.snsUrl} target="_blank" rel="noopener noreferrer" className="break-all text-erp-link hover:underline">
              {operation.snsUrl}
            </a>
          ) : (
            operation.snsUrl
          ),
        },
        { label: "정기 휴무", value: hasTime ? holidayText(operation.holidays) : muted("-") },
        {
          label: "영업시간",
          multiline: true,
          value: !hasTime ? muted("-") : (
            <span className="flex flex-col gap-[4px] py-[4px]">
              {DAYS.map((day) => (
                <span key={day} className="flex items-center gap-[12px]">
                  <b className="w-[20px] font-medium">{DAY_LABEL[day]}</b>
                  {operation.holidays.includes(day) ? muted("정기 휴무") : (hoursText(operation.hours[day]) ?? muted("-"))}
                </span>
              ))}
            </span>
          ),
        },
        {
          label: "브레이크 타임",
          value: !hasTime ? muted("-") : (
            <DetailValues
              items={(["weekday", "weekend"] as const).map((group) => (
                <span key={group}>
                  <span className="mr-[10px] text-erp-label">{BREAK_GROUP_LABEL[group].name}</span>
                  {breakValue(rangeText(operation.breaks[group]))}
                </span>
              ))}
            />
          ),
        },
        ]}
      />
    </section>
  );
}
