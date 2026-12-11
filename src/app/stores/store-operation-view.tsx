// 점포 운영정보(픽업오더 앱이 읽는 값)의 보기 조각 — 편의시설 아이콘 · 상세 「점포 운영정보」 표. 서버 · 클라이언트 화면이 같이 쓴다(훅 없음).
// 정책은 okf stores.md 「점포 운영정보」 · 데모 docs/demo/src/store-parts.mjs(operationTable).
import type { ReactNode } from "react";
import { DetailTable, DetailValues } from "@/components/common";
import { labelOf, type EnumValue } from "@/lib/enums";
import { BREAK_GROUP_LABEL, DAYS, DAY_LABEL, holidayText, hoursText, rangeText, type OperationForm } from "@/lib/store-operation";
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

/**
 * 상세 「점포 운영정보」 표 — 정기 휴무 · 영업시간(일곱 요일) · 브레이크 타임(평일 · 주말 한 줄) · 편의시설. 서브 이미지는 대표 이미지 칸의 슬라이드로 본다.
 * 정기 휴무가 없으면 「연중무휴」, 영업시간 · 편의시설이 없으면 「-」, 브레이크가 없으면 「없음」(데모와 같다)
 */
export function StoreOperationTable({ operation, amenityLabels }: { operation: OperationForm; amenityLabels: EnumValue[] }) {
  const breakValue = (text: string | null): ReactNode => text ?? <span className="text-erp-label">없음</span>;
  return (
    <DetailTable
      title="점포 운영정보"
      rows={[
        { label: "정기 휴무", value: holidayText(operation.holidays) },
        {
          label: "영업시간",
          multiline: true,
          value: (
            <span className="flex flex-col gap-[4px] py-[4px]">
              {DAYS.map((day) => (
                <span key={day} className="flex items-center gap-[12px]">
                  <b className="w-[20px] font-medium">{DAY_LABEL[day]}</b>
                  {hoursText(operation.hours[day]) ?? muted("-")}
                </span>
              ))}
            </span>
          ),
        },
        {
          label: "브레이크 타임",
          value: (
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
        {
          label: "편의시설",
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
      ]}
    />
  );
}
