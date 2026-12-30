# WHALE ERP 1차 논리 ERD

3팀 1차 범위의 데이터를 엔티티와 관계로 정리한 **논리 모델**이다. 물리 설계(인덱스, 제약, 타입 세부)는 whale-erp-api 에서 정한다.

## 보는 법

- `index.html` 에서 개요를 보고, 위쪽 탭으로 영역별 상세로 넘어간다.
- 박스 제목 옆 태그: `CORE ENTITY` 는 그 장의 중심, `HISTORY` 는 지우지 않는 이력, `TEAM-1 REF` 는 1팀 소유라 참조만 한다.
- `#` 은 식별자, `→` 는 다른 엔티티 참조다. 선 끝의 `1`·`N`·`0..1` 은 관계 수다.
- 속성 이름은 업무 용어집(whale-erp-v2/CLAUDE.md) 표기를 따른다. 제안 컬럼명은 아래 카탈로그에만 있다.

## 다시 만들기

```bash
python3 docs/erd/_build.py
```

모델은 `_build.py` 안에 있다. HTML 과 이 README 는 그 결과물이라 직접 고치지 않는다. 스크립트가 박스 겹침, 선이 다른 박스를 지나는지, 표시 겹침, 4px 격자를 검사하고 어긋나면 실패한다.

## 근거

- Manyfast 기능·명세의 dataSpec 슬롯 (2026-09-15 11:16 읽음, 요구사항 6 · 기능 16 · 명세 26)
- front `docs/mockup` 확정 쟁점: STAFF-1~16, HOME-2·4·5, SUPPORT-1~4, NOTIFY-1·2
- staff `docs/mockup` 확정 쟁점: ATT-1~7, LOGIN-2·3, TAX-4·5, 알림 수신 설정
- 매장 프로그램 · 토스 POS: api 마이그레이션 `20261223161555_team3_pos_sessions` · `20261229160100_team3_pos_toss_merchants`, api `docs/plans/2026-12-23-pos-api-design.md` (2026-12-30 반영 — api 에 먼저 만든 표를 카탈로그에 옮겼다)

## api 저장소와의 대응

| 논리 엔티티 | api 현재 테이블 | 차이 |
|---|---|---|
| 계정 | `staff` | 이름이 겹친다. api 의 `staff` 는 직원 근무 앱 로그인 주체라 논리 모델의 **계정**에 해당한다. 논리 모델의 **직원 레코드**는 점포별 소속이라 별도 테이블(`staff_members` 등)이 필요하다. |
| 관리자 계정 | `admin_accounts` | 1팀 소유. 역할·BP 연결은 1팀 설계를 따른다. |
| 접속 상태 | 없음 (`refresh_token_hash` 한 칸) | 한 계정이 여러 기기에서 30일 유지하려면 접속 상태 테이블이 필요하다. api CLAUDE.md 도 같은 한계를 적어 두었다. |

## 1팀과 맞닿는 곳

- **점포·BP·관리자 계정**은 1팀 소유다. 3팀 엔티티는 식별자로 참조만 한다.
- **근무지 좌표·반경**은 출퇴근 GPS 판정에 필요한 3팀 요구다. 1팀 점포 테이블에 넣을지, 3팀 확장 테이블로 둘지 정해야 한다.
- **관리자 계정(`admin_accounts`)과 계정(`staff`)은 테이블을 나눈다.** 관리자이면서 직원인 사람은 없다. 관리자 계정은 BP 마스터가 사업자 회원가입으로 직접 만들고 그 아래 BP 관리자·가맹마스터·가맹관리자 계정은 만들어 준다. 계정은 초대받은 직원이 본인인증과 개인정보를 넣어 직접 가입한다. 두 테이블에 겹치는 속성은 이메일·비밀번호·잠금 정도라서 잠금과 핀 재설정 같은 로직은 테이블이 아니라 api 공통 모듈로 나눠 쓴다. (2026-09-15 재영 확인)
- **관리자 역할과 권한 범위**는 1팀 권한 관리에서 정한다. 3팀 화면의 업무 범위는 그 결과를 따른다.

## 아직 정하지 않은 것

- 알림톡을 보낼 상황 (NOTI-2)
- 배치·알림·알림톡/SMS·메일 발송의 대행사, 템플릿 검수, 발송 이력·재시도 저장 위치 (3팀 담당, 2026-09-17 배정)
- 신고 정보를 내 정보에서 조회·수정하는 방법
- 공유 TO-DO 수행자 이름 공개 (WORK-3), 연결 보류 안내 범위 (JOIN-3), 이메일을 못 받는 직원 (LOGIN-8)
- 위치정보 동의·주민등록번호 처리의 법무 검토, 주휴·연장 계산식과 보존·파기 기준의 노무 검토

## 계정과 접속

직원 근무 앱에 로그인하는 사람 단위의 데이터다. 이메일 아이디로 로그인하고 본인인증 휴대전화번호는 초대 연결의 매칭 키로만 쓴다. 비밀번호는 이메일 핀으로 재설정한다.

### 본인인증 이력 `identity_verifications` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 본인인증 ID | id | `verification_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 인증 목적 | enum | `purpose` | 가입·휴대전화번호 변경 |
|  | 인증 휴대전화번호 | text | `phone` |  |
|  | 인증 결과 | enum | `result` |  |
|  | 인증 일시 | datetime | `verified_at` |  |

### 접속 상태 `auth_sessions` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 접속 ID | id | `session_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 기기 식별 정보 | text | `device_info` | 한 계정 여러 기기 |
|  | 발급 시각 | datetime | `issued_at` |  |
|  | 만료 시각 | datetime | `expires_at` | 마지막 접속 후 30일 |
|  | 종료 시각 | datetime | `revoked_at` | 재설정 시 모두 종료 |

### 계정 `accounts` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 계정 ID | id | `account_id` |  |
|  | 이메일 아이디 | text | `email` | 로그인 아이디, 고유 |
|  | 비밀번호 해시 | hash | `password_hash` |  |
|  | 실명 | text | `real_name` | 본인인증 값, 수정 불가 |
|  | 생년월일 | date | `birth_date` | 본인인증 값, 직원은 수정 불가 · 관리자 정정만 된다 (WHALEERP-602) |
|  | 휴대전화번호 | text | `phone` | 본인인증, 변경 시 재인증 |
|  | 동일인 식별값 | text | `ci` |  |
|  | 주소 | text | `address` | 다음 계약부터 반영 |
|  | 계정 상태 | enum | `status` | 가입 완료·연결 보류·탈퇴, 휴면 없음 |
|  | 로그인 실패 횟수 | int | `failed_login_count` | 5회 잠금 |
|  | 잠금 해제 시각 | datetime | `locked_until` | 재설정하면 해제 |

### 계정 변경 이력 `account_change_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `change_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 변경 항목 | enum | `field` | 휴대전화번호·이메일·주소·비밀번호·생년월일 (`BIRTH_DATE`) |
|  | 변경 전 값 | text | `before_value` | 비밀번호는 저장 안 함 |
|  | 변경 후 값 | text | `after_value` | 비밀번호는 저장 안 함 |
|  | 변경 경로 | enum | `channel` | 본인·핀 재설정·관리자 초기화·관리자 정정 (`ADMIN_CORRECTION`) |
| FK | 요청 관리자 | id | `requested_by` | 관리자 초기화 · 관리자 정정일 때 |
|  | 변경 일시 | datetime | `changed_at` |  |

### 로그인 이력 `login_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 로그인 이력 ID | id | `login_id` |  |
| FK | 계정 | id | `account_id` | 없는 이메일이면 비움 |
|  | 시도 이메일 | text | `email` |  |
|  | 성공 여부 | bool | `succeeded` |  |
|  | 실패 사유 | enum | `failure_reason` | 안내 문구는 구분 안 함 |
|  | 시도 시각 | datetime | `attempted_at` |  |

### 비밀번호 재설정 핀 `password_reset_pins` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 핀 ID | id | `pin_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 핀 검증값 | hash | `pin_hash` | 원본 저장 안 함 |
|  | 발급 시각 | datetime | `issued_at` | 1분 재발급 제한, 하루 10회 |
|  | 만료 시각 | datetime | `expires_at` | 발급 시각부터 10분 (2026-10-08) |
|  | 시도 횟수 | int | `attempt_count` | 5회 틀리면 그 핀은 닫힘, 새 핀을 받는다 |
|  | 사용 시각 | datetime | `used_at` | 새 비밀번호 저장 때 핀을 다시 검증하고 남김 |

### 위치정보 확인자료 `location_access_logs` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 확인자료 ID | id | `access_log_id` |  |
| FK | 계정 | id | `account_id` | 대상 직원 |
|  | 처리 구분 | enum | `action` | 수집·이용·제공 |
|  | 처리 일시 | datetime | `occurred_at` |  |
|  | 수집 방법 | text | `method` | 기기 GPS · 휴대전화 안 판정 |
|  | 제공받는 자 | text | `recipient` | 제공일 때 |
|  | 제공 목적 | text | `purpose` | 제공일 때 |
| FK | 출퇴근 기록 | id | `attendance_record_id` | 있을 때 · 출퇴근 장 |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### 비밀번호 재설정 링크 `password_reset_links` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 재설정 링크 ID | id | `password_reset_link_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 토큰 해시 | hash | `token_hash` | sha256, 원본 저장 안 함, 고유 |
|  | 발급 시각 | datetime | `issued_at` |  |
|  | 만료 시각 | datetime | `expires_at` | 발급 + 24시간 |
|  | 닫힌 시각 | datetime | `closed_at` | 사용·새 링크로 대체 모두, 사유 칸 없음 |
| FK | 요청 관리자 | id | `requested_by` | 관리자 초기화 (2026-10-08) |

### 이메일 찾기 시도 `email_find_attempts` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 시도 ID | id | `email_find_attempt_id` |  |
|  | 휴대전화번호 키 | hash | `phone_key` | HMAC, 원본 저장 안 함 |
|  | 성공 여부 | bool | `is_succeeded` |  |
|  | 실패 횟수 | int | `failed_count` |  |
|  | 잠금 해제 시각 | datetime | `lock_expires_at` |  |
|  | 시도 시각 | datetime | `attempted_at` | (2026-10-08) |

### 이메일 변경 핀 `email_change_pins` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 핀 ID | id | `pin_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 새 이메일 | text | `new_email` | 핀을 보낸 주소, 소문자. 확인되면 계정 이메일이 이 값이 된다 |
|  | 핀 검증값 | hash | `pin_hash` | 원본 저장 안 함 |
|  | 발급 시각 | datetime | `issued_at` | 1분 재발급 제한, 하루 10회 |
|  | 만료 시각 | datetime | `expires_at` | 발급 시각부터 15분 |
|  | 시도 횟수 | int | `attempt_count` | 5회 틀리면 그 핀은 닫힘, 새 핀을 받는다 |
|  | 사용 시각 | datetime | `used_at` | 이메일을 바꾸면 남김. 새 핀 메일이 나가면 앞선 핀도 닫는다 (#191, 2026-10-20) |

**관계**

- 계정 `1` — `N` 본인인증 이력
- 계정 `1` — `N` 접속 상태
- 계정 `1` — `N` 로그인 이력
- 계정 `1` — `N` 비밀번호 재설정 핀
- 계정 `1` — `N` 위치정보 확인자료
- 계정 `1` — `N` 계정 변경 이력
- 관리자 계정 `1` — `N` 계정 변경 이력 · 초기화 요청
- 계정 `1` — `N` 비밀번호 재설정 링크
- 관리자 계정 `1` — `N` 비밀번호 재설정 링크 · 링크 발급
- 계정 `1` — `N` 이메일 변경 핀

## 채용과 초대

근로계약서 초안을 저장하면 미가입 직원 레코드가 생기고 시스템이 초대 유형을 정해 보낸다. 토큰과 본인인증 번호가 모두 맞아야 계정이 연결된다. 어긋나면 연결 보류로 넘어간다.

### 점포 `stores` · 1팀 참조

1팀 영역. 3팀은 참조만 한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 ID | id | `store_id` | 1팀 점포 정보 관리 |
| FK | BP | id | `bp_code_id` | 1팀 BP |
|  | 점포 유형 | enum | `store_type` | 직영·가맹 |
|  | 좌표 | geo | `location` |  |
|  | 근무지 반경 | int | `geofence_radius_m` | 기본 100m, 3팀 요청 항목 |

### 계정 `accounts` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 계정 ID | id | `account_id` |  |
|  | 이메일 아이디 | text | `email` |  |
|  | 본인인증 휴대전화번호 | text | `phone` |  |
|  | 동일인 식별값 | text | `ci` |  |

### 직원 레코드 `staff_members` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 직원 레코드 ID | id | `staff_member_id` |  |
| FK | 점포 | id | `store_id` |  |
| FK | 계정 | id | `account_id` | 가입 전에는 비어 있음 |
| FK | 후보 계정 | id | `candidate_account_id` | 내부 전용, 화면에 안 보임 |
|  | 이름 | text | `name` | 초안 입력값 |
|  | 휴대전화번호 | text | `phone` | 초대 기준값 |
|  | 고용 형태 | enum | `employment_type` | 정직원·파트타이머, 계약으로만 바뀜 |
|  | 직무 | text | `job_title` | 초안 필수 (2026-10-06) |
|  | 입사일 | date | `hired_date` |  |
|  | 재직 상태 | enum | `employment_status` | 재직·퇴직 |
|  | 가입 상태 | enum | `join_status` | 초안·가입 대기·가입 완료 |
|  | 퇴직일 | date | `retired_date` |  |

### 신고 정보 `staff_tax_profiles` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 직원 레코드 | id | `staff_member_id` | 1:1 |
|  | 주민등록번호 | enc | `rrn_encrypted` | 암호화, 관리자 웹은 마스킹 |
|  | 은행 | enum | `bank_code` |  |
|  | 급여 계좌 | enc | `account_no_encrypted` | 예금주 본인 |
|  | 수집 목적 | text | `purpose` | 취득 신고·원천징수·급여 이체 |
|  | 수집 일시 | datetime | `collected_at` |  |
|  | 최종 수정 일시 | datetime | `updated_at` | 계좌 변경은 다음 급여부터 |

### 초대 `invitations` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 초대 ID | id | `invitation_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` | 재초대로 여러 건 |
|  | 초대 유형 | enum | `type` | 가입 초대·재초대·소속 추가 확인·복귀 확인 |
|  | 초대 토큰 | text | `token` | 가입 초대·재초대만 |
|  | 수신 채널 | enum | `channel` |  |
|  | 발송 일시 | datetime | `sent_at` |  |
|  | 만료 일시 | datetime | `expires_at` | 30일 |
|  | 상태 | enum | `status` | 발송·수락·만료·거절 |
|  | 응답 일시 | datetime | `responded_at` |  |

### 가입 연결 보류 `link_holds` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 보류 ID | id | `hold_id` |  |
| FK | 초대 | id | `invitation_id` |  |
| FK | 보류 계정 | id | `account_id` |  |
|  | 불일치 사유 | enum | `mismatch_reason` | 번호 불일치·이름 불일치 |
|  | 처리 결과 | enum | `resolution` | 승인·번호 수정 후 재초대 |
| FK | 처리 관리자 | id | `resolved_by` |  |
|  | 처리 일시 | datetime | `resolved_at` |  |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### 퇴직 처리 이력 `staff_member_retirement_logs` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 퇴직 처리 이력 ID | id | `staff_member_retirement_log_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` |  |
|  | 처리 종류 | enum | `action` | 처리·취소 |
|  | 퇴직일 | date | `retired_date` | 처리·취소한 퇴직일 |
| FK | 퇴직일에 걸친 근로계약 | id | `contract_id` | 참고, 처리 행만, 계약마다 한 줄 |
|  | 처리 시점 계약 종료일 | date | `previous_contract_end_date` | 참고용 (2026-10-08) |
| FK | 처리 관리자 | id | `processed_by` |  |
|  | 처리 일시 | datetime | `processed_at` | 같은 처리는 같은 시각 |

### 초대 코드 입력 시도 `invitation_code_attempts` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 시도 ID | id | `invitation_code_attempt_id` |  |
|  | 휴대전화번호 키 | hash | `phone_key` | HMAC, 원본 저장 안 함, 초대가 없는 번호도 같은 기준으로 셈 |
|  | 다시 세기 기준 | bool | `is_succeeded` | 기본 false. 살아 있는 초대에 맞은 코드 · 재발송 잠금 해제 행이 true(끝난 초대에 맞은 코드는 false) — 이 행부터 실패를 다시 센다 (api #93) |
|  | 실패 횟수 | int | `failed_count` | 기본 0, 5회면 30분 잠금 |
|  | 잠금 해제 시각 | datetime | `lock_expires_at` | 잠겨 있지 않으면 비움 |
|  | 시도 시각 | datetime | `attempted_at` | (phone_key, attempted_at) 인덱스 · 재발송하면 실패 0 행을 쌓아 잠금을 푼다 (JOIN-7, 2026-10-20) |

### 신고 정보 변경 이력 `staff_tax_profile_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 이력 ID | id | `staff_tax_profile_history_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` | 신고 정보는 레코드마다 하나라 이력도 레코드 기준 |
|  | 바뀐 항목 | enum | `field` | 주민등록번호 · 급여 계좌(은행·계좌번호 함께) |
| FK | 바꾼 계정 | id | `account_id` | 직원 본인만 고친다 (TAX-07) |
|  | 바꾼 시각 | datetime | `changed_at` | (staff_member_id, changed_at) 인덱스 · 값(이전·새 값)은 남기지 않음 · 처음 작성도 항목마다 한 행 (#334, 2026-10-20) |

**관계**

- 점포 `1` — `N` 직원 레코드 · 소속
- 계정 `0..1` — `N` 직원 레코드 · 연결
- 직원 레코드 `1` — `N` 초대 · 초대
- 직원 레코드 `1` — `0..1` 신고 정보
- 초대 `1` — `0..1` 가입 연결 보류
- 계정 `1` — `N` 가입 연결 보류 · 보류 계정
- 관리자 계정 `1` — `N` 가입 연결 보류 · 처리
- 직원 레코드 `1` — `N` 퇴직 처리 이력
- 신고 정보 `1` — `N` 신고 정보 변경 이력

## 근로계약

계약은 직원 레코드에 붙는다. 체결되면 고치지 않고 새 계약으로 대체한다. 계약서 데이터는 관리자 입력분·본인인증분·직원 입력분을 나눠 저장하고 발송 원본과 날인 완료본을 모두 보존한다. 연장·야간·휴일 가산 적용 여부는 여기 두지 않는다 — 계약서 조항 「연장·야간·휴일 가산」은 근로기준법에 따라 가산한다는 일반 문구로 두고, 적용 여부는 급여명세서마다 정한다.

### 직원 레코드 `staff_members` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 직원 레코드 ID | id | `staff_member_id` |  |
| FK | 점포 | id | `store_id` |  |
|  | 재직 상태 | enum | `employment_status` |  |

### 점포 `stores` · 1팀 참조

1팀 영역. 3팀은 참조만 한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 ID | id | `store_id` | 1팀 점포 정보 관리 |
| FK | BP | id | `bp_code_id` | 1팀 BP |
|  | 점포 유형 | enum | `store_type` | 직영·가맹 |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### 근로계약 `contracts` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 근로계약 ID | id | `contract_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` |  |
| FK | 근무지 | id | `store_id` |  |
| FK | 직전 계약 | id | `previous_contract_id` | 재계약일 때 |
|  | 계약 유형 | enum | `contract_type` | 정직원·파트타이머 |
|  | 계약 방식 | enum | `contract_method` | ELECTRONIC·PAPER (CTR-23) |
|  | 계약 기간 | date | `start_date·end_date` | 종료일 비우면 무기한 |
|  | 건강보험·국민연금 가입 | bool | `is_health_pension_insured` |  |
|  | 고용보험·산재보험 가입 | bool | `is_employment_injury_insured` |  |
|  | 급여액 | money | `wage_amount` | 시급. 수당 · 월 근로시간 · 조항 칸은 따로 있다(api 기준). 월급 · 주급 등 계산 값은 저장하지 않는다 (2026-10-13, front #15) |
|  | 임금지급 월 | enum | `pay_month` | 당월·익월 |
|  | 임금지급일 | int | `pay_day` | 1~31, 31은 말일 |
|  | 계약 상태 | enum | `status` | 임시저장·발송 대기·서명 대기·체결 완료·거부·만료·종료 |
|  | 초안 처리 유형 | enum | `draft_action` | 가입 초대·소속 추가 확인·복귀 확인·즉시 발송 |
|  | 발송 일시 | datetime | `sent_at` |  |
|  | 날인 기한 | datetime | `sign_deadline_at` | 발송일부터 30일 |
|  | 재발송 횟수 | int | `resend_count` |  |
|  | 수정 요청 사유 | text | `correction_reason` | 직원이 쓴 글, 100자 |
| FK | 작성 관리자 | id | `created_by` |  |

### 계약 근무 요일 `contract_work_days` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 근로계약 | id | `contract_id` |  |
| PK | 요일 | enum | `weekday` | 근무하는 요일만 행으로 둔다 |
|  | 시업 시각 | time | `start_time` | 30분 단위 |
|  | 종업 시각 | time | `end_time` | 시업보다 뒤, 같은 날 안 |
|  | 휴게 시작 | time | `break_start_time` | 휴게가 없으면 비움 |
|  | 휴게 종료 | time | `break_end_time` |  |

### 계약 당사자 정보 `contract_parties` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 근로계약 | id | `contract_id` | 1:1 |
|  | 관리자 입력 이름·번호 | text | `admin_name·admin_phone` |  |
|  | 관리자 입력 생년월일 | date | `admin_birth_date` | 만 19세 미만 차단용 |
|  | 본인인증 실명·생년월일 | text | `verified_name·birth_date` | 실명이 다르면 실명 반영 |
|  | 본인인증 휴대전화번호 | text | `verified_phone` |  |
|  | 직원 입력 주소 | text | `address` |  |
|  | 반영 일시 | datetime | `filled_at` | 가입 완료 시 채움 |

### 계약서 파일 `contract_documents` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 파일 ID | id | `contract_document_id` |  |
| FK | 근로계약 | id | `contract_id` |  |
|  | 파일 구분 | enum | `kind` | 발송 원본·날인 완료본·종이 계약 근로계약서·임금계약서·서명 이미지 — 서명 이미지는 날인 때 그린 필기 서명 PNG, 계약서와 같은 저장소·보존 기간 (WHALEERP-145) |
|  | 저장 위치 | text | `storage_key` |  |
|  | 파일 해시 | hash | `checksum` |  |
|  | 생성 일시 | datetime | `created_at` |  |

### 계약 상태 이력 `contract_status_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 상태 이력 ID | id | `history_id` |  |
| FK | 근로계약 | id | `contract_id` |  |
|  | 변경 전 상태 | enum | `from_status` |  |
|  | 변경 후 상태 | enum | `to_status` |  |
|  | 처리 주체 | enum | `actor` | 관리자·직원·시스템 |
|  | 변경 일시 | datetime | `changed_at` |  |

**관계**

- 직원 레코드 `1` — `N` 근로계약
- 점포 `1` — `N` 근로계약 · 근무지
- 관리자 계정 `1` — `N` 근로계약 · 작성
- 근로계약 `1` — `1` 계약 당사자 정보
- 근로계약 `1` — `N` 계약서 파일
- 근로계약 `1` — `N` 계약 상태 이력
- 근로계약 `1` — `N` 계약 근무 요일 · 근무 요일

## 근무스케줄과 출퇴근

근무스케줄은 관리자가 등록하면 바로 직원 근무 앱에 반영된다(확정 단계 없음, 2026-10-08). 출퇴근은 직원이 직원 근무 앱에서 GPS 판정으로 등록한다. 판정은 휴대전화에서 하고 좌표와 판정 결과(반경 안·밖, 오차)는 저장하지 않는다. 확인 필요 사유만 관리자 검토 때까지 남기며, 보정은 원본과 분리해 이력으로 쌓는다.

### 근무스케줄 `work_schedules` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 근무스케줄 ID | id | `schedule_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` |  |
| FK | 근무지 | id | `store_id` |  |
|  | 근무 시작 일시 | datetime | `start_at` |  |
|  | 근무 종료 일시 | datetime | `end_at` | 같은 직원 겹침 차단 |
|  | 휴게시간 | int | `break_minutes` |  |
| FK | 기본값 근로계약 | id | `source_contract_id` | 등록 때 한 번 반영 |
| FK | 등록 관리자 | id | `created_by` |  |

### 근무스케줄 변경 이력 `work_schedule_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 변경 이력 ID | id | `history_id` |  |
| FK | 근무스케줄 | id | `schedule_id` |  |
|  | 변경 유형 | enum | `change_type` | 등록·수정·삭제 |
|  | 변경 전 값 | json | `before_value` |  |
|  | 변경 후 값 | json | `after_value` |  |
|  | 변경 주체 | id | `changed_by` |  |
|  | 변경 일시 | datetime | `changed_at` |  |

### 직원 레코드 `staff_members` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 직원 레코드 ID | id | `staff_member_id` |  |
| FK | 계정 | id | `account_id` |  |
| FK | 점포 | id | `store_id` |  |
|  | 재직 상태 | enum | `employment_status` |  |

### 계정 `accounts` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 계정 ID | id | `account_id` |  |
|  | 이메일 아이디 | text | `email` |  |

### 위치정보 동의 `location_consents` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 동의 ID | id | `consent_id` |  |
| FK | 계정 | id | `account_id` |  |
|  | 동의 문구 버전 | text | `terms_version` |  |
|  | 동의 일시 | datetime | `agreed_at` | 첫 출퇴근 등록 때 |
|  | 철회 일시 | datetime | `withdrawn_at` |  |

### 위치정보 동의 이력 `location_consent_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 동의 이력 ID | id | `history_id` |  |
| FK | 위치정보 동의 | id | `consent_id` |  |
|  | 처리 구분 | enum | `action` | 동의·철회·잠시 멈춤·다시 켜기 |
|  | 처리 일시 | datetime | `occurred_at` |  |

### 출퇴근 기록 `attendance_records` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 출퇴근 기록 ID | id | `attendance_record_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` |  |
| FK | 근무지 | id | `store_id` | 여럿이면 직원이 고른 곳 |
|  | 구분 | enum | `kind` | 출근·퇴근 |
|  | 기록 시각 | datetime | `recorded_at` | 기기 시각 |
|  | 서버 수신 시각 | datetime | `received_at` | 확정 기준 |
|  | 확인 필요 사유 | enum | `review_reason` | 반경 밖 출근·반경 밖 퇴근·위치 조작·근무 12시간 초과, 검토 후 null |
| FK | 검토 관리자 | id | `reviewed_by` | 보정 또는 이상 없음 |
|  | 검토 일시 | datetime | `reviewed_at` |  |
|  | 등록 방식 | enum | `entry_method` | 직원 등록·대신 등록 |
| FK | 대신 등록 관리자 | id | `proxy_by` | 대신 등록일 때 |
|  | 대신 등록 사유 | text | `proxy_reason` | 대신 등록일 때 필수 |
|  | 계약 미체결 경고 | bool | `has_unsigned_warning` | 경고 후 허용 |
| FK | 짝 출근 기록 | id | `clock_in_id` | 퇴근일 때 |

### 출퇴근 보정 이력 `attendance_corrections` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 보정 이력 ID | id | `correction_id` |  |
| FK | 출퇴근 기록 | id | `attendance_record_id` |  |
|  | 수정 전 값 | json | `before_value` |  |
|  | 수정 후 값 | json | `after_value` |  |
|  | 수정 사유 | text | `reason` | 필수 |
| FK | 수정 관리자 | id | `corrected_by` | 최근 3개월만 |
|  | 수정 일시 | datetime | `corrected_at` |  |

### 점포 `stores` · 1팀 참조

1팀 영역. 3팀은 참조만 한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 ID | id | `store_id` | 1팀 점포 정보 관리 |
| FK | BP | id | `bp_code_id` | 1팀 BP |
|  | 점포 유형 | enum | `store_type` | 직영·가맹 |
|  | 좌표 | geo | `location` |  |
|  | 근무지 반경 | int | `geofence_radius_m` | 기본 100m |

**관계**

- 직원 레코드 `1` — `N` 근무스케줄
- 근무스케줄 `1` — `N` 근무스케줄 변경 이력
- 직원 레코드 `1` — `N` 출퇴근 기록
- 점포 `1` — `N` 출퇴근 기록 · 근무지
- 출퇴근 기록 `1` — `N` 출퇴근 보정 이력
- 직원 레코드 `N` — `0..1` 계정
- 계정 `1` — `N` 위치정보 동의
- 위치정보 동의 `1` — `N` 위치정보 동의 이력

## TO-DO

TO-DO는 특별업무 지시 전용이다. 개인 또는 근무지 전체에 배정하고 전체는 각자 수행과 한 명 수행 중 하나를 고른다. 각자 수행으로 만든 여러 건은 배정 그룹으로 묶여 한 건처럼 고치고 지운다.

### 점포 `stores` · 1팀 참조

1팀 영역. 3팀은 참조만 한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 ID | id | `store_id` | 1팀 점포 정보 관리 |
| FK | BP | id | `bp_code_id` | 1팀 BP |
|  | 점포 유형 | enum | `store_type` | 직영·가맹 |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### TO-DO `todos` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | TO-DO ID | id | `todo_id` |  |
| FK | 근무지 | id | `store_id` |  |
|  | 배정 그룹 ID | id | `assign_group_id` | 전체·각자 수행 묶음 |
|  | 제목 | text | `title` |  |
|  | 내용 | text | `body` |  |
|  | 배정 방식 | enum | `assign_mode` | 개인·전체, 등록 후 변경 불가 |
|  | 수행 방식 | enum | `perform_mode` | 각자·공유, 등록 후 변경 불가 |
|  | 수행 예정 날짜 | date | `due_date` | 필수, 과거 날짜 불가 |
|  | 수행 시간 | time | `due_time` | 선택 |
|  | 긴급 여부 | bool | `urgent` | 강조 표시, 미조치에 셈 |
|  | 수행 상태 | enum | `status` | 대기·진행 중·완료 |
| FK | 수행자 | id | `performed_by` | 공유 TO-DO |
|  | 완료 일시 | datetime | `completed_at` |  |
| FK | 등록 관리자 | id | `created_by` |  |
|  | 등록일 | datetime | `created_at` |  |
|  | 삭제 표시 | bool | `is_deleted` | 대기일 때만 삭제 |

### TO-DO 배정 대상 `todo_assignees` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | TO-DO | id | `todo_id` |  |
| PK·FK | 직원 레코드 | id | `staff_member_id` | 퇴직자 배정 불가 |
|  | 완료 여부 | bool | `completed` |  |
|  | 완료 시각 | datetime | `completed_at` |  |

### 직원 레코드 `staff_members` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 직원 레코드 ID | id | `staff_member_id` |  |
| FK | 점포 | id | `store_id` |  |
|  | 재직 상태 | enum | `employment_status` |  |

### TO-DO 상태 이력 `todo_status_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 상태 이력 ID | id | `history_id` |  |
| FK | TO-DO | id | `todo_id` |  |
|  | 변경 전 상태 | enum | `from_status` |  |
|  | 변경 후 상태 | enum | `to_status` |  |
|  | 긴급 표시 변경 | bool | `urgent_changed` | 긴급 표시 이력 |
|  | 변경 주체 | id | `changed_by` |  |
| FK | 배정 해제 직원 | id | `unassigned_staff_member_id` | 퇴직으로 배정을 풀었을 때 (2026-10-07) |
|  | 변경 일시 | datetime | `changed_at` |  |

**관계**

- 점포 `1` — `N` TO-DO · 근무지
- 관리자 계정 `1` — `N` TO-DO · 등록
- TO-DO `1` — `N` TO-DO 배정 대상
- 직원 레코드 `1` — `N` TO-DO 배정 대상
- TO-DO `1` — `N` TO-DO 상태 이력

## 급여명세서

근로계약과 출퇴근 기록을 참조해 초안을 만든다. 지급 항목은 시스템 계산값과 관리자 수정값을 나눠 두고 공제 항목은 미입력과 0을 구분한다. 검토 대기 사유가 붙은 명세서도 확인하면 확정할 수 있다. 연장·야간·휴일 가산 적용 여부는 명세서마다 정한다. 5인 미만 사업장에는 근로기준법 제56조와 기간제법 제6조가 모두 걸리지 않아 셋을 한 스위치로 묶었다. 새 명세서는 같은 직원의 지난 명세서 값을 따르고 첫 명세서는 적용으로 시작하며, 끄면 연장근로수당을 계산하지 않고 야간·휴일근로수당도 가산 대상이 아니다.

### 직원 레코드 `staff_members` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 직원 레코드 ID | id | `staff_member_id` |  |
| FK | 점포 | id | `store_id` |  |
|  | 재직 상태 | enum | `employment_status` |  |

### 근로계약 `contracts` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 근로계약 ID | id | `contract_id` |  |
|  | 급여액 | money | `wage_amount` |  |

### 급여명세서 `payslips` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 급여명세서 ID | id | `payslip_id` |  |
| FK | 직원 레코드 | id | `staff_member_id` | 같은 기간 중복 생성 차단 |
| FK | 근무지 | id | `store_id` |  |
| FK | 참조 근로계약 | id | `contract_id` | 계약 없으면 초안 없음 |
|  | 급여 기간 | date | `period_start·period_end` |  |
|  | 계약 유형 | enum | `contract_type` |  |
|  | 출퇴근 참조 기간 | date | `attendance_from·to` |  |
|  | 명세서 상태 | enum | `status` | 작성 중·검토 중·확정·발송 완료 |
|  | 연장·야간·휴일 가산 | bool | `overtime_premium` | 적용 여부·명세서마다 정함 |
|  | 지급 총액 | money | `gross_pay` |  |
|  | 공제 총액 | money | `total_deduction` |  |
|  | 실지급액 | money | `net_pay` |  |
|  | 확정 일시 | datetime | `confirmed_at` |  |
| FK | 확정 관리자 | id | `confirmed_by` |  |

### 명세서 금액 항목 `payslip_items` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 항목 ID | id | `item_id` |  |
| FK | 급여명세서 | id | `payslip_id` |  |
|  | 항목 구분 | enum | `category` | 지급·공제 |
| FK | 급여 항목 | id | `payslip_item_master_id` | 항목 이름·구분은 명세서에도 박아 둠 |
|  | 시스템 계산값 | money | `calculated_amount` | 지급 항목만 |
|  | 관리자 수정값 | money | `adjusted_amount` |  |
|  | 입력 여부 | bool | `entered` | 공제 미입력과 0 구분 |

### 급여 항목 `payslip_item_masters` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 급여 항목 ID | id | `payslip_item_master_id` |  |
|  | 항목 코드 | text | `item_code` | 고유, 영문 대문자(예: BASE_PAY) |
|  | 항목 이름 | text | `name` |  |
|  | 구분 | enum | `category` | 지급·기본 공제·추가 공제·원천징수 |
|  | 비과세 여부 | bool | `is_tax_free` | 식대·자가운전보조금·육아수당 |
|  | 시스템 계산 여부 | bool | `is_system_calculated` | 기본급·주휴수당·연장근로수당 |
|  | 순서 | int | `sort_order` |  |
|  | 사용 여부 | bool | `is_active` | 플랫폼 관리자가 관리(PAY-21) |

### 검토 대기 사유 `payslip_review_reasons` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 사유 ID | id | `reason_id` |  |
| FK | 급여명세서 | id | `payslip_id` |  |
|  | 사유 | enum | `reason` | 출퇴근 누락·계약 만료 후 기록·기간 중 계약 변경·공제 미입력·확인 필요 기록 포함 |
|  | 상세 | text | `detail` | 누락 일수 등 |
|  | 확인 일시 | datetime | `acknowledged_at` |  |

### 명세서 발송 이력 `payslip_dispatches` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 발송 이력 ID | id | `dispatch_id` |  |
| FK | 급여명세서 | id | `payslip_id` |  |
|  | 발송 채널 | enum | `channel` | 이메일·앱 푸시 |
|  | 발송 상태 | enum | `status` |  |
|  | 발송 시각 | datetime | `sent_at` |  |
| FK | 발송자 | id | `sent_by` |  |

### 명세서 처리 이력 `payslip_logs` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 처리 이력 ID | id | `log_id` |  |
| FK | 급여명세서 | id | `payslip_id` |  |
|  | 유형 | enum | `log_type` | 초안 생성·수정·확정·확정 취소·발송 (draft·edit·confirm·cancel·send) |
|  | 변경 전 상태 | enum | `from_status` | 상태가 바뀐 경우만 |
|  | 변경 후 상태 | enum | `to_status` | 확정 취소는 검토 중으로 |
|  | 내용 | text | `summary` | 저장할 때 시스템이 만든 한 줄. 예: 연장근로수당 96,000원 → 128,000원 |
|  | 처리 주체 | id | `changed_by` |  |
|  | 처리 일시 | datetime | `changed_at` |  |

**관계**

- 직원 레코드 `1` — `N` 급여명세서
- 근로계약 `1` — `N` 급여명세서 · 산정 근거
- 급여명세서 `1` — `N` 명세서 금액 항목
- 급여 항목 `1` — `N` 명세서 금액 항목
- 급여명세서 `1` — `N` 검토 대기 사유
- 급여명세서 `1` — `N` 명세서 발송 이력
- 급여명세서 `1` — `N` 명세서 처리 이력

## 운영 알림과 직원 알림

관리자 웹의 운영 알림과 직원 근무 앱의 직원 알림은 같은 알림 구조를 쓴다. 읽음은 수신자마다 따로 두고 발송은 채널별 이력으로 남긴다. TO-DO 배정은 앱 푸시 없이 알림함에만 남긴다(2026-09-28).

### 알림 `notifications` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 알림 ID | id | `notification_id` |  |
|  | 알림 대상 구분 | enum | `audience` | 운영 알림·직원 알림 |
|  | 템플릿 코드 | text | `template_code` | 만들 때 쓴 알림 템플릿. 문구는 이 알림에 박아 둠 |
|  | 관련 업무 유형 | enum | `related_type` | 문의사항·도입문의·근로계약 등 |
|  | 관련 업무 ID | id | `related_id` |  |
|  | 업무 링크 | text | `link` | 알림을 눌러 갈 관리자 웹 경로. 알림을 만드는 업무 쪽이 넘긴다, 없으면 알림함에서 안내 (NOTIFY-16, 2026-10-13 재영) |
|  | 알림 제목 | text | `title` | 만들 때의 템플릿 제목을 박아 둠 — 알림함 목록 · 종 팝오버 (NOTIFY-12, 2026-10-13 재영) |
|  | 알림 내용 | text | `body` | 만들 때의 템플릿 본문을 박아 둠. 제목은 title 칸 (NOTIFY-12) |
|  | 중복 방지 키 | text | `dedupe_key` | 같은 사건·수신자 1회 |
|  | 긴급 여부 | bool | `urgent` |  |
|  | 생성 시각 | datetime | `created_at` |  |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### 알림 수신 `notification_recipients` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 수신 ID | id | `recipient_id` |  |
| FK | 알림 | id | `notification_id` |  |
| FK | 수신 계정 | id | `account_id` | 직원 알림 |
| FK | 수신 관리자 | id | `admin_account_id` | 운영 알림 |
|  | 읽음 여부 | bool | `is_read` |  |
|  | 읽음 처리 시각 | datetime | `read_at` |  |
|  | 삭제 표시 | bool | `is_deleted` | 받은 사람별로 지움 |

### 계정 `accounts` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 계정 ID | id | `account_id` |  |
|  | 이메일 아이디 | text | `email` |  |

### 알림 발송 이력 `notification_deliveries` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 발송 이력 ID | id | `delivery_id` |  |
| FK | 알림 수신 | id | `recipient_id` |  |
|  | 발송 채널 | enum | `channel` | 앱 푸시·알림톡. 운영 알림 메일 결과는 두지 않는다 (운영 정책 NTF-03, 2026-10-13) |
|  | 발송 예정 시각 | datetime | `scheduled_at` | 쓰지 않음, 보류 없어짐 (NOTI-1) |
|  | 발송 시각 | datetime | `sent_at` |  |
|  | 발송 결과 | enum | `result` |  |
|  | 대체 발송 여부 | bool | `is_fallback` | 푸시 실패 시 알림톡 |
|  | 묶음 발송 ID | id | `batch_id` | 한 번에 보낸 발송 묶음 |

### 알림 수신 설정 `notification_preferences` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 계정 | id | `account_id` |  |
| PK | 수신 설정 묶음 | enum | `preference_category` | 근로계약서·근무스케줄·TO-DO·급여명세서 |
|  | 수신 여부 | bool | `enabled` | 기본 켬, 네 묶음 모두 직원이 켜고 끔 (NOTI-8, 2026-10-20) |
|  | 변경 시각 | datetime | `updated_at` |  |

### 알림 템플릿 `notification_templates` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 템플릿 ID | id | `notification_template_id` |  |
|  | 템플릿 코드 | text | `template_code` | 고유. 등록 때 채널 접두를 채우고 운영자가 정함. 개발자는 이 코드로 부름 |
|  | 발송 채널 | enum | `channel` | 운영 알림·앱 푸시·메일·알림톡 |
|  | 템플릿 이름 | text | `template_name` | 예: 근로계약 날인 알림 |
|  | 수신 설정 묶음 | enum | `preference_category` | 앱 푸시만. 직원 수신 설정 기준 |
|  | 제목 | text | `title` | 알림톡은 비움 |
|  | 본문 | text | `body` | #{변수}. 알림톡은 카카오 검수 문구와 같게 |
|  | 변수 목록 | json | `variables` | [{이름, 표시 이름, 필수, 예시 값, 버튼 링크(isButtonLink, 메일·알림톡만)}] 순서대로. 저장 때 본문·제목의 #{변수}가 목록 안에 있는지 검사 |
|  | 카카오 템플릿 코드 | text | `kakao_template_code` | 알림톡만 |
|  | 기본 제목 | text | `default_title` | 기본 문구로 되돌리기의 원본. 처음 넣은 40건만 (NOTIFY-17, 2026-10-13 재영) |
|  | 기본 본문 | text | `default_body` | 기본 문구로 되돌리기의 원본. 없으면 등록한 템플릿이라 되돌리기가 없다 |
|  | 기본 변수 목록 | json | `default_variables` | 되돌리면 제목 · 본문과 함께 돌린다 (NOTIFY-18) |
|  | 사용 여부 | bool | `is_active` | 지우지 않고 끔 |
| FK | 수정 관리자 | id | `updated_by` |  |
|  | 수정 시각 | datetime | `updated_at` |  |

### 알림 템플릿 변경 이력 `notification_template_histories` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 이력 ID | id | `template_history_id` |  |
| FK | 템플릿 | id | `notification_template_id` |  |
|  | 이전 템플릿 코드 | text | `template_code` |  |
|  | 이전 발송 채널 | enum | `channel` |  |
|  | 이전 템플릿 이름 | text | `template_name` |  |
|  | 이전 수신 설정 묶음 | enum | `preference_category` |  |
|  | 이전 카카오 템플릿 코드 | text | `kakao_template_code` |  |
|  | 이전 사용 여부 | bool | `is_active` |  |
|  | 이전 제목 | text | `title` |  |
|  | 이전 본문 | text | `body` |  |
|  | 이전 변수 목록 | json | `variables` |  |
| FK | 수정 관리자 | id | `changed_by` |  |
|  | 수정 시각 | datetime | `changed_at` |  |

### 알림톡 발송 이력 `alimtalk_send_logs` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 알림톡 발송 이력 ID | id | `alimtalk_send_log_id` |  |
|  | 템플릿 코드 | text | `template_code` | 보낸 알림 템플릿 |
|  | 카카오 템플릿 코드 | text | `kakao_template_code` | 보낸 시점 값. 템플릿은 고쳐질 수 있음 |
|  | 수신 번호 | text | `to_phone` | 숫자만, 01X 휴대폰 |
|  | 관련 업무 유형 | text | `related_type` | 선택. 예: 초대 |
|  | 관련 업무 ID | id | `related_id` | 선택. 유형과 함께만 |
|  | 보낸 본문 | text | `body` | 호출부가 지정한 값은 ******** |
|  | 발송 결과 | enum | `result` | 성공·실패 (비즈뿌리오 접수 기준) |
|  | 실패 사유 | text | `failure_reason` | 비즈뿌리오 코드·HTTP 상태·메시지 |
|  | 요청 키 | text | `reference_key` | 결과 리포트의 REFKEY |
|  | 메시지 키 | text | `message_key` | 비즈뿌리오가 붙인 키 |
| FK | 발송 관리자 | id | `sent_by` | 관리자가 대신 보냈을 때 |
|  | 발송 시각 | datetime | `sent_at` |  |

**관계**

- 알림 `1` — `N` 알림 수신
- 관리자 계정 `0..1` — `N` 알림 수신
- 알림 수신 `1` — `N` 알림 발송 이력
- 계정 `0..1` — `N` 알림 수신
- 계정 `1` — `N` 알림 수신 설정
- 알림 템플릿 `1` — `N` 알림 템플릿 변경 이력
- 관리자 계정 `0..1` — `N` 알림톡 발송 이력 · 대신 발송

## 고객지원과 커뮤니티

플랫폼 관리자가 공지사항·FAQ를 쓰고 노출 대상을 정하면, 사용자는 자기가 대상인 글만 본다. 문의사항은 로그인한 관리자가, 도입문의는 비로그인 사용자가 남긴다. 둘 다 사용자 노출 답변과 운영자 내부 메모를 나눠 둔다.

### 공지사항·FAQ `posts` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 게시물 ID | id | `post_id` |  |
|  | 콘텐츠 유형 | enum | `content_type` | 공지사항·FAQ |
|  | 제목 | text | `title` |  |
|  | 본문 | text | `body` |  |
|  | 게시 상태 | enum | `status` | 임시저장·게시·비공개 |
|  | 공지사항 유형 | enum | `notice_type` | 점검·기능·약관·안내 |
|  | 게시 기간 | date | `publish_from·to` |  |
|  | 상단 고정 여부 | bool | `pinned` | 공지사항만 |
|  | FAQ 카테고리 | enum | `faq_category` | FAQ만 |
|  | 삭제 표시 | bool | `is_deleted` | 복구 가능, 무기한 보관 |
| FK | 최종 수정 관리자 | id | `updated_by` |  |
|  | 최종 수정 일시 | datetime | `updated_at` |  |

### 노출 대상 `post_audiences` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 게시물 | id | `post_id` |  |
| PK | 대상 유형 | enum | `audience_type` | 비회원·회원·BP·점포 (부가서비스는 1차 미사용) |
|  | 부가서비스 | code | `service_code` | 공통코드 SERVICE(1팀), 1차 미사용 |

### 첨부파일 `post_attachments` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 첨부파일 ID | id | `attachment_id` |  |
| FK | 게시물 | id | `post_id` | 글당 5개 |
|  | 파일 이름 | text | `file_name` |  |
|  | 파일 종류 | enum | `file_type` | JPG·PNG·PDF (#272) |
|  | 파일 크기 | int | `size_bytes` | 10MB 이하 |
|  | 저장 위치 | text | `storage_key` | 공개 주소 아님 |
|  | 순서 | int | `sort_order` | 1~5, 글 안에서 겹치지 않음 |

### 문의사항 `inquiries` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 문의사항 ID | id | `inquiry_id` |  |
| FK | 등록 관리자 | id | `created_by` | 본인 문의만 보임 |
| FK | 대상 BP·점포 | id | `scope_id` |  |
|  | 문의 유형 | enum | `category` |  |
|  | 제목 | text | `title` |  |
|  | 문의 내용 | text | `body` |  |
|  | 답변 상태 | enum | `status` | 접수·처리중·답변완료 |
|  | 운영자 내부 메모 | text | `internal_memo` | 사용자에게 안 보임 |
| FK | 처리 시작 관리자 | id | `processing_started_by` | 처리중으로 바꾼 관리자 (api #26) |
|  | 처리 시작 시각 | datetime | `processing_started_at` |  |
|  | 등록 시각 | datetime | `created_at` |  |

### 문의 답변 `inquiry_replies` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 답변 ID | id | `reply_id` |  |
| FK | 문의사항 | id | `inquiry_id` | 답변 이력 전부 보관 |
|  | 답변 내용 | text | `body` |  |
| FK | 답변 관리자 | id | `replied_by` |  |
|  | 답변 시각 | datetime | `replied_at` |  |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### 문의 첨부파일 `inquiry_attachments` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 첨부파일 ID | id | `inquiry_attachment_id` |  |
| FK | 문의사항 | id | `inquiry_id` | 등록할 때만, 뒤에 더하거나 빼지 않음 |
|  | 원래 파일 이름 | text | `file_name` |  |
|  | 파일 종류 | enum | `file_type` | JPG·PNG·PDF, 파일 내용으로 확인 |
|  | 파일 크기 | int | `size_bytes` | 10MB 이하 |
|  | 저장 위치 | text | `storage_key` | 공개 주소 아님 |
|  | 순서 | int | `sort_order` | 1~5, 문의당 5개 |
|  | 올린 시각 | datetime | `created_at` |  |

### 도입문의 `leads` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 도입문의 ID | id | `lead_id` |  |
|  | 문의자 이름 | text | `contact_name` |  |
|  | 업종 | enum | `industry` | 목록 선택, 기타는 직접 입력 |
|  | 전화번호 | text | `phone` | 휴대전화 아닐 수 있음 |
|  | 이메일 | text | `email` | 접수 확인 발송 |
|  | 관심 서비스 | enum | `interests` | 매장운영·재무관리·프랜차이즈·기타 |
|  | 도입 예정 시기 | enum | `plan_period` | 목록 선택 |
|  | 문의 내용 | text | `body` |  |
|  | 개인정보 동의 일시 | datetime | `privacy_agreed_at` | 필수 |
|  | 마케팅 동의 일시 | datetime | `marketing_agreed_at` | 선택 |
|  | 답변 상태 | enum | `status` |  |
|  | 사용자 노출 답변 | text | `reply` | 이메일로 회신, 이력 없이 하나 |
|  | 운영자 내부 메모 | text | `internal_memo` |  |
| FK | 처리 시작 관리자 | id | `processing_started_by` | 처리중으로 바꾼 관리자 |
|  | 처리 시작 시각 | datetime | `processing_started_at` |  |
| FK | 답변 관리자 | id | `replied_by` |  |
|  | 답변 시각 | datetime | `replied_at` |  |
|  | 마지막 답변 메일 결과 | enum | `reply_mail_result` | 성공·실패 (#597) |
|  | 마지막 답변 메일 시각 | datetime | `reply_mail_attempted_at` |  |
|  | 접수 일시 | datetime | `created_at` |  |
|  | 최종 수정 일시 | datetime | `updated_at` |  |
|  | 상담 완료일 | date | `consulted_date` | 1년 뒤 파기 |

**관계**

- 공지사항·FAQ `1` — `N` 노출 대상
- 공지사항·FAQ `1` — `0..5` 첨부파일
- 문의사항 `1` — `N` 문의 답변
- 관리자 계정 `1` — `N` 문의사항 · 등록
- 문의사항 `1` — `0..5` 문의 첨부파일

## 직원 자료 일괄 저장

BP 마스터 · 가맹마스터가 업무 범위 직원의 근로계약서 · 출퇴근 기록 · 급여명세서 · 근무스케줄을 zip 하나로 받는다. 1분 배치가 파일을 만들고, 완료부터 7일 받을 수 있다. 운영 알림 없이 일괄 저장 화면의 상태로만 보인다 (운영 정책 RET-09 · NTF-01, WHALEERP-336).

### 직원 자료 일괄 저장 요청 `bulk_exports` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 일괄 저장 요청 ID | id | `bulk_export_id` |  |
| FK | 요청 BP | id | `bp_code_id` | bp_codes FK |
| FK | 요청한 관리자 | id | `requested_by` | admin_accounts FK |
|  | 요청 때 권한 유형 | code | `role_type_code` | BM · FM. 목록 · 내려받기는 같은 BP · 같은 권한 유형이고 store_ids 를 모두 관리하는 마스터만 (2026-10-29 재영) |
|  | 업무 범위 점포 | id[] | `store_ids` | 오름차순. 비면 안 된다 |
|  | 범위 키 | text | `scope_key` | {role_type_code}:{store_ids}. 만드는 중인 요청이 (bp_code_id, md5(scope_key)) 마다 하나뿐 |
|  | 처리 상태 | enum | `status` | 대기 · 만드는 중 · 완료 · 실패 |
|  | 담은 직원 수 | int | `staff_count` | 요청 때 센 수, 다 만들면 실제로 담은 수 |
|  | 파일에 담은 직원 레코드 ID | id[] | `staff_member_ids` | 다 만들 때 채운다. BP 마스터 파일은 내려받기 직전에 이 직원들의 본사 제공 동의 · 가맹 점포 폐점을 다시 보고 바뀌었으면 막는다 (2026-10-29 재영, RET-09) |
|  | 저장소 키 | text | `storage_key` | bulk-exports/{bp_code_id}/{uuid}.zip. 기한이 지나 파일을 지우면 NULL |
|  | 파일명 | text | `file_name` | 직원자료_{BP명}_{YYYYMMDD}.zip (요청한 한국 날짜) |
|  | 파일 크기 | int | `file_size` | 바이트 |
|  | 시도 횟수 | int | `attempt_count` | 시도를 시작할 때 1씩 올린다(최대 2). 2에서 실패하거나 4xx 성격(권한 · 범위)이면 끝 |
|  | 실패 사유 | text | `failure_reason` |  |
|  | 요청 일시 | datetime | `requested_at` |  |
|  | 만들기 시작 일시 | datetime | `started_at` | 이번 시도를 시작한 시각. 멈춘 작업 판단 기준 |
|  | 완료 일시 | datetime | `completed_at` |  |
|  | 받을 수 있는 기한 | datetime | `expires_at` | 완료 + 7일 |

### 직원 자료 일괄 저장 내려받기 이력 `bulk_export_download_logs` · 이력

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 내려받기 이력 ID | id | `bulk_export_download_log_id` |  |
| FK | 일괄 저장 요청 | id | `bulk_export_id` | bulk_exports FK |
| FK | 내려받은 관리자 | id | `downloaded_by` | admin_accounts FK |
|  | 내려받은 일시 | datetime | `downloaded_at` | 내려받기 주소를 준 시각 |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

**관계**

- 직원 자료 일괄 저장 요청 `1` — `N` 직원 자료 일괄 저장 내려받기 이력
- 관리자 계정 `1` — `N` 직원 자료 일괄 저장 요청 · 요청
- 관리자 계정 `1` — `N` 직원 자료 일괄 저장 내려받기 이력 · 받은 사람

## 매장 프로그램과 토스 POS

점포 PC 의 매장 프로그램과 토스 POS 플러그인(「웨일ERP 메뉴」 탭)이 로그인하는 데이터다. 매장 프로그램은 점포번호 계정이나 웨일ERP 계정으로, 토스 POS 플러그인은 웨일ERP 계정으로 로그인한다. 토스 가맹점은 처음 로그인할 때 점포 하나에 연결되고, 플러그인은 그 점포에 오늘 적용된 상품 리스트를 POS 판매 채널의 가격 · 판매 여부 · 품절로 받는다.

### 매장 PC `pos_devices` · 엔티티

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK. 기본키 (store_id, device_uid) |
| PK | PC 식별값 | uuid | `device_uid` | 매장 프로그램을 처음 실행할 때 만든 값 |
|  | PC 이름 | text | `device_name` | 64자 이하. 로그인할 때마다 수정 |
|  | 마지막 실행 ID | uuid | `last_run_uid` | 첫 연결 신호가 정한다. 켜짐 · 재시작을 가린다 |
|  | 종료한 실행 ID | uuid[] | `ended_run_uids` | 최근 20개까지 |
|  | 마지막 연결 신호 | datetime | `last_heartbeat_at` |  |
|  | 종료 알림 시각 | datetime | `closed_at` |  |
|  | 처음 로그인 시각 | datetime | `created_at` | 그 점포에 이 PC 가 처음 로그인한 시각 |

### PC 로그인 잠금 `pos_login_attempts` · 엔티티

점포번호 로그인만 PC 단위로 센다. 계정 행이 없어 이 행을 잠그고 센다. 웨일ERP 계정 로그인은 관리자 계정에서 관리자 웹과 같은 횟수로 센다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK·FK | 점포 | id | `store_id` | stores FK. 기본키 (store_id, device_uid) |
| PK | PC 식별값 | uuid | `device_uid` |  |
|  | 실패 횟수 | int | `failed_count` | 0~5. 5번째 실패에 잠근다 |
|  | 잠금 해제 시각 | datetime | `lock_expires_at` | 5분 뒤 |

### 점포 `stores` · 1팀 참조

1팀 영역. 3팀은 참조만 한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 점포 ID | id | `store_id` | 1팀 점포 정보 관리 |
| FK | BP | id | `bp_code_id` | 1팀 BP |
|  | 점포 유형 | enum | `store_type` | 직영·가맹 |

### 관리자 계정 `admin_accounts` · 1팀 참조

1팀 영역(환경설정·권한). 1팀 ERD 의 admin_accounts 테이블.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 관리자 ID | id | `admin_account_id` | admin_accounts PK |
| FK | BP | id | `bp_code_id` |  |
|  | 역할 | enum | `role` | BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼 |

### 매장 프로그램 접속 `pos_sessions` · 중심

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 접속 ID | id | `pos_session_id` |  |
| FK | 점포 | id | `store_id` | stores FK |
|  | PC 식별값 | uuid | `device_uid` | 매장 PC 와 (store_id, device_uid)로 맞는다. 외래키는 없다 |
|  | 계정 종류 | enum | `account_kind` | 점포번호 계정 · 웨일ERP 계정 |
| FK | 웨일ERP 계정 | id | `admin_account_id` | 웨일ERP 계정일 때만. 점포번호 계정이면 NULL (CHECK) |
| FK | 토스 가맹점 | text | `toss_merchant_id` | 토스 POS 플러그인 접속일 때. 연결을 해제하면 NULL (ON DELETE SET NULL) |
|  | 재발급 토큰 해시 | hash | `refresh_token_hash` | sha256, 원문은 저장하지 않는다, 고유 |
|  | 발급 시각 | datetime | `issued_at` |  |
|  | 마지막 사용 시각 | datetime | `last_used_at` |  |
|  | 만료 시각 | datetime | `expires_at` | 마지막 사용 + 점포번호 계정 30일 · 웨일ERP 계정 1시간 · 토스 POS 플러그인 30일. 접근 토큰은 15분 |
|  | 종료 시각 | datetime | `revoked_at` | 행을 삭제하지 않는다 |
|  | 종료 사유 | enum | `revoke_reason` | 로그아웃 · 비밀번호 변경 · 구독 종료 · 점포 폐점 · 계정 사용 불가 · 관리 점포 제외 · 토스 가맹점 점포 변경 · 토스 가맹점 연결 해제 |

### 토스 가맹점 연결 `pos_toss_merchants` · 엔티티

플랫폼 관리자가 연결을 해제하면 그 가맹점 접속을 먼저 종료하고 이 행을 삭제한다.

| 키 | 속성 | 논리 타입 | 제안 컬럼 | 비고 |
|---|---|---|---|---|
| PK | 토스 가맹점 ID | text | `toss_merchant_id` | 플러그인 SDK merchant.getMerchant() 의 id(숫자 1~20자리)를 글자로 |
| FK | 점포 | id | `store_id` | stores FK. 가맹점 하나는 점포 하나에만, 점포 하나에는 가맹점이 여럿(POS 교체 · 여러 대) |
|  | 사업자등록번호 | text | `business_number` | 연결할 때 토스가 준 숫자 10자리. 점포의 사업자등록번호와 같아야 연결된다 |
|  | 상호명 | text | `merchant_name` | 토스가 준 값, 100자 이하. 점포 변경 때 보내지 않으면 그대로 |
| FK | 연결한 관리자 | id | `linked_by` | admin_accounts FK. 그 로그인의 웨일ERP 계정 |
|  | 연결 시각 | datetime | `linked_at` | 점포를 변경하면 그 시각으로 바뀐다 |
|  | 첫 매출 시각 | datetime | `first_sale_at` | 웨일ERP 상품이 포함된 첫 결제를 플러그인이 알린 때. 기록되면 다른 점포로 옮길 수 없다 |

**관계**

- 점포 `1` — `N` 매장 PC · PC
- 점포 `1` — `N` PC 로그인 잠금 · PC 잠금
- 점포 `1` — `N` 매장 프로그램 접속 · 접속
- 토스 가맹점 연결 `1` — `N` 매장 프로그램 접속 · 플러그인 접속
- 점포 `1` — `N` 토스 가맹점 연결 · 토스 가맹점
- 관리자 계정 `1` — `N` 매장 프로그램 접속 · 웨일ERP 로그인
- 관리자 계정 `1` — `N` 토스 가맹점 연결 · 연결
