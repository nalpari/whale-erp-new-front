// 점포 등록 · 수정 폼의 칸 값 · 검증 · 요청 만들기. 화면 칸은 모두 문자열로 쥐고, 보낼 때 숫자 · null 로 바꾼다.
// 규칙은 okf stores.md · api 계약(2026-10-14)과 같다 — 서버가 다시 보지만 저장 전에 칸 아래에서 먼저 알린다.
// node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import { BIZ_MESSAGE, isBizVerificationExpired } from "./biz-verification-rules.ts";
import { labelOf, type EnumValue } from "./enums.ts";
import { finalJosa, hasStoreCoordinates } from "./store-view.ts";
import { EMPTY_OPERATION_FORM, operationFormOf, toOperationInput, validateOperation, type OperationForm } from "./store-operation.ts";
import type {
  CreateStoreInput,
  FloorType,
  StoreBusinessInput,
  StoreDetail,
  StoreStatus,
  StoreType,
  UpdateStoreInput,
} from "./store-types.ts";

export type PhoneParts = [string, string, string];

export type FloorRow = {
  /** 화면에서 줄을 가르는 키 — 보내지 않는다 */
  key: string;
  /** 층 구분 — "" 는 없음. 저장된 줄은 화면이 모르는 값(공통코드에 새로 더해진 값)도 그대로 쥐어 조용히 지우지 않는다 */
  floorTypeCode: string;
  floorNumber: string;
  floorAreaPyeong: string;
  floorAreaSqm: string;
  seatCount: string;
  /** 서버에 저장돼 있던 줄 — 숫자 칸이 모두 비어도(층 구분만 있어도) 지우지 않고 그대로 보낸다 */
  isSaved?: boolean;
};

export type StoreForm = {
  storeTypeCode: StoreType | "";
  /** 수정에서만 쓴다 */
  storeStatus: StoreStatus;
  /** 저장된 점포상태와 좌표 · 주소 · 연락처가 있었는지 — 운영 조건(주소 · 연락처는 미운영 → 운영 때만)과 「운영 중인 점포의 좌표 · 주소 · 연락처는 지울 수 없다」를 가른다 */
  savedStoreStatus: StoreStatus;
  savedHasAddress: boolean;
  savedHasPhone: boolean;
  savedHasCoordinates: boolean;
  name: string;
  phone: PhoneParts;
  zipCode: string;
  address: string;
  addressDetail: string;
  latitude: string;
  longitude: string;
  isLocationApplied: boolean;
  /** 사업자등록번호가 저장돼 있으면 인증 완료다. 번호 · 개업일자는 바꿀 수 없고 대표자명만 재인증으로 바뀐다 */
  savedBizNumber: string;
  /** 저장된 대표자명 — 재인증 없이 대표자명만 고친 것을 저장 전에 알아채는 데 쓴다 */
  savedCeoName: string;
  /** 진위확인 칸 — 인증하기를 누르기 전의 값 */
  bizNumber: string;
  ceoName: string;
  openDate: string;
  /**
   * 이번 화면에서 진위확인을 통과한 값. 지금 칸 값과 같을 때만 인증으로 본다(currentVerification) — 기다리는 사이 칸을 고쳤는데
   * 늦게 온 응답이 옛 값을 넣어도 저장에는 쓰이지 않는다. 저장할 때만 businessVerification 으로 보낸다.
   * verifiedAt 은 인증 요청을 보낸 시각(ms) — 10분이 지나면 저장하지 않고 다시 인증하게 한다(S-VRNTHD)
   */
  verified: { bizNumber: string; ceoName: string; openDate: string; verifiedAt: number } | null;
  tradeName: string;
  ceoPhone: PhoneParts;
  /** 사업자주소를 점포 주소와 같게 둔다 */
  bizSameAsStore: boolean;
  bizZipCode: string;
  bizAddress: string;
  bizAddressDetail: string;
  bizCategory: string;
  bizItem: string;
  floors: FloorRow[];
  /** 픽업오더 매장정보 — 점포 소개 · 정기휴무 · 영업시간 · 브레이크 · 편의시설 */
  operation: OperationForm;
};

export type StoreFormField =
  | "storeTypeCode"
  | "storeStatus"
  | "name"
  | "phone"
  /** 기본주소 — 운영 중인 점포의 주소를 지우려 할 때 · api 「주소는 지울 수 없」 문구. 화면은 따로 칸이 없어 상세주소 칸 아래(detailError)에 보인다 */
  | "address"
  | "addressDetail"
  | "latitude"
  | "longitude"
  | "bizNumber"
  | "ceoName"
  | "openDate"
  /** 인증 상자의 버튼 위 한 줄 — 국세청 불일치 · 연동 실패 · 만료 · 미인증 저장처럼 어느 한 칸의 것이 아닌 문구 */
  | "bizVerify"
  | "tradeName"
  | "ceoPhone"
  | "bizAddressDetail"
  | "bizCategory"
  | "bizItem"
  | "floors"
  | "snsUrl"
  | "introduction"
  | "hours"
  | "breakWeekday"
  | "breakWeekend";

export type StoreFormErrors = Partial<Record<StoreFormField, string>>;

let floorSeq = 0;
/** 새 층 한 줄 — 키는 화면에서 줄을 가르는 데만 쓴다 */
export const newFloorRow = (): FloorRow => ({
  // 저장된 줄(saved-{id})과 접두를 나눠 키가 겹치지 않게 한다 — 겹치면 한 줄을 고치거나 지울 때 다른 줄도 같이 바뀐다
  key: `new-${++floorSeq}`,
  floorTypeCode: "GROUND",
  floorNumber: "",
  floorAreaPyeong: "",
  floorAreaSqm: "",
  seatCount: "",
});

export const EMPTY_STORE_FORM: StoreForm = {
  storeTypeCode: "",
  storeStatus: "NOT_OPERATING",
  savedStoreStatus: "NOT_OPERATING",
  savedHasAddress: false,
  savedHasPhone: false,
  savedHasCoordinates: false,
  name: "",
  phone: ["", "", ""],
  zipCode: "",
  address: "",
  addressDetail: "",
  latitude: "",
  longitude: "",
  // 새 점포는 주소가 없어 좌표도 없다 — 출퇴근 위치적용은 미사용이 기본이다(2026-10-19 점검 — 실사용자 확인).
  isLocationApplied: false,
  savedBizNumber: "",
  savedCeoName: "",
  bizNumber: "",
  ceoName: "",
  openDate: "",
  verified: null,
  tradeName: "",
  ceoPhone: ["", "", ""],
  // 새 점포는 사업자주소가 점포주소와 다를 수 있어 기본은 해제(사용자 지정, 2026-10-23)
  bizSameAsStore: false,
  bizZipCode: "",
  bizAddress: "",
  bizAddressDetail: "",
  bizCategory: "",
  bizItem: "",
  floors: [],
  operation: EMPTY_OPERATION_FORM,
};

/**
 * 등록 화면에서 무언가 입력했는가(WHALEERP-696). 빈 폼과 하나라도 다르면(칸 입력 · 체크 · 층 추가 포함) 입력한 것이고, 쳤다가 지워 되돌리면 아니다.
 * JSON 비교라 폼 객체는 늘 EMPTY_STORE_FORM 을 펼쳐 만든다는 전제다 — 키 순서가 바뀌면 빈 폼도 입력으로 본다. 사진은 폼 밖 상태라 shouldConfirmStoreLeave 가 본다
 */
export function hasStoreFormInput(form: StoreForm): boolean {
  return JSON.stringify(form) !== JSON.stringify(EMPTY_STORE_FORM);
}

/**
 * 등록 화면 [취소] 때 이탈 확인창을 띄울까(WHALEERP-696) — 입력했거나 사진을 골랐으면 묻는다.
 * 등록 결과를 확인하지 못했으면(점포가 이미 생겼을 수 있다) 「저장되지 않습니다」가 틀릴 수 있어 묻지 않는다
 */
export function shouldConfirmStoreLeave(state: { form: StoreForm; imageChosen: boolean; createUncertain: boolean }): boolean {
  return !state.createUncertain && (hasStoreFormInput(state.form) || state.imageChosen);
}

/** 하이픈 없는 전화번호를 세 칸으로. 02 국번은 2자리, 050X 평생번호(12자리)는 4자리, 그 밖은 3자리 + 가운데 3~4자리 + 끝 4자리 */
export function splitPhone(value: string | null | undefined): PhoneParts {
  const d = (value ?? "").replace(/[^0-9]/g, "");
  if (!d) return ["", "", ""];
  const head = d.startsWith("02") ? 2 : d.startsWith("050") && d.length === 12 ? 4 : 3;
  return [d.slice(0, head), d.slice(head, d.length - 4), d.slice(d.length - 4)];
}

const joinPhone = (p: PhoneParts) => p.map((x) => x.trim()).join("");
const text = (v: string | null | undefined) => v ?? "";
const numText = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** 상세 값으로 수정 칸을 채운다 */
export function formOfStore(d: StoreDetail): StoreForm {
  const b = d.business;
  // 사업자주소가 비어 있으면 「같음」으로 보지 않는다 — 같음으로 두면 저장(상태 변경 포함) 때 점포 주소가 사업자주소로 들어간다
  const sameAddress =
    Boolean(b.zipCode || b.address || b.addressDetail) &&
    b.zipCode === d.zipCode &&
    b.address === d.address &&
    b.addressDetail === d.addressDetail;
  return {
    storeTypeCode: d.storeTypeCode,
    storeStatus: d.storeStatusCode,
    savedStoreStatus: d.storeStatusCode,
    savedHasAddress: Boolean(d.address?.trim()),
    savedHasPhone: Boolean(d.phone?.trim()),
    savedHasCoordinates: hasStoreCoordinates(d.latitude, d.longitude),
    name: d.name,
    phone: splitPhone(d.phone),
    zipCode: text(d.zipCode),
    address: text(d.address),
    addressDetail: text(d.addressDetail),
    latitude: numText(d.latitude),
    longitude: numText(d.longitude),
    // 좌표 없이 사용으로 저장된 옛 데이터가 있을 수 있다 — 좌표가 없으면 저장값과 상관없이 미사용으로 연다
    // (상세 화면 · bodyOf 와 같은 규칙, 2026-10-19 점검 — 실사용자 확인. 수정 화면을 새로 열 때마다 바로잡힌다).
    // 좌표가 아니라 주소로 가렸던 처음 버전은 주소를 손으로 입력한 좌표만 있는 점포를 막고, 주소는 골랐는데
    // 지오코딩이 늦게 오거나 실패한 사이에는 여전히 좌표 없는 사용을 허용하는 틈이 있었다(코드 리뷰로 찾음).
    isLocationApplied: hasStoreCoordinates(d.latitude, d.longitude) ? d.isLocationApplied : false,
    savedBizNumber: text(b.bizRegistrationNumber),
    savedCeoName: text(b.ceoName),
    bizNumber: text(b.bizRegistrationNumber),
    ceoName: text(b.ceoName),
    openDate: text(b.openDate),
    verified: null,
    tradeName: text(b.tradeName),
    ceoPhone: splitPhone(b.ceoPhone),
    bizSameAsStore: sameAddress,
    bizZipCode: text(b.zipCode),
    bizAddress: text(b.address),
    bizAddressDetail: text(b.addressDetail),
    bizCategory: text(b.category),
    bizItem: text(b.item),
    floors: d.floors.map((f) => ({
      key: `saved-${f.storeFloorId}`,
      floorTypeCode: f.floorTypeCode ?? "",
      floorNumber: numText(f.floorNumber),
      floorAreaPyeong: numText(f.floorAreaPyeong),
      floorAreaSqm: numText(f.floorAreaSqm),
      seatCount: numText(f.seatCount),
      isSaved: true,
    })),
    operation: operationFormOf(d),
  };
}

// 점포 연락처 — 9~12자리(api save-store.dto 와 같다). 12자리는 050X 평생번호(0507-2033-1334 등, 2026-10-23)를 위한 것이지만
// 검사는 자릿수만 본다 — 050 이 아닌 12자리도 저장되고, 그 번호는 나누기 · 표시가 050X 규칙을 타지 않는다(splitPhone · formatPhone)
const PHONE_PATTERN = /^[0-9]{9,12}$/;
// 대표자 연락처도 점포 연락처와 같은 9~12자리다(1팀 연락처 칸을 모두 맞춤, 2026-10-27). api save-store.dto 는 따로 맞춘다
const CEO_PHONE_PATTERN = PHONE_PATTERN;
const BIZ_NUMBER_PATTERN = /^[0-9]{10}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** 소수 자릿수 상한까지의 숫자(음수 허용 여부는 따로) */
const decimal = (places: number, signed = false) => new RegExp(`^${signed ? "-?" : ""}\\d+(\\.\\d{1,${places}})?$`);

/** 진위확인에 보낼 값 — 지금 칸 값을 다듬은 것. 저장된 번호가 있으면 번호는 그것을 쓴다(번호 · 개업일자는 바꿀 수 없다) */
export function verificationValuesOf(f: Pick<StoreForm, "savedBizNumber" | "bizNumber" | "ceoName" | "openDate">) {
  return { bizNumber: (f.savedBizNumber || f.bizNumber).replace(/-/g, "").trim(), ceoName: f.ceoName.trim(), openDate: f.openDate };
}

type VerificationForm = Pick<StoreForm, "savedBizNumber" | "bizNumber" | "ceoName" | "openDate" | "verified">;

/** 이번 화면의 인증 결과 — 지금 칸 값과 같을 때만. 다르면(인증 뒤 고침 · 늦게 온 응답) 없는 것으로 본다 */
export function currentVerification(f: VerificationForm): StoreForm["verified"] {
  const now = verificationValuesOf(f);
  const v = f.verified;
  return v && v.bizNumber === now.bizNumber && v.ceoName === now.ceoName && v.openDate === now.openDate ? v : null;
}

/** 사업자 인증이 끝났는가 — 저장된 번호가 있거나 이번 화면에서 지금 칸 값으로 통과했다 */
export const isBusinessVerified = (f: VerificationForm) => Boolean(f.savedBizNumber || currentVerification(f));

/**
 * 진위확인 칸을 고쳤는데 인증하지 않았는가. 그 값은 인증을 거쳐야만 저장되므로(businessVerification), 그대로 저장하면
 * 성공 토스트 뒤 값이 원래대로 돌아간다 — 저장 전에 막는다. 저장된 번호가 있으면 대표자명만, 없으면 세 칸 중 하나라도 적었을 때.
 */
export function hasUnverifiedChange(f: VerificationForm & Pick<StoreForm, "savedCeoName">): boolean {
  if (currentVerification(f)) return false;
  if (f.savedBizNumber) return f.ceoName.trim() !== f.savedCeoName.trim();
  return Boolean(f.bizNumber.trim() || f.ceoName.trim() || f.openDate.trim());
}

/** 진위확인 세 칸의 오류(인증하기를 누를 때). 저장된 번호가 있으면 대표자명만 본다(재인증) */
export function verificationErrors(f: Pick<StoreForm, "savedBizNumber" | "bizNumber" | "ceoName" | "openDate">): StoreFormErrors {
  const errors: StoreFormErrors = {};
  const number = f.bizNumber.replace(/-/g, "").trim();
  if (!f.savedBizNumber && !BIZ_NUMBER_PATTERN.test(number))
    errors.bizNumber = number ? BIZ_MESSAGE.NUMBER_FORMAT : "사업자등록번호를 입력해 주세요.";
  if (!f.ceoName.trim()) errors.ceoName = "대표자명을 입력해 주세요.";
  else if (f.ceoName.trim().length > 50) errors.ceoName = BIZ_MESSAGE.CEO_NAME_LENGTH;
  if (!f.savedBizNumber && !DATE_PATTERN.test(f.openDate)) errors.openDate = f.openDate ? BIZ_MESSAGE.OPEN_DATE_FORMAT : "개업일자를 입력해 주세요.";
  return errors;
}

/** 좌표(위도 · 경도) 입력칸이 둘 다 채워졌는지 — bodyOf · 수정 화면의 선택칸 표시값이 같은 규칙을 쓴다 */
export function hasCoordinateInput(latitude: string, longitude: string): boolean {
  return Boolean(latitude.trim() && longitude.trim());
}

/** 칸별 오류. 없으면 빈 객체. requirementLabels — 운영 조건 한글(GET /enums/StoreOperationRequirement). 새 점포는 미운영으로만
 * 생겨 이 검증을 타지 않으므로 등록(create) 화면은 빈 배열을 넘겨도 된다. now 는 인증 10분 만료를 재는 지금 시각(ms) */
export function validateStoreForm(f: StoreForm, mode: "create" | "edit", requirementLabels: EnumValue[] = [], now = Date.now()): StoreFormErrors {
  const errors: StoreFormErrors = {};
  if (mode === "create" && !f.storeTypeCode) errors.storeTypeCode = "점포유형을 선택해 주세요.";

  const name = f.name.trim();
  if (!name) errors.name = "점포명을 입력해 주세요.";
  else if (name.length > 50) errors.name = "점포명은 50자까지입니다.";

  const phone = joinPhone(f.phone);
  if (phone && !PHONE_PATTERN.test(phone)) errors.phone = "점포 연락처는 숫자 9~12자리입니다.";

  if (f.addressDetail.trim().length > 100) errors.addressDetail = "상세주소는 100자까지입니다.";
  else if (f.addressDetail.trim() && !f.address) errors.addressDetail = "주소를 먼저 검색해 주세요.";

  const lat = f.latitude.trim();
  const lng = f.longitude.trim();
  if (lat && (!decimal(6, true).test(lat) || Math.abs(Number(lat)) > 90)) errors.latitude = "위도는 -90~90, 소수 6자리까지입니다.";
  if (lng && (!decimal(6, true).test(lng) || Math.abs(Number(lng)) > 180)) errors.longitude = "경도는 -180~180, 소수 6자리까지입니다.";
  if (Boolean(lat) !== Boolean(lng)) errors[lat ? "longitude" : "latitude"] = "위도와 경도는 함께 적습니다.";

  if (f.tradeName.trim().length > 50) errors.tradeName = "상호명은 50자까지입니다.";
  const ceoPhone = joinPhone(f.ceoPhone);
  if (ceoPhone && !CEO_PHONE_PATTERN.test(ceoPhone)) errors.ceoPhone = "대표자 연락처는 숫자 9~12자리입니다.";
  if (!f.bizSameAsStore) {
    if (f.bizAddressDetail.trim().length > 100) errors.bizAddressDetail = "상세주소는 100자까지입니다.";
    else if (f.bizAddressDetail.trim() && !f.bizAddress) errors.bizAddressDetail = "사업자주소를 먼저 검색해 주세요.";
  }
  if (f.bizCategory.trim().length > 50) errors.bizCategory = "업태는 50자까지입니다.";
  if (f.bizItem.trim().length > 50) errors.bizItem = "종목은 50자까지입니다.";
  if (hasUnverifiedChange(f)) errors.bizVerify = BIZ_MESSAGE.UNVERIFIED;
  const verification = currentVerification(f);
  if (verification && isBizVerificationExpired(verification.verifiedAt, now)) errors.bizVerify = BIZ_MESSAGE.EXPIRED;

  const badFloor = f.floors.find(
    (r) =>
      (r.floorNumber && !/^[1-9]\d{0,2}$/.test(r.floorNumber)) ||
      (r.floorAreaPyeong && !decimal(1).test(r.floorAreaPyeong)) ||
      (r.floorAreaSqm && !decimal(2).test(r.floorAreaSqm)) ||
      (r.seatCount && !/^\d{1,6}$/.test(r.seatCount)),
  );
  if (badFloor) errors.floors = "층수는 1 이상의 정수, 매장평수는 소수 1자리, 전용면적은 소수 2자리, 좌석수는 0 이상의 정수입니다.";

  // 운영은 사업자정보 인증 · 좌표(미운영 → 운영이면 주소 · 연락처도)가 있어야 한다(S-MNRZOM). 서버도 다시 본다. 모자란 것을 한 문장에 모아
  // 보인다 — 상태 변경 팝업(store-detail-actions.tsx 의 운영 조건 체크리스트)과 같은 라벨 출처(getEnum)를
  // 쓴다. 보여주는 모양은 다르다 — 여기는 한 문장, 팝업은 체크리스트다(2026-10-19 점검 — 실사용자 확인).
  // 라벨 한글은 naming.md 규칙대로 getEnum 출처를 쓰고 front 에 대응표를 두지 않는다 — requirementLabels 가
  // 비어 있으면(못 받았거나 테스트) 값 코드를 그대로 보인다.
  // 점포 주소 · 연락처는 미운영 → 운영으로 바꿀 때만 본다 — 이미 운영 중인데 비어 있는 점포는 그대로 저장되고, 있던 값을 지우는 것만 막는다
  // (2026-12-02 api · STORE-2 변경). 주소는 기본주소를 본다
  if (mode === "edit" && f.storeStatus === "OPERATING") {
    const becomingOperating = f.savedStoreStatus !== "OPERATING";
    const missing = [
      !isBusinessVerified(f) && labelOf(requirementLabels, "BUSINESS_VERIFICATION"),
      (!lat || !lng) && labelOf(requirementLabels, "COORDINATES"),
      becomingOperating && !f.address.trim() && labelOf(requirementLabels, "ADDRESS"),
      becomingOperating && !phone && labelOf(requirementLabels, "PHONE"),
    ].filter((v): v is string => Boolean(v));
    if (missing.length) {
      const text = missing.join(" · ");
      errors.storeStatus = `운영으로 바꾸려면 ${text}${finalJosa(text)} 필요합니다.`;
      if (!lat || !lng) errors.latitude ??= "운영 점포는 위도 · 경도가 있어야 합니다.";
    }
  }
  // 운영 중인 점포는 고를 상태와 상관없이(폐점으로 저장할 때도) 있던 좌표 · 주소 · 연락처를 지울 수 없다 — api 가 저장된 상태로 막는다.
  // 폐점을 고르면 주소 [지우기]가 보이므로, 막지 않으면 폐점 확인 → 이미지 먼저 저장 → 400 순서로 떨어졌다(코드 리뷰)
  if (mode === "edit" && f.savedStoreStatus === "OPERATING") {
    if (f.savedHasCoordinates && (!lat || !lng)) errors.latitude ??= "운영 중인 점포의 좌표는 지울 수 없습니다.";
    if (f.savedHasAddress && !f.address.trim()) errors.address = "운영 중인 점포의 주소는 지울 수 없습니다.";
    if (f.savedHasPhone && !phone) errors.phone ??= "운영 중인 점포의 연락처는 지울 수 없습니다.";
  }
  return { ...errors, ...validateOperation(f.operation) };
}

/** 선택 칸 — 비우면 null 로 보내 지운다 */
const optional = (value: string) => value.trim() || null;
const optionalNumber = (value: string) => (value.trim() ? Number(value) : null);

function businessOf(f: StoreForm): StoreBusinessInput {
  return {
    tradeName: optional(f.tradeName),
    ceoPhone: optional(joinPhone(f.ceoPhone)),
    zipCode: f.bizSameAsStore ? optional(f.zipCode) : optional(f.bizZipCode),
    address: f.bizSameAsStore ? optional(f.address) : optional(f.bizAddress),
    addressDetail: f.bizSameAsStore ? optional(f.addressDetail) : optional(f.bizAddressDetail),
    category: optional(f.bizCategory),
    item: optional(f.bizItem),
  };
}

function bodyOf(f: StoreForm, operationOptions?: Parameters<typeof toOperationInput>[1]) {
  return {
    name: f.name.trim(),
    phone: optional(joinPhone(f.phone)),
    zipCode: optional(f.zipCode),
    address: optional(f.address),
    addressDetail: optional(f.addressDetail),
    latitude: optionalNumber(f.latitude),
    longitude: optionalNumber(f.longitude),
    // 좌표 없이 사용을 저장하지 않는다 — 어느 칸(주소 지우기 · 좌표를 손으로 비움 · 지오코딩 실패)을 거쳐
    // 왔든 여기서 마지막으로 막는다(코드 리뷰로 찾은 구멍 — 2026-10-19).
    isLocationApplied: hasCoordinateInput(f.latitude, f.longitude) ? f.isLocationApplied : false,
    // 새로 더했는데 칸이 모두 빈 줄은 보내지 않는다. 저장돼 있던 줄은 그대로 둔다(층 구분만 있는 줄이 지워지지 않게)
    floors: f.floors
      .filter((r) => r.isSaved || r.floorNumber || r.floorAreaPyeong || r.floorAreaSqm || r.seatCount)
      .map((r) => ({
        // 받은 글자를 그대로 돌려보낸다 — 화면이 모르는 값(공통코드에 새로 더해진 값)도 지우지 않는다. api 가 받지 않는 값이면 400 으로 알린다
        floorTypeCode: (r.floorTypeCode || null) as FloorType | null,
        floorNumber: optionalNumber(r.floorNumber),
        floorAreaPyeong: optionalNumber(r.floorAreaPyeong),
        floorAreaSqm: optionalNumber(r.floorAreaSqm),
        seatCount: optionalNumber(r.seatCount),
      })),
    business: businessOf(f),
    ...toOperationInput(f.operation, operationOptions),
    // 이번 화면에서 지금 칸 값으로 진위확인을 통과한 값만 보낸다 — 서버가 저장할 때 국세청에 다시 확인한다
    ...verificationBodyOf(f),
  };
}

function verificationBodyOf(f: StoreForm) {
  const v = currentVerification(f);
  return v ? { businessVerification: { bizRegistrationNumber: v.bizNumber, ceoName: v.ceoName, openDate: v.openDate } } : {};
}

/**
 * 등록 요청. 점포유형이 비어 있으면 던진다 — validateStoreForm 을 먼저 통과해야 부른다.
 * bpCodeId 는 이 탭의 BP(로그인 정보) — 플랫폼 계정은 BP 를 고른 탭에서만 점포 메뉴를 열고, api 가 꼭 받는다. BP 계정은 소속 BP 와 같다.
 * 빈 값(0 · undefined)이면 싣지 않는다 — 그러면 api 가 BP 계정은 소속 BP 로 등록하고 플랫폼 계정은 400 으로 막는다.
 */
export function toCreateStoreInput(f: StoreForm, bpCodeId?: number): CreateStoreInput {
  const storeTypeCode = f.storeTypeCode;
  if (!storeTypeCode) throw new Error("점포유형 없이 등록 요청을 만들 수 없습니다");
  return { storeTypeCode, ...(bpCodeId ? { bpCodeId } : {}), ...bodyOf(f) };
}

export function toUpdateStoreInput(f: StoreForm, updatedAt: string): UpdateStoreInput {
  return { ...bodyOf(f), storeStatus: f.storeStatus, updatedAt };
}

/** 상세의 [상태 변경] — 상태만 바꾸고 나머지는 저장된 값 그대로 보낸다(휴무 요일에 저장된 시각도 비우지 않는다) */
export function toStoreStatusInput(store: StoreDetail, storeStatus: StoreForm["storeStatus"]): UpdateStoreInput {
  return { ...bodyOf(formOfStore(store), { keepHolidayHours: true }), storeStatus, updatedAt: store.updatedAt };
}

/**
 * api 가 거절한 이유를 붙일 칸. 한 칸의 것이 아니면 null(폼 위 띠로 보인다).
 * api 는 오류에 칸 이름을 싣지 않아 문구로 가른다 — 400 · 409 를 보고(국세청 재확인 실패는 400 · 503 도), 사업자번호 중복은 진위확인 칸에 붙인다.
 * 저장 때 서버가 다시 한 국세청 확인의 실패(400 불일치 · 503 연동)는 인증 상자의 버튼 위 한 줄(bizVerify)이다.
 */
export function storeServerErrorField(status: number | undefined, message: string): StoreFormField | null {
  // 운영 조건 미충족 — 문구에 「좌표(위도 · 경도)」나 「사업자 진위확인」 같은 조건 이름이 들어 있어도 점포상태 칸의 것이다.
  // 국세청 재확인 실패 규칙보다 먼저 본다(조건 이름은 /enums 라벨이라 「진위확인」을 쓸 수 있다)
  if (status === 400 && message.includes("운영으로 바꾸려면")) return "storeStatus";
  if ((status === 400 || status === 503) && (message.includes("국세청") || message.includes("진위확인"))) return "bizVerify";
  if (status !== 400 && status !== 409) return null;
  if (message.includes("주소는 지울 수 없")) return "address";
  if (message.includes("연락처는 지울 수 없")) return "phone";
  // api 문구가 「SNS 링크」로 바뀌기 전 · 뒤를 모두 받는다(화면 이름은 2026-12-30 에 바꿨다)
  if (message.includes("SNS URL") || message.includes("SNS 링크")) return "snsUrl";
  if (message.includes("점포 소개")) return "introduction";
  if (message.includes("브레이크")) return message.includes("주말") ? "breakWeekend" : "breakWeekday";
  // 「영업 시작 · 끝 시각은 …」 · 「영업 끝 시각은 …」처럼 「영업시간」이란 말이 없는 문구도 영업시간 칸이다. 「시각은 10분 단위 …」는 어느 칸인지 몰라 영업시간에 붙인다
  // 「시작과 끝이 같습니다. 24시간 영업이면 …」 · 「24시간 영업은 …」 · 「익일 마감이면 …」 · 「금요일 마감(익일 02:00)이 …」(2026-12-10)도 영업시간 칸이다
  if (message.includes("영업시간") || message.startsWith("영업 ") || message.includes("10분 단위") || message.includes("24시간") || message.includes("익일")) return "hours";
  if (message.includes("사업자등록번호")) return "bizNumber";
  if (message.includes("대표자명")) return "ceoName";
  if (message.includes("개업일자")) return "openDate";
  if (message.includes("점포명")) return "name";
  if (message.includes("경도") && !message.includes("위도")) return "longitude";
  if (message.includes("위도") || message.includes("좌표")) return "latitude";
  return null;
}

/**
 * 소속 BP 가 사용 상태가 아니어서 api 가 거절한 문장인가(409). api 는 미사용 · 탈퇴를 가르지 않고 「소속 BP가 미사용 상태여서 …」 한 문장을 준다 —
 * 화면은 이 문장 대신 「BP가 탈퇴 또는 미사용 상태로 …」를 보인다(2026-10-28 사용자 지정). api 에 오류 코드가 없어 문장 앞머리로 가른다.
 */
export const isBpBlockedMessage = (status: number | undefined, message: string) => status === 409 && message.startsWith("소속 BP가 미사용 상태");
/** 등록 · 수정에서 그 거절을 받았을 때 띠에 보일 문장 */
export const BP_BLOCKED_TEXT = {
  create: "BP가 탈퇴 또는 미사용 상태로, 점포를 등록할 수 없습니다.",
  edit: "이 점포가 속한 BP가 탈퇴 또는 미사용 상태로, 조회 기능만 이용할 수 있습니다.",
} as const;

/**
 * api 오류 문장들(검증 실패면 여러 개)을 칸별로 나눈다. 같은 칸에 여럿이면 이어 붙이고, 칸을 못 찾은 문장은 rest 로 남겨 띠에 보인다.
 */
export function storeServerErrors(status: number | undefined, messages: readonly string[]): { fields: StoreFormErrors; rest: string[] } {
  const fields: StoreFormErrors = {};
  const rest: string[] = [];
  for (const message of messages) {
    const field = storeServerErrorField(status, message);
    // 인증 실패는 네 화면이 같은 글자를 보이도록 api 문구 대신 공통 문구로 바꾼다(S-VRNTHD)
    const text =
      field === "bizVerify"
        ? status === 503
          ? BIZ_MESSAGE.UNAVAILABLE
          : BIZ_MESSAGE.MISMATCH
        : field === "bizNumber" && status === 409
          ? BIZ_MESSAGE.DUPLICATE
          : message;
    if (field) fields[field] = fields[field] && fields[field] !== text ? `${fields[field]} ${text}` : text;
    else rest.push(message);
  }
  return { fields, rest };
}
