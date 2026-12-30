# WHALE ERP 1팀 1차 논리 ERD

1팀 1차 범위의 데이터를 엔티티와 관계로 정리한 **논리 모델**이다. 이 카탈로그가 원본이고, 물리 ERD 는 여기서 만든다.

## 물리 ERD

`python3 _build.py` 한 번으로 영역별 ERD 페이지(`index.html` 등 5장)를 만들고, DDL `schema.sql`(PostgreSQL 15+)과 테이블 정의서는 3팀처럼 whale-erp-api 의 `docs/raw/2026-10-12-1팀-schema.sql` · `2026-10-12-1팀-물리-ERD.md` 에 쓴다(api 는 front 옆에 두고, 다른 곳이면 `WHALE_API_DIR`). 페이지마다 위쪽 보기 버튼으로 **논리 · 물리 · 논리+물리**(논리 속성명 옆에 물리 컬럼명·타입)를 고르고, 물리·논리+물리 보기에서는 그림 아래에 테이블 정의가 나온다. 물리 모델은 `_build_physical.py` 가 아래 카탈로그 표를 읽어 만든다. 같은 실행에서 물리 보기만 뽑은 사본을 `physical/`(영역별 5장, 그림 + 테이블 정의)에 따로 쓴다.

- 기본키는 네이밍 규칙(2026-10-02)대로 논리 이름 그대로 `{참조 단수}_id integer GENERATED ALWAYS AS IDENTITY` 다. 공통코드는 코드 PK, 매핑·1:1 테이블은 FK 를 묶은 PK 다.
- 타입은 whale-erp-api 마이그레이션 형식을 따른다 — `timestamptz(6)`, 참·거짓은 NOT NULL boolean, 글자 수·형식 제한은 컬럼 타입이 아니라 CHECK 제약이다.
- 논리 타입 `enum` 은 PostgreSQL enum 이다. 값 이름(`use_status` 의 `ACTIVE`·`INACTIVE` 등)은 물리 ERD 의 제안이다.
- 외래키는 모두 `ON DELETE RESTRICT` 다(삭제는 논리 삭제). 공통코드 값 컬럼(`*_code`)에는 FK 를 걸지 않는다.
- NULL 여부·고유 제약·CHECK·인덱스는 `_build_physical.py` 의 `REQUIRED`·`UNIQUES`·`CHECKS`·`INDEXES` 에 모여 있다. `ACCOUNT_STATUS` 의 탈퇴 코드 값이 정해지지 않아 부분 고유 조건에 `'WITHDRAWN'` 을 임시로 썼다.

## 보는 법

- `#` 은 식별자, `->` 는 다른 엔티티 참조다. 선 끝의 `1`·`N`·`0..1` 은 관계 수다.
- 태그: `중심` 은 그 영역의 핵심 엔티티, `이력` 은 지우지 않는 변경 기록, `3팀 참조` 는 3팀 소유라 참조만 한다.
- 속성 이름은 업무 용어집 표기를 따른다. 제안 컬럼명은 카탈로그에만 있다.
- 논리 타입 `code` 는 공통코드 값을 담는 컬럼이다. 실제 타입은 text 이고 비고에 공통코드 그룹 코드를 적는다. 컬럼명은 그룹 코드를 소문자로 쓰고 `_code` 를 붙인다(예: `ACCOUNT_STATUS` → `account_status_code`). 상세 코드가 (그룹 코드, 상세코드, BP 코드) 복합키라 FK 는 걸지 않는다. 공통코드 테이블 자신의 `group_code`·`item_code` 는 코드를 정의하는 컬럼이라 text 다.

## 근거

- `docs/mockup/auth/` 6개 HTML (login, signup, signup-done, find, force-password, overview)
- `docs/mockup/mypage/` 4개 HTML (profile, password, withdraw, overview)
- `docs/mockup/stores/` 5개 HTML (index, detail, new, edit, overview)
- `docs/mockup/bp/` 5개 HTML (index, detail, new, edit, overview)
- `docs/mockup/config/` 11개 HTML (admins, admins-detail, admins-new, admins-edit, roles, codes, holidays, holidays-detail, holidays-new, holidays-edit, overview)
- `docs/mockup/system/` 9개 HTML (admins, admins-detail, admins-new, admins-edit, roles, menus, codes, holidays, overview)
- `docs/mockup/stores/` 시설물·장비 8개 HTML (facilities, facilities-detail, facilities-new, facilities-edit, repairs, repairs-detail, repairs-new, repairs-edit) · claude.ai 문서 「시설물·장비 관리 정책서」(2026-11-11)
- `docs/mockup/master/` 기초정보관리 HTML(products · categories · prices · option-products · store-products) · 데모 `docs/demo/master/` · 정책서 `docs/raw/2026-11-26-기초정보-정책서.md` · `okf/master.md` (2026-12-01, 2차 · 논리 모델만. 2026-12-11 사용자 결정 반영 - 상품 방식을 없애고 표준 상품 리스트로 합침 · 옵션 기본 수량 확정)
- `docs/mockup/system/terms.html` 이용약관 관리(1팀 새 화면 제안) 머리 주석 「정한 것」 Q1~Q6 — 약관 개정 간주 동의 · 재동의 여부 (2026-12-01, 같은 날 불리한 개정 안내 메일은 뺐다)
- Manyfast 기능·명세 참조 코드: R-LYZWGG, R-QTPRUQ, R-DJGLEO, R-NMDCYH, R-KJGJXP

## 3팀과 맞닿는 곳

- **계정(`accounts`)과 직원 레코드(`staff_members`)** 는 3팀 소유다. 1팀 엔티티는 식별자로 참조만 한다.
- **관리자 계정(`admin_accounts`)** 은 1팀 소유다. BP 조직 정보(상호명·사업자정보 등)는 `bp_codes` 테이블에서 관리한다. 3팀 ERD 에서는 "1팀 참조"로 두고 있다.
- **근무지 좌표와 위치 적용 여부** 는 3팀 출퇴근 판정에 쓰인다. 점포 테이블에 위도·경도와 위치 적용 여부(`is_location_applied`, 기본 true)를 두고, 근무지 반경은 점포에서 관리하지 않는다 (2026-10-01).
- **알림(`notifications`)과 알림 수신** 은 3팀 소유다. 관리자 계정을 수신자로 참조한다.

## 확정 (2026-09-29)

- 관리자 비밀번호 초기화는 새 초기 비밀번호 메일이다 (CONFIG-3).
- 상세 코드에도 관리 주체를 저장한다 (CONFIG-7).
- 메뉴는 삭제하지 않고 사용중지하며 메뉴 변경 이력은 두지 않는다 (SYSTEM-7).
- 서비스·그룹·상세 코드는 등록 뒤 바꿀 수 없다 (SYSTEM-10).
- 플랫폼제공 공통코드 그룹은 'BP 적용 여부'를 적용으로 바꾸는 순간 사용 중인 모든 BP에 그룹과 상세 코드를 BP별 행으로 복사한다. 적용에서 미적용으로는 되돌릴 수 없다.
- 이력으로 저장하지 않는 것: 엑셀 내려받기, 메뉴 권한(CRUD) 변경, 공식 휴일 변경, 공통코드 변경. 보안 감사는 로그인 이력·메일 발송 이력·관리자 변경 이력으로 대신한다.
- 시스템이 처리한 변경의 변경자는 원인 제공자다(BP 탈퇴 → 탈퇴한 BP 마스터, 연쇄 미사용 → 미사용 처리한 사람). 배치 처리는 비운다.
- 임시·초기·초기화 비밀번호는 모두 1시간 뒤 만료한다. 만료된 초기 비밀번호는 비밀번호 찾기로 다시 받는다.
- 이력 보존: 업무 변경 이력(관리자·BP·점포·휴일)은 5년, 로그인 이력·메일 발송 이력은 1년이다. 점포 이력 1년 규칙은 폐기한다. 탈퇴 BP 는 탈퇴 BP 데이터 보존 정책(PL-ZHHPAV)이 우선한다.
- BP 탈퇴는 BP 마스터 본인만 한다 — 플랫폼 사용자는 미사용까지만 바꾼다. 탈퇴하면 하위 계정(BP 관리자·가맹 마스터·가맹 관리자)도 즉시 탈퇴 처리하고 개인정보를 지우며 아이디만 보존한다.
- 플랫폼 사용자의 점포 등록은 점포 목록에서 하고, 소속 BP 는 화면 상단에서 고른 BP 다.
- 비밀번호 초기화 메일은 플랫폼·BP 마스터·BP 관리자 모두 초기화 전용 양식 하나를 쓴다.
- 플랫폼 BP 를 둔다 (2026-09-30) — `bp_codes` 에 플랫폼 BP 여부(`is_platform`)가 true 인 행을 하나만 두고, 플랫폼 계정·플랫폼 권한 그룹·공통코드 원본 행이 모두 여기에 소속된다.
  그래서 `admin_accounts`·`role_groups` 의 `bp_code_id` 와 `code_items` 의 `bp_code` 는 NULL 없이 필수다. 플랫폼 BP 는 BP 목록·조회 범위·공통코드 배포·배치·통계·사업자등록번호 중복 검사 등 모든 고객 BP 대상 처리에서 빠진다.
  권한 판정은 `bp_code_id` 가 아니라 권한 유형(`role_type_code`)으로 한다.
- 공통코드는 식별자 대신 코드로 PK 를 잡는다 (2026-09-30) — `code_groups` 는 `group_code`, `code_items` 는 (`group_code`, `item_code`, `bp_code`) 복합 PK 다. 세 값 모두 필수이고 등록 뒤 바꾸지 않는다. 복사된 행의 원본은 같은 그룹 코드·상세코드의 플랫폼 BP 행이라 원본 참조 컬럼을 두지 않는다.
- 공식 휴일 적재 이력 테이블은 두지 않는다 (2026-09-30) — 규칙 적재는 운영 작업이라 따로 기록하지 않는다. 동기화 이력은 3팀과의 배치 이력 공통화 논의 결과에 따라 남기거나 없앤다.
- 이력 테이블에는 변경 유형(`change_type`)을 두지 않는다 (2026-09-30) — 무엇이 바뀌었는지는 변경 항목과 변경 전후 값으로 본다.
- 이력 테이블 접미는 네이밍 규칙을 따른다 (2026-10-02) — 변경 전후를 담으면 `_histories`, 사건 기록이면 `_logs`. 로그인·메일 발송·약관 동의·공식 휴일 동기화·엑셀 다운로드는 사건 기록이라 `admin_login_logs` · `mail_send_logs` · `terms_agreement_logs` · `public_holiday_synchronization_logs` · `excel_download_logs` 다.
- 공통코드 값을 담는 컬럼은 논리 타입 `code`, 이름은 그룹 코드 + `_code` 로 맞춘다 (2026-09-30) — 권한 유형·계정 상태·BP 상태·점포 상태·점포 유형·관리 주체·가입경로·탈퇴 사유(`WITHDRAW_REASON`)·휴일 유형·휴일 반복 유형·서비스·메일 유형(`MAIL_TYPE`)·약관 유형(`TERMS_TYPE`)·층수 구분(`FLOOR_TYPE`).
- 관리자 계정의 관리 점포 범위(전체·일부)는 전체 점포 적용 여부(`is_all_stores`, bool)로 둔다 (2026-09-30). BP 휴일의 적용 범위(전체점포·특정점포)도 같은 이름·같은 컬럼(`bp_holidays.is_all_stores`)으로 둔다 — 관리 점포 범위는 이 값이 true 면 소속 BP 모든 점포, false 면 점포 매핑에 있는 점포다.
- BP 상태를 `bp_codes.account_status_code`(사용·미사용·탈퇴)에 둔다 (2026-09-30) — BP 마스터 계정 상태와 함께 바뀌고, 오등록 삭제는 `is_deleted` 로 따로 본다. 상태 변경 일시는 `bp_codes` 에 두지 않는다.
- 가맹 마스터는 직영점을 포함한 BP 의 전체 점포에서 관리 점포를 고른다(한 점포 한 가맹 마스터).

## 아직 정하지 않은 것

- 로그인을 아이디로 하는가 이메일로 하는가 (AUTH-1)
- 계정 찾기의 본인 확인 수단 — 이메일 대조인가 휴대전화 인증인가 (AUTH-2)

---

## 인증·계정

로그인·회원가입·계정 찾기·강제 비밀번호 변경을 아우르는 인증 영역이다. BP 마스터가 사업자 회원가입으로 직접 만들거나, 플랫폼 관리자가 BP 마스터 계정 관리에서 등록한다. 아이디(영문·숫자 4~20자)로 로그인하고 연속 5회 실패 시 5분 잠금한다. 접근 토큰 1시간, 갱신 토큰은 마지막 사용 후 1시간이다.

### 약관 버전 `terms_versions` · 엔티티

공통코드 `TERMS_TYPE` 여섯 유형의 버전을 유형별로 관리한다. (약관 유형, 버전)이 고유하고 `is_active` 로 현재 적용 중인 버전을 가린다. 관리자 계정은 동의한 버전 ID를 참조한다.

개정은 기본이 공지 + 간주 동의다(목업 `docs/mockup/system/terms.html` 「정한 것」 Q1~Q6, 2026-12-01 사용자). 매일 0시 배치가 시행일이 된 버전의 `is_active` 를 켜고 이전 버전을 끄며, 그때 사용 상태인 관리자 계정마다 `terms_agreement_logs` 에 `channel = TERMS_CHANGED` 이력을 남기고 `admin_accounts` 의 동의 버전 칸을 새 버전으로 바꾼다. 거부 버튼은 없고 시행일 전 회원 탈퇴가 거부다.

- 재동의 여부(`is_reagreement_required`)는 모든 유형에서 켤 수 있다(2026-12-01 사용자 지정 — 전엔 「다시 동의 필요」, 개인정보 · 마케팅 · 위치정보 유형만). 켠 버전은 시행 뒤 다음 로그인 때 다시 동의받고 `channel = REAGREEMENT` 로 남긴다. 끈 버전은 간주 동의다.
- 개정 안내는 공지사항으로만 한다. 「회원에게 불리한 개정」 칸(개정 사유 · 개정 전후 내용 · 안내 메일)은 두지 않는다(2026-12-01 사용자 지정 — 화면에서 뺐다).
- 직원 근무 앱 약관 넷의 동의 이력 테이블은 3팀에 요청한다(Q3).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 약관 버전 ID | id | `terms_version_id` |  |
|  | 약관 유형 코드 | code | `terms_type_code` | 공통코드 `TERMS_TYPE`(`TERMS_SERVICE` 이용약관(BP 회원가입용)·`PRIVACY_COLLECT` 개인정보 수집·이용 동의(BP 회원가입용)·`STAFF_TERMS_SERVICE` 이용약관(직원 앱 회원가입용)·`STAFF_PRIVACY` 개인정보 수집·이용 동의(직원 앱 회원가입용)·`MARKETING` 마케팅 수신 동의·`LOCATION` 위치정보 수집·이용 동의) |
|  | 버전 번호 | text | `version` | 예: v1.0, v1.1 |
|  | 약관 내용 | text | `content` | 약관 본문 |
|  | 제목 | text | `title` |  |
|  | 시행일 | date | `effective_date` |  |
|  | 사용 여부 | bool | `is_active` | 현재 적용 중인 버전. 매일 0시 배치가 시행일로 바꾼다 — 시행일이 된 버전을 켜고 이전 버전을 끈다 |
|  | 재동의 여부 | bool | `is_reagreement_required` | 모든 유형, 기본 false. true 면 시행 뒤 다음 로그인 때 다시 동의받는다 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### BP 코드 `bp_codes` · 중심

BP 조직을 식별하고 사업자정보를 관리하는 테이블이다. BP 생성 시 자동 채번되며, 소속 관리자 계정과 1:N으로 연결된다. BP 상태는 `account_status_code`(사용·미사용·탈퇴)에 둔다 — BP 등록, BP 상태 변경, 회원 탈퇴 때 BP 마스터 계정 상태(`admin_accounts.account_status_code`)와 같은 트랜잭션에서 시스템만 바꾸며 사람이 직접 고치지 않는다. 오등록 삭제는 상태가 아니라 `is_deleted` 로 표시하므로, BP 상태 판정은 늘 `is_deleted` = false 와 함께 본다 (점포 업무는 `account_status_code` = 사용, 사업자등록번호 중복 검사와 공통코드 배포는 `account_status_code` IN (사용, 미사용)).

플랫폼 BP 한 행(`is_platform` = true)을 함께 둔다. 플랫폼 마스터·플랫폼 관리자 계정, 플랫폼 권한 그룹, 공통코드 원본 행이 여기에 소속된다. 플랫폼 BP 에는 BP 마스터가 없고 상태 판정·점포·배포 대상이 아니며, 고객 BP 를 다루는 모든 조회·처리는 `is_platform` = false 인 행만 본다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | BP ID | id | `bp_code_id` |  |
|  | BP 코드 | text | `bp_code` | BP+6자리, 고유, 자동 채번, 변경 불가. 플랫폼 BP 는 BP000000 예약(채번 제외) |
|  | 플랫폼 BP 여부 | bool | `is_platform` | 기본 false. true 인 행은 하나만(부분 유일) |
|  | BP 상태 코드 | code | `account_status_code` | 공통코드 `ACCOUNT_STATUS`(사용·미사용·탈퇴), 기본 사용. 시스템만 변경, 플랫폼 BP 는 사용 고정 |
|  | 상호명 | text | `trade_name` | 1~50자 |
|  | 사업자등록번호 | text | `biz_registration_number` | 탈퇴하지 않은 고객 BP끼리 고유(부분 유일). 플랫폼 BP 는 검사에서 제외 |
|  | 대표자명 | text | `biz_ceo_name` | 인증 결과만 |
|  | 개업일자 | date | `biz_open_date` | 인증 결과만 |
|  | 대표자 연락처 | text | `biz_ceo_phone` | BP 탈퇴 때 삭제(개인정보) |
|  | 대표자 이메일 | text | `biz_ceo_email` | BP 탈퇴 때 삭제(개인정보) |
|  | 사업장 우편번호 | text | `biz_zip_code` |  |
|  | 사업장 기본주소 | text | `biz_address` |  |
|  | 사업장 상세주소 | text | `biz_address_detail` |  |
|  | 업태 | text | `biz_category` | 50자 |
|  | 종목 | text | `biz_item` | 50자 |
|  | 최종 인증일시 | datetime | `biz_verified_at` |  |
|  | 삭제 여부 | bool | `is_deleted` | 오등록 BP 삭제 때만 true. BP 탈퇴는 바꾸지 않음 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 관리자 계정 `admin_accounts` · 중심

BP 마스터·BP 관리자·가맹 마스터·가맹 관리자·플랫폼 마스터·플랫폼 관리자를 모두 담는 단일 테이블이다. 가맹 관리자의 연결 가맹 마스터는 따로 두지 않고 권한 그룹의 관리계정ID(`role_groups.manager_admin_account_id`)로 알아낸다. 사업자정보(상호명·사업자등록번호·대표자명·업태·종목 등)는 모두 `bp_codes` 테이블에서 관리한다. api 저장소에는 아직 이 테이블이 없다 — 보일러플레이트의 `customers`(email·password_hash·name 등 7컬럼 인증 스캐폴드)는 이 설계와 대응하지 않으므로 새로 만든다. 이름은 `admin_` 접두를 쓰는 부속 테이블들과 맞춰 `admin_accounts` 로 정한다 (2026-10-02).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` |  |
|  | 관리자 로그인ID | text | `login_id` | 영문·숫자 4~20자, 탈퇴·삭제 포함 고유, 변경 불가 |
| FK | BP | id | `bp_code_id` | bp_codes FK, 필수. 플랫폼 마스터·플랫폼 관리자는 플랫폼 BP |
|  | 이름 | text | `name` | 한글·영문 2~20자 |
|  | 비밀번호 해시 | hash | `password_hash` |  |
|  | 연락처 | text | `phone` | 숫자 10~11자리 |
|  | 이메일 | text | `email` | 사용·미사용 계정 간 고유 |
|  | 권한 유형 코드 | code | `role_type_code` | 공통코드 `ROLE_TYPE`(플랫폼 마스터·플랫폼 관리자·BP 마스터·BP 관리자·가맹 마스터·가맹 관리자) |
| FK | 권한 그룹 | id | `role_group_id` | 한 명에 하나 |
| FK | 이용약관 최근 동의 버전 | id | `terms_of_use_version_id` | terms_versions FK, 동의 전(플랫폼등록 계정 첫 로그인 전)은 비움. 시행일 0시 배치(간주 동의)가 새 버전으로 바꾼다 |
|  | 이용약관 동의 일시 | datetime | `terms_of_use_agreed_at` |  |
| FK | 개인정보 최근 동의 버전 | id | `privacy_version_id` | terms_versions FK, 동의 전은 비움. 시행일 0시 배치(간주 동의)가 새 버전으로 바꾸고, 재동의 버전이면 다음 로그인 때 재동의하면서 바꾼다 |
|  | 개인정보 동의 일시 | datetime | `privacy_agreed_at` |  |
|  | 약관 최근 동의 일시 | datetime | `terms_agreed_at` | 이용약관과 개인정보 수집·이용 동의한 일시 |
|  | 강제 비밀번호 변경 대상 | bool | `is_password_change_required` | 초기·임시 비밀번호 발급 시 true |
|  | 초기 비밀번호 미발송 | bool | `is_initial_password_unsent` | 계정 생성·초기화 메일이 실패하면 true, 다시 보내면 false |
|  | 로그인 실패 횟수 | int | `failed_login_count` | 5회 잠금 |
|  | 잠금 해제 시각 | datetime | `lock_expires_at` | 5분 잠금 |
|  | 최근 로그인 일시 | datetime | `last_login_at` |  |
|  | 가입경로 코드 | code | `join_path_code` | 공통코드 `JOIN_PATH`(회원가입·플랫폼등록), 모든 계정 필수 |
|  | 전체 점포 적용 여부 | bool | `is_all_stores` | true 면 소속 BP 모든 점포(이후 등록 포함)를 관리하고 점포 매핑을 두지 않음. false 면 `admin_store_mappings`. 가맹 마스터는 false 만 |
|  | 소속 부서 | text | `department` | 플랫폼 관리자만, 선택 |
|  | 직책 | text | `job_title` | 플랫폼 관리자만, 선택 |
|  | 우편번호 | text | `zip_code` | 플랫폼 관리자만, 선택 |
|  | 기본주소 | text | `address` | 플랫폼 관리자만, 선택 |
|  | 상세주소 | text | `address_detail` | 플랫폼 관리자만, 선택 |
|  | 탈퇴 사유 코드 | code | `withdraw_reason_code` | 공통코드 `WITHDRAW_REASON`(WD_CLOSE 등 탈퇴 사유) |
|  | 탈퇴사유설명 | text | `withdraw_reason_detail` | 직접입력 시 500자 |
|  | 계정 상태 코드 | code | `account_status_code` | 공통코드 `ACCOUNT_STATUS`(사용·미사용·탈퇴). BP 마스터 계정은 `bp_codes.account_status_code` 와 같은 트랜잭션에서 함께 바뀐다 |
|  | 계정상태변경일시 | datetime | `status_changed_at` | 탈퇴 일시도 여기에 남는다. BP 가 탈퇴하면 하위 계정(BP 관리자·가맹 마스터·가맹 관리자)도 같은 순간 탈퇴하고 개인정보를 지운다 — 아이디만 보존 |
|  | 삭제 여부 | bool | `is_deleted` | 오등록 삭제용, 논리 삭제. 회원 탈퇴는 바꾸지 않음(상태만 탈퇴) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | 플랫폼등록 시 플랫폼 관리자 |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 관리자 접속 상태 `admin_sessions` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 접속 ID | id | `session_id` |  |
| FK | 관리자 | id | `admin_account_id` |  |
|  | 기기 식별 정보 | text | `device_information` | 여러 브라우저 동시 로그인 |
|  | 접근 토큰 해시 | hash | `access_token_hash` | 1시간 |
|  | 갱신 토큰 해시 | hash | `refresh_token_hash` | 마지막 사용 후 1시간 |
|  | 갱신 토큰 마지막 사용 시각 | datetime | `refresh_last_used_at` | 여기서 1시간이 지나면 만료 |
|  | 발급 시각 | datetime | `issued_at` |  |
|  | 만료 시각 | datetime | `expires_at` |  |
|  | 종료 시각 | datetime | `revoked_at` | 로그아웃·비밀번호 변경 시 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 임시 비밀번호 `temporary_passwords` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 임시 비밀번호 ID | id | `temporary_password_id` |  |
| FK | 관리자 | id | `admin_account_id` |  |
|  | 비밀번호 해시 | hash | `password_hash` | 12자 무작위 |
|  | 발급 시각 | datetime | `issued_at` |  |
|  | 만료 시각 | datetime | `expires_at` | 1시간 — 임시·초기·초기화 모두 |
|  | 사용 시각 | datetime | `used_at` | 로그인 성공 시 |
|  | 무효화 시각 | datetime | `invalidated_at` | 다시 발급하거나 비밀번호를 바꾸면 |
|  | 발급 용도 | enum | `purpose` | 임시비밀번호·초기비밀번호·비밀번호초기화. 찾기 발급 제한(계정당 1시간 5회)은 임시비밀번호만 센다 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 관리자 로그인 이력 `admin_login_logs` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 로그인 이력 ID | id | `login_id` |  |
| FK | 관리자 | id | `admin_account_id` | 없는 아이디면 비움 |
|  | 접속 IP | text | `client_address` |  |
|  | 성공 여부 | bool | `is_succeeded` |  |
|  | 실패 사유 | enum | `failure_reason` | 불일치·잠금·미사용·탈퇴 |
|  | 시도 시각 | datetime | `attempted_at` | 1년 보존 |

### 관리자 변경 이력 `admin_change_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `change_id` |  |
| FK | 대상 관리자 | id | `admin_account_id` |  |
|  | 변경 항목 | text | `field` | 이름·연락처·이메일·계정상태 등 |
|  | 변경 전 값 | text | `before_value` | 비밀번호는 저장 안 함 |
|  | 변경 후 값 | text | `after_value` | 비밀번호는 저장 안 함 |
| FK | 변경자 | id | `changed_by` | 본인 또는 관리자. 연쇄 미사용은 미사용 처리한 사람 |
|  | 변경 일시 | datetime | `changed_at` | 5년 보존 |

### 약관 동의 이력 `terms_agreement_logs` · 이력

관리자 계정의 약관 동의·재동의 이력을 기록한다. 약관 버전이 바뀌어 재동의하거나, 최초 가입 시 동의한 내역을 남긴다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 동의 이력 ID | id | `agreement_id` |  |
| FK | 관리자 | id | `admin_account_id` | admin_accounts FK |
| FK | 약관 버전 | id | `terms_version_id` | terms_versions FK |
|  | 동의 여부 | bool | `is_agreed` |  |
|  | 동의 일시 | datetime | `agreed_at` |  |
|  | 동의 경로 | enum | `channel` | 회원가입·최초 로그인·재동의·약관변경. `TERMS_CHANGED`(약관변경)는 시행일 0시 배치가 남기는 간주 동의, `REAGREEMENT`(재동의)는 재동의 여부를 켠 버전에 다음 로그인 때 동의한 것 |
|  | 접속 IP | text | `client_address` |  |

### 메일 발송 이력 `mail_send_logs` · 이력

계정 생성·비밀번호 초기화·임시 비밀번호 등 계정 메일의 발송 결과를 남긴다. 초기 비밀번호 미발송 표시와 보안 감사의 근거다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 발송 이력 ID | id | `mail_id` |  |
|  | 메일 유형 코드 | code | `mail_type_code` | 공통코드 `MAIL_TYPE`(회원가입 완료·신규 BP 가입 알림·BP 신규 등록·플랫폼 관리자 계정 생성·BP 관리자 계정 생성·비밀번호 초기화·임시 비밀번호 발급·회원 탈퇴 완료) |
| FK | 수신 계정 | id | `admin_account_id` | admin_accounts FK |
|  | 발신 이메일 | text | `from_email` | 보낸 주소 |
|  | 수신 이메일 | text | `to_email` | 보낸 시점의 주소 |
|  | 메일 제목 | text | `subject` | 보낸 제목 그대로 |
|  | 메일 내용 | text | `body` | 보낸 본문. 초기·임시 비밀번호 값은 `********`로 가려서 저장 |
|  | 발송 결과 | enum | `result` | 성공·실패 |
|  | 실패 사유 | text | `failure_reason` |  |
| FK | 처리자 | id | `sent_by` | 관리자가 보냈을 때, 본인 요청은 비움 |
|  | 발송 일시 | datetime | `sent_at` | 1년 보존 |

**관계**

- 관리자 계정 `1` -- `N` 관리자 접속 상태
- 관리자 계정 `1` -- `N` 임시 비밀번호
- 관리자 계정 `1` -- `N` 관리자 로그인 이력
- 관리자 계정 `1` -- `N` 관리자 변경 이력 (대상)
- 관리자 계정 `1` -- `N` 관리자 변경 이력 (변경자)
- 관리자 계정 `1` -- `N` 메일 발송 이력
- 임시 비밀번호 `0..1` -- `N` 메일 발송 이력
- 약관 버전 `1` -- `N` 관리자 계정 · 이용약관 동의
- 약관 버전 `1` -- `N` 관리자 계정 · 개인정보 동의
- 관리자 계정 `1` -- `N` 약관 동의 이력
- 약관 버전 `1` -- `N` 약관 동의 이력
- BP 코드 `1` -- `N` 관리자 계정 · BP 소속

---

## 마이페이지

로그인한 관리자 본인의 정보 관리(기본정보·사업자정보)·비밀번호 변경·회원 탈퇴를 다룬다. 사업자정보 탭은 BP 마스터에게만 보인다.

마이페이지는 별도 엔티티를 만들지 않는다. 기본정보 수정은 `admin_accounts` 테이블의 이름·연락처·이메일을 갱신하고, 사업자정보 수정은 `bp_codes` 테이블의 사업자정보 속성을 갱신하며, 비밀번호 변경은 `admin_accounts.password_hash`를 갱신한다. 모든 변경은 `admin_change_histories`에 이력을 남긴다. 회원 탈퇴는 `admin_accounts.account_status_code`를 '탈퇴'로만 바꾸고(삭제 여부 `is_deleted`는 그대로 — 탈퇴 BP·계정은 목록과 상세에 계속 나온다), `bp_codes`의 대표자 연락처·대표자 이메일을 비우며, `status_changed_at`(탈퇴 일시)·`withdraw_reason_code`·`withdraw_reason_detail`을 기록하며, 같은 BP의 하위 계정도 함께 탈퇴 처리해 개인정보를 지우고(아이디만 보존) 점포를 폐점한다.

---

## 점포관리

직영점포와 가맹점포를 같은 구조로 다룬다. 상태는 미운영 -> 운영 -> 폐점 한 방향이고, 운영 전환은 사업자정보 인증 완료 · 필수 항목 입력 · 좌표(위도·경도) 입력 · 소속 BP 사용 상태가 조건이다. 사업자정보는 `store_business_profiles`, 층별정보(매장평수·좌석수·층수 등)는 `store_floors`, 대표 · 서브 이미지는 `store_image_files` 테이블로 분리하여 관리한다. 픽업오더 앱이 읽는 영업시간 · 편의시설은 `store_business_hours` · `store_amenities` 로 이 절 끝에 둔다(점포 운영정보).

### 점포 `stores` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 ID | id | `store_id` |  |
|  | 점포코드 | text | `store_code` | ST+6자리, 고유, 자동 채번, 변경 불가 |
| FK | BP | id | `bp_code_id` | 소속 BP, bp_codes FK |
|  | 점포 유형 코드 | code | `store_type_code` | 공통코드 `STORE_TYPE`(DIRECT 직영점포·FRANCHISE 가맹점포), 변경 불가 |
|  | 점포명 | text | `name` | 1~50자, 필수 |
|  | SNS URL | text | `sns_url` | 선택, http(s) 주소, 점포마다 1개. 점포 등록 · 수정에서 받는다(2026-12-16, api 마이그레이션 전) |
|  | 점포 소개 | text | `introduction` | 500자, 선택, 줄바꿈 보존. 픽업오더 앱 점포 정보에 보인다(2026-11-30 · spec-store S-STRINF 제안, api 마이그레이션 전) |
|  | 공지 내용 | text | `notice_content` | 200자, 선택, 줄바꿈 보존. 점포마다 1건이라 따로 테이블을 두지 않는다. 비면 공지 없음 — 점포 상세에서 등록 · 수정 · 삭제한다(2026-12-16, api 마이그레이션 전) |
|  | 공지 시작일 | date | `notice_start_date` | 공지가 있으면 필수 |
|  | 공지 종료일 | date | `notice_end_date` | 공지가 있으면 필수, 시작일 이후(같은 날 가능). 게시 예정 · 게시 중 · 게시 종료는 저장하지 않고 두 날짜로 셈한다 |
|  | 점포 연락처 | text | `phone` | 숫자 9~12자리(050X 평생번호 12자리 · api 마이그레이션 `20261023103403_team1_stores_phone_twelve_digits`) |
|  | 우편번호 | text | `zip_code` |  |
|  | 기본주소 | text | `address` |  |
|  | 상세주소 | text | `address_detail` |  |
|  | 위도 | decimal | `latitude` | 소수점 6자리 |
|  | 경도 | decimal | `longitude` | 소수점 6자리 |
|  | 위치 적용 여부 | bool | `is_location_applied` | 기본 true(사용). true 면 3팀이 위도·경도 기준으로 출퇴근 허용 여부를 판정, false 면 위치를 보지 않음 |
|  | 폐점일 | date | `closed_date` | 폐점 전환일 자동 |
|  | 점포 상태 코드 | code | `store_status_code` | 공통코드 `STORE_STATUS`(미운영·운영·폐점) |
|  | 삭제 여부 | bool | `is_deleted` | 미운영만 삭제 가능 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` |  |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` |  |

### 점포 층별정보 `store_floors` · 엔티티

점포의 층별 매장 정보를 관리하는 테이블이다. 한 점포에 여러 층이 등록될 수 있으며 점포와 1:N 관계이다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 층별정보 ID | id | `store_floor_id` |  |
| FK | 점포 | id | `store_id` | stores FK |
|  | 매장평수 | decimal | `floor_area_pyeong` | 소수 1자리, 선택 |
|  | 전용면적 | decimal | `floor_area_sqm` | 소수 2자리, 선택 |
|  | 좌석수 | int | `seat_count` | 0 이상, 선택 |
|  | 층수 구분 코드 | code | `floor_type_code` | 공통코드 `FLOOR_TYPE`(GROUND 지상·BASEMENT 지하) |
|  | 층수 | int | `floor_number` |  |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 점포 이미지 파일 `store_image_files` · 엔티티

점포 이미지 파일의 정보를 관리하는 테이블이다. 파일 자체는 파일 저장소에 두고 이 테이블에는 저장 위치와 파일 정보만 둔다. 대표 이미지는 선택이고 점포당 1장이라, 삭제되지 않은 대표 이미지 행은 점포마다 최대 하나다(부분 유일). 서브 이미지(2026-11-27 · spec-store S-STRINF 제안, api 마이그레이션 전)는 같은 테이블에 이미지 구분 `SUB` 로 점포당 최대 9장 두고 표시 순서로 정렬한다 — 픽업오더 앱 점포 사진은 대표 다음 서브 순서다. 이미지를 바꾸면 기존 행을 삭제 처리하고 새 행을 만든다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 파일 ID | id | `file_id` |  |
| FK | 점포 | id | `store_id` | stores FK, 삭제되지 않은 대표 이미지는 점포당 1개 · 서브 이미지는 9개까지(앱 검사) |
|  | 이미지 구분 | enum | `image_kind` | 대표(MAIN) · 서브(SUB), 기본 대표 |
|  | 표시 순서 | int | `display_order` | 서브 이미지만 1~9, 대표는 비운다 |
|  | 원본 파일명 | text | `file_name` |  |
|  | 파일 구분 | enum | `file_type` | JPG·PNG |
|  | 파일 크기 | int | `size_bytes` | 5MB 이하 |
|  | 저장 위치 | text | `storage_key` | 파일 저장소 키 |
|  | 삭제 여부 | bool | `is_deleted` | 교체·삭제 시 true |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 점포 사업자정보 `store_business_profiles` · 엔티티

점포의 사업자등록 정보를 관리하는 테이블이다. 점포와 1:1 관계이며, 사업자 번호 인증 전에는 행이 없을 수 있다. 인증 완료 여부는 별도 저장하지 않고 사업자등록번호 유무로 판정한다. 한 번 저장된 사업자등록번호는 바꿀 수 없으며, 바꾸려면 점포를 끝내고 새로 등록한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK, 1:1 |
|  | 상호명 | text | `biz_trade_name` | 직접 입력, 인증과 무관 |
|  | 사업자등록번호 | text | `biz_registration_number` | 폐점·삭제되지 않은 점포끼리 고유(부분 유일), 저장 후 변경 불가 |
|  | 대표자명 | text | `biz_ceo_name` | 인증 결과만, 재인증 시 갱신 |
|  | 개업일자 | date | `biz_open_date` | 인증 결과만 |
|  | 대표자 연락처 | text | `biz_ceo_phone` | 휴대전화 10~11자리 |
|  | 사업자 우편번호 | text | `biz_zip_code` |  |
|  | 사업자 기본주소 | text | `biz_address` |  |
|  | 사업자 상세주소 | text | `biz_address_detail` |  |
|  | 업태 | text | `biz_category` | 50자 |
|  | 종목 | text | `biz_item` | 50자 |
|  | 최종 인증일시 | datetime | `biz_verified_at` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 점포 변경 이력 `store_change_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `change_id` |  |
| FK | 점포 | id | `store_id` |  |
|  | 변경 항목 | text | `field` | 점포명·점포상태·연락처·점포 공지·삭제 등 |
|  | 변경 전 값 | text | `before_value` |  |
|  | 변경 후 값 | text | `after_value` |  |
| FK | 변경자 | id | `changed_by` | BP 탈퇴로 자동 폐점하면 탈퇴한 BP 마스터 |
|  | 변경 일시 | datetime | `changed_at` | 5년 보존 |
|  | 보존 기한 | date | `retain_end_date` | 5년 보존 (1년 규칙 폐기) |

### 관리자 점포 매핑 `admin_store_mappings` · 엔티티

전체 점포 적용 여부(`admin_accounts.is_all_stores`)가 false 인 계정만 행을 가진다. 가맹점포 하나는 가맹 마스터 한 명만 맡는다 — 스키마 제약 없이 저장할 때 앱이 검사한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 관리자 | id | `admin_account_id` |  |
| PK·FK | 점포 | id | `store_id` |  |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

**점포 운영정보** — 아래 두 테이블과 점포 소개(`stores.introduction`) · SNS URL(`stores.sns_url`) · 점포 공지(`stores.notice_*`) · 서브 이미지(`store_image_files`)는 픽업오더 앱이 읽는 점포 정보다(픽업오더 App Lite 화면정의서 검토 2026-11-27 · 배치 · 편의시설 2026-11-30, spec-store `S-STRINF` 제안, **1팀 확인 필요**). 점포 등록 · 수정에서 입력하고(점포 공지만 점포 상세에서) 모두 선택이며 운영 전환 조건이 아니다. 영업시간 · 편의시설은 api DDL 이 아직 없어 논리 ERD 에만 두고 물리 모델 · 스키마에는 넣지 않는다. 앱에 보이는 점포는 운영 · 본사 점포 아님 · 픽업오더 부가서비스 구독 점포다 — 부가서비스 구독 테이블은 3팀이 만든다(2026-12-01 류제영)라 이 ERD 에 두지 않는다. 영업중 · 준비중 전환은 별도 메뉴라 아직 테이블을 두지 않는다.

### 점포 영업시간 `store_business_hours` · 엔티티

점포별 요일마다 한 행이다(점포 · 요일 복합 PK). 정기 휴무는 매주 요일만 받고 임시 휴무는 받지 않는다 — BP 휴일과 따로이고 서로 반영하지 않는다. 정기 휴무 요일이 하나도 없으면 연중무휴로 본다. 정기 휴무는 앱에 보여 주는 표시일 뿐이라 영업 · 브레이크 시각과 따로다 — 휴무 요일에도 시각을 받는다(2026-12-01). 고칠 때마다 점포의 일곱 행을 바꾸고 바뀐 값은 점포 변경 이력에 남긴다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK |
| PK | 요일 | enum | `day_of_week` | MON · TUE · WED · THU · FRI · SAT · SUN |
|  | 정기 휴무 여부 | bool | `is_regular_holiday` | 휴무로 선택한 요일은 화면이 영업 시각을 비워 저장한다(2026-12-30) |
|  | 영업 시작 시각 | time | `open_time` | 10분 단위 HH:MM, 선택(끝과 함께), 휴무 여부와 상관없이 받는다 |
|  | 영업 끝 시각 | time | `close_time` | 시작보다 뒤(자정 넘김은 미정) |
|  | 브레이크 시작 시각 | time | `break_start_time` | 선택, 끝과 함께. 화면은 평일(월~금) · 주말(토 · 일) 두 값으로 받아 그 묶음 요일 행에 같은 값을 넣는다(2026-12-01) — 별도 테이블 없음 |
|  | 브레이크 끝 시각 | time | `break_end_time` | 선택, 영업시간 안 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 점포 편의시설 `store_amenities` · 엔티티

점포가 고른 편의시설이다(점포 · 편의시설 복합 PK). 편의시설은 공통코드가 아니라 api 고정 목록(enum)이고 아이콘은 픽업오더 앱이 값마다 갖는다. 두 표를 잇는 부속 관계 표라 `is_deleted` 없이 고칠 때마다 행을 지우고 다시 넣는다(`post_audiences` 와 같은 방식) — 바뀐 값은 점포 변경 이력에 남긴다. 서로 맞지 않는 값(유아의자 · 노키즈존)도 막지 않는다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK |
| PK | 편의시설 | enum | `amenity` | 가칭 `store_amenity` 17개 — PARKING 주차 · VALET_PARKING 발렛파킹 · WIFI 무선 인터넷 · RESTROOM 화장실 · SEPARATE_RESTROOMS 남녀 화장실 구분 · POWER_OUTLET 콘센트 · GROUP_SEATING 단체석 · OUTDOOR_SEATING 야외 좌석 · HIGH_CHAIR 유아의자 · PET_FRIENDLY 반려동물 동반 · NO_KIDS_ZONE 노키즈존 · WHEELCHAIR_ACCESSIBLE 휠체어 이용 · DELIVERY 배달 · DRIVE_THROUGH 드라이브스루 · RESERVATION 예약 · CORKAGE 콜키지 · PRIVATE_ROOM_RENTAL 대관 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

**관계**

- BP 코드 `1` -- `N` 점포 · 소속
- 점포 `1` -- `N` 점포 층별정보
- 점포 `1` -- `0..1` 점포 사업자정보
- 점포 `1` -- `N` 점포 이미지 파일 · 대표 0..1 + 서브 0~9
- 점포 `1` -- `N` 점포 변경 이력
- 관리자 계정 `1` -- `N` 관리자 점포 매핑
- 점포 `1` -- `N` 관리자 점포 매핑
- 관리자 계정 `1` -- `N` 점포 · 등록자
- 관리자 계정 `1` -- `N` 점포 변경 이력 · 변경자
- 점포 `1` -- `0..7` 점포 영업시간 · 요일마다 한 행
- 점포 `1` -- `N` 점포 편의시설

---

## BP 마스터 계정 관리

플랫폼 사용자가 BP 마스터 계정을 등록·조회·수정·삭제하는 영역이다. BP 조직 정보는 `bp_codes` 테이블에서 관리된다.

이 영역은 `bp_codes` 테이블과 `admin_accounts` 테이블의 BP 마스터 행(role_type_code = BP 마스터)을 다룬다. BP 조직 정보(상호명·사업자정보)는 `bp_codes`에, 계정 정보는 `admin_accounts`에 있다. 속성 상세는 인증·계정 섹션의 `bp_codes`·`admin_accounts` 테이블을 참조한다.

### BP 변경 이력 `bp_change_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `change_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 변경 항목 | text | `field` | 상호명·BP상태·사업자정보 등 |
|  | 변경 전 값 | text | `before_value` |  |
|  | 변경 후 값 | text | `after_value` |  |
| FK | 변경자 | id | `changed_by` | 시스템 처리는 원인 제공자 |
|  | 변경 일시 | datetime | `changed_at` | 5년 보존 |
|  | 비고 | text | `note` | 탈퇴 줄에만 탈퇴 사유 |

**관계**

- BP 코드 `1` -- `N` 관리자 계정 · BP 소속
- BP 코드 `1` -- `N` 점포 · 소속
- BP 코드 `1` -- `N` BP 변경 이력
- 관리자 계정 `1` -- `N` BP 변경 이력 · 변경자

---

## 환경설정 & 시스템관리

BP·플랫폼의 권한 그룹·공통코드·메뉴·휴일과 플랫폼 공식 휴일을 관리한다. 플랫폼 관리자 계정은 `admin_accounts` 테이블을 공유하고(역할이 플랫폼마스터·플랫폼관리자), 플랫폼 권한 그룹은 `role_groups`(bp_code_id=플랫폼 BP), 공통코드는 `code_groups`·`code_items`, 메뉴는 `menus` 테이블을 공유한다.

### 권한 그룹 `role_groups` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 권한 그룹 ID | id | `role_group_id` |  |
|  | 권한 코드 | text | `role_code` | 유형코드+6자리(BM000001 등), 고유, 변경 불가 |
| FK | BP | id | `bp_code_id` | bp_codes FK, 필수. 플랫폼 권한은 플랫폼 BP |
|  | 권한 유형 코드 | code | `role_type_code` | 공통코드 `ROLE_TYPE`(플랫폼 마스터·플랫폼 관리자·BP 마스터·BP 관리자·가맹 마스터·가맹 관리자), 변경 불가 |
|  | 권한명 | text | `name` | 같은 BP·같은 관리계정ID 안 고유(BA 그룹끼리, 가맹 마스터별 FA 그룹끼리) |
|  | 설명 | text | `description` |  |
|  | 마스터 권한 여부 | bool | `is_master` | BM000001·FM000001·PM000001·PA000001 |
| FK | 관리계정 | id | `manager_admin_account_id` | FA 그룹은 만든 가맹 마스터 — 가맹 관리자의 연결 가맹 마스터는 여기서 알아낸다 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` |  |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 최근 수정자 | id | `updated_by` |  |

### 권한 메뉴 `role_group_menus` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 권한 그룹 | id | `role_group_id` |  |
| PK·FK | 메뉴 | id | `menu_id` |  |
|  | 조회 | bool | `is_readable` |  |
|  | 등록 | bool | `is_creatable` |  |
|  | 수정 | bool | `is_updatable` |  |
|  | 삭제 | bool | `is_deletable` |  |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 공통코드 그룹 `code_groups` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 그룹 코드 | text | `group_code` | 영문 대문자·숫자·밑줄, 영문으로 시작, 20자. 예: EMP_TYPE. 필수, 변경 불가. 삭제한 그룹의 코드도 다시 쓰지 않는다 |
|  | 그룹명 | text | `group_name` |  |
|  | 관리 주체 코드 | code | `manage_owner_code` | 공통코드 `MANAGE_OWNER` 중 플랫폼고정·플랫폼제공 |
|  | BP 적용 여부 | bool | `is_bp_applied` | 플랫폼제공 그룹만. 신규는 미적용, 적용으로 바꾸는 순간 사용 중인 모든 BP에 복사, 되돌릴 수 없음 |
|  | 설명 | text | `description` |  |
|  | 사용 상태 | enum | `status` | 사용·사용중지 |
|  | 표시 순서 | int | `sort_order` |  |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 상세 코드 `code_items` · 엔티티

플랫폼 원본 행과 BP별 행을 함께 담는다. 플랫폼제공 그룹을 BP에 적용하면 그때의 상세 코드가 BP별 행으로 복사되고, BP는 자기 행의 코드명·표시 순서·사용 상태를 바꾼다. 적용 뒤 플랫폼이 추가한 코드는 기존 BP에 퍼지지 않고, 새로 가입하는 BP가 가입 때 적용된 그룹을 모두 복사받는다. 플랫폼고정 그룹은 복사하지 않고 원본을 모든 BP가 읽는다. BP전용 코드의 중복 검사는 그 BP가 가진 행 기준이다.
PK 는 그룹 코드 + 상세코드 + BP 코드이며 셋 다 필수다. 플랫폼 원본 행의 `bp_code` 는 플랫폼 BP(BP000000)다 — 한 BP 가 보는 코드는 `bp_code IN (그 BP, 플랫폼 BP)` 로 읽는다. 배포는 플랫폼 BP 에 복사하지 않는다.
복사된 행의 원본은 같은 `group_code`·`item_code` 의 플랫폼 BP 행이므로 원본을 가리키는 컬럼은 두지 않는다. 삭제는 논리 삭제라 삭제한 코드도 PK 에 남아 같은 그룹·BP 안에서 다시 쓰지 않는다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 그룹 코드 | text | `group_code` | code_groups FK, 필수 |
| PK | 상세코드 | text | `item_code` | 필수. 영문 대문자·숫자·밑줄, 영문으로 시작, 20자. 등록 후 변경 불가 |
| PK·FK | BP 코드 | text | `bp_code` | bp_codes.bp_code FK, 필수. 플랫폼 원본은 플랫폼 BP(BP000000), BP별 행(적용 때 복사된 행·BP전용 코드)은 그 BP |
|  | 코드명 | text | `label` |  |
|  | 관리 주체 코드 | code | `manage_owner_code` | 공통코드 `MANAGE_OWNER`(플랫폼고정·플랫폼제공·BP전용) |
|  | 사용 상태 | enum | `status` | 사용·사용중지 |
|  | 표시 순서 | int | `sort_order` |  |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 메뉴 `menus` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 메뉴 ID | id | `menu_id` |  |
|  | 메뉴 코드 | text | `menu_code` | MN+6자리, 고유, 자동 채번, 변경 불가 |
|  | 서비스 코드 | code | `service_code` | 공통코드 `SERVICE` |
| FK | 상위 메뉴 | id | `parent_menu_id` | 최대 3단계 |
|  | 노출 메뉴명 | text | `name` | 필수 |
|  | 메뉴 URL | text | `url` | 사용 중 · 지우지 않은 메뉴끼리 고유 — api 가드가 url 로 메뉴 권한을 찾는다(api 마이그레이션 `20261021112158_team1_menus_active_url_unique`) |
|  | 메뉴 순서 | int | `sort_order` |  |
|  | 단계 | int | `depth` | 1~3 |
|  | 사용 상태 | enum | `status` | 사용·사용중지 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### BP 휴일 `bp_holidays` · 중심

규칙을 한 줄로 저장하고, 실제 날짜는 화면에서 볼 때 계산한다. 기간과 반복은 함께 쓰지 않으며 종일만 다룬다(시각 없음).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | BP 휴일 ID | id | `bp_holiday_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 전체 점포 적용 여부 | bool | `is_all_stores` | true 면 전체 점포 휴일(예외 점포 제외), false 면 특정 점포 휴일(휴일-점포 매핑) |
|  | 휴일 유형 코드 | code | `holiday_type_code` | 공통코드 `HOLIDAY_TYPE`(DAY 하루·PERIOD 기간·REPEAT 반복) |
|  | 휴일 시작날짜 | date | `start_date` | 반복 기준일 |
|  | 휴일 종료날짜 | date | `end_date` | 하루는 시작일과 같게 · 기간의 종료일 · 반복은 비움 |
|  | 휴일 반복 유형 코드 | code | `holiday_repeat_type_code` | 공통코드 `HOLIDAY_REPEAT_TYPE`(DAILY·WEEKLY·MONTHLY·YEARLY) · 반복일 때만, 하루·기간은 비움 |
|  | 반복 종료 조건 | enum | `repeat_end_type` | 없음·날짜·횟수 |
|  | 반복 종료일 | date | `repeat_end_date` |  |
|  | 반복 횟수 | int | `repeat_count` |  |
|  | 휴일명 | text | `name` | 30자 |
|  | 설명 | text | `description` |  |
| FK | 원래 휴일 | id | `origin_bp_holiday_id` | bp_holidays 자기 참조. 쓰지 않음 — 「이후 모두」 분할 수정을 없앴다(BP 휴일 변경 · 종료 정책, 2026-10-26). 그전에 나뉜 휴일만 값이 있다 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` |  |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` |  |

### 휴일 점포 매핑 `holiday_store_mappings` · 엔티티

특정 점포 휴일이 적용되는 점포를 묶는 매핑 테이블이다. 한 휴일에 여러 점포가 붙는다. 한 행이 한 적용 기간이다 — 점포를 더하면 오늘부터(시작 전 휴일은 휴일 시작일부터), 빼면 어제까지이고, 같은 점포를 다시 더하면 새 행이 생긴다. 열린 기간(종료일 없음)은 휴일 · 점포마다 하나다(BP 휴일 변경 · 종료 정책, 2026-10-26 · api 마이그레이션 `20261026135250_team1_bp_holiday_store_periods`).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 휴일 점포 매핑 ID | id | `holiday_store_mapping_id` | 한 행이 한 적용 기간 |
| FK | 휴일 | id | `bp_holiday_id` | bp_holidays FK |
| FK | 대상 점포 | id | `store_id` | stores FK |
|  | 적용 시작일 | date | `effective_start_date` | 점포를 더한 날(시작 전 휴일이면 휴일 시작일). 시작 전 휴일의 시작일을 옮기면 함께 옮긴다 |
|  | 적용 종료일 | date | `effective_end_date` | 점포를 뺀 날의 전날. 비어 있으면 휴일이 끝날 때까지 — 지난 날짜 보존 |
|  | 삭제 여부 | bool | `is_deleted` | 적용된 날이 없는 기간(오늘 더하고 오늘 뺌 · 시작 전 휴일에서 뺌) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 휴일 예외 점포 `holiday_excluded_stores` · 엔티티

전체 점포 휴일에서 빠지는 점포를 관리하는 매핑 테이블이다. 대상 점포와 같은 규칙으로 한 행이 한 예외 기간이다 — 오늘부터 예외, 예외를 풀면 어제까지(BP 휴일 변경 · 종료 정책, 2026-10-26).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 휴일 예외 점포 ID | id | `holiday_excluded_store_id` | 한 행이 한 예외 기간 |
| FK | 휴일 | id | `bp_holiday_id` | bp_holidays FK |
| FK | 예외 점포 | id | `store_id` | stores FK |
|  | 적용 시작일 | date | `effective_start_date` | 이 날짜부터 예외(시작 전 휴일이면 휴일 시작일) — 지난 날짜 보존 |
|  | 적용 종료일 | date | `effective_end_date` | 예외를 푼 날의 전날. 비어 있으면 휴일이 끝날 때까지 예외 |
|  | 삭제 여부 | bool | `is_deleted` | 적용된 날이 없는 기간(오늘 더하고 오늘 뺌 · 시작 전 휴일에서 뺌) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### BP 휴일 변경 이력 `bp_holiday_change_histories` · 이력

변경은 오늘부터만 영향을 준다 — 시작 전이면 모든 칸, 진행 중이면 휴일명 · 설명 · 점포만 고치고, 지난 날짜가 있는 휴일은 삭제 대신 강제 종료(어제로 끝냄)한다. 등록 · 휴일명 · 설명 · 날짜 · 적용 범위 · 대상 점포 · 예외 점포 · 강제 종료 · 삭제를 한 줄씩 남긴다(BP 휴일 변경 · 종료 정책, 2026-10-26).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `change_id` |  |
| FK | 휴일 | id | `bp_holiday_id` |  |
|  | 변경 항목 | text | `field` |  |
|  | 변경 전 값 | text | `before_value` |  |
|  | 변경 후 값 | text | `after_value` |  |
| FK | 변경자 | id | `changed_by` |  |
|  | 변경 일시 | datetime | `changed_at` | 5년 보존 |

**관계**

- BP 코드 `1` -- `N` 권한 그룹
- 권한 그룹 `1` -- `N` 권한 메뉴
- 메뉴 `1` -- `N` 권한 메뉴
- 관리자 계정 `1` -- `0..1` 권한 그룹 · 연결
- 권한 그룹(관리계정) `0..1` -- `N` 권한 그룹(FA) · 관리
- 공통코드 그룹 `1` -- `N` 상세 코드
- BP 코드 `1` -- `N` 상세 코드(BP전용)
- 메뉴 `0..1` -- `N` 메뉴 · 상하위
- BP 코드 `1` -- `N` BP 휴일
- BP 휴일 `1` -- `N` 휴일 점포 매핑
- 점포 `1` -- `N` 휴일 점포 매핑
- BP 휴일 `1` -- `N` 휴일 예외 점포
- 점포 `1` -- `N` 휴일 예외 점포
- BP 휴일 `0..1` -- `N` BP 휴일 · 원래 휴일(자기 참조)
- BP 휴일 `1` -- `N` BP 휴일 변경 이력
- 관리자 계정 `1` -- `N` BP 휴일 · 등록자
- 관리자 계정 `1` -- `N` BP 휴일 변경 이력 · 변경자
- 플랫폼 공식 휴일은 BP 휴일 캘린더에 조회용으로 표시됨 (데이터 참조는 없고 화면에서만 합침)
- 공통코드 그룹 '서비스' `1` -- `N` 메뉴 · 서비스 코드

### 플랫폼 공식 휴일 `public_holidays` · 엔티티

2000~2100년을 규칙으로 적재하고, 올해·다음 해는 매월 1일 공공 API로 다시 맞춘다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 공식 휴일 ID | id | `public_holiday_id` |  |
|  | 날짜 | date | `holiday_date` | 한 날짜에 한 건 |
|  | 연도 | int | `year` | 2000~2100 |
|  | 휴일명 | text | `name` |  |
|  | 비고 | text | `note` |  |
|  | 출처 | enum | `source` | 규칙 계산·공식 API |
|  | 공식 원본 식별자 | text | `source_ref` | 공식 API일 때만 |
|  | 최종 동기화 일시 | datetime | `synchronized_at` | 공식 API일 때만 |

### 동기화 이력 `public_holiday_synchronization_logs` · 이력

올해·다음 해분을 공식 API로 맞춘 이력이다. 배치 실행 이력을 3팀과 공통 테이블로 둘지 논의 중이며, 공통 테이블로 가면 이 테이블은 없앤다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 동기화 이력 ID | id | `synchronization_id` |  |
|  | 대상 연도 | int | `year` | 올해·다음 해 |
|  | 동기화 일시 | datetime | `synchronized_at` |  |
|  | 등록 건수 | int | `created_count` |  |
|  | 수정 건수 | int | `updated_count` |  |
|  | 삭제 건수 | int | `deleted_count` |  |
|  | 실패 건수 | int | `failed_count` |  |
|  | 오류 정보 | text | `error` |  |
|  | 결과 | enum | `result` | 성공·실패 |

### 엑셀 다운로드 이력 `excel_download_logs` · 이력

모든 화면의 엑셀 요청 한 건이 한 행이다(2026-10-28). 1만 건 미만은 바로 받고, 이상은 예약 생성해 S3 에 올리고 등록한 이메일로 내려받기 링크를 보낸다 — 요청한 본인만, 다 만들어진 뒤 24시간 받는다(기한이 지난 파일은 매일 정리 배치가 S3 에서 지운다). 같은 사람 · 같은 화면은 생성 중이면 새 요청을 받지 않고 1분에 한 번이다. 예약 생성이 실패하면 한 번만 다시 시도한다(권한 · 계정 · 범위로 거부된 4xx 는 다시 하지 않고 바로 실패) — 재시도까지 실패하면(두 번째 실패) 더 시도하지 않고 처리 상태를 실패로 두고 실패 메일을 보낸다. 첫 실패에는 메일을 보내지 않는다. 2년 보존 뒤 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 다운로드 이력 ID | id | `excel_download_id` |  |
| FK | 요청자 | id | `requested_by` | admin_accounts FK |
| FK | 화면(메뉴) | id | `menu_id` | menus FK — 같은 화면 판단 기준 |
| FK | 대상 BP | id | `bp_code_id` | 다룬 BP. BP · 가맹 계정은 소속 BP, 플랫폼 계정은 탭 BP. BP 를 다루지 않는 화면(BP 마스터 목록)은 비움 |
|  | 검색 조건 | json | `search_conditions` | 요청 때의 조건 그대로 |
|  | 건수 | int | `row_count` |  |
|  | 생성 방식 | enum | `delivery_method` | 바로 받기·예약 생성 |
|  | 처리 상태 | enum | `status` | 대기·생성 중·완료·실패 |
|  | 파일명 | text | `file_name` | 예) 점포목록_20261028.xlsx |
|  | 저장소 키 | text | `storage_key` | 예약 생성만, excel-exports/ 아래 |
|  | 시도 횟수 | int | `attempt_count` | 예약 생성만 센다(바로 받기는 0). 시도를 시작할 때 1씩 올린다(최대 2 — 처음 1번 + 재시도 1번). 2에서 실패하거나 4xx(권한 · 계정 · 범위로 거부)면 끝 |
|  | 실패 사유 | text | `failure_reason` |  |
|  | 메일 발송 일시 | datetime | `notified_at` | 완료·실패 메일 |
|  | 만료 일시 | datetime | `expires_at` | 완료 + 24시간 |
|  | 최근 내려받은 일시 | datetime | `downloaded_at` | 링크로 받은 시각 |
|  | 요청 일시 | datetime | `requested_at` | 2년 보존 |
|  | 생성 시작 일시 | datetime | `started_at` | 이번 시도를 시작한 시각. 멈춘 작업 판단 기준 |
|  | 완료 일시 | datetime | `completed_at` |  |
|  | 범위 지문 | text | `scope_key` | 만들 때 요청자가 볼 수 있던 범위(플랫폼 여부 · 대상 BP · 전체 점포 · 매핑 점포). 받을 때 지금 범위와 다르면 막는다 |

**관계**

- 관리자 계정 `1` -- `N` 엑셀 다운로드 이력 · 요청자
- 메뉴 `1` -- `N` 엑셀 다운로드 이력 · 화면
- BP 코드 `0..1` -- `N` 엑셀 다운로드 이력 · 대상 BP

---

## 시설물·장비 관리

가맹점(점포)에 있는 시설물·장비의 데이터를 관리하는 영역이다(1.5차). 시설물·장비는 점포에 오래 두고 한 대씩 구매 · 설치 · 점검 · 수리 이력을 관리하는 자산이고, 소모품은 담지 않는다. 재무(자산 · 비용 · 전표)와는 잇지 않고 소유(본사 · 가맹점)도 구분하지 않는다. 근거는 claude.ai 문서 「시설물·장비 관리 정책서」(시설물·장비 관리 PL-1~7, 시설물·장비 수리 이력 PL-1~4)와 목업 `docs/mockup/stores/facilities*` · `repairs*` 다. `facilities` · `facility_documents` 는 api 마이그레이션 `20261111153316_team1_facilities` 의 DDL 과 같다(2026-11-11). 수리 이력 · 교체 부품은 아직 DDL 이 없어 논리 모델로만 둔다(물리 ERD 에 넣지 않는다).

- 시설물·장비는 점포 하나에 속하고 등록 뒤 점포를 바꿀 수 없다. 장비를 옮기면 새로 등록하고 기존 건은 폐기한다.
- 운영상태(`FACILITY_STATUS`, 플랫폼고정 · `OPERATING` 운영 · `STORED` 보관 · `DISPOSED` 폐기)가 「운영」인 것만 새 수리 이력 · 점검 대상이다. 보관 · 폐기로 바꿔도 지난 이력은 남는다.
- 그룹은 공통코드 그룹 「점포 시설물」(`STORE_FACILITY`) · 「점포 장비」(`STORE_EQUIPMENT`)(플랫폼제공) 가운데 하나이고, 분류는 고른 그룹의 상세 코드다. 점검 주기는 `INSPECTION_CYCLE`(플랫폼제공 · `DAILY` 매일 · `WEEKLY` 매주 · `MONTHLY` 매월 · `AS_NEEDED` 수시)이다. 그룹 이름은 확정이다(2026-11-11) — 점검 주기는 그룹 코드 20자 제한으로 제안 `FACILITY_INSPECTION_CYCLE` 대신 `INSPECTION_CYCLE` 로 정했다.
- 수리 이력 · 점검 결과가 하나라도 있는 시설물·장비는 삭제할 수 없다(폐기로 바꾼다). 삭제는 모두 `is_deleted` 논리 삭제다.
- 일괄 등록(PL-7)은 엑셀을 검증한 뒤 `facilities` 행을 한꺼번에 만든다. 업로드 기록 테이블은 두지 않는다.

### 시설물·장비 `facilities` · 중심

점포에 있는 시설물·장비 한 대(한 곳)다. 필수는 점포 · 시설물/장비명 · 운영상태 · 그룹 · 분류 다섯 칸이고 나머지는 선택이다. 총금액은 단가 × 수량으로 서버가 계산해 넣고 화면에서 입력하지 않는다. 관리 담당자는 그 점포의 재직 직원(3팀 `staff_members`)이고, 외래키는 마이그레이션 SQL 에만 건다(Prisma 는 정수 칸).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 시설물·장비 ID | id | `facility_id` |  |
| FK | 점포 | id | `store_id` | stores FK, 등록 뒤 변경 불가, 폐점 점포에는 등록 불가 |
|  | 시설물/장비명 | text | `name` | 1~100자 |
|  | 운영상태 코드 | code | `facility_status_code` | 공통코드 `FACILITY_STATUS`(플랫폼고정 · 운영 · 보관 · 폐기), 처음 값 운영 |
|  | 그룹 | code | `facility_group_code` | 공통코드 그룹 코드 `STORE_FACILITY` · `STORE_EQUIPMENT` 중 하나 |
|  | 분류 코드 | code | `facility_category_code` | 고른 그룹의 상세 코드(점포 BP 의 행). 미사용으로 바뀐 분류도 지금 값으로 남는다 |
|  | 메모 | text | `memo` | 줄바꿈 · 공백 포함 200자까지 |
|  | 브랜드 | text | `brand` | 100자까지 |
|  | 제조사 | text | `manufacturer` | 100자까지 |
|  | Serial number | text | `serial_number` | 100자까지 |
|  | 설치 위치 | text | `installation_location` | 100자까지 |
|  | 구매처 | text | `vendor_name` | 100자까지 |
|  | 구매처 전화번호 | text | `vendor_phone` | 숫자 9~12자리(세 칸을 이어 저장) |
|  | 영업사원 | text | `sales_representative_name` | 50자까지 |
|  | 영업사원 전화번호 | text | `sales_representative_phone` | 숫자 9~12자리 |
|  | 단가 | int | `unit_price_amount` | 원 단위 정수, 10자리까지 |
|  | 수량 | int | `quantity` | 1~9,999, 기본 1 |
|  | 총금액 | int | `total_amount` | 단가 × 수량, 서버 계산(입력 불가). 단가가 없으면 비운다 |
|  | 부가세 포함 여부 | bool | `is_vat_included` | 기본 true, 단가 · 총금액에 적용 |
|  | 구매일 | date | `purchase_date` |  |
|  | 설치일 | date | `installation_date` | 구매일보다 앞설 수 없다 |
|  | 사용 유효기한 | date | `usage_expiry_date` |  |
|  | 품질 보증기한 | date | `warranty_expiry_date` |  |
| FK | 관리 담당자 | id | `manager_staff_member_id` | staff_members FK(3팀, 같은 점포 재직 직원). 외래키는 SQL 에만 |
|  | 관리 담당자 전화번호 | text | `manager_phone` | 숫자 9~12자리. 담당자를 고르면 휴대폰 번호로 채운다 |
|  | 점검 주기 코드 | code | `inspection_cycle_code` | 공통코드 `INSPECTION_CYCLE`(플랫폼제공 · 매일 · 매주 · 매월 · 수시), 점포 BP 의 행 |
|  | 점검 비고 | text | `inspection_note` | 200자까지 |
|  | A/S센터 우편번호 | text | `service_center_zip_code` | 5자리, 공통 주소 검색 결과. 기본주소와 함께 채운다 |
|  | A/S센터 기본주소 | text | `service_center_address` | 공통 주소 검색 결과, 200자까지 |
|  | A/S센터 상세주소 | text | `service_center_address_detail` | 100자까지, 기본주소가 있을 때만 |
|  | A/S센터 전화번호 | text | `service_center_phone` | 숫자 9~12자리 |
|  | 삭제 여부 | bool | `is_deleted` | 수리 이력 · 점검 결과가 있으면 삭제 불가 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 시설물·장비 문서 `facility_documents` · 엔티티

시설물·장비의 문서 3종(사용 매뉴얼 · 주의사항 · 제품 보증서) 파일 정보다. 파일 자체는 파일 저장소에 두고 저장 위치만 담는다. 종류마다 1개라 삭제되지 않은 행은 (시설물·장비, 문서 종류)마다 하나다(부분 유일). 파일을 바꾸면 기존 행을 삭제 처리하고 새 행을 만든다. 행을 고치지 않으므로 수정 일시 · 수정자가 없다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 문서 ID | id | `facility_document_id` |  |
| FK | 시설물·장비 | id | `facility_id` | facilities FK |
|  | 문서 종류 | enum | `document_kind` | 사용 매뉴얼 · 주의사항 · 제품 보증서 |
|  | 파일 이름 | text | `file_name` | 1~255자 |
|  | 파일 종류 | enum | `file_type` | JPG · PNG · PDF(3팀 첨부와 같은 enum `attachment_file_type`), 파일 내용으로 확인 |
|  | 파일 크기 | int | `size_bytes` | 10MB 이하 |
|  | 저장 위치 | text | `storage_key` | 파일 저장소 키(facilities/{facility_id}/…), 공개 주소 아님, 행마다 고유 |
|  | 삭제 여부 | bool | `is_deleted` | 교체 · 빼기 시 true, 파일은 남긴다 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 수리 이력 `facility_repairs` · 중심

시설물·장비 한 건의 고장 · 수리 기록이다. 한 시설물·장비에 여러 건을 남긴다. 수리 이력의 점포는 대상 시설물·장비의 점포라 따로 두지 않는다. 등록 뒤 대상을 바꿀 수 없고, 운영상태가 「운영」인 시설물·장비로만 새로 등록한다(앱 검사).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 수리 이력 ID | id | `facility_repair_id` |  |
| FK | 시설물·장비 | id | `facility_id` | facilities FK, 등록 뒤 변경 불가 |
|  | 고장 내용 | text | `failure_description` | 1~200자 |
|  | 고장 원인 | text | `failure_cause` | 1~200자 |
|  | 고장 일자 | date | `failure_date` |  |
|  | 수리 일자 | date | `repair_date` | 고장 일자보다 앞설 수 없다, 선택 |
|  | 수리기사명 | text | `technician_name` | 50자까지 |
|  | 수리기사 전화번호 | text | `technician_phone` | 숫자 9~12자리 |
|  | 수리비 | int | `repair_cost_amount` | 원 단위 정수, 10자리까지 |
|  | 부가세 포함 여부 | bool | `is_vat_included` | 기본 true |
|  | 수리비 결제 수단 코드 | code | `repair_payment_method_code` | 공통코드 `REPAIR_PAYMENT_METHOD`(플랫폼고정 · 현금 · 계좌이체 · 신용카드 · 기타) |
|  | 삭제 여부 | bool | `is_deleted` | 교체 부품 줄도 함께 삭제 표시 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 교체 부품 `facility_repair_parts` · 엔티티

수리 이력 한 건에서 바꾼 부품 줄이다. 선택 입력이라 줄이 없어도 된다. 화면에서 줄을 더하고 빼며 [저장]할 때 한꺼번에 반영한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 교체 부품 ID | id | `facility_repair_part_id` |  |
| FK | 수리 이력 | id | `facility_repair_id` | facility_repairs FK |
|  | 부품명 | text | `part_name` | 1~50자 |
|  | 수량 | int | `quantity` | 1 이상, 선택 |
|  | 표시 순서 | int | `sort_order` | 화면 줄 순서 |
|  | 삭제 여부 | bool | `is_deleted` | 줄을 빼거나 수리 이력을 지우면 true |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

## 기초정보관리 · 상품

BP 가 판매 상품 · 옵션 · 상품 리스트의 기준 데이터를 관리하는 영역이다(2차). 근거는 정책서 `docs/raw/2026-11-26-기초정보-정책서.md`(PL-1 ~ 48 · 10장 영문 식별자 초안) · `okf/master.md` · 목업 `docs/mockup/master/` · 데모 `docs/demo/master/`(2026-11-30) 다. 아직 api DDL 이 없어 논리 모델로만 둔다(물리 ERD 에 넣지 않는다). 테이블 이름은 정책서 10장 초안을 복수형으로 쓰고, 초안에 없는 것(이미지 · 연결 · 즐겨찾기 등)은 이 문서가 제안한다.

- 기초 정보는 BP 하나에 한 벌이다(PL-1). 상품 · 옵션 상품 · 상품 리스트 · 카테고리 리스트 · 가격 리스트는 모두 `bp_code_id` 를 갖고, 화면에 BP 선택칸이 없다.
- 단위 상품은 단일 상품 · 세트 상품이다(PL-46). 세트만 연결 상품(단일 상품)을 두고, 같은 상품이 두 개면 두 번 연결한다(수량 칸 없음).
- 옵션은 단위 상품마다 만드는 옵션 SET 에 옵션 상품을 넣는다(B안, PL-12). 세트는 「세트 공통」 SET 과 연결 상품 줄마다의 SET 으로 나눈다(PL-47). 옵션 상품 관리의 「쓰는 단위 상품」은 따로 저장하지 않고 옵션 줄에서 거꾸로 센다.
- 점포는 상품 리스트 방식 하나만 쓴다(2026-12-11 사용자 결정 - 옛 PL-6 「단위 상품 방식 · 상품 리스트 방식 중 하나」를 없앴다). BP 마다 하나인 표준 상품 리스트(`product_lists.is_standard`)는 단위 상품이 자동으로 담기고, 점포-상품 리스트 매핑 없이 모든 점포가 기본 · 기간 상품 리스트로 고른다. 그 점포에 보이는 단위 상품은 단위 상품 점포 매핑(대상 점포 - 전체이거나 그 점포를 고름)으로 가른다. 다른 상품 리스트는 점포 상품 리스트(「기초정보관리 · 카테고리 · 가격 · 점포 적용」)로 매핑한다.
- 상품에 붙이는 뱃지(NEW · BEST · 추천 · ICED · HOT 등)는 공통코드가 아니라 BP 가 「상품 뱃지 관리」에서 등록한 상품 뱃지(`product_badges`)이고, 상품마다 최대 3개까지 고른다(`product_badge_mappings`, 2026-12-16 사용자 지정). 2026-12-09 회의의 마케팅 표시(`PRODUCT_MARKETING`) · 온도(`PRODUCT_TEMPERATURE`) 공통코드 칸을 이것으로 바꿨다(2026-12-15 사용자 지정). 상품 분류 칸은 없앴다 — 상품은 표준 카테고리에 배정한다(2026-12-15 데모 대조, 2026-12-16 사용자 결정 - PL-5 · PL-11).

### 단위 상품 `products` · 중심

판매하는 상품 하나다(PL-10 · 11). 새 상품은 비활성이고(PL-13), 한 번도 활성화하지 않은 상품만 행을 지운다(PL-14 — 근로계약 작성 중처럼 남길 기록이 없어서다, 쟁점 4). 활성화했던 상품은 비활성으로 돌린다. 그래서 삭제 표시(`is_deleted`)를 두지 않는다. 표준가격은 필수이고 가격 적용 순서의 마지막이다(PL-30 · 34).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 단위 상품 ID | id | `product_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 상품 코드 | text | `product_code` | PD+6자리, 자동 채번 · 변경 불가, BP 안 고유 |
|  | 상품 유형 | enum | `product_type` | `SINGLE` 단일 상품 · `SET` 세트 상품, 기본 단일. 세트 → 단일은 연결 상품을 모두 빼야 한다. 세트는 연결 상품이 1줄 이상이어야 저장된다 |
|  | 상품명 | text | `name` | 1~50자 |
|  | 영어 이름 | text | `name_en` | 다국어 이름, 선택 |
|  | 중국어 간체 이름 | text | `name_zh_hans` | 선택 |
|  | 중국어 번체 이름 | text | `name_zh_hant` | 선택 |
|  | 일본어 이름 | text | `name_ja` | 선택 |
|  | 상품소개 | text | `description` | 선택, 50자까지. 비우면 null(2026-12-16 사용자 지정, 전 「설명」 필수 1~200자) |
|  | 과세 구분 | enum | `tax_type` | `TAXABLE` 과세(가격에 VAT 포함) · `EXEMPT` 면세 · `NON_TAXABLE` 비과세. 기본 `TAXABLE` |
|  | 표준가격 | int | `standard_price_amount` | 0 이상 원 단위 정수, 필수. 0 은 무료 |
|  | 활성 여부 | bool | `is_active` | 처음 false(PL-13) |
|  | 전체 점포 여부 | bool | `is_all_stores` | 대상 점포(PL-15), 기본 true — true 면 표준 상품 리스트를 고른 모든 점포, false 면 단위 상품 점포 매핑의 점포만(2026-12-09 회의 「기본 전체」를 담으려고 이 문서가 제안, 이름은 관리자 · 휴일의 `is_all_stores` 와 같다) |
|  | 처음 활성화 일시 | datetime | `first_activated_at` | 비어 있을 때만 행을 지울 수 있다(PL-14) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 단위 상품 이미지 `product_image_files` · 엔티티

단위 상품의 목록 이미지 1장이다(PL-11). 파일은 파일 저장소에 두고 저장 위치만 담는다. 삭제되지 않은 행은 상품마다 하나다(부분 유일). 바꾸면 기존 행을 삭제 처리하고 새 행을 만든다(점포 대표 이미지 `store_image_files` 와 같은 방식).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 이미지 ID | id | `product_image_file_id` |  |
| FK | 단위 상품 | id | `product_id` | products FK |
|  | 파일 이름 | text | `file_name` | 1~255자 |
|  | 파일 종류 | enum | `file_type` | JPG · PNG |
|  | 파일 크기 | int | `size_bytes` | 5MB 이하 |
|  | 저장 위치 | text | `storage_key` | 파일 저장소 키, 행마다 고유 |
|  | 삭제 여부 | bool | `is_deleted` | 교체 · 빼기 시 true |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 상품 뱃지 `product_badges` · 중심

상품 뱃지 관리에서 BP 가 등록하는 뱃지다(2026-12-15 사용자 지정). 분류(마케팅 · 속성)는 없앴다(2026-12-16 사용자 지정). 상품 등록 · 수정의 「상품 뱃지」에서 최대 3개까지 고르고, 상품 상세와 주문 화면에 고른 색 바탕 · 흰 글자로 보인다. BP 가 생길 때 기본 뱃지 다섯(NEW `#00875f` · BEST `#d78700` · 추천 `#af5fd7` · ICED `#0087d7` · HOT `#d70000`)을 활성 행으로 미리 만들고, 기존 BP 는 이관할 때 만든다(2026-12-16 사용자 지정). 기본 뱃지도 여느 행과 같아 따로 표시하는 칸이 없다. 단 상품이 있는지는 단위 상품 뱃지 매핑으로 본다(화면에 상품을 보이지는 않는다, 2026-12-16). 단 상품이 있으면 삭제할 수 없고, 없으면 논리 삭제한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 상품 뱃지 ID | id | `product_badge_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 명칭 | text | `name` | 1~10자. 공백 · 대소문자를 뺀 이름이 BP 안에서 겹치지 않는다. 지운 뱃지는 빼고 본다 — 부분 고유(`WHERE NOT is_deleted`) |
|  | 색상 | text | `color` | `#rrggbb` 소문자, 필수. 화면의 256색 판에서 하나 고른 값 |
|  | 활성 여부 | bool | `is_active` | 기본 true. 비활성이면 상품에서 새로 고를 수 없고, 이미 단 상품에는 남는다 |
|  | 삭제 여부 | bool | `is_deleted` | 단 상품(매핑 행)이 있으면 삭제 불가 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 단위 상품 뱃지 매핑 `product_badge_mappings` · 엔티티

단위 상품에 단 뱃지 한 줄이다(N:N, 2026-12-15 사용자 지정). 한 상품에 최대 3개까지 달 수 있고 이미 단 비활성 뱃지도 센다(2026-12-16 사용자 지정) - 앱이 검사한다. 빼면 행을 지우고, 한 번도 활성화하지 않은 상품을 지우면 함께 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 단위 상품 | id | `product_id` | products FK |
| PK·FK | 상품 뱃지 | id | `product_badge_id` | product_badges FK, 같은 BP 의 뱃지. 새로 고르는 것은 활성만 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 연결 상품 `product_components` · 엔티티

세트 상품을 이루는 단일 상품 한 줄이다(PL-46). 수량 칸이 없어 같은 상품이 두 개면 두 줄이고, 줄 순서로 「아메리카노 1」 · 「아메리카노 2」 번호를 붙인다. 연결은 재고 차감에만 쓰고 연결 상품의 가격 · 옵션 · 카테고리 · 매핑은 바꾸지 않는다. 줄을 빼면 행을 지우고 그 줄의 옵션 SET 도 함께 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 연결 상품 ID | id | `product_component_id` |  |
| FK | 세트 상품 | id | `product_id` | products FK, `product_type` = SET 인 상품 |
| FK | 연결 상품 | id | `component_product_id` | products FK, `product_type` = SINGLE 인 상품만(세트 안에 세트 없음) |
|  | 표시 순서 | int | `display_order` | 연결한 순서, 묶음 번호(「아메리카노 1」)를 이 순서로 매긴다 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 옵션 상품 `option_products` · 중심

옵션 상품 관리에 한 번 등록하는 옵션이다(PL-12 · 44). 단위 상품 목록 · 상품 리스트 · 카테고리에는 나오지 않는다. 단위 상품 등록의 「새 옵션으로 등록」은 상품을 저장할 때 이 행을 만든다(코드 채번 · 활성). 쓰는 단위 상품(옵션 줄)이 있으면 삭제할 수 없다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 옵션 상품 ID | id | `option_product_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 옵션 코드 | text | `option_product_code` | OP+6자리, 자동 채번 · 변경 불가, BP 안 고유 |
|  | 옵션 상품명 | text | `name` | 1~30자. 공백 · 대소문자를 뺀 이름이 BP 안에서 겹치지 않는다(PL-44). 지운 옵션은 빼고 본다 — 부분 고유(`WHERE NOT is_deleted`) |
|  | 기본 추가 가격 | int | `extra_price_amount` | 0 이상 원 단위 정수. 바꾸면 따로 바꾸지 않은 옵션 줄(`product_options.is_price_overridden` 이 false)에만 반영(PL-45, 잠정 문의 Q3) |
|  | 활성 여부 | bool | `is_active` | 비활성이면 옵션 SET 에서 새로 고를 수 없고 부가서비스에 보이지 않는다. 즐겨찾기에서 빠진다 |
|  | 삭제 여부 | bool | `is_deleted` | 쓰는 옵션 줄이 있으면 삭제 불가 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 즐겨찾기 옵션 `option_product_favorites` · 엔티티

단위 상품 등록 · 수정의 옵션 칸에 칩으로 먼저 보이는 옵션 상품과 그 순서다(UI 보완안, 2026-11-30). 옵션 상품 관리에서 넣고 빼며 끌어서 순서를 바꾼다. 10개까지이고 활성 옵션만 넣는다. BP 공통 목록으로 두었다 — 계정마다 둘지는 1팀 확인이 필요하다(목업 Q1). 빼면 행을 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 즐겨찾기 ID | id | `option_product_favorite_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK. 계정마다면 `admin_account_id` 로 바꾼다(Q1) |
| FK | 옵션 상품 | id | `option_product_id` | option_products FK, (BP, 옵션 상품) 고유 |
|  | 표시 순서 | int | `display_order` | 1~10 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 옵션 SET `product_option_sets` · 엔티티

단위 상품의 옵션 묶음이다(PL-12). 단일 상품은 연결 상품 없이 SET 만 두고, 세트 상품은 연결 상품 줄을 비우면 「세트 공통」, 채우면 그 연결 상품 묶음의 SET 이다(PL-47). 연결 상품의 SET 을 「가져오기」로 고르면 이 상품의 SET 으로 복사하고 그 뒤로 따라가지 않는다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 옵션 SET ID | id | `product_option_set_id` |  |
| FK | 단위 상품 | id | `product_id` | products FK |
| FK | 연결 상품 | id | `product_component_id` | product_components FK, 비면 세트 공통(단일 상품은 늘 비움). 그 상품의 연결 줄이어야 한다 |
|  | SET 이름 | text | `name` | 1~30자, 필수 |
|  | 필수선택 여부 | bool | `is_required` |  |
|  | 다중선택 여부 | bool | `is_multiple` | false 면 한 옵션만 고르고, 수량을 가진 옵션도 하나뿐이다(잠정) |
|  | 노출 순서 | int | `display_order` |  |
|  | 사용 여부 | bool | `is_active` | SET 상태 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 옵션 `product_options` · 엔티티

옵션 SET 안의 옵션 한 줄 — 어떤 옵션 상품을 얼마에 넣는지다(PL-12 · 44 · 45). 옵션 상품 관리의 「쓰는 단위 상품」은 이 표에서 옵션 상품으로 거꾸로 센다. 수량입력(2026-11-27 사용자 지정)은 최대 수량 하나로 가른다. 기본 수량(2026-12-10 사용자 지정, 2026-12-11 데모 기준 확정)은 주문 화면이 시작하는 수량이고, 넣으면 그 옵션이 기본 선택이 된다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 옵션 ID | id | `product_option_id` |  |
| FK | 옵션 SET | id | `product_option_set_id` | product_option_sets FK |
| FK | 옵션 상품 | id | `option_product_id` | option_products FK, 한 SET 안 고유 |
|  | 추가 가격 | int | `extra_price_amount` | 0 이상, 늘 값을 저장한다 — 옵션을 고르면 옵션 상품의 기본 추가 가격을 복사해 채우고, 비우면 0원이다(2026-12-15 사용자 결정, 데모 방식). 기본 수량이 없으면 수량과 상관없이 한 번, 있으면 기본 수량을 넘긴 개수마다 더한다(`default_quantity`) |
|  | 추가 가격 직접 수정 여부 | bool | `is_price_overridden` | 기본 false. 이 상품에서 추가 가격을 바꾸면 true. false 인 줄만 옵션 상품의 기본 추가 가격을 바꿀 때 함께 바뀐다(PL-45 잠정, 2026-12-15 사용자 결정) |
|  | 최대 수량 | int | `max_quantity` | 1~99(잠정). 비면 수량 선택 없음, 값이 있으면 주문 화면 [−] n [+] 의 상한 |
|  | 기본 수량 | int | `default_quantity` | 최대 수량이 있을 때만, 1 ~ 최대 수량. 넣으면 `is_default` 가 켜진다(SET 마다 하나). `is_default` 가 false 면 비운다 — 기본을 끄거나 같은 SET 의 다른 옵션으로 옮기면 함께 지운다. 기본 수량만큼은 상품 금액에 들어 있고 넘긴 개수마다 추가 가격을 더한다(2026-12-11 확정) |
|  | 기본 선택 여부 | bool | `is_default` | SET 마다 하나만(UI 보완안) |
|  | 노출 순서 | int | `display_order` |  |
|  | 사용 여부 | bool | `is_active` | 옵션 상태 — 끄면 부가서비스에 보이지 않는다 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 단위 상품 점포 매핑 `product_store_mappings` · 엔티티

단위 상품의 대상 점포(PL-15, N:N)로 고른 점포 한 줄이다. `products.is_all_stores` 가 false 일 때만 행을 둔다. 표준 상품 리스트를 고른 점포에는 대상 점포가 전체이거나 그 점포를 고른 단위 상품만 보인다(2026-12-11 사용자 결정 - 옛 「단위 상품 방식 점포만 고르고 방식을 바꾸면 행을 지운다」는 상품 방식과 함께 없앴다). 본사 점포 · 폐점 점포는 새로 넣지 않는다(PL-3). 풀면 행을 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 단위 상품 | id | `product_id` | products FK |
| PK·FK | 점포 | id | `store_id` | stores FK, 그 BP 의 미운영 · 운영 점포(`is_hq` 아님) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 상품 리스트 `product_lists` · 중심

단위 상품 여러 개를 묶어 점포에 통째로 적용하는 단위다(PL-16). 새 리스트는 비활성으로 만들고 상세에서 상품을 넣는다. 점포에 매핑된 리스트는 지울 수 없고, 아니면 논리 삭제하며 붙은 카테고리 리스트 · 가격 리스트도 함께 지운다(PL-19, 쟁점 8). 표준 상품 리스트(`is_standard`)는 BP 마다 한 줄이고 지울 수 없다. BP 가 생길 때 빈 채로 만들고, 기존 BP 는 이관할 때 한 줄씩 만들어 그 BP 의 단위 상품을 모두 담는다(2026-12-14) — 단위 상품을 등록하면 자동으로 담기고 직접 넣고 뺄 수 없으며, 상품 리스트 목록에는 보이지 않는다. 카테고리는 표준 카테고리, 일반 가격은 표준가격이라 붙는 가격 리스트는 프로모션뿐이다(2026-12-09 회의 · 2026-12-11 사용자 결정).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 상품 리스트 ID | id | `product_list_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 표준 상품 리스트 여부 | bool | `is_standard` | true 인 행은 BP 마다 하나, 지울 수 없다(`category_lists.is_standard` 와 같은 모양) |
|  | 리스트명 | text | `name` | 1~50자. 표준은 「표준 상품 리스트」 |
|  | 활성 여부 | bool | `is_active` | 처음 false. 점포의 노출 조건(PL-38). 표준 상품 리스트(`is_standard`)는 늘 true 이고 바꿀 수 없다 — 켤 화면이 없다(2026-12-14 사용자 결정) |
|  | 삭제 여부 | bool | `is_deleted` | 점포 상품 리스트가 있으면 삭제 불가 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 상품 리스트 상품 `product_list_items` · 엔티티

상품 리스트에 담은 단위 상품이다(N:N). 넣어도 가격 줄은 만들지 않는다 — 가격 리스트 화면에 빈 칸 줄로 보일 뿐이다(PL-18). 빼면 행을 지우고, 그 리스트의 가격 리스트 가격 줄과 카테고리 리스트 배정도 함께 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 상품 리스트 | id | `product_list_id` | product_lists FK |
| PK·FK | 단위 상품 | id | `product_id` | products FK |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 상품 변경 이력 `product_change_histories` · 이력

상품 기본 칸 · 옵션 SET · 옵션 줄이 바뀔 때 칸마다 기록하는 표다(2026-12-24 사용자 결정, api `20261224131121_team1_base_info_histories`). 과세 구분 · 상품 유형처럼 가격에 영향을 주는 칸과 표시 칸을 모두 기록한다. 표준가격은 가격 변경 이력에 기록한다. 사용 · 미사용 전환과 삭제는 칸 이름 없이 사건 한 행이고, 등록 · 이관의 사용 여부는 `is_active` 칸 한 행이다. 옵션 상품 기본 추가 가격을 옵션 줄에 반영하면 「옵션 상품 가격 반영」 사건이다. 옵션 SET · 옵션 줄 · 옵션 상품 ID 는 외래키 없이 값만 기록한다(SET · 줄은 삭제된다). 보는 화면 · 조회 API 는 없다 - 추적용으로 데이터만 유지하고, 개발자가 DB 로 확인한다. 보존 5년이다. 삭제하지 않는다 - 한 번도 활성화하지 않은 상품을 삭제할 때만 그 상품 것을 함께 삭제한다. 마이그레이션이 지금 값을 이관 사건으로 한 번 넣는다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 상품 변경 이력 ID | id | `product_change_history_id` |  |
|  | 저장 묶음 | uuid | `change_batch_id` | 저장 한 번에 생긴 줄(세 이력 표 공통)이 같은 값 |
|  | 사건 | enum | `change_type` | `product_change_type` MIGRATION · CREATE · UPDATE · DELETE · ACTIVATE · DEACTIVATE · OPTION_PRODUCT_PRICE(이관 · 등록 · 수정 · 삭제 · 사용 · 미사용 · 옵션 상품 가격 반영) |
| FK | 단위 상품 | id | `product_id` | products FK |
|  | 상품코드 | text | `product_code` | 그 시각 값 |
|  | 상품명 | text | `product_name` | 그 시각 값 |
|  | 바뀐 대상 | enum | `target_type` | `product_change_target` PRODUCT · OPTION_SET · OPTION(상품 · 옵션 SET · 옵션) |
|  | 옵션 SET ID | id | `product_option_set_id` | 외래키 없음, 옵션 SET · 옵션 대상만 |
|  | 옵션 SET 이름 | text | `option_set_name` | 그 시각 값 |
|  | 옵션 줄 ID | id | `product_option_id` | 외래키 없음, 옵션 대상만 |
|  | 옵션 상품 ID | id | `option_product_id` | 외래키 없음, 옵션 대상은 필수 |
|  | 옵션 상품명 | text | `option_product_name` | 그 시각 값 |
|  | 바뀐 칸 | text | `field_name` | DB 칸 이름(`name` · `tax_type` · `extra_price_amount` 등), 삭제 · 사용 · 미사용 줄은 비움 |
|  | 이전 값 | text | `before_value` | 글자, 비면 빈 칸이었거나 새로 생김 |
|  | 새 값 | text | `after_value` | 글자, 비면 빈 칸으로 바꿈 |
|  | 변경 일시 | datetime | `changed_at` |  |
| FK | 변경자 | id | `changed_by` | admin_accounts FK, 이관 줄만 비움 |

## 기초정보관리 · 카테고리 · 가격 · 점포 적용

상품을 묶는 카테고리 트리, 상품 리스트에 붙는 가격 리스트, 점포가 어떤 상품 · 가격을 쓰는지 정하는 점포 적용과 점포 설정이다(2차, PL-6 · 7 · 17 · 20 ~ 43). 근거와 논리 모델로만 두는 까닭은 「기초정보관리 · 상품」과 같다.

- 카테고리 리스트 · 가격 리스트는 점포에 직접 매핑하지 않고 상품 리스트를 따라간다(PL-7). 표준 카테고리는 상품 리스트가 없는 카테고리 리스트 한 줄이다.
- 트리는 2단계다(PL-20). 상품은 어느 단계에도 배정할 수 있지만, UI 보완안은 2단계가 있는 1단계에 배정하지 않는다(2026-11-27 사용자 지정, 앱 검사 — 1팀 확인 필요). 리스트 · 분류 삭제는 실제 삭제이고 배정도 함께 지운다(PL-27).
- 가격은 부가서비스마다 프로모션 → 일반 → 표준가격 순이다(PL-34). 빈 칸은 행이 없거나 값이 비어 다음 순위로 넘어가고, 0 은 무료다(PL-33). 프로모션 상태(대기 · 진행 중 · 종료)는 기간으로 셈해 저장하지 않는다(PL-35).
- 모든 가격 변경은 가격 변경 이력에 기록하고 삭제하지 않는다(PL-37, 한 번도 활성화하지 않은 상품을 삭제할 때만 함께 삭제). 가격 리스트의 등록 · 기간 · 기준 가격 리스트 변경과 삭제는 가격 리스트 이력에 기록한다(2026-12-24).
- 점포 설정(판매 상태 · 품절 · 분류 사용)은 기초 정보를 고쳐도 덮이지 않는다(PL-41 · 42). 「안 보이는 상품과 이유」(PL-39)는 저장하지 않고 노출 조건 다섯 가지로 셈한다.
- 부가서비스는 1팀 공통코드 `SERVICE`(POS · KIOSK · 테이블오더 · 픽업오더 · QR오더)다.

### 카테고리 리스트 `category_lists` · 중심

분류 트리 한 벌이다. 표준 카테고리는 BP 마다 하나로 BP 가 생길 때 빈 채로 만들고 지우지 않는다(PL-23). 카테고리 리스트는 상품 리스트와 1:1 이고 배정 후보는 그 리스트의 상품뿐이다(PL-25). 카테고리 리스트를 지우면 행과 분류 · 배정을 모두 지운다(PL-27). 복사하면 분류 구조(1 · 2단계 · 사용 여부 · 순서) · 상품 배정 · 분류 안 상품 순서 · 사용 여부를 그대로 옮기고, 리스트 코드 · 분류 코드는 새로 채번한다. 붙일 상품 리스트는 카테고리 리스트가 없는 것만 고르고, 그 상품 리스트에 없는 상품의 배정은 빠진다(2026-12-15 데모 대조).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 카테고리 리스트 ID | id | `category_list_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
|  | 표준 카테고리 여부 | bool | `is_standard` | true 인 행은 BP 마다 하나, 지울 수 없다 |
| FK | 상품 리스트 | id | `product_list_id` | product_lists FK, 표준이면 비움 · 아니면 필수, 고유(1:1). 표준 상품 리스트는 카테고리 리스트를 두지 않고 표준 카테고리를 쓴다 |
|  | 리스트 코드 | text | `category_list_code` | CT+6자리, 자동 채번 · 변경 불가 |
|  | 리스트명 | text | `name` | 1~30자, BP 안 고유 — 등록 · 수정 · 복사 모두 같은 이름을 막는다(2026-12-15 사용자 결정). 표준은 「표준 카테고리」 |
|  | 사용 여부 | bool | `is_active` | 리스트 상태 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 분류 `categories` · 엔티티

카테고리 리스트 안의 분류 하나다(PL-20 · 21). 1단계는 상위가 비고 2단계는 같은 리스트의 1단계를 가리킨다. 노출 순서는 1단계끼리, 같은 1단계 안 2단계끼리 정한다(끌어서 순서 바꾸기, UI 보완안). 미사용 분류에도 배정할 수 있다. 1단계에 직접 배정한 상품이 있으면 2단계를 만들 수 없다 — 그 상품을 모두 빼야 한다(2026-12-15 데모 대조). 지우면 행과 하위 분류 · 배정을 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 분류 ID | id | `category_id` |  |
| FK | 카테고리 리스트 | id | `category_list_id` | category_lists FK |
| FK | 상위 분류 | id | `parent_category_id` | categories FK, 1단계는 비움. 같은 리스트의 1단계만 |
|  | 단계 | int | `depth` | 1 · 2 |
|  | 분류 코드 | text | `category_code` | 자동 채번, 변경 불가. 표준 카테고리는 SC+4자리, 카테고리 리스트는 CL+4자리를 BP 안 모든 카테고리 리스트에 걸쳐 이어 채번한다(리스트마다 1부터 다시 세지 않는다) |
|  | 분류명 | text | `name` | 1~30자 |
|  | 사용 여부 | bool | `is_active` | 미사용도 배정 가능 — 카테고리 정보 관리 배정은 막지 않고, 상품 등록 · 수정 화면만 미사용 2단계를 고를 수 없게 막는다(2026-12-15 사용자 결정). 미사용 분류(또는 미사용 1단계의 2단계)에만 배정된 상품은 미배정으로 센다 |
|  | 노출 순서 | int | `display_order` | 형제 분류 사이 순서 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 분류 상품 배정 `category_products` · 엔티티

분류에 배정한 단위 상품이다(PL-22, N:N). 한 상품을 여러 분류에 둘 수 있고, 배정하지 않은 상품은 부가서비스에 보이지 않는다(미배정 — 점포가 그 리스트의 「카테고리 사용」(`store_product_lists.is_category_used`)을 끈 경우는 빼고, 쟁점 3). 미사용 분류(또는 미사용 1단계의 2단계)에만 배정된 상품도 미배정으로 센다 — 셈이라 저장하지 않는다. 카테고리 리스트의 배정 후보는 그 상품 리스트에 담긴 상품뿐이다. 빼면 행을 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 분류 | id | `category_id` | categories FK |
| PK·FK | 단위 상품 | id | `product_id` | products FK |
|  | 노출 순서 | int | `display_order` | 분류 안 상품 순서. 처음은 상품 등록순, 끌어서 바꾸고 [등록순으로]로 되돌린다(2026-12-15 데모 대조) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 가격 리스트 `price_lists` · 중심

상품 리스트 하나에 붙는 가격표다(PL-31, 상품 리스트 1 : 가격 리스트 N). 묶인 상품 리스트 · 유형은 등록한 뒤 바꾸지 않는다. 논리 삭제하고, 그 리스트를 고른 점포 상품 리스트 노출(`product_list_schedules`) 줄의 일반 · 프로모션 선택은 함께 풀린다(PL-37 — 비면 각각 표준가격 · 일반 가격). 이 리스트를 기준가격으로 쓰던 프로모션의 `reference_price_list_id` 도 비워 표준가격으로 돌린다. 가격 줄 · 부가서비스별 가격 · 기준가격 · 기간을 저장하면 이 행의 `updated_at` · `updated_by` 도 바꾼다 — 가격 리스트 목록 · 상세의 「최종수정」이다(2026-12-15 데모 대조).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 가격 리스트 ID | id | `price_list_id` |  |
| FK | BP | id | `bp_code_id` | bp_codes FK |
| FK | 상품 리스트 | id | `product_list_id` | product_lists FK, 등록 뒤 변경 불가. 표준 상품 리스트에는 `PROMOTION` 만 붙는다(일반 가격은 표준가격, 2026-12-11) |
|  | 가격 리스트 유형 | enum | `price_list_type` | `GENERAL` 일반 · `PROMOTION` 프로모션, 변경 불가 |
|  | 가격 리스트 이름 | text | `name` | 1~30자 |
|  | 시작일 | date | `start_date` | 프로모션만 필수, 일반은 비움 |
|  | 종료일 | date | `end_date` | 프로모션만 필수, 시작일 이후. 상태는 기간으로 셈한다(PL-35). 종료일이 지난 프로모션은 기간 · 기준가격 · 가격 줄을 바꾸지 않는다(PL-35). 기간이 겹치는 프로모션은 문의 Q8 |
| FK | 기준 가격 리스트 | id | `reference_price_list_id` | price_lists FK(자기 참조). 프로모션만 — 같은 상품 리스트의 `GENERAL`, 비면 표준가격. 고른 리스트에 값(기본 가격)이 없는 상품은 그 상품만 표준가격을 기준가격으로 쓴다. 프로모션 가격 표의 「기준가격」 열 · 일괄 적용 · 「기준가 대비 %」가 이 값으로 셈한다(2026-12-09 · 12-10 회의). 일반 가격 리스트는 늘 비움 |
|  | 삭제 여부 | bool | `is_deleted` |  |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 가격 줄 `price_list_items` · 엔티티

가격 리스트의 상품 하나의 기본 가격이다(PL-32). 관리자가 가격을 적어 저장해야 행이 생긴다 — 행이 없거나 기본 가격이 비면 그 리스트에 가격이 없어 다음 순위로 넘어간다(PL-18 · 33). 상품이 상품 리스트에서 빠지면 함께 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 가격 줄 ID | id | `price_list_item_id` |  |
| FK | 가격 리스트 | id | `price_list_id` | price_lists FK |
| FK | 단위 상품 | id | `product_id` | products FK, 묶인 상품 리스트에 담긴 상품. (가격 리스트, 상품) 고유 |
|  | 기본 가격 | int | `base_price_amount` | 0 이상 원 단위 정수. 비면 다음 순위(일반 → 표준가격, 프로모션 → 일반) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 부가서비스별 가격 `price_list_item_service_prices` · 엔티티

가격 줄의 부가서비스별 칸이다(PL-32). 프로모션 가격 리스트의 가격 줄만 갖는다 — 일반 가격 리스트는 부가서비스별 가격을 입력할 수 없다(2026-12-01 사용자 지정, 쟁점 2 · 문의 Q7 확정, 앱 검사). 칸을 비우면(행이 없으면) 그 줄의 기본 가격을 따른다. 비우면 행을 지운다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 가격 줄 | id | `price_list_item_id` | price_list_items FK |
| PK | 부가서비스 코드 | code | `service_code` | 공통코드 `SERVICE` |
|  | 가격 | int | `price_amount` | 0 이상 원 단위 정수, 0 은 무료 |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 가격 변경 이력 `price_change_histories` · 이력

표준가격 · 가격 리스트 가격이 정해지거나 바뀔 때마다 기록하는 표다(PL-37). 삭제하지 않는다 - 한 번도 활성화하지 않은 상품을 삭제할 때만 그 상품 것을 함께 삭제한다. 가격 정보 관리의 「가격 변경이력」 탭이 이것을 보인다. 가격 리스트 상세의 「최종수정」 열은 이력이 아니라 가격 줄의 `updated_at` · `updated_by` 다. 칸 하나가 한 행이다 - 일괄 적용으로 여러 칸을 바꾸면 칸마다 한 행이다.

2026-12-24 사용자 결정으로 사건 · 저장 묶음 · 그 시각 이름을 더했다(api `20261224131121_team1_base_info_histories`). 상품 등록의 첫 표준가격과 가격 리스트 등록의 첫 가격은 등록 줄이고, 상품 리스트에서 상품을 빼 가격 줄이 삭제되면 삭제 줄이다. 저장 한 번에 생긴 줄은 상품 변경 이력 · 가격 리스트 이력과 같은 저장 묶음 값을 갖는다. 2026-12-24 전에 있던 줄은 모두 수정으로 보고, 같은 시각 · 같은 변경자를 한 묶음으로 추정했으며 이름은 마이그레이션 시각(그날)의 값이다. 마이그레이션이 지금 값을 이관 사건으로 한 번 넣는다. 이 표는 위 「가격 변경이력」 탭이 보이지만, 새 칸(사건 · 저장 묶음 · 그 시각 이름)은 화면에 보이지 않는다. 보존 5년이다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `price_change_history_id` |  |
| FK | 단위 상품 | id | `product_id` | products FK |
| FK | 가격 리스트 | id | `price_list_id` | price_lists FK, 비면 표준가격 변경 |
|  | 부가서비스 코드 | code | `service_code` | 공통코드 `SERVICE`, 비면 기본 가격(표준가격) |
|  | 사건 | enum | `change_type` | `price_change_type` MIGRATION · CREATE · UPDATE · DELETE(이관 · 등록 · 수정 · 삭제) |
|  | 저장 묶음 | uuid | `change_batch_id` | 저장 한 번에 생긴 줄(세 이력 표 공통)이 같은 값 |
|  | 상품명 | text | `product_name` | 그 시각 값 |
|  | 가격 리스트명 | text | `price_list_name` | 그 시각 값, 표준가격이면 비움 |
|  | 이전 값 | int | `before_amount` | 비면 빈 칸이었거나 등록 · 이관 줄 |
|  | 새 값 | int | `after_amount` | 비면 빈 칸으로 바꿨거나 삭제 줄. 표준가격은 늘 있다 |
|  | 변경 일시 | datetime | `changed_at` |  |
| FK | 변경자 | id | `changed_by` | admin_accounts FK, 이관 줄만 비움 |

### 가격 리스트 이력 `price_list_histories` · 이력

가격 리스트의 등록 · 적용 기간 · 기준 가격 리스트 변경과 삭제를 기록하는 표다(2026-12-24 사용자 결정, api `20261224131121_team1_base_info_histories`). 등록 · 수정은 바뀐 칸마다 한 행이고, 삭제는 칸 이름 없이 사건 한 행이다. 가격 금액은 가격 변경 이력에 기록한다. 이름은 등록 뒤 바꾸는 경로가 없고, 생기더라도 이름만 바꾼 것은 기록하지 않는다. 보는 화면 · 조회 API 는 없다 - 추적용으로 데이터만 유지하고, 개발자가 DB 로 확인한다. 삭제하지 않고 보존 5년이다. 마이그레이션이 지금 값을 이관 사건으로 한 번 넣는다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 가격 리스트 이력 ID | id | `price_list_history_id` |  |
|  | 저장 묶음 | uuid | `change_batch_id` | 저장 한 번에 생긴 줄(세 이력 표 공통)이 같은 값 |
|  | 사건 | enum | `change_type` | `price_list_change_type` MIGRATION · CREATE · UPDATE · DELETE(이관 · 등록 · 수정 · 삭제) |
| FK | 가격 리스트 | id | `price_list_id` | price_lists FK |
|  | 가격 리스트명 | text | `price_list_name` | 그 시각 값 |
|  | 바뀐 칸 | text | `field_name` | DB 칸 이름(`start_date` · `end_date` · `reference_price_list_id` 등), 삭제 줄은 비움 |
|  | 이전 값 | text | `before_value` | 글자, 비면 빈 칸이었거나 새로 생김 |
|  | 새 값 | text | `after_value` | 글자, 비면 빈 칸으로 바꿈 |
|  | 변경 일시 | datetime | `changed_at` |  |
| FK | 변경자 | id | `changed_by` | admin_accounts FK, 이관 줄만 비움 |

### 점포 적용 `store_master_data_settings` · 중심

점포의 점포 적용 한 줄이다(점포와 1:1). 점포 상품 관리에서 BP 마스터 · BP 관리자만 고친다(PL-40). 옛 상품 방식 `product_source_type`(`UNIT` / `LIST`)은 2026-12-11 사용자 결정으로 뺐다 — 모든 점포가 상품 리스트 방식이고, `UNIT` 이던 점포와 이 테이블에 행이 없던 점포(옛 처음 값이 `UNIT`)는 기본 상품 리스트 = 표준 상품 리스트로 옮긴다 — 점포 상품 리스트 노출(`product_list_schedules`)에 `list_role = DEFAULT` 줄을 넣고, 점포 상품 리스트(매핑)에는 행을 두지 않는다. 새로 등록하는 점포(본사 제외)도 등록할 때 같은 DEFAULT 줄을 자동으로 넣는다 — 등록하자마자 단위 상품이 보인다(2026-12-14 사용자 결정). 칸이 수정 기록만 남아 이 테이블을 둘지는 1팀 확인 필요.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK(1:1), 본사 점포 제외 |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 점포 상품 리스트 `store_product_lists` · 엔티티

점포에 상품 리스트를 매핑한 줄이다 — 그 점포가 **쓸 수 있는** 리스트(PL-17). 상품 리스트 상세의 「적용 점포」가 만들고, 매핑을 풀면 행을 지운다. 표준 상품 리스트는 매핑이 필요 없어 행을 두지 않는다(2026-12-11 사용자 결정). 노출(기본 · 기간)은 아래 「점포 상품 리스트 노출」에 따로 둔다 — 같은 리스트를 기본과 여러 기간에 걸 수 있어서다(2026-12-14 사용자 결정, 예: 기본 = 표준 상품 리스트인 점포에 12/20 ~ 12/31 「표준 상품 리스트 + 연말 프로모션」 기간).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 상품 리스트 ID | id | `store_product_list_id` |  |
| FK | 점포 | id | `store_id` | stores FK, 본사 점포(`is_hq`) 제외. 폐점 점포는 새로 넣지 않는다 — 폐점 전 행은 조회만으로 남고 상품 리스트 삭제 막힘에 센다(PL-3 · PL-17) |
| FK | 상품 리스트 | id | `product_list_id` | product_lists FK, (점포, 상품 리스트) 고유. 표준 상품 리스트는 넣지 않는다. 점포와 상품 리스트는 같은 BP(저장 때 검사) |
|  | 카테고리 사용 여부 | bool | `is_category_used` | 기본 true. 점포가 상품 리스트마다 켜고 끈다. false 면 그 리스트 상품을 분류 없이 보인다(미배정 · 미사용 분류 조건도 보지 않음, 쟁점 3 B안). 표준 상품 리스트는 매핑 행이 없어 끌 수 없다(2026-12-15 데모 대조) |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |

### 점포 상품 리스트 노출 `product_list_schedules` · 엔티티

점포 상품 관리가 정하는 노출 일정 한 줄이다(PL-17 · 36) — 기본 상품 리스트 하나와 기간 상품 리스트들, 줄마다 일반 · 프로모션 가격 리스트. 고를 수 있는 리스트는 표준 상품 리스트와 그 점포에 매핑된 리스트다. 같은 리스트가 기본 줄과 여러 기간 줄에 함께 나올 수 있다(2026-12-14 사용자 결정 — 전엔 매핑 한 줄에 노출을 함께 두어 (점포, 리스트)당 한 줄뿐이라 이것을 담지 못했다). 한 시점에 노출되는 리스트는 하나다(문의 Q9). 다른 점포에 복사(PL-43)하면 표준 상품 리스트 줄은 매핑과 상관없이 늘 복사된다. 매핑을 풀면 그 리스트의 노출 줄도 지운다 — 그 리스트가 기본(`DEFAULT`)이던 점포는 기본 줄을 지우지 않고 표준 상품 리스트로 바꾸며 일반 · 프로모션 선택은 비운다. 기본 상품 리스트는 점포마다 꼭 하나이고 비울 수 없다 — 처음은 표준 상품 리스트이고 다른 상품 리스트로 바꿀 수 있다. 기본으로 쓰던 리스트의 매핑을 풀거나 다른 점포에 복사할 때 그 리스트가 대상 점포에 매핑되지 않았으면 기본은 표준 상품 리스트로 돌아간다(2026-12-14 사용자 결정).

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 노출 ID | id | `product_list_schedule_id` |  |
| FK | 점포 | id | `store_id` | stores FK, 본사 점포(`is_hq`) 제외. 매핑이 없는 표준 상품 리스트 줄도 같다. 폐점 점포는 새로 넣지 않는다 — 폐점 전 행은 조회만으로 남는다 |
| FK | 상품 리스트 | id | `product_list_id` | product_lists FK. 표준 상품 리스트이거나 (점포, 리스트) 매핑이 있어야 한다. 고유 제약 없음. 점포와 상품 리스트는 같은 BP(저장 때 검사) |
|  | 노출 역할 | enum | `list_role` | `DEFAULT` 기본 · `PERIOD` 기간. 기본은 점포마다 꼭 하나(비울 수 없다 — 처음은 표준 상품 리스트, 빠지면 표준 상품 리스트로 돌린다) — 부분 고유 (`store_id`) `WHERE list_role = 'DEFAULT'`. 기본 줄은 시작일 · 종료일을 비우고 기간 줄은 둘 다 채운다(CHECK) |
|  | 시작일 | date | `start_date` | 기간 상품 리스트만 필수 |
|  | 종료일 | date | `end_date` | 기간 상품 리스트만 필수, 시작일 이후. 기간끼리 겹치면 화면이 「겹침」으로 알린다(저장을 막을지는 미정). 기간 줄 상태(예정 · 진행 중 · 종료)는 시작일 · 종료일과 오늘로 셈하고 저장하지 않는다 - 점포 상품 관리 달력은 카드 · 전체 흐름 띠 색(진행 중 연한 파랑 · 예정 연한 노랑 · 종료 회색)으로 가른다(2026-12-15) |
| FK | 일반 가격 리스트 | id | `general_price_list_id` | price_lists FK, 그 상품 리스트의 GENERAL. 비면 표준가격(표준 상품 리스트는 늘 비움) |
| FK | 프로모션 가격 리스트 | id | `promotion_price_list_id` | price_lists FK, 그 상품 리스트의 PROMOTION. 비면 일반 가격 |
|  | 등록 일시 | datetime | `created_at` |  |
| FK | 등록자 | id | `created_by` | admin_accounts FK |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 상품 리스트 일정 변경 이력 `product_list_schedule_histories` · 이력

점포의 상품 리스트 일정 줄(기본 · 기간)을 등록 · 수정 · 삭제할 때마다 변경 후 값을 한 줄씩 기록한다(PL-3, 2026-12-24 사용자 결정 — 근무스케줄 이력 · 점포 변경 이력처럼 처음 등록부터 변경 후 값을 쌓는다. 같은 날 앞서 정한 「바뀌기 전 값 + 적용 시작 일시」 안을 바꿨다). 등록 · 수정은 그 뒤 값을, 삭제는 삭제된 줄의 값을 `change_type = DELETE` 로 저장하고, 값이 같으면 기록하지 않는다. 한 줄의 값은 그 줄의 `created_at` 부터 같은 일정 줄(`product_list_schedule_id`)의 다음 이력 줄까지 적용된다. 어떤 주문 시각 T 의 상품 리스트는 일정 줄마다 `created_at ≤ T` 인 가장 최근 이력 줄(DELETE 면 없음) 가운데 주문 날짜를 품은 기간 줄 → 없으면 기본 줄 순서로 정한다. 달력 · 가격 기준일의 지난 날짜는 그날 마지막에 적용된 값으로 보인다. 다른 점포에 복사할 때 원본 점포의 이력은 복사하지 않고, 대상 점포에서 바뀐 줄만 기록한다. 가격 리스트 안 금액 변경은 `price_change_histories`, 상품 리스트 안 상품 구성 변경은 이 표에 기록하지 않는다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 일정 이력 ID | id | `product_list_schedule_history_id` |  |
|  | 노출 ID | id | `product_list_schedule_id` | `product_list_schedules` 줄 ID. 삭제된 줄도 기록이 유지되도록 FK 를 걸지 않는다 |
| FK | 점포 | id | `store_id` | stores FK |
|  | 노출 역할 | enum | `list_role` | DEFAULT · PERIOD |
| FK | 상품 리스트 | id | `product_list_id` | product_lists FK, 변경 후 리스트(삭제면 삭제된 줄의 리스트) |
|  | 시작일 | date | `start_date` | 변경 후 시작일 |
|  | 종료일 | date | `end_date` | 변경 후 종료일. 시작일 이후(CHECK) |
| FK | 일반 가격 리스트 | id | `general_price_list_id` | price_lists FK. 비면 표준가격 |
| FK | 프로모션 가격 리스트 | id | `promotion_price_list_id` | price_lists FK. 비면 일반 가격. 일반과 같을 수 없다(CHECK) |
|  | 구분 | enum | `change_type` | `ProductListScheduleChangeType` — CREATE 등록 · UPDATE 수정 · DELETE 삭제 |
|  | 등록 일시 | datetime | `created_at` | 바뀐 시각 = 이 값의 적용 시작 |
| FK | 변경자 | id | `created_by` | admin_accounts FK, 일정을 바꾼 사람 |

### 점포 상품 설정 `store_product_settings` · 엔티티

점포가 상품 리스트 · 상품 · 옵션마다 정하는 품절이다(PL-41). 옵션 정보(기본 수량 포함)는 단위 상품 등록 · 수정에서만 정하고 점포에서 바꾸지 않는다(2026-12-14 사용자 결정 - 12-11 에 둔 점포 기본 수량 칸은 뺐다). 품절은 모든 부가서비스에 같이 적용되고, 보이되 주문할 수 없다. 상품 리스트마다 따로 정해, 표준 상품 리스트와 다른 리스트에 같은 상품이 있어도 따로 바뀐다(2026-12-24 1팀 결정 — 전엔 점포 상품마다 한 줄이라 함께 바뀌었다). 판매(픽업)는 주문 시각에 적용 중인 상품 리스트의 줄을 쓴다. 기본값(판매 중 · 품절 아님)이면 행을 두지 않아도 된다. 가맹 마스터 · 가맹 관리자도 맡은 점포에서 바꾼다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 상품 설정 ID | id | `store_product_setting_id` |  |
| FK | 점포 | id | `store_id` | stores FK |
| FK | 상품 리스트 | id | `product_list_id` | product_lists FK, 표준 상품 리스트 포함. 그 점포에 걸 수 있는 리스트(표준 · 매핑된 리스트)만(앱 검사) |
| FK | 단위 상품 | id | `product_id` | products FK, 그 상품 리스트에 든 상품 |
| FK | 옵션 | id | `product_option_id` | product_options FK, 비면 상품 줄 · 채우면 그 상품의 옵션 줄. (점포, 상품 리스트, 상품, 옵션) 고유 |
|  | 품절 여부 | bool | `is_sold_out` | 기본 false |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 부가서비스별 판매 상태 `store_product_service_settings` · 엔티티

점포 상품 설정 한 줄(점포 · 상품 리스트 · 상품 · 옵션)의 부가서비스별 판매 상태다(PL-41) — 상품 리스트마다 따로다(2026-12-24). 판매 중지인 부가서비스에는 그 상품 · 옵션이 보이지 않는다(PL-38 다섯째 조건). 행이 없으면 「판매」다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 상품 설정 | id | `store_product_setting_id` | store_product_settings FK |
| PK | 부가서비스 코드 | code | `service_code` | 공통코드 `SERVICE` |
|  | 판매 여부 | bool | `is_on_sale` | false 면 판매 중지 |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

### 점포 분류 사용 `store_category_settings` · 엔티티

점포가 카테고리 분류마다 정하는 사용 여부다(PL-41). 분류는 상품 리스트의 카테고리 리스트에 속하므로 상품 리스트마다 따로 정해진다. 상위 분류를 끄면 하위도 쓰지 않는다. 본사가 미사용으로 둔 분류는 켤 수 없다. 행이 없으면 「사용」이다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK |
| PK·FK | 분류 | id | `category_id` | categories FK |
|  | 사용 여부 | bool | `is_used` |  |
|  | 최근 수정 일시 | datetime | `updated_at` |  |
| FK | 수정자 | id | `updated_by` | admin_accounts FK |

## 3팀 참조 엔티티

3팀 소유이며 1팀이 식별자로만 참조하는 엔티티다.

### 계정 `accounts` · 3팀 참조

직원 근무 앱 로그인 주체. 관리자 계정과는 별도 테이블이다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 계정 ID | id | `account_id` |  |
|  | 이메일 아이디 | text | `email` |  |

### 직원 레코드 `staff_members` · 3팀 참조

점포별 직원 소속 단위. 근로계약·출퇴근·급여의 주체이다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 직원 레코드 ID | id | `staff_member_id` |  |
| FK | 점포 | id | `store_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 재직 상태 | enum | `employment_status` | 재직·퇴직 |
