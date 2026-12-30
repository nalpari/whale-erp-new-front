// 점포 공지 — 점포마다 1건, 점포 상세에서 바로 등록 · 수정 · 삭제한다(spec-store S-STRINF, 2026-12-16 류제영).
// 시작일 · 종료일 · 내용 모두 필수다. 게시 상태는 저장하지 않고 날짜로 셈한다. 날짜는 YYYY-MM-DD 라 글자로 견준다.
// node --test 가 직접 읽으므로 import 는 상대 경로 + .ts 로 쓴다.
import type { StoreNotice, StoreNoticeInput } from "./store-types.ts";

/** 공지 내용 상한 — 200자, 줄바꿈 보존(api 와 같다) */
export const NOTICE_MAX = 200;

export type NoticeState = "scheduled" | "posting" | "ended";

/** 종료일 당일까지 게시 중이다 */
export function noticeStateOf(notice: Pick<StoreNotice, "startDate" | "endDate">, today: string): NoticeState {
  if (today < notice.startDate) return "scheduled";
  return today > notice.endDate ? "ended" : "posting";
}

const NOTICE_STATE_LABEL: Record<NoticeState, string> = { scheduled: "게시 예정", posting: "게시 중", ended: "게시 종료" };

/** 「픽업오더 앱 매장정보」 점포 공지 칸의 상태 상자 — 「공지 게시 예정 2026-12-17부터」 · 「공지 게시 중 2026-12-31까지」 */
export const noticeStatusText = (notice: StoreNotice, state: NoticeState) =>
  `공지 ${NOTICE_STATE_LABEL[state]} ${state === "scheduled" ? `${notice.startDate}부터` : `${notice.endDate}까지`}`;

/** 날짜 문구는 날짜 두 칸 아래, 내용 문구는 글자 수 줄에 보인다 */
export type NoticeErrors = { dates?: string; content?: string };

export function validateNotice(f: StoreNoticeInput): NoticeErrors {
  const errors: NoticeErrors = {};
  if (!f.startDate || !f.endDate) errors.dates = "공지 시작일과 종료일을 입력해 주세요.";
  else if (f.endDate < f.startDate) errors.dates = "공지 종료일은 시작일 이후로 선택해 주세요.";
  const content = f.content.trim();
  if (!content) errors.content = "공지 내용을 입력해 주세요.";
  else if (content.length > NOTICE_MAX) errors.content = `공지 내용은 ${NOTICE_MAX}자까지입니다.`;
  return errors;
}
