import { PageBar } from "@/components/common";
import { deniedMessageOf, getEnum, screenPath } from "@/lib/api";
import { getDailyAttendance, getPeriodAttendance } from "@/lib/attendance-records-api";
import { kstToday } from "@/lib/staff-members";
import { AttendanceFilter } from "./attendance-filter";
import { addDays, editableFromOf, fixRowsOf, matchesFilter, matchesSummary, parseAttendanceQuery, soleStaffOf, storeParams, toAttendanceSearch, weekSummary, type AttendanceQuery } from "./attendance-query";
import { BackdropInert } from "./backdrop-inert";
import { DayFixProvider } from "./attendance-fix-list";
import { DaySection, FixSection, SummarySection } from "./attendance-sections";

// 출·퇴근 현황 조회(/attendance-records, MN000025, WHALEERP-219). 데모 docs/demo/staff/attendance.html 을 공통 컴포넌트로 옮겼다 — 왼쪽 필터 7개
// (STAFF-31), 본문은 「일별 출퇴근」(하루씩) · 「근태 요약」(한 주씩) 두 칸과 아래 「보정이 필요한 기록」(기간). 점포는 상단 범위 ↔ 필터 점포다.
// 데이터는 GET /attendance-records/daily(그날) · GET /attendance-records(근태 요약의 주 · 보정 목록 기간)이고, 필터 7개는 받은 줄을 화면이
// 거른다 — 근태 요약에는 점포 · 고용형태 · 재직 상태만 걸린다(STAFF-31). 화면 상태는 주소에만 둔다.
// 보정 · 「이상 없음」 · 이력 · 출퇴근 대신 등록은 보정이 필요한 기록에 있다(WHALEERP-218 · 220). 보정은 일별 출퇴근 줄에도 있다 —
// 정상 · 지각 기록은 보정이 필요한 기록에 나오지 않아서다(DayFixProvider, 운영 정책 ATT-20 v283, WHALEERP-687).
export default async function AttendanceRecordsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const today = kstToday();
  const query = parseAttendanceQuery(await searchParams, today);
  const stores = storeParams(query);
  // 화면 주소는 탭 BP 주소 /bp/{id}/attendance-records 다 — proxy 가 그 BP 를 X-Bp-Code-Id 로 실어, 플랫폼 계정은 고른 BP 의 기록만 본다(BP_PATH_SCREENS, WHALEERP-637)
  const at = await screenPath();
  const href = (next: Partial<AttendanceQuery>) => at(`/attendance-records${toAttendanceSearch({ ...query, ...next }, today)}`);

  // api 의 거절(BP 를 고르지 않은 플랫폼 계정 400 · 다른 BP 403 · 없는 BP 404 — deniedMessageOf)은 오류 화면이 아니라 그 문장으로 보인다(근로계약 목록과 같다)
  const [records, statusLabels, reasonLabels, employmentTypeLabels, employmentStatusLabels] = await Promise.all([
    Promise.all([
      getDailyAttendance(stores, query.date),
      getPeriodAttendance(stores, query.week, addDays(query.week, 6)),
      getPeriodAttendance(stores, query.fixFrom, query.fixTo),
    ]).then(
      (lists) => ({ lists }),
      (e: unknown) => {
        const notice = deniedMessageOf(e);
        if (notice === null) throw e;
        return { notice };
      },
    ),
    getEnum("AttendanceDayStatus"),
    getEnum("AttendanceReviewReason"),
    getEnum("EmploymentType"),
    getEnum("EmploymentStatus"),
  ]);
  if ("notice" in records)
    return (
      <>
        <PageBar title="출·퇴근 현황 조회" />
        <p role="alert" className="p-[24px] text-[14px] text-erp-label">
          {records.notice}
        </p>
      </>
    );
  const [day, week, fix] = records.lists;

  // 패널(보정 · 대신 등록)이 바탕을 깔면 패널이 아닌 본문은 inert — 패널은 보정 목록 안에 있어 패널을 뺀 자리마다 감싼다
  return (
    <>
      <BackdropInert>
        <PageBar title="출·퇴근 현황 조회" />
      </BackdropInert>
      <div className="flex min-h-0 flex-1 gap-[12px] p-[24px]">
        <BackdropInert>
          <AttendanceFilter query={query} today={today} statusLabels={statusLabels} reasonLabels={reasonLabels} employmentTypeLabels={employmentTypeLabels} employmentStatusLabels={employmentStatusLabels} />
        </BackdropInert>
        <main className="flex min-h-0 flex-1 flex-col gap-[24px] overflow-y-auto rounded-[4px] border border-erp-panel-line bg-white p-[25px]">
          {/* 두 칸 사이 36px — 24px 는 왼쪽 표 끝과 「근태 요약」이 붙어 보였다. 두 칸 높이를 같게(stretch) 해 일별 표 틀이 근태 요약 아래 끝까지 늘어난다(2026-11-04 사용자 지정) */}
          {/* 일별 출퇴근 「보정」 패널은 바탕이 막히는 본문(BackdropInert) 밖에 둔다(WHALEERP-687) */}
          <DayFixProvider>
            <BackdropInert>
              <div className="grid grid-cols-2 items-stretch gap-[36px]">
                <DaySection
                  rows={day.items.filter((r) => matchesFilter(r, query))}
                  date={query.date}
                  today={today}
                  hrefOfDate={(date) => href({ date })}
                  statusLabels={statusLabels}
                  reasonLabels={reasonLabels}
                  editableFrom={editableFromOf(today)}
                />
                <SummarySection summary={weekSummary(week.items.filter((r) => matchesSummary(r, query)), week.weekStaff ?? [])} week={query.week} hrefOfWeek={(w) => href({ week: w })} />
              </div>
            </BackdropInert>
          </DayFixProvider>
          <FixSection
            rows={fixRowsOf(fix.items, query)}
            query={query}
            today={today}
            stores={stores.toString()}
            editableFrom={editableFromOf(today)}
            reasonLabels={reasonLabels}
            statusLabels={statusLabels}
            soleStaff={soleStaffOf(fix.items, query)}
          />
        </main>
      </div>
    </>
  );
}
