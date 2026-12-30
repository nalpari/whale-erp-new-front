#!/usr/bin/env python3
"""WHALE ERP 1팀 1차 범위 ERD 생성기 (논리 모델 · 그리기 · 검사).

모델(엔티티·관계)을 이 파일 한 곳에 두고, 여기서 SVG 를 담은 HTML 을
함께 만든다. 그림을 손으로 고치지 말고 모델을 고친 뒤 다시 돌린다.
물리 모델·schema.sql(api docs/raw)과 페이지의 물리·논리+물리 보기는 _build_physical.py 가 만든다.

  python3 _build.py

근거
  - docs/mockup/auth, mypage, stores, bp, config, system
  - Manyfast 기능·명세 참조 코드: R-LYZWGG, R-QTPRUQ, R-DJGLEO, R-NMDCYH, R-KJGJXP
표기 규칙은 diagram-design 스킬의 ER 유형과 whale-erp-ship 스킨을 따른다.

검사 (실패하면 exit 1)
  - 4px 격자: 박스 좌표·크기
  - 박스끼리 겹침
  - 연결선이 끝점이 아닌 박스를 지나감
  - 관계 이름·관계 수 표시가 박스나 서로와 겹침
  - 같은 변의 연결점 간격 12px 미만
"""
import html
import os
import sys
import unicodedata

OUT = os.path.dirname(os.path.abspath(__file__))

# ─── 스킨 (diagram-design style-guide · whale-erp-ship) ──────────────────────
PAPER = "#ffffff"
PAPER2 = "#fafafa"
INK = "#171717"
MUTED = "#60646c"
SOFT = "#6f747c"
RULE = "#f0f0f3"
RULE_SOLID = "#dcdee0"
ACCENT = "#8145b5"
ACCENT_TINT = "#f5eefb"
LINK = "#0d74ce"

SANS = "'Pretendard Variable', Pretendard, Inter, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Segoe UI', Roboto, sans-serif"
MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace"
FONT_LINKS = [
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css",
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap",
]

BOX_W = 240
GAP_X = 96
COL_X = [40 + i * (BOX_W + GAP_X) for i in range(4)]
HEAD_H = 52
ROW_H = 20


def r4(v):
    return int(-(-v // 4) * 4)


def text_w(s, size, latin=0.6):
    w = 0.0
    for ch in s:
        if unicodedata.combining(ch):
            continue
        w += size if unicodedata.east_asian_width(ch) in ("W", "F") else size * latin
    return w


def esc(s):
    return html.escape(s, quote=True)


# ─── 모델 ──────────────────────────────────────────────────────────────────
class Field:
    def __init__(self, spec):
        parts = (spec.split("|") + ["", "", "", "", ""])[:5]
        self.prefix, self.name, self.type, self.column, self.note = [p.strip() for p in parts]


class Entity:
    def __init__(self, id, name, table, kind, fields, col, y, desc=""):
        self.id, self.name, self.table, self.kind = id, name, table, kind
        self.fields = [Field(f) for f in fields]
        self.x = COL_X[col]
        self.y = y
        self.w = BOX_W
        self.h = HEAD_H + 20 + ROW_H * len(self.fields)
        self.desc = desc

    @property
    def box(self):
        return (self.x, self.y, self.x + self.w, self.y + self.h)


class Rel:
    def __init__(self, a, sa, b, sb, ca, cb, label="", at_a=None, at_b=None, mid=None, label_side=None):
        self.a, self.sa, self.b, self.sb = a, sa, b, sb
        self.ca, self.cb, self.label = ca, cb, label
        self.at_a, self.at_b, self.mid = at_a, at_b, mid
        self.label_side = label_side


class Diagram:
    def __init__(self, slug, nav, title, subtitle, entities, rels, cards, catalog_intro=""):
        self.slug, self.nav, self.title, self.subtitle = slug, nav, title, subtitle
        self.entities = {e.id: e for e in entities}
        self.order = [e.id for e in entities]
        self.rels, self.cards, self.catalog_intro = rels, cards, catalog_intro


E = Entity
R = Rel

KIND_TAG = {"focal": "CORE ENTITY", "entity": "ENTITY", "history": "HISTORY", "ref": "TEAM-3 REF"}

DIAGRAMS = []

# ── 0. 개요 ────────────────────────────────────────────────────────────────
DIAGRAMS.append(Diagram(
    "index", "개요", "WHALE ERP 1팀 1차 ERD · 개요",
    "관리자 계정을 중심으로 점포·권한·메뉴·공통코드가 모인다. BP 마스터 계정이 조직의 뿌리이며, 소속 관리자와 점포가 이를 참조한다.",
    [
        E("admin_account", "관리자 계정", "admin_accounts", "focal",
          ["#|관리자 ID|id|admin_account_id|", "|관리자 로그인ID|text|login_id|영문·숫자 4~20자, 고유",
           "→|BP|id|bp_code_id|플랫폼은 플랫폼 BP",
           "|권한 유형 코드|code|role_type_code|ROLE_TYPE",
           "→|권한 그룹|id|role_group_id|",
           "|계정 상태 코드|code|account_status_code|ACCOUNT_STATUS"],
          1, 40),
        E("store", "점포", "stores", "entity",
          ["#|점포 ID|id|store_id|", "|점포코드|text|store_code|ST+6자리, 고유", "→|BP|id|bp_code_id|", "|점포 유형 코드|code|store_type_code|STORE_TYPE", "|점포 상태 코드|code|store_status_code|STORE_STATUS"],
          0, 300),
        E("role_group", "권한 그룹", "role_groups", "entity",
          ["#|권한 코드|text|role_code|유형+6자리", "→|BP|id|bp_code_id|플랫폼은 플랫폼 BP", "|권한명|text|name|BP+관리계정ID 안 고유"],
          2, 40),
        E("menu", "메뉴", "menus", "entity",
          ["#|메뉴 코드|text|menu_code|MN+6자리", "|노출 메뉴명|text|name|", "|사용 상태|enum|status|"],
          3, 40),
        E("code_group", "공통코드 그룹", "code_groups", "entity",
          ["#|그룹 코드|text|group_code|대문자 밑줄, 필수, 변경 불가", "|그룹명|text|group_name|", "|사용 상태|enum|status|"],
          2, 300),
        E("code_item", "상세 코드", "code_items", "entity",
          ["#→|그룹 코드|text|group_code|", "#|상세코드|text|item_code|변경 불가", "#→|BP 코드|text|bp_code|원본은 플랫폼 BP", "|코드명|text|label|"],
          3, 300),
    ],
    [
        R("admin_account", "left", "store", "right", "1", "N", "", at_a=200, at_b=360),
        R("admin_account", "right", "role_group", "left", "1", "0..1", "연결", at_a=148, at_b=108),
        R("role_group", "right", "menu", "left", "N", "N", "권한메뉴", at_a=108, at_b=108),
        R("code_group", "right", "code_item", "left", "1", "N", "", at_a=368, at_b=368),
    ],
    [
        ("coral", "중심", "관리자 계정이 중심이다", ["BP 마스터·BP 관리자·가맹마스터·가맹관리자·플랫폼마스터·플랫폼관리자를 모두 담는다", "BP 코드가 조직의 뿌리 역할을 한다", "한 명에 하나의 권한 그룹이 연결된다"]),
        ("ink", "", "BP 코드가 조직의 뿌리다", ["BP 코드에 소속 관리자 여럿, 점포 여럿이 붙는다", "플랫폼 계정·권한·공통코드 원본은 플랫폼 BP 하나에 소속된다"]),
        ("muted", "", "환경설정 기준정보", ["권한 그룹은 메뉴별 CRUD 권한을 정한다", "공통코드는 플랫폼이 제공하고 BP가 일부를 덮어쓴다"]),
    ],
))

# ── 1. 인증·계정 ──────────────────────────────────────────────────────────
DIAGRAMS.append(Diagram(
    "auth", "인증·계정", "인증과 계정",
    "아이디(영문·숫자 4~20자)로 로그인하고 연속 5회 실패 시 5분 잠금한다. 접근 토큰 1시간, 갱신 토큰은 마지막 사용 후 1시간이다. BP 마스터가 사업자 회원가입으로 직접 만들거나, 플랫폼 관리자가 등록한다.",
    [
        E("session", "관리자 접속 상태", "admin_sessions", "entity",
          ["#|접속 ID|id|session_id|", "→|관리자|id|admin_account_id|",
           "|기기 식별 정보|text|device_information|",
           "|접근 토큰 해시|hash|access_token_hash|1시간",
           "|갱신 토큰 해시|hash|refresh_token_hash|마지막 사용 후 1시간",
           "|갱신 토큰 마지막 사용|datetime|refresh_last_used_at|여기서 1시간",
           "|발급 시각|datetime|issued_at|",
           "|만료 시각|datetime|expires_at|",
           "|종료 시각|datetime|revoked_at|"],
          0, 40),
        E("temp_pw", "임시 비밀번호", "temporary_passwords", "entity",
          ["#|임시 비밀번호 ID|id|temporary_password_id|", "→|관리자|id|admin_account_id|",
           "|비밀번호 해시|hash|password_hash|12자 무작위",
           "|발급 시각|datetime|issued_at|",
           "|만료 시각|datetime|expires_at|1시간, 임시·초기·초기화 모두",
           "|사용 시각|datetime|used_at|",
           "|무효화 시각|datetime|invalidated_at|재발급·비밀번호 변경 시",
           "|발급 용도|enum|purpose|임시·초기·초기화"],
          0, 320),
        E("terms_ver", "약관 버전", "terms_versions", "entity",
          ["#|약관 버전 ID|id|terms_version_id|",
           "|약관 유형 코드|code|terms_type_code|TERMS_TYPE",
           "|버전 번호|text|version|v1.0 등",
           "|약관 내용|text|content|약관 본문",
           "|시행일|date|effective_date|",
           "|사용 여부|bool|is_active|0시 배치가 시행일로 바꿈",
           "|재동의 여부|bool|is_reagreement_required|모든 유형, 시행 뒤 재동의"],
          0, 600),
        E("admin_account", "관리자 계정", "admin_accounts", "focal",
          ["#|관리자 ID|id|admin_account_id|", "|관리자 로그인ID|text|login_id|영문·숫자 4~20자, 고유",
           "→|BP|id|bp_code_id|플랫폼은 플랫폼 BP",
           "|이름|text|name|한글·영문 2~20자",
           "|비밀번호 해시|hash|password_hash|",
           "|연락처|text|phone|숫자 10~11자리",
           "|이메일|text|email|고유",
           "|권한 유형 코드|code|role_type_code|ROLE_TYPE",
           "→|권한 그룹|id|role_group_id|",
           "→|이용약관 최근 동의 버전|id|terms_of_use_version_id|동의 전 비움, 0시 배치가 바꿈",
           "→|개인정보 최근 동의 버전|id|privacy_version_id|동의 전 비움, 배치·재동의가 바꿈",
           "|약관 최근 동의 일시|datetime|terms_agreed_at|",
           "|강제 비밀번호 변경|bool|is_password_change_required|",
           "|초기 비밀번호 미발송|bool|is_initial_password_unsent|",
           "|로그인 실패 횟수|int|failed_login_count|5회 잠금",
           "|잠금 해제 시각|datetime|lock_expires_at|5분 잠금",
           "|최근 로그인 일시|datetime|last_login_at|",
           "|가입경로 코드|code|join_path_code|JOIN_PATH, 필수",
           "|전체 점포 적용 여부|bool|is_all_stores|false 면 매핑",
           "|계정 상태 코드|code|account_status_code|ACCOUNT_STATUS, BP 상태와 함께",
           "|계정상태변경일시|datetime|status_changed_at|탈퇴 일시도 여기 · BP 탈퇴 때 하위 계정도 함께",
           "|탈퇴 사유 코드|code|withdraw_reason_code|WITHDRAW_REASON",
           "|탈퇴사유설명|text|withdraw_reason_detail|직접입력일 때",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          1, 40),
        E("login_hist", "관리자 로그인 이력", "admin_login_logs", "history",
          ["#|로그인 이력 ID|id|login_id|", "→|관리자|id|admin_account_id|없는 아이디면 비움",
           "|접속 IP|text|client_address|",
           "|성공 여부|bool|is_succeeded|",
           "|실패 사유|enum|failure_reason|불일치·잠금·미사용·탈퇴",
           "|시도 시각|datetime|attempted_at|1년 보존"],
          2, 40),
        E("bp_code", "BP 코드", "bp_codes", "focal",
          ["#|BP ID|id|bp_code_id|", "|BP 코드|text|bp_code|BP+6자리, 고유, 변경 불가",
           "|플랫폼 BP 여부|bool|is_platform|true 는 한 행만",
           "|BP 상태 코드|code|account_status_code|ACCOUNT_STATUS, 시스템만 변경",
           "|상호명|text|trade_name|1~50자",
           "|사업자등록번호|text|biz_registration_number|탈퇴 아닌 고객 BP끼리 고유",
           "|대표자명|text|biz_ceo_name|인증 결과만",
           "|개업일자|date|biz_open_date|인증 결과만",
           "|대표자 연락처|text|biz_ceo_phone|",
           "|대표자 이메일|text|biz_ceo_email|",
           "|사업장 우편번호|text|biz_zip_code|",
           "|사업장 기본주소|text|biz_address|",
           "|사업장 상세주소|text|biz_address_detail|",
           "|업태|text|biz_category|50자",
           "|종목|text|biz_item|50자",
           "|최종 인증일시|datetime|biz_verified_at|",
           "|삭제 여부|bool|is_deleted|오등록 삭제만, 탈퇴는 그대로",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          2, 260),
        E("change_hist", "관리자 변경 이력", "admin_change_histories", "history",
          ["#|변경 이력 ID|id|change_id|", "→|대상 관리자|id|admin_account_id|",
           "|변경 항목|text|field|이름·연락처·이메일 등",
           "|변경 전 값|text|before_value|",
           "|변경 후 값|text|after_value|",
           "→|변경자|id|changed_by|시스템 처리는 원인 제공자",
           "|변경 일시|datetime|changed_at|5년 보존"],
          2, 800),
        E("mail_hist", "메일 발송 이력", "mail_send_logs", "history",
          ["#|발송 이력 ID|id|mail_id|",
           "|메일 유형 코드|code|mail_type_code|MAIL_TYPE",
           "→|수신 계정|id|admin_account_id|",
           "|발신 이메일|text|from_email|",
           "|수신 이메일|text|to_email|",
           "|메일 제목|text|subject|",
           "|메일 내용|text|body|비밀번호 값은 가려서 저장",
           "|발송 결과|enum|result|성공·실패",
           "|실패 사유|text|failure_reason|",
           "→|처리자|id|sent_by|본인 요청은 비움",
           "|발송 일시|datetime|sent_at|1년 보존"],
          3, 40),
        E("terms_hist", "약관 동의 이력", "terms_agreement_logs", "history",
          ["#|동의 이력 ID|id|agreement_id|",
           "→|관리자|id|admin_account_id|",
           "→|약관 버전|id|terms_version_id|",
           "|동의 여부|bool|is_agreed|",
           "|동의 일시|datetime|agreed_at|",
           "|동의 경로|enum|channel|약관변경=0시 배치, 재동의=재동의 버전"],
          0, 940),
    ],
    [
        R("admin_account", "left", "session", "right", "1", "N", "", at_a=108, at_b=108),
        R("admin_account", "left", "temp_pw", "right", "1", "N", "", at_a=368, at_b=388),
        R("admin_account", "left", "terms_ver", "right", "N", "1", "", at_a=408, at_b=620),
        R("admin_account", "left", "terms_hist", "right", "1", "N", "", at_a=448, at_b=980),
        R("admin_account", "right", "login_hist", "left", "1", "N", "", at_a=108, at_b=108),
        R("bp_code", "left", "admin_account", "right", "1", "N", "소속", at_a=328, at_b=320),
        R("admin_account", "right", "change_hist", "left", "1", "N", "", at_a=400, at_b=828),
        R("admin_account", "right", "mail_hist", "left", "1", "N", "", at_a=248, at_b=148, mid=1000),
    ],
    [
        ("coral", "중심", "아이디로 로그인", ["영문·숫자 4~20자 아이디로 로그인한다", "접근 토큰 1시간, 갱신 토큰은 마지막 사용 후 1시간이다", "여러 브라우저 동시 로그인을 허용한다"]),
        ("ink", "", "잠금과 임시비밀번호", ["연속 5회 실패 시 5분 잠금한다", "임시·초기·초기화 비밀번호 모두 12자 무작위, 1시간 뒤 만료한다", "초기 발급은 찾기 1시간 5회 제한에 세지 않는다", "초기 비밀번호 발급 시 강제 비밀번호 변경 플래그를 켠다"]),
        ("muted", "", "3팀과의 경계", ["관리자 계정(admin_accounts)은 1팀 소유다", "BP 조직 정보는 bp_codes 테이블에서 관리한다", "3팀의 계정(accounts)·직원 레코드(staff_members)와는 별도 테이블이다"]),
    ],
))

# ── 2. 점포관리 ───────────────────────────────────────────────────────────
DIAGRAMS.append(Diagram(
    "store", "점포관리", "점포관리",
    "직영점포와 가맹점포를 같은 구조로 다룬다. 상태는 미운영 -> 운영 -> 폐점 한 방향이고, 운영 전환은 사업자정보 인증 완료 · 필수 항목 입력 · 좌표(위도·경도) 입력 · 소속 BP 사용 상태가 조건이다. 사업자정보는 별도 테이블로 관리한다.",
    [
        E("bp_code_ref", "BP 코드", "bp_codes", "entity",
          ["#|BP ID|id|bp_code_id|", "|BP 코드|text|bp_code|BP+6자리, 고유"],
          0, 40),
        E("store", "점포", "stores", "focal",
          ["#|점포 ID|id|store_id|", "|점포코드|text|store_code|ST+6자리, 고유, 자동 채번",
           "→|BP|id|bp_code_id|소속 BP",
           "|점포 유형 코드|code|store_type_code|STORE_TYPE, 변경 불가",
           "|점포명|text|name|1~50자",
           "|SNS URL|text|sns_url|선택, http(s) 주소",
           "|점포 소개|text|introduction|500자, 선택(S-STRINF)",
           "|공지 내용|text|notice_content|200자, 비면 공지 없음",
           "|공지 시작일|date|notice_start_date|공지가 있으면 필수",
           "|공지 종료일|date|notice_end_date|공지가 있으면 필수",
           "|연락처|text|phone|숫자 9~11자리",
           "|우편번호|text|zip_code|",
           "|기본주소|text|address|",
           "|상세주소|text|address_detail|",
           "|위도|decimal|latitude|소수 6자리",
           "|경도|decimal|longitude|소수 6자리",
           "|위치 적용 여부|bool|is_location_applied|기본 true(사용)",
           "|폐점일|date|closed_date|폐점 시 자동",
           "|점포 상태 코드|code|store_status_code|STORE_STATUS",
           "|삭제 여부|bool|is_deleted|미운영만",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          1, 40),
        E("store_floor", "점포 층별정보", "store_floors", "entity",
          ["#|층별정보 ID|id|store_floor_id|",
           "→|점포|id|store_id|stores FK",
           "|매장평수|decimal|floor_area_pyeong|선택",
           "|전용면적|decimal|floor_area_sqm|선택",
           "|좌석수|int|seat_count|선택",
           "|층수 구분 코드|code|floor_type_code|FLOOR_TYPE",
           "|층수|int|floor_number|",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          0, 200),
        E("store_hist", "점포 변경 이력", "store_change_histories", "history",
          ["#|변경 이력 ID|id|change_id|", "→|점포|id|store_id|",
           "|변경 항목|text|field|점포명·상태·연락처·삭제 등",
           "|변경 전 값|text|before_value|",
           "|변경 후 값|text|after_value|",
           "→|변경자|id|changed_by|BP 탈퇴 폐점은 탈퇴한 BP 마스터",
           "|변경 일시|datetime|changed_at|5년 보존"],
          2, 40),
        E("store_image", "점포 이미지 파일", "store_image_files", "entity",
          ["#|파일 ID|id|file_id|",
           "→|점포|id|store_id|stores FK, 대표 1장 · 서브 9장",
           "|이미지 구분|enum|image_kind|대표 · 서브(S-STRINF)",
           "|표시 순서|int|display_order|서브만 1~9",
           "|원본 파일명|text|file_name|",
           "|파일 구분|enum|file_type|JPG·PNG",
           "|파일 크기|int|size_bytes|5MB 이하",
           "|저장 위치|text|storage_key|",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          2, 300),
        E("store_biz", "점포 사업자정보", "store_business_profiles", "entity",
          ["#→|점포|id|store_id|stores FK, 1:1",
           "|상호명|text|biz_trade_name|직접 입력",
           "|사업자등록번호|text|biz_registration_number|폐점·삭제 아닌 점포끼리 고유",
           "|대표자명|text|biz_ceo_name|인증 결과",
           "|개업일자|date|biz_open_date|인증 결과",
           "|대표자 연락처|text|biz_ceo_phone|",
           "|사업자 우편번호|text|biz_zip_code|",
           "|사업자 기본주소|text|biz_address|",
           "|사업자 상세주소|text|biz_address_detail|",
           "|업태|text|biz_category|50자",
           "|종목|text|biz_item|50자",
           "|최종 인증일시|datetime|biz_verified_at|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          3, 40),
        E("mapping", "관리자 점포 매핑", "admin_store_mappings", "entity",
          ["#→|관리자|id|admin_account_id|전체 점포 적용 여부가 false 일 때", "#→|점포|id|store_id|한 점포 한 가맹 마스터(앱 검사) · 가맹 마스터는 직영 포함 전체 점포에서",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          2, 660),
        E("admin_account_sub", "관리자 계정 (소속)", "admin_accounts", "entity",
          ["#|관리자 ID|id|admin_account_id|", "|관리자 로그인ID|text|login_id|고유",
           "→|BP|id|bp_code_id|",
           "|권한 유형 코드|code|role_type_code|ROLE_TYPE"],
          0, 580),
        # 점포 운영정보 — 픽업오더 앱이 읽는 값(2026-11-27 · 11-30, spec-store S-STRINF 제안 · 1팀 확인 필요).
        # api DDL 전이라 논리 ERD 에만 있다(_build_physical LOGICAL_ONLY). 선이 다른 박스를 지나지 않게 사업자정보 아래 · 관리자 계정 아래에 둔다
        E("hours", "점포 영업시간", "store_business_hours", "entity",
          ["#→|점포|id|store_id|", "#|요일|enum|day_of_week|MON ~ SUN",
           "|정기 휴무 여부|bool|is_regular_holiday|표시용, 영업시간과 따로",
           "|영업 시작 시각|time|open_time|10분 단위",
           "|영업 끝 시각|time|close_time|시작보다 뒤",
           "|브레이크 시작 시각|time|break_start_time|평일 · 주말 값을 요일 행에",
           "|브레이크 끝 시각|time|break_end_time|영업시간 안",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          3, 480),
        E("amenity", "점포 편의시설", "store_amenities", "entity",
          ["#→|점포|id|store_id|", "#|편의시설|enum|amenity|api enum 17개, 아이콘은 앱",
           "|등록 일시|datetime|created_at|고칠 때 지우고 다시 넣음", "→|등록자|id|created_by|"],
          3, 820),
    ],
    [
        R("bp_code_ref", "right", "store", "left", "1", "N", "소속", at_a=108, at_b=108),
        R("store", "left", "store_floor", "right", "1", "N", "", at_a=390, at_b=390),
        R("store", "right", "store_hist", "left", "1", "N", "", at_a=108, at_b=108),
        R("store", "right", "store_biz", "left", "1", "0..1", "", at_a=256, at_b=256),  # 변경 이력과 이미지 사이 틈(252~300)의 첫 줄
        R("store", "right", "store_image", "left", "1", "N", "", at_a=400, at_b=400),
        R("store", "right", "mapping", "left", "1", "N", "", at_a=448, at_b=700),
        R("admin_account_sub", "right", "mapping", "left", "1", "N", "", at_a=640, at_b=760),
        # 점포 → 영업시간 · 편의시설: 변경 이력과 이미지 사이 틈으로 나가 사업자정보 아래로 꺾는다.
        # 세로선은 편의시설이 왼쪽(992) · 영업시간이 오른쪽(1016)이라 서로 엇갈리지 않는다
        R("store", "right", "hours", "left", "1", "0..7", "", at_a=276, at_b=520, mid=1016),
        R("store", "right", "amenity", "left", "1", "N", "", at_a=296, at_b=876, mid=992),
    ],
    [
        ("coral", "중심", "점포 상태는 한 방향이다", ["미운영 -> 운영 -> 폐점 단방향 전환이다", "운영 전환은 사업자정보 인증 완료가 조건이다", "미운영 상태에서만 삭제할 수 있다"]),
        ("ink", "", "사업자·층별정보·이미지 분리", ["사업자등록번호·대표자·업태·종목 등은 별도 테이블이다", "층별정보는 한 점포에 여러 층을 등록할 수 있다(1:N)", "이미지는 파일 테이블에 대표 1장 · 서브 9장까지 두고 서브는 표시 순서로 정렬한다", "인증 완료 여부는 사업자등록번호 유무로 판정한다"]),
        ("muted", "", "3팀 연계", ["위도·경도와 위치 적용 여부는 3팀 출퇴근 판정에 쓰인다", "위치 적용 여부가 true 인 점포만 위치로 출퇴근 허용 여부를 판정한다", "근무지 반경은 점포에서 관리하지 않는다"]),
        ("ink", "", "점포 운영정보(픽업오더 앱)", ["점포 소개 · SNS URL · 점포 공지 · 서브 이미지 · 영업시간 · 편의시설은 모두 선택이고 운영 전환 조건이 아니다", "점포 공지는 점포마다 1건이라 점포 테이블에 두고, 게시 상태는 시작일 · 종료일로 셈한다", "정기 휴무는 매주 요일만, 없으면 연중무휴 · 영업시간은 요일마다 시작 · 끝 + 브레이크 하나", "편의시설은 공통코드가 아닌 api enum 17개 — 고칠 때 지우고 다시 넣는다", "영업시간 · 편의시설은 api DDL 전이라 논리에만(1팀 확인 필요) · 부가서비스 구독은 3팀이 만든다"]),
    ],
))

# ── 3. BP 마스터 계정 관리 ─────────────────────────────────────────────────
DIAGRAMS.append(Diagram(
    "bp", "BP 관리", "BP 마스터 계정 관리",
    "플랫폼 사용자가 BP 마스터 계정을 등록·조회·수정·삭제하는 영역이다. BP 마스터 계정 하나가 조직의 뿌리이며, 소속 관리자와 점포가 이를 참조한다.",
    [
        E("bp_code", "BP 코드", "bp_codes", "focal",
          ["#|BP ID|id|bp_code_id|", "|BP 코드|text|bp_code|BP+6자리, 고유, 변경 불가",
           "|플랫폼 BP 여부|bool|is_platform|true 는 한 행만",
           "|BP 상태 코드|code|account_status_code|ACCOUNT_STATUS, 시스템만 변경",
           "|상호명|text|trade_name|1~50자",
           "|사업자등록번호|text|biz_registration_number|탈퇴 아닌 고객 BP끼리 고유",
           "|대표자명|text|biz_ceo_name|인증 결과만",
           "|개업일자|date|biz_open_date|인증 결과만",
           "|대표자 연락처|text|biz_ceo_phone|",
           "|대표자 이메일|text|biz_ceo_email|",
           "|사업장 우편번호|text|biz_zip_code|",
           "|사업장 기본주소|text|biz_address|",
           "|사업장 상세주소|text|biz_address_detail|",
           "|업태|text|biz_category|50자",
           "|종목|text|biz_item|50자",
           "|최종 인증일시|datetime|biz_verified_at|",
           "|삭제 여부|bool|is_deleted|오등록 삭제만, 탈퇴는 그대로",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          0, 40),
        E("bp_hist", "BP 변경 이력", "bp_change_histories", "history",
          ["#|변경 이력 ID|id|change_id|", "→|BP|id|bp_code_id|",
           "|변경 항목|text|field|상호명·BP상태 등",
           "|변경 전 값|text|before_value|",
           "|변경 후 값|text|after_value|",
           "→|변경자|id|changed_by|시스템 처리는 원인 제공자",
           "|변경 일시|datetime|changed_at|5년 보존",
           "|비고|text|note|탈퇴 줄에만 탈퇴 사유"],
          1, 40),
        E("admin_account_sub", "관리자 계정 (소속)", "admin_accounts", "entity",
          ["#|관리자 ID|id|admin_account_id|", "|관리자 로그인ID|text|login_id|고유", "→|BP|id|bp_code_id|",
           "|권한 유형 코드|code|role_type_code|BP 관리자·가맹 마스터 등"],
          1, 340),
        E("store", "점포", "stores", "entity",
          ["#|점포 ID|id|store_id|", "|점포코드|text|store_code|ST+6자리, 고유", "→|BP|id|bp_code_id|"],
          0, 600),
        E("account_ref", "계정", "accounts", "ref",
          ["#|계정 ID|id|account_id|", "|이메일 아이디|text|email|"],
          2, 40, "3팀 소유. 1팀은 참조만 한다."),
        E("staff_ref", "직원 레코드", "staff_members", "ref",
          ["#|직원 레코드 ID|id|staff_member_id|", "→|점포|id|store_id|",
           "→|계정|id|account_id|"],
          2, 220, "3팀 소유. 1팀은 참조만 한다."),
    ],
    [
        R("bp_code", "right", "bp_hist", "left", "1", "N", "", at_a=108, at_b=108),
        R("bp_code", "bottom", "store", "top", "1", "N", "", at_a=120, at_b=120),
        R("bp_code", "right", "admin_account_sub", "left", "1", "N", "소속", at_a=280, at_b=400),
    ],
    [
        ("coral", "중심", "BP 코드가 조직의 뿌리다", ["BP 코드가 BP 조직 정보를 관리한다", "가입경로는 회원가입과 플랫폼등록 두 가지다", "BP 상태는 bp_codes.account_status_code 이고 BP 마스터 계정 상태와 함께 바뀐다", "BP 상태 변경 시 소속 계정과 점포도 영향받는다"]),
        ("ink", "", "BP 코드와 소속", ["BP 코드 1건에 소속 관리자 N명이다", "변경 이력은 상호명·상태·사업자정보 등을 기록한다"]),
        ("muted", "", "3팀 참조", ["계정(accounts)과 직원 레코드(staff_members)는 3팀 소유다", "1팀 엔티티는 식별자로 참조만 한다"]),
    ],
))

# ── 4. 시스템관리 ─────────────────────────────────────────────────────────
DIAGRAMS.append(Diagram(
    "system", "환경설정 & 시스템관리", "환경설정 & 시스템관리",
    "BP·플랫폼의 권한 그룹·공통코드·메뉴·휴일과 플랫폼 공식 휴일을 관리한다.",
    [
        E("role_group", "권한 그룹", "role_groups", "focal",
          ["#|권한 그룹 ID|id|role_group_id|", "|권한 코드|text|role_code|유형+6자리, 고유, 변경 불가",
           "→|BP|id|bp_code_id|플랫폼은 플랫폼 BP",
           "|권한 유형 코드|code|role_type_code|ROLE_TYPE, 변경 불가",
           "|권한명|text|name|같은 BP·관리계정ID 안 고유",
           "|설명|text|description|",
           "|마스터 권한 여부|bool|is_master|",
           "→|관리계정|id|manager_admin_account_id|FA는 가맹마스터",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          0, 40),
        E("role_menu", "권한 메뉴", "role_group_menus", "entity",
          ["#→|권한 그룹|id|role_group_id|", "#→|메뉴|id|menu_id|",
           "|조회|bool|is_readable|", "|등록|bool|is_creatable|",
           "|수정|bool|is_updatable|", "|삭제|bool|is_deletable|",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          1, 40),
        E("code_group", "공통코드 그룹", "code_groups", "focal",
          ["#|그룹 코드|text|group_code|대문자 밑줄, 필수, 변경 불가",
           "|그룹명|text|group_name|",
           "|관리 주체 코드|code|manage_owner_code|MANAGE_OWNER, 고정·제공",
           "|BP 적용 여부|bool|is_bp_applied|제공 그룹만, 미적용→적용 한 방향",
           "|설명|text|description|",
           "|사용 상태|enum|status|사용·사용중지",
           "|표시 순서|int|sort_order|",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          0, 420),
        E("code_item", "상세 코드", "code_items", "entity",
          ["#→|그룹 코드|text|group_code|필수",
           "#|상세코드|text|item_code|필수, 변경 불가",
           "#→|BP 코드|text|bp_code|필수, 원본은 플랫폼 BP",
           "|코드명|text|label|",
           "|관리 주체 코드|code|manage_owner_code|MANAGE_OWNER",
           "|사용 상태|enum|status|사용·사용중지",
           "|표시 순서|int|sort_order|",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          1, 420),
        E("menu", "메뉴", "menus", "entity",
          ["#|메뉴 ID|id|menu_id|", "|메뉴 코드|text|menu_code|MN+6자리, 고유, 변경 불가",
           "|서비스 코드|code|service_code|SERVICE",
           "→|상위 메뉴|id|parent_menu_id|최대 3단계",
           "|노출 메뉴명|text|name|",
           "|URL|text|url|",
           "|단계|int|depth|1~3",
           "|노출 순서|int|sort_order|",
           "|사용 상태|enum|status|",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          2, 40),
        E("holiday", "BP 휴일", "bp_holidays", "entity",
          ["#|BP 휴일 ID|id|bp_holiday_id|", "→|BP|id|bp_code_id|",
           "|전체 점포 적용 여부|bool|is_all_stores|false 면 특정 점포",
           "|휴일 유형 코드|code|holiday_type_code|공통코드 HOLIDAY_TYPE(DAY·PERIOD·REPEAT)",
           "|휴일 시작날짜|date|start_date|반복 기준일",
           "|휴일 종료날짜|date|end_date|하루는 시작일과 같게 · 기간의 종료일 · 반복은 비움",
           "|휴일 반복 유형 코드|code|holiday_repeat_type_code|공통코드 HOLIDAY_REPEAT_TYPE(DAILY·WEEKLY·MONTHLY·YEARLY) · 반복일 때만",
           "|반복 종료 조건|enum|repeat_end_type|없음·날짜·횟수",
           "|반복 종료일|date|repeat_end_date|",
           "|반복 횟수|int|repeat_count|",
           "|휴일명|text|name|30자",
           "|설명|text|description|",
           "→|원래 휴일|id|origin_bp_holiday_id|쓰지 않음 — 분할 수정 폐지(2026-10-26)",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          3, 40),
        E("holiday_store", "휴일 점포 매핑", "holiday_store_mappings", "entity",
          ["#|휴일 점포 매핑 ID|id|holiday_store_mapping_id|한 행이 한 적용 기간",
           "→|휴일|id|bp_holiday_id|",
           "→|대상 점포|id|store_id|",
           "|적용 시작일|date|effective_start_date|더한 날(시작 전이면 휴일 시작일)",
           "|적용 종료일|date|effective_end_date|뺀 날의 전날 · 비면 끝까지",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          3, 552),
        E("holiday_except", "휴일 예외 점포", "holiday_excluded_stores", "entity",
          ["#|휴일 예외 점포 ID|id|holiday_excluded_store_id|한 행이 한 예외 기간",
           "→|휴일|id|bp_holiday_id|",
           "→|예외 점포|id|store_id|",
           "|적용 시작일|date|effective_start_date|이 날짜부터 예외",
           "|적용 종료일|date|effective_end_date|푼 날의 전날 · 비면 끝까지",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|",
           "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|",
           "→|수정자|id|updated_by|"],
          3, 844),
        E("holiday_hist", "BP 휴일 변경 이력", "bp_holiday_change_histories", "history",
          ["#|변경 이력 ID|id|change_id|", "→|휴일|id|bp_holiday_id|",
           "|변경 항목|text|field|",
           "|변경 전 값|text|before_value|",
           "|변경 후 값|text|after_value|",
           "→|변경자|id|changed_by|",
           "|변경 일시|datetime|changed_at|5년 보존"],
          2, 420),
        E("public_holiday", "플랫폼 공식 휴일", "public_holidays", "entity",
          ["#|공식 휴일 ID|id|public_holiday_id|",
           "|날짜|date|holiday_date|한 날짜에 한 건",
           "|연도|int|year|2000~2100",
           "|휴일명|text|name|",
           "|비고|text|note|",
           "|출처|enum|source|규칙 계산·공식 API",
           "|공식 원본 식별자|text|source_ref|공식 API일 때만",
           "|최종 동기화 일시|datetime|synchronized_at|공식 API일 때만"],
          2, 680),
        E("sync_hist", "동기화 이력", "public_holiday_synchronization_logs", "history",
          ["#|동기화 이력 ID|id|synchronization_id|",
           "|대상 연도|int|year|올해·다음 해",
           "|동기화 일시|datetime|synchronized_at|",
           "|등록 건수|int|created_count|",
           "|수정 건수|int|updated_count|",
           "|삭제 건수|int|deleted_count|",
           "|실패 건수|int|failed_count|",
           "|오류 정보|text|error|",
           "|결과|enum|result|성공·실패"],
          3, 1136),
        E("excel_hist", "엑셀 다운로드 이력", "excel_download_logs", "history",
          ["#|다운로드 이력 ID|id|excel_download_id|",
           "→|요청자|id|requested_by|",
           "→|화면(메뉴)|id|menu_id|같은 화면 판단 기준",
           "→|대상 BP|id|bp_code_id|소속 · 탭 BP",
           "|검색 조건|json|search_conditions|",
           "|건수|int|row_count|",
           "|생성 방식|enum|delivery_method|바로 받기·예약 생성",
           "|처리 상태|enum|status|대기·생성 중·완료·실패",
           "|파일명|text|file_name|",
           "|저장소 키|text|storage_key|예약 생성만",
           "|시도 횟수|int|attempt_count|",
           "|실패 사유|text|failure_reason|",
           "|메일 발송 일시|datetime|notified_at|",
           "|만료 일시|datetime|expires_at|완료 + 24시간",
           "|최근 내려받은 일시|datetime|downloaded_at|",
           "|요청 일시|datetime|requested_at|2년 보존",
           "|생성 시작 일시|datetime|started_at|멈춘 작업 판단",
           "|완료 일시|datetime|completed_at|",
           "|범위 지문|text|scope_key|받을 때 범위 비교"],
          1, 780),
    ],
    [
        R("role_group", "right", "role_menu", "left", "1", "N", "", at_a=108, at_b=108),
        R("menu", "left", "role_menu", "right", "1", "N", "", at_a=108, at_b=168),
        R("code_group", "right", "code_item", "left", "1", "N", "", at_a=488, at_b=488),
        R("holiday", "bottom", "holiday_store", "top", "1", "N", ""),
        R("holiday", "left", "holiday_except", "left", "1", "N", ""),
        R("holiday", "left", "holiday_hist", "right", "1", "N", "", at_a=300, at_b=488),
        R("menu", "left", "excel_hist", "right", "1", "N", "", at_a=340, at_b=860),
    ],
    [
        ("coral", "중심", "권한·공통코드·메뉴", ["권한 그룹은 메뉴별 CRUD 4가지 권한을 정한다", "공통코드는 플랫폼고정·플랫폼제공·BP전용 3단계다", "플랫폼제공 그룹은 BP 적용 순간 모든 BP에 BP별 행으로 복사된다", "메뉴는 최대 3단계, 서비스 코드로 분류한다"]),
        ("ink", "", "BP 휴일과 공식 휴일", ["BP 휴일은 규칙 한 줄로 저장하고 날짜는 볼 때 계산한다", "특정 점포 휴일은 여러 점포를 묶고, 전체 점포 휴일은 예외 점포를 뺀다", "대상 · 예외 점포는 한 행이 한 기간이다 — 더하면 오늘부터, 빼면 어제까지 (2026-10-26)", "공식 휴일은 2000~2100년을 규칙으로 적재하고 올해·다음 해는 매월 1일 공공 API로 맞춘다"]),
        ("muted", "", "확정", ["상세 코드에도 관리 주체를 저장한다 (CONFIG-7)", "메뉴는 삭제하지 않고 사용중지하며 변경 이력은 두지 않는다 (SYSTEM-7)", "메뉴 권한·공통코드·공식 휴일 변경 이력은 저장하지 않는다", "엑셀 다운로드는 모든 화면 공통 이력 한 테이블에 남기고 2년 보존한다 (2026-10-28)"]),
    ],
))


# ── 5. 시설물·장비 관리 ───────────────────────────────────────────────────
DIAGRAMS.append(Diagram(
    "facility", "시설물·장비", "시설물·장비 관리",
    "가맹점(점포)에 있는 시설물·장비 한 대씩의 데이터와 수리 이력을 관리한다(1.5차). 재무와 잇지 않고 소유(본사 · 가맹점)도 구분하지 않는다. 시설물·장비는 점포 하나에 속하고 등록 뒤 점포를 바꿀 수 없다.",
    [
        E("store_ref", "점포", "stores", "entity",
          ["#|점포 ID|id|store_id|", "|점포코드|text|store_code|ST+6자리",
           "→|BP|id|bp_code_id|", "|점포 상태 코드|code|store_status_code|폐점이면 조회만"],
          0, 40),
        E("staff_ref", "직원 레코드", "staff_members", "ref",
          ["#|직원 레코드 ID|id|staff_member_id|", "→|점포|id|store_id|", "|재직 상태|enum|employment_status|재직만 담당자"],
          0, 300),
        E("facility", "시설물·장비", "facilities", "focal",
          ["#|시설물·장비 ID|id|facility_id|", "→|점포|id|store_id|변경 불가",
           "|시설물/장비명|text|name|1~100자",
           "|운영상태 코드|code|facility_status_code|FACILITY_STATUS, 플랫폼고정",
           "|그룹|code|facility_group_code|STORE_FACILITY · STORE_EQUIPMENT",
           "|분류 코드|code|facility_category_code|그룹의 상세 코드",
           "|메모|text|memo|200자",
           "|브랜드|text|brand|", "|제조사|text|manufacturer|",
           "|Serial number|text|serial_number|", "|설치 위치|text|installation_location|",
           "|구매처|text|vendor_name|", "|구매처 전화번호|text|vendor_phone|",
           "|영업사원|text|sales_representative_name|", "|영업사원 전화번호|text|sales_representative_phone|",
           "|단가|int|unit_price_amount|원, 10자리",
           "|수량|int|quantity|1~9,999, 기본 1",
           "|총금액|int|total_amount|단가 × 수량, 서버 계산",
           "|부가세 포함 여부|bool|is_vat_included|기본 true",
           "|구매일|date|purchase_date|", "|설치일|date|installation_date|구매일 이후",
           "|사용 유효기한|date|usage_expiry_date|", "|품질 보증기한|date|warranty_expiry_date|",
           "→|관리 담당자|id|manager_staff_member_id|3팀 staff_members",
           "|관리 담당자 전화번호|text|manager_phone|",
           "|점검 주기 코드|code|inspection_cycle_code|INSPECTION_CYCLE, 플랫폼제공",
           "|점검 비고|text|inspection_note|200자",
           "|A/S센터 우편번호|text|service_center_zip_code|5자리",
           "|A/S센터 기본주소|text|service_center_address|",
           "|A/S센터 상세주소|text|service_center_address_detail|100자",
           "|A/S센터 전화번호|text|service_center_phone|",
           "|삭제 여부|bool|is_deleted|이력 있으면 삭제 불가",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 40),
        E("facility_doc", "시설물·장비 문서", "facility_documents", "entity",
          ["#|문서 ID|id|facility_document_id|", "→|시설물·장비|id|facility_id|",
           "|문서 종류|enum|document_kind|매뉴얼 · 주의사항 · 보증서",
           "|파일 이름|text|file_name|1~255자", "|파일 종류|enum|file_type|JPG · PNG · PDF",
           "|파일 크기|int|size_bytes|10MB 이하", "|저장 위치|text|storage_key|",
           "|삭제 여부|bool|is_deleted|종류마다 1개",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          2, 40),
        E("repair", "수리 이력", "facility_repairs", "focal",
          ["#|수리 이력 ID|id|facility_repair_id|", "→|시설물·장비|id|facility_id|변경 불가, 운영만 등록",
           "|고장 내용|text|failure_description|1~200자", "|고장 원인|text|failure_cause|1~200자",
           "|고장 일자|date|failure_date|", "|수리 일자|date|repair_date|고장 일자 이후",
           "|수리기사명|text|technician_name|50자", "|수리기사 전화번호|text|technician_phone|",
           "|수리비|int|repair_cost_amount|원, 10자리", "|부가세 포함 여부|bool|is_vat_included|기본 true",
           "|수리비 결제 수단 코드|code|repair_payment_method_code|플랫폼고정",
           "|삭제 여부|bool|is_deleted|부품 줄도 함께",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          2, 380),
        E("repair_part", "교체 부품", "facility_repair_parts", "entity",
          ["#|교체 부품 ID|id|facility_repair_part_id|", "→|수리 이력|id|facility_repair_id|",
           "|부품명|text|part_name|1~50자", "|수량|int|quantity|1 이상, 선택",
           "|표시 순서|int|sort_order|", "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          3, 380),
    ],
    [
        R("store_ref", "right", "facility", "left", "1", "N", "소속", at_a=108, at_b=108),
        R("staff_ref", "right", "facility", "left", "0..1", "N", "담당", at_a=368, at_b=572),
        R("facility", "right", "facility_doc", "left", "1", "N", "", at_a=108, at_b=108),
        R("facility", "right", "repair", "left", "1", "N", "", at_a=448, at_b=448),
        R("repair", "right", "repair_part", "left", "1", "N", "", at_a=448, at_b=448),
    ],
    [
        ("coral", "중심", "점포에 묶인 한 대씩의 자산", ["시설물·장비는 점포 하나에 속하고 등록 뒤 점포를 바꿀 수 없다", "소모품은 담지 않는다 — 한 대씩 구별해 점검 · 수리 이력을 남길 대상만", "운영상태가 운영인 것만 새 수리 이력 · 점검 대상이다"]),
        ("ink", "", "입력과 보존", ["필수는 점포 · 시설물/장비명 · 운영상태 · 그룹 · 분류 다섯 칸이다", "총금액은 단가 × 수량으로 서버가 계산한다", "문서는 종류마다 1개, 10MB 이하 JPG · PNG · PDF", "수리 이력이 있으면 삭제하지 못하고 폐기로 바꾼다"]),
        ("muted", "", "공통코드와 3팀", ["운영상태(FACILITY_STATUS) · 결제 수단은 플랫폼고정, 그룹(STORE_FACILITY · STORE_EQUIPMENT) · 분류 · 점검 주기(INSPECTION_CYCLE)는 플랫폼제공 공통코드다", "관리 담당자는 3팀 직원 레코드다 — 외래키는 마이그레이션 SQL 에만 건다", "재무(자산 · 비용 · 전표)와는 잇지 않는다"]),
    ],
))


# ── 6. 기초정보관리 · 상품 (2차, 논리 모델만) ─────────────────────────────────
DIAGRAMS.append(Diagram(
    "product", "기초정보 · 상품", "기초정보관리 · 상품",
    "BP 가 판매 상품 · 옵션 · 상품 리스트의 기준 데이터를 관리한다(2차, 정책서 PL-10 ~ 19 · 44 ~ 48). 단위 상품은 단일 · 세트이고, 옵션은 단위 상품마다 만든 옵션 SET 에 옵션 상품을 넣는다. api DDL 이 없어 논리 모델만 그린다.",
    [
        E("store_ref", "점포", "stores", "entity",
          ["#|점포 ID|id|store_id|", "→|BP|id|bp_code_id|",
           "|본사 점포 여부|bool|is_hq|본사는 적용 안 함", "|점포 상태 코드|code|store_status_code|폐점은 새로 적용 불가"],
          0, 40),
        E("p_store", "단위 상품 점포 매핑", "product_store_mappings", "entity",
          ["#→|단위 상품|id|product_id|", "#→|점포|id|store_id|대상 점포, 전체 아닐 때만",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          0, 236),
        E("p_image", "단위 상품 이미지", "product_image_files", "entity",
          ["#|이미지 ID|id|product_image_file_id|", "→|단위 상품|id|product_id|상품마다 1장",
           "|파일 이름|text|file_name|", "|파일 종류|enum|file_type|JPG · PNG",
           "|파일 크기|int|size_bytes|5MB 이하", "|저장 위치|text|storage_key|",
           "|삭제 여부|bool|is_deleted|", "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          0, 432),
        E("p_badge", "단위 상품 뱃지 매핑", "product_badge_mappings", "entity",
          ["#→|단위 상품|id|product_id|", "#→|상품 뱃지|id|product_badge_id|활성만 새로 고름",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          1, 560),
        E("badge", "상품 뱃지", "product_badges", "focal",
          ["#|상품 뱃지 ID|id|product_badge_id|", "→|BP|id|bp_code_id|",
           "|명칭|text|name|1~10자, BP 안 고유",
           "|색상|text|color|#rrggbb, 256색 중 하나",
           "|활성 여부|bool|is_active|",
           "|삭제 여부|bool|is_deleted|단 상품 있으면 불가",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 780),
        E("plist", "상품 리스트", "product_lists", "focal",
          ["#|상품 리스트 ID|id|product_list_id|", "→|BP|id|bp_code_id|",
           "|표준 상품 리스트 여부|bool|is_standard|BP 마다 하나",
           "|리스트명|text|name|1~50자", "|활성 여부|bool|is_active|처음 false",
           "|삭제 여부|bool|is_deleted|점포 매핑 있으면 불가",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          0, 800),
        E("product", "단위 상품", "products", "focal",
          ["#|단위 상품 ID|id|product_id|", "→|BP|id|bp_code_id|",
           "|상품 코드|text|product_code|PD+6자리",
           "|상품 유형|enum|product_type|SINGLE · SET, SET 은 연결 1줄 이상",
           "|상품명|text|name|1~50자",
           "|영어 이름|text|name_en|", "|중국어 간체 이름|text|name_zh_hans|",
           "|중국어 번체 이름|text|name_zh_hant|", "|일본어 이름|text|name_ja|",
           "|상품소개|text|description|선택, 50자까지",
           "|과세 구분|enum|tax_type|과세 · 면세 · 비과세",
           "|표준가격|int|standard_price_amount|0 이상, 필수",
           "|활성 여부|bool|is_active|처음 false",
           "|전체 점포 여부|bool|is_all_stores|대상 점포, 기본 true",
           "|처음 활성화 일시|datetime|first_activated_at|비면 삭제 가능",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 40),
        E("plist_item", "상품 리스트 상품", "product_list_items", "entity",
          ["#→|상품 리스트|id|product_list_id|", "#→|단위 상품|id|product_id|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          0, 1140),
        E("component", "연결 상품", "product_components", "entity",
          ["#|연결 상품 ID|id|product_component_id|", "→|세트 상품|id|product_id|SET",
           "→|연결 상품|id|component_product_id|SINGLE 만",
           "|표시 순서|int|display_order|묶음 번호",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          2, 40),
        E("opt_set", "옵션 SET", "product_option_sets", "entity",
          ["#|옵션 SET ID|id|product_option_set_id|", "→|단위 상품|id|product_id|",
           "→|연결 상품|id|product_component_id|비면 세트 공통",
           "|SET 이름|text|name|1~30자",
           "|필수선택 여부|bool|is_required|", "|다중선택 여부|bool|is_multiple|",
           "|노출 순서|int|display_order|", "|사용 여부|bool|is_active|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          2, 300),
        E("opt", "옵션", "product_options", "entity",
          ["#|옵션 ID|id|product_option_id|", "→|옵션 SET|id|product_option_set_id|",
           "→|옵션 상품|id|option_product_id|SET 안 고유",
           "|추가 가격|int|extra_price_amount|0 이상, 비우면 0", "|추가 가격 직접 수정 여부|bool|is_price_overridden|false 면 기본값 따라감",
           "|최대 수량|int|max_quantity|1~99, 비면 수량 없음",
           "|기본 수량|int|default_quantity|기본 선택일 때만, 최대 수량 이하",
           "|기본 선택 여부|bool|is_default|SET 마다 하나",
           "|노출 순서|int|display_order|", "|사용 여부|bool|is_active|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          2, 680),
        E("prod_hist", "상품 변경 이력", "product_change_histories", "history",
          ["#|상품 변경 이력 ID|id|product_change_history_id|",
           "|저장 묶음|uuid|change_batch_id|세 이력 공통",
           "|사건|enum|change_type|이관 · 등록 · 수정 · 삭제 · 사용 · 미사용 · 옵션 상품 가격 반영",
           "→|단위 상품|id|product_id|", "|상품코드|text|product_code|그 시각 값",
           "|상품명|text|product_name|그 시각 값",
           "|바뀐 대상|enum|target_type|PRODUCT · OPTION_SET · OPTION",
           "|옵션 SET ID|id|product_option_set_id|외래키 없음",
           "|옵션 SET 이름|text|option_set_name|그 시각 값",
           "|옵션 줄 ID|id|product_option_id|외래키 없음",
           "|옵션 상품 ID|id|option_product_id|외래키 없음",
           "|옵션 상품명|text|option_product_name|그 시각 값",
           "|바뀐 칸|text|field_name|삭제 · 사용 · 미사용 줄은 비움",
           "|이전 값|text|before_value|", "|새 값|text|after_value|",
           "|변경 일시|datetime|changed_at|", "→|변경자|id|changed_by|이관 줄만 비움"],
          2, 1080),
        E("fav", "즐겨찾기 옵션", "option_product_favorites", "entity",
          ["#|즐겨찾기 ID|id|option_product_favorite_id|", "→|BP|id|bp_code_id|계정마다는 Q1",
           "→|옵션 상품|id|option_product_id|",
           "|표시 순서|int|display_order|1~10",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          3, 40),
        E("opt_product", "옵션 상품", "option_products", "focal",
          ["#|옵션 상품 ID|id|option_product_id|", "→|BP|id|bp_code_id|",
           "|옵션 코드|text|option_product_code|OP+6자리",
           "|옵션 상품명|text|name|1~30자, BP 안 고유",
           "|기본 추가 가격|int|extra_price_amount|0 이상",
           "|활성 여부|bool|is_active|",
           "|삭제 여부|bool|is_deleted|쓰는 옵션 줄 있으면 불가",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          3, 300),
    ],
    [
        R("store_ref", "bottom", "p_store", "top", "1", "N", ""),
        R("product", "left", "p_store", "right", "1", "N", "매핑", at_a=320, at_b=320),
        R("product", "left", "p_image", "right", "1", "0..1", "", at_a=452, at_b=452),
        R("product", "bottom", "p_badge", "top", "1", "N", ""),
        R("badge", "top", "p_badge", "bottom", "1", "N", ""),
        R("product", "right", "component", "left", "1", "N", "세트", at_a=120, at_b=120),
        R("product", "right", "component", "left", "1", "N", "연결", at_a=176, at_b=176),
        R("product", "right", "opt_set", "left", "1", "N", "", at_a=400, at_b=400),
        R("component", "bottom", "opt_set", "top", "0..1", "N", ""),
        R("opt_set", "bottom", "opt", "top", "1", "N", ""),
        R("opt_product", "left", "opt", "right", "1", "N", "", at_a=560, at_b=740),
        R("opt_product", "top", "fav", "bottom", "1", "0..1", ""),
        R("product", "left", "plist_item", "right", "1", "N", "", at_a=476, at_b=1200),
        R("plist", "bottom", "plist_item", "top", "1", "N", ""),
        R("product", "right", "prod_hist", "left", "1", "N", "", at_a=456, at_b=1140),
    ],
    [
        ("coral", "중심", "단위 상품과 옵션", ["단위 상품은 단일 · 세트이고, 세트만 연결 상품(단일 상품)을 둔다 — 같은 상품이 둘이면 두 줄", "옵션은 옵션 SET 에 옵션 상품을 넣는다(B안). 세트는 세트 공통 SET 과 연결 줄마다의 SET 으로 나눈다", "옵션 상품의 「쓰는 단위 상품」은 옵션 줄에서 거꾸로 센다 — 따로 저장하지 않는다"]),
        ("ink", "", "입력과 보존", ["새 상품은 비활성, 한 번도 활성화하지 않은 상품만 행을 지운다(PL-14)", "옵션 추가 가격은 늘 저장(고르면 옵션 상품 기본값을 복사, 비우면 0) — 직접 바꾸지 않은 줄만 기본값 변경을 따른다. 기본 수량이 있으면 넘긴 개수마다 더한다(없으면 한 번)", "최대 수량이 비면 수량 선택 없는 옵션이다(1~99, 2026-11-27)", "상품 · 옵션 SET · 옵션 칸 변경은 상품 변경 이력에 칸마다 한 행으로 기록한다 - 표준가격은 가격 변경 이력, 옵션 ID 는 외래키 없이 값만, 화면 없이 추적용 데이터만 유지(2026-12-24)"]),
        ("muted", "", "점포 · 상품 리스트", ["단위 상품 점포 매핑은 대상 점포 — 표준 상품 리스트를 고른 점포에 보일 단위 상품(PL-15, 2026-12-11)", "상품 리스트는 상품을 N:N 으로 담고, 점포 · 카테고리 · 가격은 「카테고리 · 가격 · 점포 적용」 장에서 잇는다", "상품 뱃지는 BP 가 상품 뱃지 관리에서 등록하고 상품마다 3개까지 고른다 — 마케팅 표시 · 온도 공통코드 칸을 바꾼 것(2026-12-15)"]),
    ],
))


# ── 7. 기초정보관리 · 카테고리 · 가격 · 점포 적용 (2차, 논리 모델만) ─────────────
DIAGRAMS.append(Diagram(
    "pricing", "기초정보 · 카테고리·가격·점포", "기초정보관리 · 카테고리 · 가격 · 점포 적용",
    "카테고리 리스트 · 가격 리스트는 상품 리스트를 따라가고(PL-7), 점포는 표준 상품 리스트 · 매핑한 상품 리스트 가운데 기본 · 기간 상품 리스트를 골라 상품 · 가격을 쓴다(2026-12-11 사용자 결정, 옛 PL-6 두 방식은 없앰). 가격은 부가서비스마다 프로모션 → 일반 → 표준가격 순이다(PL-34). api DDL 이 없어 논리 모델만 그린다.",
    [
        E("cat_list", "카테고리 리스트", "category_lists", "focal",
          ["#|카테고리 리스트 ID|id|category_list_id|", "→|BP|id|bp_code_id|",
           "|표준 카테고리 여부|bool|is_standard|BP 마다 하나",
           "→|상품 리스트|id|product_list_id|표준은 비움, 1:1",
           "|리스트 코드|text|category_list_code|CT+6자리",
           "|리스트명|text|name|1~30자, BP 안 고유", "|사용 여부|bool|is_active|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          0, 40),
        E("category", "분류", "categories", "entity",
          ["#|분류 ID|id|category_id|", "→|카테고리 리스트|id|category_list_id|",
           "→|상위 분류|id|parent_category_id|1단계는 비움",
           "|단계|int|depth|1 · 2", "|분류 코드|text|category_code|BP 안 이어 채번",
           "|분류명|text|name|1~30자", "|사용 여부|bool|is_active|미사용도 배정 가능",
           "|노출 순서|int|display_order|형제 사이",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          0, 400),
        E("cat_product", "분류 상품 배정", "category_products", "entity",
          ["#→|분류|id|category_id|", "#→|단위 상품|id|product_id|",
           "|노출 순서|int|display_order|분류 안, 처음 등록순",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          0, 780),
        E("plist_ref", "상품 리스트", "product_lists", "entity",
          ["#|상품 리스트 ID|id|product_list_id|", "→|BP|id|bp_code_id|", "|활성 여부|bool|is_active|"],
          1, 40),
        E("price_list", "가격 리스트", "price_lists", "focal",
          ["#|가격 리스트 ID|id|price_list_id|", "→|BP|id|bp_code_id|",
           "→|상품 리스트|id|product_list_id|변경 불가",
           "|가격 리스트 유형|enum|price_list_type|GENERAL · PROMOTION",
           "|가격 리스트 이름|text|name|1~30자",
           "|시작일|date|start_date|프로모션만 필수", "|종료일|date|end_date|시작일 이후",
           "→|기준 가격 리스트|id|reference_price_list_id|프로모션만, 비면 표준가격",
           "|삭제 여부|bool|is_deleted|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 240),
        E("price_item", "가격 줄", "price_list_items", "entity",
          ["#|가격 줄 ID|id|price_list_item_id|", "→|가격 리스트|id|price_list_id|",
           "→|단위 상품|id|product_id|리스트 · 상품 고유",
           "|기본 가격|int|base_price_amount|비면 다음 순위",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 620),
        E("service_price", "부가서비스별 가격", "price_list_item_service_prices", "entity",
          ["#→|가격 줄|id|price_list_item_id|", "#|부가서비스 코드|code|service_code|SERVICE",
           "|가격|int|price_amount|0 은 무료",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 920),
        E("store_cat", "점포 분류 사용", "store_category_settings", "entity",
          ["#→|점포|id|store_id|", "#→|분류|id|category_id|",
           "|사용 여부|bool|is_used|없으면 사용",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          1, 1160),
        E("store_plist", "점포 상품 리스트", "store_product_lists", "entity",
          ["#|점포 상품 리스트 ID|id|store_product_list_id|", "→|점포|id|store_id|",
           "→|상품 리스트|id|product_list_id|점포 · 리스트 고유, 표준 없음",
           "|카테고리 사용 여부|bool|is_category_used|기본 true",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|"],
          2, 40),
        E("store_schedule", "점포 상품 리스트 노출", "product_list_schedules", "entity",
          ["#|노출 ID|id|product_list_schedule_id|", "→|점포|id|store_id|본사 제외",
           "→|상품 리스트|id|product_list_id|표준 포함, 여러 줄 가능",
           "|노출 역할|enum|list_role|DEFAULT · PERIOD",
           "|시작일|date|start_date|기간만", "|종료일|date|end_date|시작일 이후",
           "→|일반 가격 리스트|id|general_price_list_id|",
           "→|프로모션 가격 리스트|id|promotion_price_list_id|",
           "|등록 일시|datetime|created_at|", "→|등록자|id|created_by|",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          2, 272),
        E("store_schedule_hist", "상품 리스트 일정 변경 이력", "product_list_schedule_histories", "history",
          ["#|일정 이력 ID|id|product_list_schedule_history_id|", "|노출 ID|id|product_list_schedule_id|원래 줄, FK 없음", "→|점포|id|store_id|",
           "|노출 역할|enum|list_role|DEFAULT · PERIOD",
           "→|상품 리스트|id|product_list_id|변경 후 리스트",
           "|시작일|date|start_date|기간만", "|종료일|date|end_date|기간만",
           "→|일반 가격 리스트|id|general_price_list_id|",
           "→|프로모션 가격 리스트|id|promotion_price_list_id|",
           "|구분|enum|change_type|CREATE · UPDATE · DELETE",
           "|등록 일시|datetime|created_at|바뀐 시각 = 적용 시작", "→|변경자|id|created_by|"],
          2, 1568),
        E("product_ref", "단위 상품", "products", "entity",
          ["#|단위 상품 ID|id|product_id|", "|표준가격|int|standard_price_amount|마지막 순위", "|활성 여부|bool|is_active|"],
          2, 640),
        E("price_hist", "가격 변경 이력", "price_change_histories", "history",
          ["#|변경 이력 ID|id|price_change_history_id|", "→|단위 상품|id|product_id|",
           "→|가격 리스트|id|price_list_id|비면 표준가격",
           "|부가서비스 코드|code|service_code|비면 기본 가격",
           "|사건|enum|change_type|이관 · 등록 · 수정 · 삭제",
           "|저장 묶음|uuid|change_batch_id|세 이력 공통",
           "|상품명|text|product_name|그 시각 값", "|가격 리스트명|text|price_list_name|그 시각 값",
           "|이전 값|int|before_amount|", "|새 값|int|after_amount|",
           "|변경 일시|datetime|changed_at|", "→|변경자|id|changed_by|이관 줄만 비움"],
          2, 868),
        E("pl_hist", "가격 리스트 이력", "price_list_histories", "history",
          ["#|가격 리스트 이력 ID|id|price_list_history_id|",
           "|저장 묶음|uuid|change_batch_id|세 이력 공통",
           "|사건|enum|change_type|이관 · 등록 · 수정 · 삭제",
           "→|가격 리스트|id|price_list_id|", "|가격 리스트명|text|price_list_name|그 시각 값",
           "|바뀐 칸|text|field_name|삭제 줄은 비움",
           "|이전 값|text|before_value|", "|새 값|text|after_value|",
           "|변경 일시|datetime|changed_at|", "→|변경자|id|changed_by|이관 줄만 비움"],
          2, 1228),
        E("store_ref", "점포", "stores", "entity",
          ["#|점포 ID|id|store_id|", "→|BP|id|bp_code_id|", "|본사 점포 여부|bool|is_hq|적용 안 함"],
          3, 40),
        E("store_setting", "점포 적용", "store_master_data_settings", "focal",
          ["#→|점포|id|store_id|1:1",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          3, 240),
        E("store_product", "점포 상품 설정", "store_product_settings", "entity",
          ["#|점포 상품 설정 ID|id|store_product_setting_id|", "→|점포|id|store_id|",
           "→|상품 리스트|id|product_list_id|표준 포함",
           "→|단위 상품|id|product_id|", "→|옵션|id|product_option_id|비면 상품 줄",
           "|품절 여부|bool|is_sold_out|그 리스트 · 모든 부가서비스",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          3, 460),
        E("store_service", "부가서비스별 판매 상태", "store_product_service_settings", "entity",
          ["#→|점포 상품 설정|id|store_product_setting_id|", "#|부가서비스 코드|code|service_code|SERVICE",
           "|판매 여부|bool|is_on_sale|없으면 판매",
           "|최근 수정 일시|datetime|updated_at|", "→|수정자|id|updated_by|"],
          3, 740),
    ],
    [
        R("plist_ref", "left", "cat_list", "right", "1", "0..1", "", at_a=108, at_b=108),
        R("plist_ref", "bottom", "price_list", "top", "1", "N", ""),
        R("plist_ref", "right", "store_plist", "left", "1", "N", "매핑", at_a=140, at_b=140),
        R("store_ref", "left", "store_plist", "right", "1", "N", "", at_a=108, at_b=108),
        R("price_list", "right", "store_schedule", "left", "0..1", "N", "선택", at_a=300, at_b=300),
        R("store_ref", "left", "store_schedule_hist", "right", "1", "N", "", at_a=150, at_b=1616),
        R("cat_list", "bottom", "category", "top", "1", "N", ""),
        R("category", "bottom", "cat_product", "top", "1", "N", ""),
        R("price_list", "bottom", "price_item", "top", "1", "N", ""),
        R("price_item", "bottom", "service_price", "top", "1", "N", ""),
        R("price_list", "right", "price_hist", "left", "0..1", "N", "", at_a=500, at_b=900),
        R("product_ref", "bottom", "price_hist", "top", "1", "N", ""),
        R("price_list", "right", "pl_hist", "left", "1", "N", "", at_a=524, at_b=1288, mid=640),
        R("product_ref", "left", "price_item", "right", "1", "N", "", at_a=692, at_b=692),
        R("product_ref", "right", "store_product", "left", "1", "N", "", at_a=668, at_b=640),
        R("store_ref", "bottom", "store_setting", "top", "1", "0..1", ""),
        R("store_product", "bottom", "store_service", "top", "1", "N", ""),
        R("category", "right", "store_cat", "left", "1", "N", "", at_a=680, at_b=1220, mid=344),
    ],
    [
        ("coral", "중심", "상품 리스트를 따라가는 카테고리 · 가격", ["표준 카테고리는 상품 리스트 없는 카테고리 리스트 한 줄(BP 마다 하나), 카테고리 리스트는 상품 리스트와 1:1", "가격 리스트는 상품 리스트 하나에 붙고(1:N) 묶인 리스트 · 유형은 바꾸지 않는다", "트리는 2단계, 리스트 · 분류 삭제는 실제 삭제(배정도 함께)"]),
        ("ink", "", "가격 적용", ["부가서비스마다 프로모션 → 일반 → 표준가격 — 빈 칸(행 없음)은 다음 순위, 0 은 무료", "가격 줄은 저장해야 생긴다. 부가서비스별 칸은 프로모션만 — 비우면 기본 가격을 따른다", "모든 가격 변경은 칸마다 한 행으로 이력에 기록하고 삭제하지 않는다(한 번도 활성화하지 않은 상품을 삭제할 때만 함께 삭제)", "가격 리스트의 등록 · 기간 · 기준 가격 리스트 변경과 삭제는 가격 리스트 이력에 기록한다 - 세 이력 표는 저장 묶음(change_batch_id)으로 한 저장을 묶는다. 가격 리스트 이력 · 상품 변경 이력은 화면 없이 추적용 데이터만 유지한다(2026-12-24)", "프로모션 상태(대기 · 진행 중 · 종료)는 기간으로 셈한다 — 종료된 프로모션은 고치지 않는다", "기준 가격 리스트는 가격 리스트 자기 참조(같은 상품 리스트의 일반, 선은 줄였다)"]),
        ("muted", "", "점포 적용 · 설정", ["상품 방식은 없앴다 — 모두 상품 리스트(2026-12-11)", "표준 상품 리스트(매핑 없음) · 매핑한 리스트 중 기본 하나 · 기간 리스트와 리스트마다 일반 · 프로모션 가격 리스트를 고른다(문의 Q9)", "매핑(쓸 수 있는 리스트)과 노출(기본 · 기간 일정)은 다른 표 — 같은 리스트를 기본과 여러 기간에 걸 수 있다(2026-12-14). 노출의 점포 · 상품 리스트 FK 는 선을 줄였다", "점포 설정(품절 · 부가서비스별 판매 · 분류 사용)은 기초 정보 수정에 덮이지 않는다", "점포 상품 설정 · 점포 분류 사용은 점포 FK, 분류 상품 배정은 단위 상품 FK 도 갖는다(선은 줄였다)"]),
    ],
))

# ─── 기하 ──────────────────────────────────────────────────────────────────
def edge_point(e, side, at):
    x0, y0, x1, y1 = e.box
    if side == "left":
        return (x0, at)
    if side == "right":
        return (x1, at)
    if side == "top":
        return (at, y0)
    return (at, y1)


def resolve_attach(d):
    """관계마다 양 끝 좌표를 정한다. 지정이 없으면 같은 변의 연결을 고르게 편다."""
    uses = {}
    for i, r in enumerate(d.rels):
        uses.setdefault((r.a, r.sa), []).append((i, "a"))
        uses.setdefault((r.b, r.sb), []).append((i, "b"))
    pts = {}
    for (eid, side), lst in uses.items():
        e = d.entities[eid]
        x0, y0, x1, y1 = e.box
        horiz = side in ("top", "bottom")
        lo, hi = (x0, x1) if horiz else (y0, y1)
        free = [(i, end) for i, end in lst if getattr(d.rels[i], "at_" + end) is None]
        for k, (i, end) in enumerate(free, 1):
            r = d.rels[i]
            other = d.entities[r.b if end == "a" else r.a]
            ox0, oy0, ox1, oy1 = other.box
            olo, ohi = (ox0, ox1) if horiz else (oy0, oy1)
            ov0, ov1 = max(lo, olo), min(hi, ohi)
            if len(free) == 1 and ov1 - ov0 >= 32:
                v = r4((ov0 + ov1) / 2 - 2)
            else:
                v = r4(lo + (hi - lo) * k / (len(free) + 1) - 2)
            setattr(r, "at_" + end, v)
    for i, r in enumerate(d.rels):
        pts[i] = (edge_point(d.entities[r.a], r.sa, r.at_a), edge_point(d.entities[r.b], r.sb, r.at_b))
    return pts


def route(r, p, q):
    (ax, ay), (bx, by) = p, q
    ha, hb = r.sa in ("left", "right"), r.sb in ("left", "right")
    if ha and hb:
        if ay == by:
            return [p, q]
        mx = r.mid if r.mid is not None else r4((ax + bx) / 2 - 2)
        return [p, (mx, ay), (mx, by), q]
    if not ha and not hb:
        if ax == bx:
            return [p, q]
        my = r.mid if r.mid is not None else r4((ay + by) / 2 - 2)
        if r.sa == "bottom" and r.sb == "bottom":
            return [p, (ax, my), (bx, my), q]
        return [p, (ax, my), (bx, my), q]
    if ha and not hb:
        return [p, (bx, ay), q]
    return [p, (ax, by), q]


def path_d(pts, radius=8):
    d = f"M {pts[0][0]},{pts[0][1]}"
    for i in range(1, len(pts) - 1):
        (x0, y0), (x1, y1), (x2, y2) = pts[i - 1], pts[i], pts[i + 1]
        l1 = abs(x1 - x0) + abs(y1 - y0)
        l2 = abs(x2 - x1) + abs(y2 - y1)
        rr = min(radius, l1 / 2, l2 / 2)
        dx1, dy1 = ((x1 > x0) - (x1 < x0), (y1 > y0) - (y1 < y0))
        dx2, dy2 = ((x2 > x1) - (x2 < x1), (y2 > y1) - (y2 < y1))
        bx, by = x1 - dx1 * rr, y1 - dy1 * rr
        ax, ay = x1 + dx2 * rr, y1 + dy2 * rr
        d += f" L {bx:g},{by:g} Q {x1},{y1} {ax:g},{ay:g}"
    d += f" L {pts[-1][0]},{pts[-1][1]}"
    return d


def card_rect(pt_from, pt_to, text):
    """관계 수 표시를 끝점 가까이, 선 옆에 둔다."""
    (x0, y0), (x1, y1) = pt_from, pt_to
    w = r4(text_w(text, 10, 0.62) + 8)
    h = 12
    if y0 == y1:  # 가로
        dirx = 1 if x1 > x0 else -1
        cx = x0 + dirx * (6 + w / 2)
        return (cx - w / 2, y0 - 4 - h, cx + w / 2, y0 - 4)
    diry = 1 if y1 > y0 else -1
    cy = y0 + diry * (8 + h / 2)
    return (x0 + 4, cy - h / 2, x0 + 4 + w, cy + h / 2)


def label_rect(pts, text, side=None):
    segs = [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    (a, b) = max(segs, key=lambda s: abs(s[1][0] - s[0][0]) + abs(s[1][1] - s[0][1]))
    w = r4(text_w(text, 12) + 8)
    h = 16
    if a[1] == b[1]:  # 가로선
        cx = r4((a[0] + b[0]) / 2 - 2)
        if side == "above":
            return (cx - w / 2, a[1] - 8 - h, cx + w / 2, a[1] - 8)
        return (cx - w / 2, a[1] + 8, cx + w / 2, a[1] + 8 + h)
    cy = r4((a[1] + b[1]) / 2 - 2)  # 세로선
    if side == "right":
        return (a[0] + 8, cy - h / 2, a[0] + 8 + w, cy + h / 2)
    return (a[0] - 8 - w, cy - h / 2, a[0] - 8, cy + h / 2)


def overlap(r1, r2, pad=0):
    return r1[0] < r2[2] + pad and r2[0] < r1[2] + pad and r1[1] < r2[3] + pad and r2[1] < r1[3] + pad


def seg_hits_box(a, b, box):
    x0, y0, x1, y1 = box
    sx0, sx1 = sorted((a[0], b[0]))
    sy0, sy1 = sorted((a[1], b[1]))
    return sx0 < x1 - 1 and sx1 > x0 + 1 and sy0 < y1 - 1 and sy1 > y0 + 1


def check(d, geom):
    errs = []
    ents = list(d.entities.values())
    for e in ents:
        for v in (e.x, e.y, e.w, e.h):
            if v % 4:
                errs.append(f"{d.slug}: {e.id} 좌표·크기 {v} 가 4의 배수가 아님")
    for i, e in enumerate(ents):
        for f in ents[i + 1:]:
            if overlap(e.box, f.box, 20):
                errs.append(f"{d.slug}: 박스 {e.id} 와 {f.id} 가 겹치거나 20px 안으로 붙음")
        for fld in e.fields:
            need = 16 + text_w(fld.prefix + " " + fld.name, 12) + 12 + text_w(fld.type, 9, 0.62) + 16
            if need > e.w:
                errs.append(f"{d.slug}: {e.id}.{fld.name} 가 박스 폭을 넘음 ({need:.0f}>{e.w})")
    marks = []
    for i, r in enumerate(d.rels):
        pts = geom[i]["pts"]
        ea, eb = d.entities[r.a], d.entities[r.b]
        for name, at, e in (("a", r.at_a, ea), ("b", r.at_b, eb)):
            side = r.sa if name == "a" else r.sb
            x0, y0, x1, y1 = e.box
            lo, hi = (x0, x1) if side in ("top", "bottom") else (y0, y1)
            if not (lo + 8 <= at <= hi - 8):
                errs.append(f"{d.slug}: 관계 {r.a}-{r.b} 의 연결점 {at} 가 {e.id} 변 밖")
        for s in range(len(pts) - 1):
            for e in ents:
                if e.id in (r.a, r.b):
                    continue
                if seg_hits_box(pts[s], pts[s + 1], e.box):
                    errs.append(f"{d.slug}: 관계 {r.a}-{r.b} 선이 {e.id} 박스를 지나감")
        for rect, what in geom[i]["marks"]:
            for e in ents:
                if overlap(rect, e.box):
                    errs.append(f"{d.slug}: {r.a}-{r.b} {what} 가 {e.id} 박스와 겹침")
            marks.append((rect, f"{r.a}-{r.b} {what}"))
    for i, r in enumerate(d.rels):
        for rect, what in geom[i]["marks"]:
            for j, r2 in enumerate(d.rels):
                if j == i:
                    continue
                p2 = geom[j]["pts"]
                for s in range(len(p2) - 1):
                    if seg_hits_box(p2[s], p2[s + 1], (rect[0] - 2, rect[1] - 2, rect[2] + 2, rect[3] + 2)):
                        errs.append(f"{d.slug}: {r.a}-{r.b} {what} 가 {r2.a}-{r2.b} 선을 덮음")
    for i, (ra, na) in enumerate(marks):
        for rb, nb in marks[i + 1:]:
            if overlap(ra, rb, 2):
                errs.append(f"{d.slug}: 표시 겹침 — {na} / {nb}")
    edges = {}
    for i, r in enumerate(d.rels):
        edges.setdefault((r.a, r.sa), []).append(r.at_a)
        edges.setdefault((r.b, r.sb), []).append(r.at_b)
    for key, ats in edges.items():
        ats = sorted(ats)
        for u, v in zip(ats, ats[1:]):
            if v - u < 12:
                errs.append(f"{d.slug}: {key} 변의 연결점 간격 {v-u}px")
    return errs


# ─── SVG ───────────────────────────────────────────────────────────────────
def t(x, y, s, size=12, fill=INK, family=SANS, weight=None, anchor=None, spacing=None):
    a = f' x="{x:g}" y="{y:g}" fill="{fill}" font-size="{size}" font-family="{family}"'
    if weight:
        a += f' font-weight="{weight}"'
    if anchor:
        a += f' text-anchor="{anchor}"'
    if spacing:
        a += f' letter-spacing="{spacing}"'
    return f"<text{a}>{esc(s)}</text>"


def entity_svg(e):
    x, y, w, h = e.x, e.y, e.w, e.h
    if e.kind == "focal":
        fill, stroke, head, dash, tagc = "rgba(129,69,181,0.04)", ACCENT, "rgba(129,69,181,0.10)", "", ACCENT
    elif e.kind == "history":
        fill, stroke, head, dash, tagc = "rgba(23,23,23,0.02)", "rgba(23,23,23,0.32)", "rgba(23,23,23,0.04)", ' stroke-dasharray="4,3"', MUTED
    elif e.kind == "ref":
        fill, stroke, head, dash, tagc = "rgba(13,116,206,0.03)", "rgba(13,116,206,0.60)", "rgba(13,116,206,0.07)", ' stroke-dasharray="2,3"', LINK
    else:
        fill, stroke, head, dash, tagc = PAPER, INK, "rgba(23,23,23,0.04)", "", MUTED
    o = [f'<g id="ent-{e.id}">',
         f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{PAPER}"/>',
         f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{stroke}" stroke-width="1"{dash}/>',
         f'<rect x="{x+1}" y="{y+1}" width="{w-2}" height="{HEAD_H-1}" rx="5" fill="{head}"/>',
         f'<line x1="{x}" y1="{y+HEAD_H}" x2="{x+w}" y2="{y+HEAD_H}" stroke="{stroke}" stroke-opacity="0.35" stroke-width="1"/>',
         t(x + 16, y + 20, f"{KIND_TAG[e.kind]} · {e.table}", 8, tagc, MONO, 500, spacing="0.08em"),
         t(x + 16, y + 40, e.name, 16, INK, SANS, 600)]
    for i, f in enumerate(e.fields):
        by = y + HEAD_H + 24 + ROW_H * i
        pre = f.prefix.replace("#→", "#→")
        if "#" in pre and "→" in pre:
            kt = "pkfk"
        elif "#" in pre:
            kt = "pk"
        elif "→" in pre:
            kt = "fk"
        else:
            kt = "none"
        o.append(f'<g data-key="{kt}">')
        if pre:
            o.append(t(x + 16, by, pre, 11, ACCENT if "#" in pre else MUTED, MONO, 600))
        o.append(t(x + 16 + (24 if pre == "#→" else 14 if pre else 0), by, f.name, 12, INK if "#" in pre else "#2b2e33", SANS,
                   600 if "#" in pre else 400))
        o.append(t(x + w - 16, by, f.type, 9, SOFT, MONO, anchor="end"))
        o.append('</g>')
    o.append("</g>")
    return "\n".join(o)


def build_svg(d):
    geom = {}
    pts_all = resolve_attach(d)
    for i, r in enumerate(d.rels):
        p, q = pts_all[i]
        pts = route(r, p, q)
        marks = [(card_rect(pts[0], pts[1], r.ca), "관계 수(시작)"), (card_rect(pts[-1], pts[-2], r.cb), "관계 수(끝)")]
        if r.label:
            marks.append((label_rect(pts, r.label, r.label_side), "관계 이름"))
        geom[i] = {"pts": pts, "marks": marks}
    errs = check(d, geom)

    ents = list(d.entities.values())
    W = max(e.box[2] for e in ents) + 40
    bottoms = [e.box[3] for e in ents]
    for g in geom.values():
        bottoms += [pt[1] for pt in g["pts"]] + [m[0][3] for m in g["marks"]]
    H0 = r4(max(bottoms)) + 40
    legend_y = H0 + 16
    H = legend_y + 56

    out = [f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="erd-{d.slug}-title erd-{d.slug}-desc" style="min-width:{W}px">',
           f'<title id="erd-{d.slug}-title">{esc(d.title)}</title>',
           f'<desc id="erd-{d.slug}-desc">{esc(d.title)} 논리 ERD. 엔티티 {len(ents)}개와 관계 {len(d.rels)}개를 보여 준다: {esc(", ".join(e.name for e in ents))}.</desc>',
           f'<rect width="100%" height="100%" fill="{PAPER}"/>']
    # 1) 선
    for i, r in enumerate(d.rels):
        out.append(f'<path d="{path_d(geom[i]["pts"])}" fill="none" stroke="{MUTED}" stroke-width="1"/>')
    # 2) 박스
    for e in ents:
        out.append(entity_svg(e))
    # 3) 표시
    for i, r in enumerate(d.rels):
        for (rect, what), txt in zip(geom[i]["marks"], [r.ca, r.cb, r.label]):
            x0, y0, x1, y1 = rect
            out.append(f'<rect x="{x0:g}" y="{y0:g}" width="{x1-x0:g}" height="{y1-y0:g}" rx="2" fill="{PAPER}"/>')
            if what == "관계 이름":
                out.append(t((x0 + x1) / 2, y1 - 4, txt, 12, MUTED, SANS, 500, "middle"))
            else:
                out.append(t((x0 + x1) / 2, y1 - 2, txt, 10, MUTED, MONO, 600, "middle"))
    # 4) 범례
    out.append(f'<line x1="40" y1="{legend_y-8}" x2="{W-40}" y2="{legend_y-8}" stroke="{RULE_SOLID}" stroke-width="0.8"/>')
    out.append(t(40, legend_y + 12, "LEGEND", 8, MUTED, MONO, 500, spacing="0.18em"))
    lx, ly = 40, legend_y + 28
    items = [("focal", "중심 엔티티"), ("entity", "엔티티"), ("history", "이력"), ("ref", "3팀 소유 · 참조만")]
    for kind, label in items:
        if kind == "focal":
            out.append(f'<rect x="{lx}" y="{ly}" width="16" height="12" rx="2" fill="rgba(129,69,181,0.04)" stroke="{ACCENT}"/>')
        elif kind == "history":
            out.append(f'<rect x="{lx}" y="{ly}" width="16" height="12" rx="2" fill="rgba(23,23,23,0.02)" stroke="rgba(23,23,23,0.32)" stroke-dasharray="4,3"/>')
        elif kind == "ref":
            out.append(f'<rect x="{lx}" y="{ly}" width="16" height="12" rx="2" fill="rgba(13,116,206,0.03)" stroke="rgba(13,116,206,0.60)" stroke-dasharray="2,3"/>')
        else:
            out.append(f'<rect x="{lx}" y="{ly}" width="16" height="12" rx="2" fill="{PAPER}" stroke="{INK}"/>')
        out.append(t(lx + 24, ly + 11, label, 12, MUTED, SANS, 500))
        lx += r4(24 + text_w(label, 12) + 32)
    for sym, label in (("#", "식별자"), ("→", "참조"), ("1 · N · 0..1", "관계 수")):
        out.append(t(lx, ly + 11, sym, 11, ACCENT if sym == "#" else MUTED, MONO, 600))
        sx = lx + r4(text_w(sym, 11, 0.62) + 8)
        out.append(t(sx, ly + 11, label, 12, MUTED, SANS, 500))
        lx = sx + r4(text_w(label, 12) + 32)
    out.append("</svg>")
    return "\n".join(out), errs, W


# ─── HTML ──────────────────────────────────────────────────────────────────
CSS = f"""
*,*::before,*::after{{box-sizing:border-box;margin:0;padding:0}}
:root{{--paper:{PAPER};--paper-2:{PAPER2};--ink:{INK};--muted:{MUTED};--soft:{SOFT};--rule:{RULE};--rule-solid:{RULE_SOLID};--accent:{ACCENT};--accent-tint:{ACCENT_TINT};--link:{LINK};
--sans:{SANS};--mono:{MONO}}}
body{{font-family:var(--sans);background:var(--paper-2);color:var(--ink);padding:40px 32px 64px;-webkit-font-smoothing:antialiased}}
.container{{max-width:1400px;margin:0 auto}}
.header{{margin-bottom:24px}}
.eyebrow{{font-family:var(--mono);font-size:11px;font-weight:500;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);margin-bottom:12px}}
h1{{font-family:var(--sans);font-size:32px;font-weight:600;letter-spacing:-.6px;line-height:1.25;margin-bottom:12px}}
.subtitle{{font-size:15px;line-height:1.65;color:var(--muted);max-width:72ch}}
nav{{display:flex;flex-wrap:wrap;gap:8px;margin:24px 0}}
nav a{{font-size:13px;color:var(--muted);text-decoration:none;padding:6px 12px;border:1px solid var(--rule-solid);border-radius:6px;background:var(--paper)}}
nav a:hover{{color:var(--ink);border-color:var(--ink)}}
nav a[aria-current="page"]{{color:var(--accent);border-color:var(--accent);background:var(--accent-tint)}}
nav a:focus-visible{{outline:2px solid var(--accent);outline-offset:2px}}
.diagram{{background:var(--paper);border:1px solid var(--rule-solid);border-radius:8px;padding:16px;overflow-x:auto}}
.diagram svg{{display:block;width:100%;height:auto}}
.cards{{display:grid;grid-template-columns:1.2fr 1fr .9fr;gap:16px;margin-top:16px}}
@media (max-width:900px){{.cards{{grid-template-columns:1fr}}}}
.card{{background:var(--paper);border:1px solid var(--rule-solid);border-radius:6px;padding:20px}}
.card .ey{{font-family:var(--mono);font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}}
.card-h{{display:flex;align-items:center;gap:10px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid var(--rule)}}
.dot{{width:7px;height:7px;border-radius:50%}}
.dot.coral{{background:var(--accent)}} .dot.ink{{background:var(--ink)}} .dot.muted{{background:var(--soft)}}
.card h3{{font-size:15px;font-weight:600}}
.card ul{{list-style:none;color:var(--muted);font-size:13.5px;line-height:1.6}}
.card li{{position:relative;padding-left:14px;margin-bottom:6px}}
.card li::before{{content:'—';position:absolute;left:0;color:var(--rule-solid)}}
.index-list{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-top:16px}}
.index-list a{{display:block;background:var(--paper);border:1px solid var(--rule-solid);border-radius:6px;padding:16px;text-decoration:none;color:var(--ink)}}
.index-list a:hover{{border-color:var(--ink)}}
.index-list b{{display:block;font-size:15px;margin-bottom:4px}}
.index-list span{{font-size:13px;color:var(--muted);line-height:1.5}}
.index-list .n{{font-family:var(--mono);font-size:11px;color:var(--soft);margin-top:8px;display:block}}
h2{{font-family:var(--sans);font-size:20px;font-weight:600;letter-spacing:-.4px;margin:40px 0 8px}}
.footer{{margin-top:32px;padding-top:20px;border-top:1px solid var(--rule-solid);font-family:var(--mono);font-size:11px;letter-spacing:.04em;color:var(--soft);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}}
.nav-row{{display:flex;align-items:center;gap:16px;margin:24px 0;flex-wrap:wrap}}
.nav-row nav{{display:flex;flex-wrap:wrap;gap:8px;margin:0}}
.key-btns{{display:inline-flex;gap:6px;margin-left:auto}}
.key-btns button{{font-family:var(--mono);font-size:11px;font-weight:600;letter-spacing:.06em;padding:5px 12px;border:1px solid var(--rule-solid);border-radius:6px;background:var(--paper);color:var(--muted);cursor:pointer;transition:all .15s}}
.key-btns button:hover{{color:var(--ink);border-color:var(--ink)}}
.key-btns button[aria-pressed="true"]{{color:var(--accent);border-color:var(--accent);background:var(--accent-tint)}}
.diagram.show-pk g[data-key="fk"],.diagram.show-pk g[data-key="none"]{{opacity:.1;transition:opacity .2s}}
.diagram.show-fk g[data-key="pk"],.diagram.show-fk g[data-key="none"]{{opacity:.1;transition:opacity .2s}}
.diagram g[data-key]{{transition:opacity .2s}}
"""


def page(d, svg):
    cur = ' aria-current="page"'
    nav = "".join(
        f'<a href="{x.slug}.html"{cur if x.slug == d.slug else ""}>{esc(x.nav)}</a>' for x in DIAGRAMS)
    cards = []
    for dot, ey, title, items in d.cards:
        lis = "".join(f"<li>{esc(i)}</li>" for i in items)
        eyh = f'<p class="ey">{esc(ey)}</p>' if ey else ""
        cards.append(f'<div class="card">{eyh}<div class="card-h"><span class="dot {dot}"></span><h3>{esc(title)}</h3></div><ul>{lis}</ul></div>')
    extra = ""
    if d.slug == "index":
        links = []
        for x in DIAGRAMS[1:]:
            names = " · ".join(e.name for e in x.entities.values())
            links.append(f'<a href="{x.slug}.html"><b>{esc(x.nav)}</b><span>{esc(names)}</span>'
                         f'<span class="n">ENTITY {len(x.entities)} · REL {len(x.rels)}</span></a>')
        extra = ('<h2>영역별 상세</h2><p class="subtitle">한 장에 엔티티를 8개 넘게 두지 않으려고 영역마다 나눴다. '
                 '속성의 제안 컬럼명과 비고는 README.md 카탈로그에 있다. 위 보기 버튼으로 논리·물리·논리+물리를 고른다.</p>'
                 f'<div class="index-list">{"".join(links)}</div>')
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(d.title)}</title>
{"".join(f'<link href="{u}" rel="stylesheet">' for u in FONT_LINKS)}
<style>{CSS}</style>
</head>
<body>
<div class="container">
<div class="header">
<p class="eyebrow">WHALE ERP · LOGICAL ERD · 1차 범위 · 1팀</p>
<h1>{esc(d.title)}</h1>
<p class="subtitle">{esc(d.subtitle)}</p>
</div>
<div class="nav-row">
<nav aria-label="ERD 영역">{nav}</nav>
<div class="key-btns" role="group" aria-label="키 필터">
<button type="button" aria-pressed="false" data-filter="pk">PK</button>
<button type="button" aria-pressed="false" data-filter="fk">FK</button>
</div>
</div>
<div class="diagram">
{svg}
</div>
<div class="cards">{"".join(cards)}</div>
{extra}
<div class="footer"><span>근거 · 1팀 목업 (auth·mypage·stores·bp·config·system) · Manyfast 명세</span><span>_build.py 로 생성 · 손으로 고치지 말 것</span></div>
</div>
<script>
document.querySelectorAll('.key-btns button').forEach(function(btn){{
btn.addEventListener('click',function(){{
var f=btn.dataset.filter,d=document.querySelector('.diagram'),on=btn.getAttribute('aria-pressed')==='true';
document.querySelectorAll('.key-btns button').forEach(function(b){{b.setAttribute('aria-pressed','false')}});
d.classList.remove('show-pk','show-fk');
if(!on){{btn.setAttribute('aria-pressed','true');d.classList.add('show-'+f)}}
}})
}});
</script>
</body>
</html>
"""


def main():
    # 페이지는 논리·물리·논리+물리 세 보기를 한 장에 담는다. 물리 모델과 페이지 쓰기는 _build_physical.py 가 맡는다.
    sys.dont_write_bytecode = True
    import _build_physical
    return _build_physical.main()


if __name__ == "__main__":
    sys.exit(main())
