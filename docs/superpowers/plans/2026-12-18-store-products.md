# 점포 상품 관리 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기초정보관리 「점포 상품 관리」(`/store-products`) 화면과 그 화면이 쓰는 api 를 만든다 — 점포 하나를 선택해 점포 적용(기본 · 기간 상품 리스트 + 리스트마다 일반 · 프로모션 가격 리스트)을 정하고, 상품의 노출 · 품절 · 판매 채널, 카테고리 분류 사용을 바꾸고, 점포 적용을 다른 점포에 복사한다.

**Architecture:** api(NestJS, `C:\workspace\.whale-erp-worktrees\whale-erp-api\louvre`, 브랜치 `charmander`)에 `src/store-products` 모듈 하나를 더하고, 노출 판정은 픽업 카탈로그에서 순수 함수로 꺼내 함께 쓴다. DB 표는 이미 있다(마이그레이션은 메뉴 한 줄만). front(Next.js, `C:\workspace\.whale-erp-worktrees\whale-erp-new-front\pyramids`, 브랜치 `bulbasaur`)는 `src/app/store-products/` 에 서버 화면 + 클라이언트 뷰를 만들고 데이터 접근은 `src/lib/store-products.ts`.

**Tech Stack:** api — NestJS · Prisma · PostgreSQL · jest(`pnpm test`). front — Next.js 16(이 저장소의 Next 는 바뀐 API 가 있다 — 코드를 쓰기 전에 `node_modules/next/dist/docs/` 의 관련 문서를 읽는다) · React 19 · Tailwind · `node --test`(`pnpm test`).

## Global Constraints

- 근거 문서: 데모 `docs/demo/src/pages/master/store-products.mjs`(화면 · 동작의 기준), 달력 `docs/demo/src/store-cal.mjs`, 정책 `okf/master.md`(PL-2 · 3 · 6 · 17 · 36 · 38 ~ 43), 정책서 `docs/raw/2026-11-26-기초정보-정책서.md` — 모두 front 저장소 안이다.
- 2026-12-18 사용자 결정:
  - D1 메뉴 권한: 다른 기초정보 하위 메뉴와 같게 PM000001 · BM000001 기본 권한 그룹에 조회 · 등록 · 수정 · 삭제 모두 true. 가맹 그룹에는 넣지 않는다.
  - D2 기간 상품 리스트끼리 기간이 겹치면 화면에 빨간 띠로 막고 저장도 막는다. api 도 400.
  - D3 상품 리스트 단위 「카테고리 사용」 스위치(`store_product_lists.is_category_used`)를 만든다. 표준 상품 리스트에는 없다.
  - D4 폐점 점포는 선택할 수 있고 보기만 한다 — 점포 찾기에 「폐점」 꼬리표, 열면 info 띠 「폐점 점포는 보기만 할 수 있습니다.」, 모든 쓰기 api 는 409, 복사 대상에서 제외된다.
- 권한: 점포 적용 저장 · 복사는 BP 역할(BM · BA, 플랫폼 PM · PA 가 탭 BP 로 볼 때)만. 가맹 역할(FM · FA)은 맡은 점포의 품절 · 판매 채널 · 분류 사용만 바꾼다. 메뉴 권한은 `@MenuPermission`(컨트롤러 경로 첫 단계 `/store-products` 로 메뉴를 찾는다), 점포 범위는 `AdminScopeService.canManageStore` · `getManageableStores`. 본사 점포(`is_hq`)는 404.
- 탭 BP: `baseInfoBpId(prisma, adminAccountId, bp)`(api `src/base-info/base-info-caller.ts`). 쓰기는 `baseInfoWrite(prisma, 'products', bpCodeId, tx => …)` 안에서.
- 점포 적용 버전: `store_master_data_settings.updated_at`(행이 없으면 null). 저장 · 복사는 받은 `updatedAt` 과 다르면 409.
- 노출 시점 「오늘」은 KST(`kstToday`, api `src/staff-members/kst-date.ts`).
- 가격 순위: 프로모션 → 일반 → 표준가격. 비면 다음 순위, 0 은 무료(PL-33 · 34). 표준 상품 리스트는 일반 가격 리스트가 없다.
- 품절은 노출 이유가 아니다 — 보이되 주문만 막힌다.
- 네이밍: `okf/conventions/naming.md`(CLAUDE.md 에 실림). 약어 금지, DTO 파일 `{verb}-{resource}.dto.ts` 류, 응답 `*.response.dto.ts`.
- front 규칙(front `AGENTS.md` · `DESIGN.md`): 공통 컴포넌트(`src/components/common/`) 먼저, 색은 `--color-erp-*`, 높이 34 / 42 / 46, 서버 액션은 화면에서 `useAction`, 실패 처리는 `baseInfoFailure`(첫 줄 만료 거르기 포함), 서버 화면 catch 는 `unstable_rethrow`. `src/lib/expiry-guard.test.ts` 가 이 규칙을 검사한다.
- 화면 문구는 데모 문구를 그대로 쓴다. 「단품」 대신 「단위 상품」.
- 커밋 메시지: 영어 type 접두 + 한글 제목(예 `feat: 점포 적용 조회 · 저장 API`), 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- push · PR 은 하지 않는다(커밋만).

## API 계약 (api 작업이 만들고 front 작업이 쓴다)

모든 경로는 `X-Bp-Code-Id` 탭 BP 규칙, `:storeId` 는 `parseRouteId`. 응답 DTO 이름은 이대로 유지한다(front 가 생성 타입 이름으로 쓴다).

| 메서드 · 경로 | 권한 | 요청 | 응답 |
|---|---|---|---|
| `GET /store-products/stores` | read | - | `StoreProductStoresResponseDto { items: StoreProductStoreDto[] }` — `StoreProductStoreDto { storeId, storeCode, name, storeTypeCode, storeStatusCode }`, 관리 범위 · 본사 제외 · 폐점 포함, 직영 먼저 · 이름순 |
| `GET /store-products/:storeId` | read | - | `StoreApplyResponseDto { store: StoreProductStoreDto, canEditApply: boolean, isClosed: boolean, updatedAt: string \| null, base: ScheduleRowDto, periods: ScheduleRowDto[], choices: ApplyChoiceDto[] }` |
| `PUT /store-products/:storeId` | update + BP 역할 | `SaveStoreApplyDto { base: ScheduleInputDto, periods: ScheduleInputDto[], updatedAt: string \| null }` | `{ updatedAt: string }` |
| `GET /store-products/:storeId/products?productListId=` | read | - | `StoreProductRowsResponseDto { productListId, isStandard, serviceCodes: string[], items: StoreProductRowDto[] }` |
| `PUT /store-products/:storeId/settings` | update | `SaveStoreProductSettingsDto { items: { productId, productOptionId?: number \| null, isSoldOut?: boolean, services?: { serviceCode, isOnSale }[] }[] }`(1 ~ 1,000줄) | 204 |
| `GET /store-products/:storeId/categories?productListId=` | read | - | `StoreCategoriesResponseDto { productListId, isStandard, categoryListName, isCategoryUsed: boolean \| null, items: StoreCategoryDto[] }` |
| `PUT /store-products/:storeId/categories` | update | `SaveStoreCategoriesDto { productListId, isCategoryUsed?: boolean, categories?: { categoryId, isUsed }[] }` | 204 |
| `POST /store-products/:storeId/copy` | update + BP 역할 | `CopyStoreApplyDto { targetStoreIds: number[], includeCategory: boolean, includeSales: boolean, updatedAt: string \| null }` | `CopyStoreApplyResponseDto { results: { storeId, storeName, result: 'ALL' \| 'PARTIAL', skipped: { productListName, listRole: 'DEFAULT' \| 'PERIOD', startDate: string \| null, endDate: string \| null }[] }[] }` |

- `ScheduleRowDto { productListScheduleId: number | null (null = 옛 데이터의 기본 줄 대체), listRole: 'DEFAULT' | 'PERIOD', productListId, productListName, isStandard, startDate: string | null, endDate: string | null, generalPriceListId: number | null, generalPriceListName: string | null, promotionPriceListId: number | null, promotionPriceListName: string | null }` — 날짜는 'YYYY-MM-DD'.
- `ScheduleInputDto { productListId, startDate?, endDate?, generalPriceListId?: number | null, promotionPriceListId?: number | null }`
- `ApplyChoiceDto { productListId, name, isStandard, generalPriceLists: { priceListId, name }[], promotionPriceLists: { priceListId, name, startDate, endDate, status }[] }` — 표준 맨 위, 다음은 이 점포에 매핑된 활성 · 미삭제 리스트 이름순. 프로모션은 미삭제 · 끝나지 않은 것(`endDate >= today`), `status` 는 api 의 `PromotionStatus` enum 값.
- `StoreProductRowDto { productId, productCode, name, categoryPaths: string[], priceAmount, priceSource: 'GENERAL' | 'STANDARD', promotion: { amount, status, startDate, endDate } | null, visibility: 'VISIBLE' | 'PARTIAL' | 'HIDDEN', hiddenReasons: StoreProductHiddenReason[], isSoldOut, services: { serviceCode, isOnSale }[], options: StoreProductOptionRowDto[] }`
- `StoreProductOptionRowDto { productOptionId, optionSetName, name, maxQuantity: number | null, defaultQuantity: number | null, isOptionProductActive, isSoldOut, services: { serviceCode, isOnSale }[] }`
- `StoreCategoryDto { categoryId, parentCategoryId: number | null, depth: 1 | 2, name, productCount: number | null, isHqActive: boolean, isUsed: boolean }` — 2단계가 있는 1단계는 `productCount: null`. 노출 순서대로.
- API 전용 enum `StoreProductHiddenReason`: `PRODUCT_INACTIVE`(상품 비활성) · `LIST_INACTIVE`(상품 리스트 비활성) · `NOT_TARGET_STORE`(대상 점포 아님) · `UNCATEGORIZED`(카테고리 미배정) · `CATEGORY_OFF_AT_STORE`(점포 분류 미사용). `GET /enums/StoreProductHiddenReason` 로 한글을 준다.
- 판매 채널 코드는 `GET /enums/SalesService` 값(공통코드 `SERVICE`).

---

### Task 1: [api] 메뉴 마이그레이션

**Repo:** api `C:\workspace\.whale-erp-worktrees\whale-erp-api\louvre`

**Files:**
- Create: `prisma/migrations/<YYYYMMDDHHMMSS>_team1_store_products_menu/migration.sql`
- 본뜰 것: `prisma/migrations/20261217131334_team1_prices_menu/migration.sql`, `prisma/migrations/20261216095746_team1_option_products_badges/migration.sql` 132 ~ 185행

- [ ] 파일 머리 주석: 무엇을 왜(정책서 PL-2 · PL-40, 데모 master/store-products).
- [ ] 기초정보관리(MN000016) 아래 끝에 메뉴 「점포 상품 관리」 `/store-products` 를 넣는다 — 코드는 지금 가장 큰 코드의 다음 값(`'MN' || lpad(...)`), `service_code 'WHALE_ERP'`, depth = 상위 + 1, sort_order = 형제 최댓값 + 1, status `ACTIVE`. MN000016 이 ACTIVE 가 아니면 ACTIVE 로.
- [ ] `role_group_menus`: role_code `PM000001` · `BM000001` 에 조회 · 등록 · 수정 · 삭제 모두 true. 묶음 메뉴 MN000016 은 조회 true(ON CONFLICT 로 되살림) — 본뜬 파일과 같게.
- [ ] 끝에 `DO $$ … $$` 검사 블록: `/store-products` 사용 메뉴가 정확히 1, 상위가 MN000016, PM · BM 권한 줄 수가 맞는지. 틀리면 `RAISE EXCEPTION`.
- [ ] `pnpm prisma migrate dev`(또는 이 저장소가 쓰는 방식 — `package.json` scripts · README 확인)로 로컬 DB 에 적용해 오류가 없는지 본다. DB 에 붙을 수 없으면 그 사실을 보고하고 SQL 만 남긴다.
- [ ] 커밋 `feat: 점포 상품 관리 메뉴 추가`

### Task 2: [api] 노출 판정 공용화 + 픽업이 쓰게 바꾸기

**Repo:** api louvre

**Files:**
- Create: `src/base-info/store-visibility.ts`, `src/base-info/store-visibility.spec.ts`, `src/base-info/store-schedule.ts`
- Modify: `src/pickup/catalog/store-catalog.service.ts`(판정 · 가격 · 스케줄 찾기 부분만 — 쿼리 모양은 그대로)

**Interfaces — Produces:**

```ts
// src/base-info/store-visibility.ts
export type HiddenReason = 'PRODUCT_INACTIVE' | 'LIST_INACTIVE' | 'NOT_TARGET_STORE' | 'UNCATEGORIZED' | 'CATEGORY_OFF_AT_STORE';
export type VisibilityInput = {
  isProductActive: boolean;
  list: { isStandard: boolean; isActive: boolean; isDeleted: boolean } | null;
  isTargetStore: boolean;          // 표준: isAllStores || 점포 매핑, 리스트: 점포-리스트 매핑 && 리스트에 담김
  isCategoryUsed: boolean;         // 리스트 단위 「카테고리 사용」, 표준은 늘 true
  liveCategoryCount: number;       // 본사(분류 · 상위 · 카테고리 리스트 활성) · 점포(분류 · 상위 사용) 모두 통과한 분류 수
  hqLiveCategoryCount: number;     // 본사 기준으로만 통과한 분류 수
  offServices: string[];           // 판매 중지 채널 코드
  serviceCount: number;            // 판정할 채널 수
};
export type Visibility = { state: 'VISIBLE' | 'PARTIAL' | 'HIDDEN'; reasons: HiddenReason[]; offServices: string[] };
export function visibilityOf(v: VisibilityInput): Visibility;
export function priceOf(candidates: (number | null | undefined)[], standard: number): number;

// src/base-info/store-schedule.ts — 오늘 노출되는 스케줄 줄: 기간 안의 PERIOD(늦게 시작한 것 우선), 없으면 DEFAULT
export async function scheduleOn<T extends Prisma.ProductListScheduleInclude>(db: Pick<Prisma.TransactionClient, 'productListSchedule'>, storeId: number, today: Date, include: T): Promise<Prisma.ProductListScheduleGetPayload<{ include: T }> | null>;
```

구현(그대로 쓴다):

```ts
export function visibilityOf(v: VisibilityInput): Visibility {
  const reasons: HiddenReason[] = [];
  if (!v.isProductActive) reasons.push('PRODUCT_INACTIVE');
  if (!v.list || !v.list.isActive || v.list.isDeleted) reasons.push('LIST_INACTIVE');
  if (!v.isTargetStore) reasons.push('NOT_TARGET_STORE');
  if (v.isCategoryUsed) {
    if (v.hqLiveCategoryCount === 0) reasons.push('UNCATEGORIZED');
    else if (v.liveCategoryCount === 0) reasons.push('CATEGORY_OFF_AT_STORE');
  }
  if (reasons.length) return { state: 'HIDDEN', reasons, offServices: v.offServices };
  if (v.offServices.length >= v.serviceCount) return { state: 'HIDDEN', reasons, offServices: v.offServices };
  return { state: v.offServices.length ? 'PARTIAL' : 'VISIBLE', reasons, offServices: v.offServices };
}

/** 가격 순위 — 비면 다음 순위, 0 은 무료(PL-33 · 34). 끝났거나 시작 전인 리스트는 부르는 쪽이 빼고 넘긴다 */
export function priceOf(candidates: (number | null | undefined)[], standard: number): number {
  return candidates.find((p) => p != null) ?? standard;
}
```

- [ ] spec 먼저(실패 확인): 모두 맞음 → VISIBLE · 상품 비활성 → HIDDEN + PRODUCT_INACTIVE · 리스트 null / 비활성 / 삭제 → LIST_INACTIVE · 대상 점포 아님 → NOT_TARGET_STORE · 본사 분류 0 → UNCATEGORIZED · 본사는 있고 점포 통과 0 → CATEGORY_OFF_AT_STORE · `isCategoryUsed: false` 면 분류 0 이어도 이유 없음 · 채널 5 중 5 끔 → HIDDEN(이유 없음, offServices 5) · 1 끔 → PARTIAL · 이유가 여럿이면 모두 담긴다 · `priceOf([null, 0], 3000)` → 0 · `priceOf([undefined, null], 3000)` → 3000 · `priceOf([4000, 3500], 3000)` → 4000.
- [ ] 구현 → `pnpm test store-visibility` 통과.
- [ ] `store-catalog.service.ts` 의 `findSchedule` 을 `scheduleOn` 으로 옮기고(같은 쿼리 · 같은 정렬), `findProducts` 의 `isVisible`(= `visibilityOf(...).state !== 'HIDDEN'` with `serviceCount: 1`, offServices 는 픽업오더가 판매 중지면 `['PICK_UP_ORDER']`) · `priceAmount`(= `priceOf`)을 두 함수로 바꾼다. 분류 수: 지금 쿼리의 `categoryProducts`(점포 미사용 거르기 포함) 길이를 `liveCategoryCount` 로, `hqLiveCategoryCount` 는 점포 조건(`storeCategorySettings`) 없이 센 수 — 쿼리를 하나 더 두지 말고 include 를 넓혀 앱에서 거른다. 동작은 그대로여야 한다.
- [ ] 기존 픽업 spec 전부 통과(`pnpm test pickup`).
- [ ] 커밋 `refactor: 점포 노출 판정을 픽업과 점포 상품 관리가 함께 쓰게 뺀다`

### Task 3: [api] 점포 적용 조회 · 저장

**Repo:** api louvre

**Files:**
- Create: `src/store-products/store-products.module.ts`, `store-products.controller.ts`, `store-products.service.ts`, `schedule-rules.ts`, `schedule-rules.spec.ts`, `store-products.controller.spec.ts`, `dto/store-product.dto.ts`, `dto/store-product.response.dto.ts`
- Modify: `src/app.module.ts`
- 본뜰 것: `src/prices/prices.controller.ts` · `prices.service.ts`(가드 · 데코레이터 · swagger · 오류 문구 · `baseInfoWrite`), `src/products/product-lists.service.ts`(`resetSchedules` · `ensureStandardLists` · `LIVE_STORE`), `src/products/standard-lists.ts`

**Interfaces — Consumes:** 「API 계약」 표의 GET / PUT `/store-products/:storeId`, `GET /store-products/stores` 는 Task 6.

`schedule-rules.ts`(그대로 쓴다 — `scheduleError` 는 첫 오류 문구 또는 null, `today` 는 KST 'YYYY-MM-DD'):

```ts
export type ScheduleInput = { productListId: number; startDate?: string; endDate?: string; generalPriceListId?: number | null; promotionPriceListId?: number | null };
export type Choice = { productListId: number; isStandard: boolean; general: number[]; promotions: { id: number; startDate: string; endDate: string }[] };

export function scheduleError(base: ScheduleInput | null, periods: ScheduleInput[], choices: Choice[], today: string): string | null {
  if (!base) return '기본 상품 리스트를 선택해 주세요.';
  for (const [i, row] of [base, ...periods].entries()) {
    const choice = choices.find((c) => c.productListId === row.productListId);
    if (!choice) return '이 점포에서 선택할 수 없는 상품 리스트입니다.';
    if (choice.isStandard && row.generalPriceListId != null) return '표준 상품 리스트에는 일반 가격 리스트를 선택할 수 없습니다.';
    if (row.generalPriceListId != null && !choice.general.includes(row.generalPriceListId)) return '그 상품 리스트의 일반 가격 리스트가 아닙니다.';
    if (i > 0 && (!row.startDate || !row.endDate)) return '기간 상품 리스트는 시작일 · 종료일을 선택해 주세요.';
    if (i > 0 && row.endDate! < row.startDate!) return '종료일은 시작일 이후로 선택해 주세요.';
    if (row.promotionPriceListId != null) {
      const promo = choice.promotions.find((p) => p.id === row.promotionPriceListId);
      if (!promo || promo.endDate < today) return '선택할 수 없는 프로모션 가격 리스트입니다.';
      if (i > 0 && (promo.endDate < row.startDate! || promo.startDate > row.endDate!)) return '기간과 겹치지 않는 프로모션은 선택할 수 없습니다.';
    }
  }
  const sorted = [...periods].sort((a, b) => a.startDate!.localeCompare(b.startDate!));
  for (let i = 1; i < sorted.length; i++)
    if (sorted[i].startDate! <= sorted[i - 1].endDate!) return '기간 상품 리스트끼리 기간이 겹칩니다.';
  return null;
}
```

- [ ] `schedule-rules.spec.ts` 먼저: 기본 없음 · 선택지 밖 리스트 · 표준에 일반 가격 · 남의 리스트 일반 가격 · 기간 날짜 빠짐 · 종료일 앞섬 · 기간 겹침(앞 종료일 = 뒤 시작일도 겹침) · 끝난 프로모션 · 기간과 안 겹치는 프로모션 · 기본 줄 프로모션은 기간 검사 없음 · 정상 → null. 실패 확인 → 구현 → 통과.
- [ ] DTO: `class-validator` 로 형식 검사(id 양의 정수, 날짜 `YYYY-MM-DD`, `periods` 최대 200개), swagger `@ApiProperty`(enum 필드는 `enum` · `enumName`). 응답 DTO 는 계약 이름 그대로.
- [ ] `GET /store-products/:storeId`: `baseInfoBpId` → 점포가 그 BP 의 것이고 `canManageStore` 인지(아니면 404 「점포를 찾을 수 없습니다.」), 본사 404. 스케줄 줄(DEFAULT 1 + PERIOD 시작일순), 선택지(표준 = `ensureStandardLists` 로 id, 매핑 = `storeProductList` 의 리스트 중 활성 · 미삭제, 가격 리스트는 미삭제 · 그 상품 리스트 것, 프로모션은 `endDate >= today`), `canEditApply` = 역할이 BM · BA · PM · PA 이고 폐점 아님, `isClosed` = `storeStatusCode === 'CLOSED'`(실제 값은 공통코드 `STORE_STATUS` 에서 확인), `updatedAt` = `storeMasterDataSetting.updatedAt` ISO 또는 null. DEFAULT 줄이 없으면(옛 데이터) 표준 상품 리스트 줄로 보이되 DB 는 쓰지 않는다.
- [ ] `PUT /store-products/:storeId`: 가맹 역할 403 「점포 적용은 BP 마스터 · BP 관리자만 바꿀 수 있습니다.」 · 폐점 409 「폐점 점포는 보기만 할 수 있습니다.」 · `scheduleError` 400 · `baseInfoWrite('products')` 안에서 `updatedAt` 비교(다르면 409 「다른 사람이 먼저 바꿨습니다. 새로 고친 뒤 다시 저장해 주세요.」) → `productListSchedule.deleteMany({ where: { storeId } })` + `createMany`(createdBy · updatedBy) + `storeMasterDataSetting.upsert({ updatedBy })` → 새 `updatedAt` 반환.
- [ ] controller spec: 데코레이터(read · update), 경로 id 파싱, 서비스 호출 인자.
- [ ] service spec(프로젝트의 Prisma mock 방식을 따른다 — 기존 `*.service.spec.ts` 확인): 가맹 403 · 폐점 409 · 버전 충돌 409 · 정상 저장 시 deleteMany + createMany 호출.
- [ ] `pnpm test store-products` · `pnpm lint` 통과.
- [ ] 커밋 `feat: 점포 적용 조회 · 저장 API`

### Task 4: [api] 상품 줄 조회 · 판매 설정 저장

**Repo:** api louvre

**Files:**
- Modify: `src/store-products/store-products.controller.ts`, `store-products.service.ts`, `dto/*`, `src/enums/api-enums.ts`(`StoreProductHiddenReason` 한글)
- Create: `src/store-products/store-product-rows.ts`, `store-product-rows.spec.ts`
- 본뜰 것: `src/pickup/catalog/store-catalog.service.ts` `findProducts` 의 include, Task 2 의 `visibilityOf` · `priceOf`

- [ ] `GET /store-products/:storeId/products?productListId=`: `productListId` 가 그 점포 스케줄 줄의 리스트가 아니면 400 「이 점포에 적용되지 않은 상품 리스트입니다.」. 그 리스트가 걸린 스케줄 줄 하나(DEFAULT 먼저, 없으면 시작일이 가장 이른 PERIOD)의 일반 · 프로모션 가격 리스트로 가격을 셈한다. 표준이면 상품 = BP 의 모든 단위 상품, 아니면 그 리스트의 상품(`productListItems`). 채널은 `GET /enums/SalesService` 값 전부(`EnumsService` 를 주입하거나 enum 원본을 직접 import — 이 저장소 방식 확인).
- [ ] 줄 만들기는 순수 함수 `buildStoreProductRow(product, ctx)` 로 `store-product-rows.ts` 에: 가격(일반 리스트 줄의 `basePriceAmount` → 표준, `priceSource`), 프로모션(그 리스트 줄이 있으면 `{ amount, status, startDate, endDate }`, 없으면 null — 0 원도 값), 분류 경로(「1단계 › 2단계」), 노출(`visibilityOf`, `serviceCount` = 채널 수), 품절 · 채널(설정 행이 없으면 품절 아님 · 판매), 옵션 줄(활성 옵션 SET · 옵션, 연결 상품별 SET 제외 — 픽업과 같다, `isOptionProductActive`). spec: 설정 행 없음 · 0 원 프로모션 · 일반 없음 → STANDARD · 옵션 상품 비활성 표시 · 채널 일부 끔 → PARTIAL.
- [ ] `PUT /store-products/:storeId/settings`: 상품이 그 BP 것인지, 옵션이 그 상품 것인지(아니면 400), 채널 코드가 SalesService 값인지(400). 폐점 409. 가맹 역할도 된다. `baseInfoWrite` 안에서 줄마다 `storeProductSetting` 을 find(storeId, productId, productOptionId — null 포함) → update / create(`isSoldOut` 이 오지 않으면 기존 값 · 기본 false), 채널은 `storeProductServiceSetting` upsert. 204.
- [ ] `api-enums.ts` 에 `StoreProductHiddenReason` 과 한글(상품 비활성 · 상품 리스트 비활성 · 대상 점포 아님 · 카테고리 미배정 · 점포 분류 미사용) — `PromotionStatus` 가 들어간 방식을 따른다. enums spec 이 목록을 검사하면 함께 고친다.
- [ ] `pnpm test` · `pnpm lint` 통과.
- [ ] 커밋 `feat: 점포 상품 줄 조회와 품절 · 판매 채널 저장 API`

### Task 5: [api] 카테고리 분류 조회 · 저장

**Repo:** api louvre

**Files:** Modify `src/store-products/*`(controller · service · dto · spec)

- [ ] `GET /store-products/:storeId/categories?productListId=`: Task 4 와 같은 리스트 검사. 표준이면 BP 의 `categoryList.isStandard`, 아니면 그 상품 리스트의 카테고리 리스트(없으면 `items: []` · `categoryListName: ''`). `StoreCategoryDto` — 노출 순서(1단계 순서 → 그 아래 2단계 순서), `productCount` 는 배정 상품 수(2단계가 있는 1단계는 null), `isHqActive` = 분류 활성, `isUsed` = 이 점포 `storeCategorySetting.isUsed`(행 없으면 true). `isCategoryUsed` = 표준이면 null, 아니면 `storeProductList.isCategoryUsed`(매핑 행이 없으면 true).
- [ ] `PUT /store-products/:storeId/categories`: 분류가 그 카테고리 리스트 것인지(400) · `isHqActive` 가 거짓인 분류를 `isUsed: true` 로(400 「본사에서 미사용으로 둔 분류입니다.」) · 표준에 `isCategoryUsed`(400) · 리스트 매핑 행이 없으면 409 · 폐점 409. 가맹 역할도 된다. `storeCategorySetting` upsert, `storeProductList.update({ isCategoryUsed })`. 204.
- [ ] service spec: 위 오류 넷 · 정상 저장.
- [ ] `pnpm test` · `pnpm lint` 통과.
- [ ] 커밋 `feat: 점포 카테고리 분류 사용 API`

### Task 6: [api] 점포 목록 · 다른 점포에 복사 · OpenAPI

**Repo:** api louvre

**Files:** Modify `src/store-products/*`, Create `src/store-products/copy-rules.ts` · `copy-rules.spec.ts`, Modify `openapi/openapi.json`(생성)

- [ ] `GET /store-products/stores`: `getManageableStores(adminAccountId, bp)` 의 점포 중 본사 제외, 이름 · 코드 · 유형 · 상태를 읽어 직영(`DIRECT`) 먼저 · 이름순.
- [ ] 복사 규칙은 순수 함수 `copySchedules(source: ScheduleRow[], targetMappedListIds: Set<number>, standardListId: number)` → `{ rows, skipped }` 로 `copy-rules.ts` 에: 표준 줄은 늘 복사, 매핑된 리스트 줄은 복사, 안 매핑된 PERIOD 는 빼고 skipped, 안 매핑된 DEFAULT 는 표준 + 가격 비움 + skipped. spec 으로 넷 다.
- [ ] `POST /store-products/:storeId/copy`: BP 역할만(403) · 원본 폐점 409 · 대상은 관리 범위 · 같은 BP · 본사 아님 · 폐점 아님 · 원본 아님(아니면 400 「복사할 수 없는 점포가 있습니다.」) · 원본 `updatedAt` 비교 409. 한 `baseInfoWrite` 안에서 대상마다: 스케줄 덮기(`copySchedules`), `includeCategory` 면 대상에 남은(매핑된) 리스트의 `isCategoryUsed` 와 그 카테고리들의 `storeCategorySetting` 을 원본 값으로 덮기(원본 행이 없으면 대상 행 지움 = 사용), `includeSales` 면 원본의 `storeProductSetting`(+ 채널) 을 대상에 덮기(대상에만 있던 행은 지워 판매 · 품절 아님으로), `storeMasterDataSetting.upsert`. 결과는 계약의 `results`.
- [ ] service spec: 가맹 403 · 대상에 폐점 400 · 기간 하나 빠짐 → PARTIAL · 모두 → ALL.
- [ ] `pnpm openapi:export` → `openapi/openapi.json` 에 `/store-products` 경로 여덟과 계약의 DTO 이름이 있는지 확인.
- [ ] `pnpm test` · `pnpm lint` 통과.
- [ ] 커밋 `feat: 점포 적용 다른 점포에 복사 API`, `chore: OpenAPI 다시 내보내기`

### Task 7: [front] 타입 · 데이터 접근 · 주소

**Repo:** front `C:\workspace\.whale-erp-worktrees\whale-erp-new-front\pyramids`

**Files:**
- Modify: `src/lib/api-types.generated.ts`(생성: `WHALE_API_DIR=../../whale-erp-api/louvre pnpm openapi:types` — 경로는 이 워크트리 기준 api louvre 를 가리키게)
- Create: `src/lib/store-products.ts`, `src/app/store-products/store-products-query.ts`, `store-products-query.test.ts`
- 본뜰 것: `src/lib/prices.ts`, `src/app/prices/prices-query.ts(.test)`

**Interfaces — Produces:**

```ts
// src/lib/store-products.ts — 생성 타입 별칭 + 함수 여덟
export type StoreProductStore = Schemas["StoreProductStoreDto"];
export type StoreApply = Schemas["StoreApplyResponseDto"];
export type ScheduleRow = Schemas["ScheduleRowDto"];
export type ApplyChoice = Schemas["ApplyChoiceDto"];
export type StoreProductRows = Schemas["StoreProductRowsResponseDto"];
export type StoreProductRow = Schemas["StoreProductRowDto"];
export type StoreCategories = Schemas["StoreCategoriesResponseDto"];
export type SaveStoreApplyInput = Schemas["SaveStoreApplyDto"];
export type SaveStoreProductSettingsInput = Schemas["SaveStoreProductSettingsDto"];
export type SaveStoreCategoriesInput = Schemas["SaveStoreCategoriesDto"];
export type CopyStoreApplyInput = Schemas["CopyStoreApplyDto"];
export type CopyStoreApplyResult = Schemas["CopyStoreApplyResponseDto"];
export function getStoreProductStores(): Promise<{ items: StoreProductStore[] }>;
export function getStoreApply(storeId: number): Promise<StoreApply>;
export function saveStoreApply(storeId: number, input: SaveStoreApplyInput): Promise<{ updatedAt: string }>;
export function getStoreProductRows(storeId: number, productListId: number): Promise<StoreProductRows>;
export function saveStoreProductSettings(storeId: number, input: SaveStoreProductSettingsInput): Promise<void>;
export function getStoreCategories(storeId: number, productListId: number): Promise<StoreCategories>;
export function saveStoreCategories(storeId: number, input: SaveStoreCategoriesInput): Promise<void>;
export function copyStoreApply(storeId: number, input: CopyStoreApplyInput): Promise<CopyStoreApplyResult>;

// src/app/store-products/store-products-query.ts
export type StoreProductsTab = "products" | "categories";
export type StoreProductsQuery = { store: number | null; tab: StoreProductsTab; list: number | null };
export function parseStoreProductsQuery(raw: RawSearch): StoreProductsQuery;   // RawSearch 는 @/lib/base-info-list
export function storeProductsHref(q: StoreProductsQuery): string;              // "/store-products?store=12&tab=categories&list=34", 기본값(tab=products, null)은 뺀다
```

- [ ] query 테스트 먼저: `?store=12&tab=categories&list=34` 파싱 · `store=abc` → null · `store=0` → null · 모르는 tab → products · 배열 값은 첫 값 · href 가 기본값을 뺀다 · 파싱 ↔ 만들기 왕복. 실패 확인 → 구현 → `pnpm test` 통과.
- [ ] 생성 타입을 다시 만들고 `src/lib/store-products.ts` 를 `prices.ts` 모양으로(`request` · `send` · `authHeaders`, 주석으로 각 경로).
- [ ] `pnpm lint` · `pnpm test` 통과, `pnpm exec tsc --noEmit` 오류 없음.
- [ ] 커밋 `feat: 점포 상품 관리 데이터 접근과 주소`

### Task 8: [front] 화면 틀 · 점포 선택

**Repo:** front pyramids

**Files:**
- Create: `src/app/store-products/page.tsx`, `layout.tsx`, `error.tsx`, `actions.ts`, `store-products-view.tsx`, `store-pick.tsx`
- 본뜰 것: `src/app/prices/page.tsx` · `lists-page.tsx` · `layout.tsx` · `error.tsx` · `actions.ts`, `src/components/base-info/*`, 데모 `storePick` · `render` 의 `top` · `frBand`

- [ ] `page.tsx`(서버): `parseStoreProductsQuery` → `getStoreProductStores()`. 점포가 없으면 빈 상태(가운데 두 줄: 먹색 500 「담당 점포가 없습니다.」 — BP 마스터 · 플랫폼이면 「등록된 점포가 없습니다.」, 회색 「점포 정보 관리에서 점포를 등록해 주세요.」). `store` 가 없거나 목록에 없으면 첫 점포로 `redirect(await bpHref(storeProductsHref(...)))`. `getStoreApply(store)`. 권한 없음은 `deniedMessageOf` → `PageBar` + `NoticeBand`(prices 와 같다). catch 첫 줄 `unstable_rethrow`.
- [ ] `layout.tsx` metadata 「점포 상품 관리 · Whale ERP」.
- [ ] `actions.ts`: 다섯 서버 액션 — `saveStoreApplyAction(storeId, input)`, `saveStoreProductSettingsAction(storeId, input)`, `saveStoreCategoriesAction(storeId, input)`, `copyStoreApplyAction(storeId, input)`, 그리고 탭이 리스트를 바꿀 때 쓸 `loadStoreProductRowsAction(storeId, listId)` · `loadStoreCategoriesAction(storeId, listId)`. id 검사(`isValidId`), 실패는 `baseInfoFailure(error, "<동작>", { feature: "점포 상품" })`, 적용 저장 · 복사 성공 시 `revalidatePath("/store-products", "layout")`(실패해도 성공 반환 — prices 의 refresh 와 같다).
- [ ] `store-products-view.tsx`(클라이언트): PageBar 「점포 상품 관리」, 본문(`ui.detailBody` 에 해당하는 공통 틀 — prices 화면이 쓰는 틀 확인)에 점포 줄(라벨 「점포」 14px 500 회색 · `StorePick` · `StoreTypeTag`), 가맹 역할이면(`!apply.canEditApply && !apply.isClosed`) info 띠 「맡은 가맹 점포만 볼 수 있습니다. 판매 상태 · 품절 · 분류 사용만 바꿀 수 있습니다.」, 폐점이면 info 띠 「폐점 점포는 보기만 할 수 있습니다.」. 그 아래 자리: 점포 적용 칸(Task 10) · 탭 [상품 | 카테고리 분류](Task 9 · 12) — 이 작업에서는 자리만 두고 탭은 주소 `tab` 을 따르는 공통 탭 컴포넌트로.
- [ ] `store-pick.tsx`: 데모 `storePick` 과 같은 모양 — 320px 트리거(이름 600 · 코드 13px 회색 · 화살표), 열면 찾기 칸(포커스) + 직영점포 · 가맹점포 묶음(머리 12px 500 회색 「직영점포 · N」), 이름 · 코드로 거름(공백 무시), 결과 없음 「찾는 점포가 없습니다.」, 폐점은 이름 옆 `Tag` 「폐점」, 선택하면 `router.push(storeProductsHref({ store, tab, list: null }))`, Esc 닫고 트리거로, Enter 첫 결과, 바깥 클릭 닫힘. 그림자는 팝업 값 하나만. 화면에 저장 안 한 점포 적용이 있으면(Task 10 이 `dirty` 를 넘김 — 이 작업에서는 prop `confirmLeave?: () => boolean` 만 받는다) 이동 전에 묻는다.
- [ ] `pnpm lint` · `pnpm test` · `pnpm build` 통과. api(louvre `pnpm start:dev`)와 front(`pnpm dev`)를 띄울 수 있으면 점포를 바꿔 주소가 따라가는지 보고, 못 띄우면 보고에 적는다.
- [ ] 커밋 `feat: 점포 상품 관리 화면 틀과 점포 선택`

### Task 9: [front] 상품 탭

**Repo:** front pyramids

**Files:**
- Create: `src/app/store-products/products-tab.tsx`, `product-rows.tsx`, `channel-chips.tsx`, `bulk-bar.tsx`, `product-rows-model.ts`, `product-rows-model.test.ts`, `apply-labels.ts`, `apply-labels.test.ts`
- 근거: 데모 `productsPanel` · `client()` 의 「상품」 절, `visOf` · `promoCellHtml` · `listLabelOf` · `appliedKeys` · `periodState`

**Interfaces — Produces:**

```ts
// apply-labels.ts — 상품 · 카테고리 탭 선택칸 글자(데모 listLabelOf · appliedKeys · periodState 를 ScheduleRow 로)
export function periodState(row: { startDate: string | null; endDate: string | null }, today: string): "종료" | "진행 중" | "예정" | "-";
export function appliedLists(apply: { base: ScheduleRow; periods: ScheduleRow[] }): { productListId: number; label: string }[]; // 기본 먼저, 다음 기간 시작일순, 같은 리스트는 한 번 — 「여름 메뉴 — 기본」, 「기본 메뉴 — 기간 12.20 ~ 12.31 · 예정」
// product-rows-model.ts
export type RowFilter = "all" | "show" | "hide" | "sold";
export function filterRows(rows: StoreProductRow[], filter: RowFilter, keyword: string): StoreProductRow[]; // show = VISIBLE, hide = PARTIAL|HIDDEN, sold = isSoldOut, keyword 는 이름 · 코드(대소문자 무시)
export function countRows(rows: StoreProductRow[]): { all: number; show: number; hide: number; sold: number };
export function emptyText(filter: RowFilter): string; // hide → "안 보이는 상품이 없습니다.", sold → "품절인 상품이 없습니다.", 그 밖 → "조건에 맞는 상품이 없습니다."
export function reasonLink(reason: StoreProductHiddenReason, productId: number): { label: string; href: string }; // PRODUCT_INACTIVE → 「상품 상세 ›」 /products/{id}, LIST_INACTIVE · NOT_TARGET_STORE → 「상품 리스트 ›」 /products/lists, UNCATEGORIZED · CATEGORY_OFF_AT_STORE → 「카테고리 ›」 /categories
```

- [ ] 테스트 먼저(두 model 파일): `periodState` 셋 + 날짜 없음, `appliedLists` 순서 · 중복 제거 · 글자, `filterRows` 넷 + 찾기, `countRows`, `emptyText`, `reasonLink` 다섯. `today` 는 인자로 받는다(테스트에서 '2026-11-30').
- [ ] 탭 머리: 「상품」 + 건수(13px 500 회색). 선택칸 줄: 라벨 「상품 리스트」 + 360px Select(`appliedLists`), 오른쪽 13px 회색 「품절 · 판매 상태는 점포 상품마다 하나입니다 — 같은 상품이 다른 상품 리스트에도 있으면 함께 바뀝니다.」. 선택하면 주소 `list` 를 바꾸고 `loadStoreProductRowsAction` 으로 줄을 받는다(`useAction({ overlay: false })`).
- [ ] 도구 줄: `SearchField` 260px(「상품명 · 상품 코드」), 노출 거르기 묶음 [전체 N | 노출 N | 안 보임 N(빨강) | 품절 N](눌린 칸 `erp-subtle` · 600), 오른쪽 「총 N 건」.
- [ ] 일괄 처리 줄(체크하면 보임): 「N개 선택」 · [품절] [품절 해제] · 채널 Select(모든 채널 + 채널들) · [판매 켜기] [판매 끄기] · 오른쪽 「선택 풀기」 링크. `RowButton`.
- [ ] 표(`DataTable` 이 맞으면 그것, 줄 아래 옵션 줄 때문에 맞지 않으면 데모처럼 같은 선 · 바탕으로 직접 — 이유를 주석으로): 열 선택 52 · 상품(이름 링크 `/products/{id}` + 품절 배지, 아래 12px 「코드 · 분류 경로」) · 노출 240(배지: VISIBLE `on` 「노출」, PARTIAL `Tag` 「일부 안 보임」, HIDDEN `closed` 「안 보임」 + 아래 13px 이유 — 이유 한글은 `getEnum("StoreProductHiddenReason")`, 링크는 `reasonLink`, PARTIAL · 채널 모두 끔은 「판매 중지(KIOSK · QR오더)」) · 적용 가격 130(오른쪽, 「3,300원」 + 12px 「일반 가격」 · 「표준가격」) · 프로모션 가격 130(오른쪽, 금액 · 0 은 「무료」 + 12px 「상태 · 12.15 ~ 12.31」, 없으면 「-」) · 품절 80(`Toggle`) · 판매 채널 340(칩) · 옵션 110(`RowButton` 「옵션 N ⌄」 펼치기). 안 보이는 줄은 첫 칸 왼쪽 3px `erp-off` 안쪽 선. 옵션 줄은 `erp-thead-bg` 바탕 「└ SET 이름 › 옵션 이름」 + 옵션 상품 비활성이면 `Tag` 「옵션 상품 비활성」, 노출 칸에 「기본 N개 · 최대 M개」(수량 옵션만), 품절 · 칩. 표 상자 최대 600px 안에서 세로 스크롤 · 머리 고정. 채널 이름은 `getEnum("SalesService")` label.
- [ ] 칩(`channel-chips.tsx`): 26px · 13px, 켜짐 흰 바탕 · 브랜드 테두리 · 500, 꺼짐 `erp-thead-bg` · 줄 긋기 · 회색, `aria-pressed`, `aria-label` 「{이름} {채널} 판매」.
- [ ] 저장: 칩 · 품절 · 일괄 처리 모두 `saveStoreProductSettingsAction` 한 번 → 성공하면 토스트(데모 문구 「{이름} · KIOSK 판매를 껐습니다.」 「{이름} 품절로 바꿨습니다.」 「N개 상품을 품절로 바꿨습니다.」 등) + 줄 다시 받기, 실패하면 값을 되돌리고 오류 토스트. 가맹 역할도 된다, 폐점이면 모두 막힘.
- [ ] 보이는 상품 없음(줄 0): 220px 상자 가운데 「이 점포에 보이는 상품이 없습니다.」 + 회색 이유 — 표준이면 「대상 점포가 전체이거나 이 점포를 선택한 단위 상품이 없습니다.」, 아니면 「상품 리스트에 담긴 상품이 없습니다.」.
- [ ] `pnpm lint` · `pnpm test` · `pnpm build` 통과.
- [ ] 커밋 `feat: 점포 상품 탭 — 노출 · 품절 · 판매 채널`

### Task 10: [front] 점포 적용 — 달력 보기 · 편집 칸 · 저장

**Repo:** front pyramids

**Files:**
- Create: `src/app/store-products/apply-model.ts`, `apply-model.test.ts`, `apply-section.tsx`, `apply-calendar.tsx`, `apply-editor.tsx`
- 근거: 데모 `applySection` · `client()` 의 「점포 적용」 절 · `periodErrors`, 달력 `docs/demo/src/store-cal.mjs`(`spCal`, `SPCAL_CSS`) — 이 작업은 끌어 놓기 · 미니맵 · 연도별 표 · 왼쪽 선택 상자를 **빼고** 만든다(Task 11)

**Interfaces — Produces:**

```ts
// apply-model.ts
export type DraftRow = { productListId: number | null; startDate: string | null; endDate: string | null; generalPriceListId: number | null; promotionPriceListId: number | null };
export type Draft = { base: DraftRow; periods: DraftRow[] };
export function draftOf(apply: { base: ScheduleRow; periods: ScheduleRow[] }): Draft;
export function draftKey(d: Draft): string;                    // 비교용(데모 key) — 저장 표시 「저장하지 않은 변경이 있습니다.」
export function periodErrors(periods: DraftRow[], names: Map<number, string>): { bad: Record<number, "overlap" | "rev">; messages: string[] }; // 데모 periodErrors 와 같은 규칙 · 문구: 「{이름}(12.20 ~ 12.31): 종료일은 시작일 이후로 선택해 주세요.」 「…: 다른 기간 상품 리스트와 기간이 겹칩니다.」, 리스트 없으면 「상품 리스트 선택 전」
export function toSaveInput(d: Draft, updatedAt: string | null): SaveStoreApplyInput; // 리스트 · 날짜를 다 선택하지 않은 기간 줄은 뺀다
export function addDays(date: string, n: number): string;      // 'YYYY-MM-DD' (UTC 로 셈, toISOString 금지 — 날짜 문자열끼리)
export function promotionChoices(choice: ApplyChoice, row: DraftRow, isBase: boolean): ApplyChoice["promotionPriceLists"]; // 기본은 모두, 기간은 겹치는 것만
```

- [ ] 테스트 먼저: 데모 값 그대로 — `ERROR_DRAFT`(기본 메뉴 12-20 ~ 12-31 · 12-28 ~ 01-05 겹침, 여름 메뉴 02-10 ~ 02-01 앞섬) → 두 겹침 메시지 + 앞섬 메시지, 앞섬 줄은 겹침을 따지지 않음 · 경계 같은 날 겹침 · `draftKey` 같음/다름 · `toSaveInput` 이 덜 선택한 줄 뺌 · `addDays('2026-12-28', 7)` → '2027-01-04' · `promotionChoices`.
- [ ] `apply-section.tsx`: `ui.sectionHead` 「점포 적용」(가맹 · 폐점이면 옆 `Tag` 「본사가 정합니다」), 테두리 상자 안에 달력 · 안내 문단(BP 역할만, 데모 문구 그대로) · 오류 띠(`NoticeBand risk` — 기본이 비면 「기본 상품 리스트를 선택하지 않으면 …」, 그리고 `periodErrors` 메시지) · 버튼 줄([다른 점포에 복사](Task 13 이 연다 — 이 작업에서는 버튼만, soft) · [연도별 표로 보기](Task 11 — 버튼만, outline) · 오른쪽 「저장하지 않은 변경이 있습니다.」 · [되돌리기](off) · [저장]). 가맹 · 폐점은 버튼 줄에 [연도별 표로 보기]만.
- [ ] `apply-calendar.tsx`: 가로 날짜 달력 — 4주(28일) 보기, ‹ › 4주씩, 날짜 머리(월 · 일 · 요일, 오늘 표시), 「기본」 줄(기본 막대 하나 — 「여름 메뉴 · 일반 역세권가 · 프로모션 …」), 「기간」 줄(기간 막대들을 날짜 칸에 맞춰 그림, 보이는 범위 밖은 잘림, 상태별 모양 — `SPCAL_CSS` 를 토큰으로 옮김, 오류 줄은 빨간 테두리). 막대를 누르면(키보드 Enter/Space) 편집 칸이 그 줄을 연다. [기간 추가] 버튼(오늘부터 7일, 리스트 없음)으로 새 줄. 시작 화면은 오늘이 들어간 4주.
- [ ] `apply-editor.tsx`: 선택한 줄의 칸 — 상품 리스트 Select(선택지 `choices` — 표준 맨 위), 기간 줄이면 시작일 · 종료일 `DateField`, 일반 가격 Select(표준이면 막힌 칸 「표준가격」, 아니면 「선택 안 함(표준가격)」 + 그 리스트의 일반), 프로모션 Select(「선택 안 함」 + `promotionChoices`, 이름 — 상태, 선택하면 칸 아래 기간 「2026.12.01 ~ 2026.12.31」), 기간 줄이면 [기간 삭제]. 리스트를 바꾸면 가격 둘은 비운다.
- [ ] 저장: 오류가 있으면 토스트 「기간을 확인해 주세요.」로 막음(D2). `saveStoreApplyAction(storeId, toSaveInput(draft, updatedAt))` → 성공 토스트 「점포 적용을 저장했습니다.」 · 새 `updatedAt` · 상품 · 카테고리 탭 선택칸이 새 적용으로 다시 채워짐(서버 화면 다시 받기). 409 면 오류 띠 + 「새로 고침」. [되돌리기]는 저장된 것으로, 토스트 「저장한 상태로 되돌렸습니다.」. 저장 안 한 변경이 있으면 점포 선택 · 창 닫기 전에 묻는다(Task 8 의 `confirmLeave`, `beforeunload`).
- [ ] 상품 탭 「프로모션 가격」 열은 저장된 적용을 따른다(서버 값) — 초안을 바로 따르는 데모 동작은 하지 않는다(보고에 적는다).
- [ ] `pnpm lint` · `pnpm test` · `pnpm build` 통과.
- [ ] 커밋 두 개: `feat: 점포 적용 달력 보기`, `feat: 점포 적용 편집 칸과 저장`

### Task 11: [front] 점포 적용 — 끌어 놓기 · 미니맵 · 연도별 표

**Repo:** front pyramids

**Files:**
- Create: `src/app/store-products/apply-picker.tsx`, `apply-minimap.tsx`, `year-table-dialog.tsx`, `apply-drag.ts`, `apply-drag.test.ts`
- Modify: `apply-calendar.tsx`, `apply-section.tsx`, `apply-model.ts(.test)`
- 근거: `docs/demo/src/store-cal.mjs` 전체, 데모 화면 `docs/demo/master/store-products.html`(브라우저로 열어 동작을 본다)

**Interfaces — Produces:**

```ts
// apply-drag.ts — 끌기 계산(순수)
export function dayIndexAt(x: number, left: number, dayWidth: number): number;
export function moveRange(row: { startDate: string; endDate: string }, deltaDays: number): { startDate: string; endDate: string };
export function resizeRange(row: { startDate: string; endDate: string }, edge: "start" | "end", deltaDays: number): { startDate: string; endDate: string }; // 하루 밑으로 줄지 않는다
// apply-model.ts 에 더함
export type YearRow = { kind: "기본" | "기간"; from: string; to: string; days: number; productListName: string; general: string; promotion: string; state: string; original?: { from: string; to: string } };
export function yearRows(d: Draft, year: number, names: …, today: string): YearRow[]; // 그 해 1/1 ~ 12/31 을 빈틈없이 기간 · 기본 줄로, 해를 넘는 기간은 그 해 안만 + original, 겹친 날은 두 기간 줄에 모두
```

- [ ] 테스트 먼저: `dayIndexAt` · `moveRange`(해 넘김) · `resizeRange`(하루 하한) · `yearRows`(기간 없음 → 기본 한 줄 365일, 기간 하나 → 기본 · 기간 · 기본 세 줄, 해 넘는 기간, 겹친 기간).
- [ ] 왼쪽 선택 상자(`apply-picker.tsx`, BP 역할만, 화면에 붙어 있게 sticky): 상품 리스트(표준 맨 위)를 누르면 펼쳐져 일반 가격 · 프로모션 선택, 조합 카드(상품 리스트 · 일반 · 프로모션)를 끌어 달력 기간 줄의 날짜에 놓으면 그 날부터 7일 기간, 기본 줄에 놓으면 기본 바꾸기. 끌기는 Pointer Events(HTML5 drag 금지 — 터치), 키보드 대안: 카드에서 Enter → 「기본으로」 · 「오늘부터 기간으로」 메뉴.
- [ ] 막대 끌기: 가운데 끌면 옮기기, 양끝(8px 손잡이) 끌면 늘이기 · 줄이기, 끌고 놓으면 초안이 바뀌고 편집 칸이 그 줄. 키보드: 막대에 포커스 후 ← → 하루 옮기기, Shift+← → 종료일. `prefers-reduced-motion` 에서 전환 끔.
- [ ] ‹ › 가 끝에 닿으면 한 달씩 붙인다(데모), 미니맵(`apply-minimap.tsx`): 달력 위 「전체」 띠 — 늘 12달(달 칸 폭 고정), 그 안의 기간을 작은 막대로, 띠를 누르거나 보이는 구간 상자를 끌면 그 자리로, 아래 달력이 띠 밖으로 가면 띠가 따라감, 띠 밖 기간 수 「‹ N」 · 「N ›」 누르면 가장 가까운 기간으로.
- [ ] [연도별 표로 보기] 창(`year-table-dialog.tsx`, 가맹도 연다): 해 선택 + 표(순번 · 구분 · 기간 · 일수 · 상품 리스트 · 일반 가격 · 프로모션 · 상태), 해를 넘는 기간은 아래 작게 원래 기간, 저장 전 변경이 있으면 위 안내 「저장하지 않은 변경이 반영된 표입니다.」, 줄을 누르면 창 닫고 달력 그 자리로. 공통 팝업(`WideDialog` 류) 모양.
- [ ] `pnpm lint` · `pnpm test` · `pnpm build` 통과.
- [ ] 커밋 두 개: `feat: 점포 적용 달력 끌어 놓기`, `feat: 점포 적용 미니맵과 연도별 표`

### Task 12: [front] 카테고리 분류 탭

**Repo:** front pyramids

**Files:** Create `src/app/store-products/categories-tab.tsx`. 근거: 데모 `catsPanel` · `client()` 「카테고리 분류」 절

- [ ] 선택칸 줄: 「상품 리스트」 + 360px Select(`appliedLists`, 상품 탭과 같은 글자). 선택하면 주소 `list` 와 `loadStoreCategoriesAction`.
- [ ] 머리 줄: 「카테고리 리스트」 회색 500 + 이름 600, 표준이 아니면 오른쪽 `Toggle` 「카테고리 사용」. 꺼져 있으면 info 띠 「카테고리 사용을 껐습니다. 이 상품 리스트의 상품은 분류 없이 보입니다.」 + 표 흐림(40%).
- [ ] 표(`DataTable`): 분류 · 배정 상품 160 · 이 점포에서 사용 160. 1단계 줄 600, 2단계 줄 앞 「└」 들여쓰기, 배정 상품 「N개」(1단계 하위 있음은 「-」), 사용 `Toggle`. 본사 미사용 분류는 `Tag` 「본사 미사용」 + 막힌 스위치 + 툴팁 「본사에서 미사용으로 둔 분류입니다.」. 상위가 미사용이면 하위 줄에 `erp-thead-bg` 바탕(하위 값은 그대로).
- [ ] 바꾸면 바로 저장(`saveStoreCategoriesAction`) → 토스트 「분류 사용을 바꿨습니다.」 · 「카테고리 사용을 바꿨습니다.」, 실패면 되돌림. 가맹도 된다, 폐점은 막힘. 카테고리가 없으면 220px 상자 「이 점포에 적용된 카테고리가 없습니다.」.
- [ ] `pnpm lint` · `pnpm test` · `pnpm build` 통과.
- [ ] 커밋 `feat: 점포 카테고리 분류 사용 탭`

### Task 13: [front] 다른 점포에 복사 · okf

**Repo:** front pyramids

**Files:**
- Create: `src/app/store-products/copy-dialog.tsx`, `copy-result-band.tsx`, `copy-model.ts`, `copy-model.test.ts`
- Modify: `apply-section.tsx`, `okf/master.md`, `okf/log.md`
- 근거: 데모 `copyDialog` · `copied` 띠, 재사용 `src/components/site/store-picker.tsx`(BP 관리자 등록의 대상 점포 선택)

**Interfaces — Produces:**

```ts
// copy-model.ts
export function copyBandText(results: CopyStoreApplyResult["results"]): { title: string; lines: string[] }; // 「2개 점포에 복사했습니다. 1개 점포는 일부만 적용되었습니다.」 / 줄 「모리커피 연남점 — 모두 적용」 「모리커피 청담점 — 일부 적용: 기간 상품 리스트 「기본 메뉴」는 청담점에 매핑되지 않아 적용하지 못했습니다.」(기본이면 「기본 상품 리스트 「…」는 … 매핑되지 않아 표준 상품 리스트로 적용했습니다.」)
```

- [ ] 테스트 먼저: 모두 ALL(제목만 「N개 점포에 복사했습니다.」) · 일부 PARTIAL · 기본 · 기간 문구.
- [ ] 확인창 640px: 「기준 점포 **{이름}**의 저장된 설정」 + kv(기본 · 기간 줄: 「리스트 · 일반 … · 프로모션 …」) · 「복사할 항목」 체크(점포 적용 — 늘 체크 · 막힘, 카테고리 분류 사용 여부 — 처음 체크, 상품 판매 상태 · 품절 — 처음 해제) · 「대상 점포 *」 `store-picker`(후보: 기준 · 본사 · 폐점 제외 — `getStoreProductStores` 결과에서 거름) · `WarnBand` 두 줄(데모 문구) · [취소](off) [복사]. 대상이 없으면 [복사] 막힘(막힌 버튼 말풍선 「복사할 점포를 선택해 주세요.」), 저장 안 한 점포 적용이 있으면 [다른 점포에 복사] 버튼 자체를 막고 말풍선 「저장하지 않은 변경이 있습니다. 저장한 뒤 복사해 주세요.」.
- [ ] 복사 → `copyStoreApplyAction` → 모두 ALL 이면 토스트, PARTIAL 이 있으면 화면 위 `NoticeBand info` 띠(`copyBandText`, 닫기 ×, 다음 저장 · 복사까지 남음). 409 · 400 은 확인창 안 오류 띠.
- [ ] `okf/master.md`: frontmatter `sources` 에 `{ id: store-products-screen, resource: ../src/app/store-products, title: 점포 상품 관리 화면 코드 }`, 본문 「화면 코드는 … 다섯이 있고」 줄을 여섯(점포 상품 관리 포함)으로, 「노출 · 점포 운영」 절 끝에 2026-12-18 결정(D2 기간 겹침은 막음 · D3 카테고리 사용 스위치 · D4 폐점 보기만 · 메뉴 권한 PM · BM)을 한 줄씩, `generated.at` 갱신. `okf/log.md` 에 한 줄(기존 줄 모양 따름).
- [ ] `pnpm lint` · `pnpm test`(`src/lib/expiry-guard.test.ts` 포함) · `pnpm build` 통과.
- [ ] 커밋 `feat: 점포 적용 다른 점포에 복사`, `docs: okf 점포 상품 관리 화면 반영`
