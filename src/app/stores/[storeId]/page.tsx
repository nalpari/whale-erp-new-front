import { notFound, unstable_rethrow } from "next/navigation";
import { ClampText, Badge, DetailTable, DetailValues, FoldableRoundBox, NoticeBand, RoundEmpty, Tag, type DetailRow } from "@/components/common";
import { deniedMessageOf, getEnum } from "@/lib/api";
import { formatDateTime, formatPhone } from "@/lib/format";
import { storeImageFailureText, storeSubImageFailureText } from "@/lib/store-image";
import { getStore, getStoreAmenityLabels, getStoreHistories } from "@/lib/stores";
import { operationFormOf } from "@/lib/store-operation";
import { noticeStateOf } from "@/lib/store-notice";
import { kstToday } from "@/lib/staff-members";
import { CodeLabel } from "@/components/site/code-label";
import { LocationApplyTip } from "@/components/site/location-apply-field";
import { FIRST_HISTORY_PAGE_SIZE } from "@/lib/history-paging";
import { formatBizNumber, hasStoreCoordinates, historyText } from "@/lib/store-view";
import { StoreCardBody, StoreDenied, StoreFrame, storeDenied } from "../store-frame";
import { StoreFloorLabel } from "../store-floor-label";
import { LineIcon, StoreStatusBadge } from "../store-parts";
import { backHrefOf } from "../stores-query";
import { HistoryButton } from "./history-dialog";
import { ImageFailedNotice } from "./image-failed-notice";
import { StoreDetailActions } from "./store-detail-actions";
import { StoreDetailTabs } from "./store-detail-tabs";
import { StoreNoticeCell } from "./store-notice";
import { StorePhotoViewer } from "./store-photo-viewer";
import { PickupInfoBanner } from "../pickup-info-banner";
import { SplitTable } from "../split-table";
import { StorePickupInfoTable } from "../store-operation-view";

const muted = (text: string) => <span className="text-erp-muted">{text}</span>;
const orDash = (v: string | null | undefined) => (v ? v : muted("-"));
/** 기본정보 표의 라벨 칸 — 「출퇴근 위치적용」 + 도움말 i 가 한 줄에 들도록 110 → 140(2026-11-18 사용자 지정 · 1260 작업) */
const BASIC_LABEL_WIDTH = "w-[140px]";
/** DetailValues 로 값을 여럿 늘어놓는 줄들의 첫 칸 너비 — 사업자등록번호 · 대표자정보처럼 같은 표 안에서 짝을 이루는 줄들이
 * 값이 비어 있을 때도 구분선(|)이 들쑥날쑥하지 않게 맞춘다(2026-10-19 점검 — 실사용자 확인). */
const FIRST_COLUMN_WIDTH = "inline-block min-w-[140px]";
/** 위치정보 줄의 위도 — 고정폭 없이 값만큼(약 98px). 전엔 변경이력 줄의 구분선과 맞추려 100px 고정이었는데, 그 줄을 따로 상자로 빼(2026-11-18) 맞출 줄이 없어졌고 2px 이 1366 창 한 줄을 막았다 */
const LAT_WIDTH = "whitespace-nowrap";
/** 대표 이미지 — 194px(2026-11-03 사용자 지정 — 206 에서 조금 줄임). 사진 옆 여섯 줄의 세로 가운데에 둔다 */
const PHOTO_BOX = "size-[194px]";
/** 서브 이미지 — 「픽업오더 매장정보」 표의 72px 칸. 등록 · 수정 화면과 같은 크기이고 누르면 크게 본다 */
const SUB_PHOTO_BOX = "size-[72px]";
/** 변경이력 상자에 바로 보이는 최근 이력 수 — 나머지는 [전체 N건 보기] 팝업 */
const RECENT_HISTORIES = 3;
/** 주소 한 줄 — 「[ 우편번호 04104 ] 기본주소(볼드), 상세주소」. 괄호·라벨은 라벨 색, 번호는 기존 데이터 색(검정)이다.
 * 없으면 「-」(2026-10-19 점검 — 두 줄이던 걸 한 줄로, 번호 색·괄호 안쪽 띄어쓰기는 뒤이은 요청으로 다시 손봄) */
const addressLines = (zip: string | null, address: string | null, detail: string | null) => {
  if (!zip && !address && !detail) return muted("-");
  return (
    <span>
      {zip && (
        <span className="mr-[10px]">
          <span className="text-erp-label">[ 우편번호</span> {zip} <span className="text-erp-label">]</span>
        </span>
      )}
      {address && <b className="font-semibold">{address}</b>}
      {address && detail && ", "}
      {detail}
    </span>
  );
};
/** 파일 크기 — 1MB 이상은 MB 소수 1자리, 그 밖은 KB */

// 점포 상세(S-AGGZZG · 상태 변경 S-MNRZOM). 데모 docs/demo/stores/detail.html 의 틀 — 제목 줄 + 두 탭(점포 정보 | 픽업오더 매장정보).
// 변경이력은 접힌 채이고, 펼치면 최근 3건 · 전체는 팝업으로 본다. 상태 변경 · 삭제는 이 화면의 팝업이다.
// 지운 점포 · 범위 밖은 404. 기본정보 왼쪽 사진 칸은 대표 이미지이고(없으면 점포 아이콘) 서브 이미지는 픽업오더 매장정보에 있다, 등록 직후 대표 · 서브
// 이미지가 실패했으면 `?imageFailed=상태` · `?subImageFailed=상태` 로 와서 띠를 보인다.
export default async function StoreDetailPage({ params, searchParams }: PageProps<"/stores/[storeId]">) {
  const [{ storeId: raw }, search] = await Promise.all([params, searchParams]);
  const storeId = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
  if (storeId < 1) notFound();
  const backHref = backHrefOf(search.back);

  // 운영 조건 한글(GET /enums/StoreOperationRequirement)을 못 받아도 상세는 연다 — 문구가 값 그대로 보일 뿐이다
  const [store, requirementLabels, amenityLabels, histories] = await Promise.all([
    getStore(storeId).catch(storeDenied(storeId)),
    getEnum("StoreOperationRequirement").catch((error: unknown) => {
      console.error("운영 조건 한글 조회 실패", storeId, error);
      return [];
    }),
    getStoreAmenityLabels(),
    // 최근 이력을 못 받아도 상세는 연다 — 상자에 못 받았다고 알리고 팝업에서 다시 받는다
    getStoreHistories(storeId, 1, FIRST_HISTORY_PAGE_SIZE).catch((error: unknown) => {
      unstable_rethrow(error);
      // 권한 · 범위 거절은 점포 조회도 함께 알린다 — 장애 기록과 섞이지 않게 경고로 남긴다(storeDenied 와 같다)
      (deniedMessageOf(error) === null ? console.error : console.warn)("점포 최근 이력 조회 실패", storeId, error);
      return null;
    }),
  ]);
  if ("denied" in store) return <StoreDenied message={store.denied} />;

  const b = store.business;
  // 대표 이미지는 점포 기본정보 카드 안 왼쪽에 둔다 — 머리 카드의 72px 은 작다는 의견이 있었다(2026-11-03 사용자 지정, 전엔 2026-10-19 머리 카드).
  // 표 맨 위는 점포상태다 — 점포명 줄에는 상태 배지가 없어(정보 중복으로 뺐다) 이 표가 유일하게 상태를 보여준다.
  const basicRows: DetailRow[] = [
    { label: "점포상태", value: <StoreStatusBadge status={store.storeStatusCode} /> },
    { label: "점포 연락처", value: store.phone ? formatPhone(store.phone) : muted("-") },
    { label: "점포주소", value: addressLines(store.zipCode, store.address, store.addressDetail), multiline: true },
    {
      label: "위치정보",
      // 위도 · 경도 각각 라벨과 같은 회색 글자를 앞에 둔다. 출퇴근 위치적용은 아래 따로 한 줄 — 한 줄에 셋을 두면 1536 창 좌우 배치에서
      // 칸 밖으로 밀려 안 보였다(2026-11-18 사용자 지정 · 1260 작업). 등록 · 수정 화면에서도 따로 있는 칸이다.
      // 값 칸에 「위도 … | 경도 …」가 다 안 들어갈 때만(1260 창 좌우 배치) 경도가 아랫줄로 내려간다(flex-wrap). 구분선은 항목마다 앞에 붙이고
      // 줄 왼쪽 끝으로 밀어 잘라 내므로(-ml-[11px] + overflow-hidden), 줄 첫 항목 앞에는 구분선이 보이지 않는다
      multiline: true,
      value: (
        <span className="block w-full min-w-0 overflow-hidden">
          <span className="-ml-[11px] flex flex-wrap items-center gap-x-[10px]">
            {[
              <span key="lat" className={LAT_WIDTH}>
                <span className="mr-[10px] text-erp-label">위도</span>
                {store.latitude !== null ? store.latitude.toFixed(6) : muted("-")}
              </span>,
              <span key="lng" className="whitespace-nowrap">
                <span className="mr-[10px] text-erp-label">경도</span>
                {store.longitude !== null ? store.longitude.toFixed(6) : muted("-")}
              </span>,
            ].map((item) => (
              <span key={item.key} className="flex items-center gap-[10px]">
                {/* #d9d9d9 — DESIGN.md 의 값 구분선, Figma 전용 색이라 토큰이 없다 */}
                <span className="h-[11px] w-px shrink-0 bg-[#d9d9d9]" />
                {item}
              </span>
            ))}
          </span>
        </span>
      ),
    },
    {
      label: "출퇴근 위치적용",
      // 라벨 옆 도움말 i — 등록 · 수정 화면과 같은 사용 · 미사용 표(2026-11-17 사용자 지정)
      help: <LocationApplyTip />,
      // 좌표가 없으면 저장된 값과 상관없이 미사용으로 보인다 — 주소가 아니라 좌표로 가린다(수정 화면 · bodyOf 와 같은 규칙, 2026-10-19 점검 —
      // 실사용자 확인, 코드 리뷰로 주소에서 좌표로 바꿈)
      value: hasStoreCoordinates(store.latitude, store.longitude) && store.isLocationApplied ? "사용" : "미사용",
    },
    { label: "재직직원", value: <span>{store.staffCount.toLocaleString("ko-KR")}명</span> },
  ];
  // 미인증이면 진위확인 세 값은 「-」다. 상호명 · 연락처 · 주소 · 업태 · 종목은 인증과 상관없이 적어 둘 수 있다
  const bizRows: DetailRow[] = [
    { label: "상호명", value: orDash(b.tradeName) },
    {
      label: "사업자등록번호",
      // 번호가 마지막으로 언제 인증됐는지 바로 옆에서 보이게 한 행으로 묶었다(2026-10-16 점검).
      // 첫 칸은 대표자정보 줄의 "대표자 이름 …" 칸과 너비를 맞춰, 둘 다 비어 있을 때도 세로선(|) 위치가
      // 들쑥날쑥하지 않게 한다(2026-10-19 점검 — 실사용자 확인, FIRST_COLUMN_WIDTH 참고).
      value: (
        <DetailValues
          items={[
            <span key="n" className={FIRST_COLUMN_WIDTH}>
              {b.bizRegistrationNumber ? formatBizNumber(b.bizRegistrationNumber) : muted("-")}
            </span>,
            <span key="v">
              <span className="mr-[10px] text-erp-label">최종 인증일시</span>
              {b.verifiedAt ? formatDateTime(b.verifiedAt) : muted("-")}
            </span>,
          ]}
        />
      ),
    },
    {
      label: "대표자정보",
      value: (
        <DetailValues
          items={[
            <span key="name" className={FIRST_COLUMN_WIDTH}>
              {orDash(b.ceoName)}
            </span>,
            <span key="phone">
              <span className="mr-[10px] text-erp-label">대표자 연락처</span>
              {b.ceoPhone ? formatPhone(b.ceoPhone) : muted("-")}
            </span>,
          ]}
        />
      ),
    },
    { label: "개업일자", value: orDash(b.openDate) },
    {
      label: "업태 · 종목",
      value:
        b.category || b.item ? (
          <span className="inline-flex items-center gap-[10px]">
            {b.category || muted("-")}
            {/* #d9d9d9 — DESIGN.md 의 값 구분선, Figma 전용 색이라 토큰이 없다 */}
            <span className="h-[11px] w-px bg-[#d9d9d9]" />
            {b.item || muted("-")}
          </span>
        ) : (
          muted("-")
        ),
    },
    { label: "사업자주소", value: addressLines(b.zipCode, b.address, b.addressDetail), multiline: true },
  ];

  const noticeState = store.notice ? noticeStateOf(store.notice, kstToday()) : null;
  const operation = operationFormOf(store);
  // 주소가 없는 사진(저장소를 못 쓴 때)은 자리와 아이콘만 둔다
  const subImages = [...(store.subImages ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);

  const bpInactive = store.bpAccountStatusCode !== "ACTIVE";
  // 등록 직후 대표 · 서브 이미지 중 실패한 쪽만 알린다 — 둘 다면 두 문장을 잇는다
  const imageFailure = [storeImageFailureText(search.imageFailed), storeSubImageFailureText(search.subImageFailed)].filter(Boolean).join(" ") || null;
  // 사진이 없으면 원래 쓰던 회색 바탕 · 점포 아이콘(2026-11-03 사용자 지정)
  const noPhoto = (
    <span role="img" aria-label="대표 이미지 없음" className={`grid shrink-0 place-items-center rounded-[8px] bg-erp-thead-bg text-erp-label ${PHOTO_BOX}`}>
      <LineIcon name="store" size={48} />
    </span>
  );

  return (
    <StoreFrame>
      <StoreCardBody>
        <div className="flex flex-col gap-[12px]">
          {/* 소속 BP 가 미사용인지 탈퇴인지 상태 이름(공통코드 ACCOUNT_STATUS)으로 밝힌다(2026-10-28 사용자 지정 — 전엔 늘 「미사용」). 문구는 「이 점포가 속한 BP가 … 상태로, 조회 기능만 이용할 수 있습니다.」(사용자 지정).
              미사용 · 탈퇴 BP 의 점포는 플랫폼 사용자만 열 수 있어 그들에게만 보인다 — 점포명 머리 카드 위에 둔다(2026-10-28 사용자 지정) */}
          {bpInactive && <NoticeBand title={<>이 점포가 속한 BP가 <CodeLabel group="ACCOUNT_STATUS" value={store.bpAccountStatusCode} /> 상태로, 조회 기능만 이용할 수 있습니다.</>} />}
          {/* 점포명 · 점포코드 · 유형 · 폐점일. 실행 버튼은 탭 줄 오른쪽 끝에 있다(2026-12-30 사용자 지정). 운영 상태는 아래 점포 기본정보 표의
              점포상태 줄로만 보인다. 대표 이미지는 점포 기본정보 카드로 옮기고, 테두리를 빼고 점포명을 20px 로 키웠다(2026-11-03 사용자 지정). */}
          <div className="flex items-center gap-[18px] py-[6px]">
            {/* 점포명과 점포코드 줄 사이는 6px — 12px 는 떨어져 보였다(2026-10-23 사용자 요청) */}
            <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
              <h2 className="truncate text-[20px] font-semibold text-erp-ink">{store.name}</h2>
              {/* 운영 상태 배지는 여기 두지 않는다 — 점포 기본정보 표의 점포상태 줄과 정보가 겹쳐 보였다
                  (2026-10-19 점검 — 실사용자 확인). */}
              <div className="flex items-center gap-[10px] text-[14px] font-medium text-erp-label">
                <span>점포코드 {store.storeCode}</span>
                {/* #d9d9d9 — DESIGN.md 의 값 구분선, Figma 전용 색이라 토큰이 없다 */}
                <span className="h-[11px] w-px bg-[#d9d9d9]" />
                <Tag><CodeLabel group="STORE_TYPE" value={store.storeTypeCode} /></Tag>
                {store.closedDate && <span>폐점일 {store.closedDate}</span>}
              </div>
            </div>
          </div>
          <ImageFailedNotice message={imageFailure} />
          {/* 폐점 안내는 한 줄로(2026-11-03 사용자 지정) */}
          {store.storeStatusCode === "CLOSED" && <NoticeBand tone="info" title="폐점 점포는 조회만 할 수 있습니다. 영업을 다시 시작하려면 신규 점포로 등록해 주세요." />}
          {/* 미운영 점포에 "운영으로 바꾸려면 ~ 필요합니다" 띠를 여기 두지 않는다(2026-10-16 디자인 점검으로 뺐다) — 같은
              안내는 상태 변경 팝업(StoreDetailActions)이 이미 운영 조건 체크리스트로 보여준다(2026-10-19 점검 — 실사용자 확인). */}
          {/* 두 탭 — 「점포 정보」는 왼쪽 기본정보 · 층별정보, 오른쪽 사업자정보 · 변경이력. 「픽업오더 매장정보」는 안내 배너 · 매장정보 · 정산정보(2026-12-30 사용자 지정).
              창이 1260 미만이면(틀은 1260 으로 가로 스크롤) 점포 정보의 왼쪽 단 → 오른쪽 단 순서로 위아래로 쌓는다. 1260 창에서는 위치정보의 경도만 아랫줄로 내려간다.
              유형 태그는 위 점포명 줄, 상태는 배지 대신 표 맨 위 점포상태 줄이다 */}
          <StoreDetailTabs
            actions={<StoreDetailActions store={store} backHref={backHref} requirementLabels={requirementLabels} />}
            store={
              <div className="grid grid-cols-1 items-start gap-[24px] min-[1260px]:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-[24px]">
                  {/* 사진 칸 — 위쪽에 붙이고, 표와 사이 세로선은 두지 않는다(2026-11-03 사용자 지정). 칸에 맞게 가운데를 잘라 채우고 누르면 원본을 크게 본다 */}
                  <DetailTable
                    title="점포 기본정보"
                    rows={basicRows}
                    labelWidth={BASIC_LABEL_WIDTH}
                    aside={
                      <div className="flex h-full items-center p-[18px]">
                        {store.image?.url ? <StorePhotoViewer url={store.image.url} name={store.name} boxClass={PHOTO_BOX} fallback={noPhoto} /> : noPhoto}
                      </div>
                    }
                  />
                  {/* 점포 기본정보 · 사업자정보와 같은 DetailTable — 라벨은 "층구분"이고, 지상 1층 같은 값도 매장평수(평) ·
                      전용면적(㎡) · 좌석 수와 함께 오른쪽 데이터 줄에 구분선(|)으로 나열한다. 매장평수와 전용면적은 같은
                      면적의 단위 차이가 아니라 서로 다른 두 항목이라(okf/stores.md S-ALHLHW) 값마다 단위를 그대로 적어
                      둔다(2026-10-16 점검). */}
                  <DetailTable
                    title="점포 층별정보"
                    rows={
                      store.floors.length
                        ? store.floors.map((f) => ({
                            label: "층구분",
                            value: (
                              <DetailValues
                                items={[
                                  <StoreFloorLabel key="type" floor={f} />,
                                  f.floorAreaPyeong === null ? muted("-") : `${f.floorAreaPyeong}평`,
                                  f.floorAreaSqm === null ? muted("-") : `${f.floorAreaSqm}㎡`,
                                  f.seatCount === null ? muted("-") : `${f.seatCount.toLocaleString("ko-KR")}석`,
                                ]}
                              />
                            ),
                          }))
                        : [{ label: "층구분", value: muted("등록한 층별 정보가 없습니다.") }]
                    }
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-[24px]">
                  <DetailTable
                    title={
                      <>
                        사업자정보
                        <span className="ml-[10px] inline-flex align-middle">
                          <Badge tone={b.isVerified ? "on" : "off"}>{b.isVerified ? "인증 완료" : "미인증"}</Badge>
                        </span>
                      </>
                    }
                    rows={bizRows}
                  />
                  {/* 변경이력 — 근로계약 상세 「상태 변경이력」과 같은 둥근 상자 · 한 줄 모양. 처음엔 접혀 있고, 펼치면 최근 3건(두 줄까지, 넘치면 [더보기])과
                      맨 아래 오른쪽 끝 [전체 N건 보기](팝업)를 보인다(2026-12-30 사용자 지정) */}
                  <FoldableRoundBox title="변경이력">
                    {!histories?.items.length ? (
                      <RoundEmpty>{histories ? "변경이력이 없습니다." : "최근 변경이력을 불러오지 못했습니다."}</RoundEmpty>
                    ) : (
                      <ul className="flex flex-col">
                        {histories.items.slice(0, RECENT_HISTORIES).map((h) => (
                          <li key={h.changeId} className="flex items-start gap-[12px] border-t border-erp-divider py-[12px] text-[14px] leading-[1.6] last:pb-0">
                            <ClampText text={historyText(h)} />
                            <span className="flex shrink-0 items-center gap-[8px] text-erp-label">
                              <span className="max-w-[100px] truncate">{h.changedByName ?? "시스템"}</span>
                              {/* #d9d9d9 — DESIGN.md 의 값 구분선, Figma 전용 색이라 토큰이 없다 */}
                              <span aria-hidden className="h-[11px] w-px bg-[#d9d9d9]" />
                              <span className="tabular-nums">{formatDateTime(h.changedAt)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {(histories === null || histories.total > 0) && (
                      <div className="mt-[12px] flex justify-end border-t border-erp-divider pt-[12px]">
                        <HistoryButton storeId={store.storeId} total={histories?.total ?? null} />
                      </div>
                    )}
                  </FoldableRoundBox>
                </div>
              </div>
            }
            pickup={
              <div className="flex flex-col gap-[24px]">
                {/* 구독 종료일은 점포 api 에 아직 없다 — 생기면 여기에 응답 값을 넣는다 */}
                <PickupInfoBanner subscription={{ canManage: !bpInactive, endDate: null }} />
                <StorePickupInfoTable
                  operation={operation}
                  amenityLabels={amenityLabels}
                  notice={<StoreNoticeCell store={store} state={noticeState} />}
                  subImages={
                    subImages.length ? (
                      <span className="flex flex-wrap gap-[6px] py-[4px]">
                        {subImages.map((image, i) => {
                          const label = `${store.name} 추가 이미지 ${i + 1}`;
                          const fallback = (
                            <span key={image.fileId} role="img" aria-label={label} className={`grid shrink-0 place-items-center rounded-[8px] bg-erp-thead-bg text-erp-label ${SUB_PHOTO_BOX}`}>
                              <LineIcon name="store" size={24} />
                            </span>
                          );
                          return image.url ? <StorePhotoViewer key={image.fileId} url={image.url} name={store.name} label={label} boxClass={SUB_PHOTO_BOX} fallback={fallback} small /> : fallback;
                        })}
                      </span>
                    ) : null
                  }
                />
                {/* 정산 — 손님이 앱에서 결제한 매출을 점포마다 정산해 주는 데 쓰는 정보. 등록 · 수정 기능은 추후 개발이라 점포 사업자정보와 겹치는 네 값만 그대로 보인다(2026-12-30 사용자 지정) */}
                <SplitTable
                  title="픽업오더 정산정보"
                  foldNote="등록 · 수정 기능은 준비 중입니다."
                  left={[
                    { label: "사업자등록번호", value: b.bizRegistrationNumber ? formatBizNumber(b.bizRegistrationNumber) : muted("-") },
                    { label: "사업자등록 상호", value: orDash(b.tradeName) },
                    { label: "대표자명", value: orDash(b.ceoName) },
                    { label: "대표자 휴대전화번호", value: b.ceoPhone ? formatPhone(b.ceoPhone) : muted("-") },
                  ]}
                  right={["이메일", "은행 / 계좌번호", "사업자등록증 사본", "대표자 통장 사본"].map((label) => ({ label, value: muted("-") }))}
                />
              </div>
            }
          />
        </div>
      </StoreCardBody>
    </StoreFrame>
  );
}
