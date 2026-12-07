"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button, DataTable, FailedBand, GuideNote, Pagination, SearchField, Select, useAction, type Column } from "@/components/common";
import { HistoryScroll, HistoryTotalBar, WideDialog } from "@/components/site/wide-dialog";
import { labelOf, type EnumValue } from "@/lib/enums";
import { formatDateTime } from "@/lib/format";
import { FIRST_HISTORY_PAGE_SIZE, type HistoryPageSize } from "@/lib/history-paging";
import type { ManagedTermsVersion, TermsAgreement, TermsAgreementList } from "@/lib/terms-versions";
import { agreementKindOf } from "@/lib/terms-version-view";
import { getTermsAgreementsAction } from "./actions";

// 동의 이력 팝업(목업 #pop-tm-logs) — 그 버전에 동의한 줄을 늦게 동의한 것부터. 한 쪽 20 · 50, 제목 줄 오른쪽 끝에 총 건수 · 한 쪽 건수(1팀 변경이력 팝업과 같다).
// 열은 유형에 따라 다르다 — BP 회원가입용 둘(관리자)은 아이디 · 권한, 직원 근무 앱 약관은 로그인 이메일 · 근무지.
// 동의 경로 한글은 api(GET /enums/TermsAgreementChannel — 회원가입 · 최초 로그인 · 재동의 · 약관변경)로 통일한다. 목업의 직원 쪽 표기(앱 가입 · 첫 출퇴근 · 앱 설정)는 쓰지 않는다.
// 위치정보는 동의 경로 · 접속 IP 를 남기지 않아 늘 비어 있다 — 경로 거르기를 두지 않고 안내한다. 약관변경(전환 배치) 줄은 접속 IP 가 없다.

const NIL = <span className="text-erp-muted">-</span>;
const listOf = (names: string[]) => (names.length ? names.join(", ") : NIL);

export function AgreementsDialog({
  version,
  typeLabel,
  channels,
  onClose,
}: {
  version: ManagedTermsVersion;
  typeLabel: string;
  channels: EnumValue[];
  onClose: () => void;
}) {
  const kind = agreementKindOf(version.termsTypeCode);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<HistoryPageSize>(FIRST_HISTORY_PAGE_SIZE);
  const [keyword, setKeyword] = useState("");
  // 표에 보이는 조건 — 받았을 때만 바꾼다(빈 문구의 「조건에 맞는」 가르기)
  const [applied, setApplied] = useState({ keyword: "", channel: "" });
  const [channel, setChannel] = useState("");
  const [data, setData] = useState<TermsAgreementList | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const getTermsAgreements = useAction(getTermsAgreementsAction, { overlay: false });
  // 쪽을 빨리 넘기면 늦게 온 앞 쪽 응답이 새 쪽을 덮지 않게 마지막 요청 번호만 받는다
  const requestNumber = useRef(0);

  const load = (next: { page: number; pageSize?: HistoryPageSize; keyword?: string; channel?: string }) => {
    const query = { page: next.page, pageSize: next.pageSize ?? pageSize, keyword: next.keyword ?? applied.keyword, channel: next.channel ?? applied.channel };
    const mine = ++requestNumber.current;
    startLoading(async () => {
      const result = await getTermsAgreements(version.termsVersionId, query).catch((error: unknown) => {
        console.error("약관 동의 이력 조회 호출 실패", version.termsVersionId, error);
        return { ok: false as const, message: "동의 이력을 받지 못했습니다. 잠시 후 다시 시도해 주세요." };
      });
      if (mine !== requestNumber.current) return;
      if (!result.ok) {
        // 표는 앞 조건 그대로다 — 경로 Select 도 앞 조건으로 돌려 보이는 값과 쪽 이동 · 빈 문구의 조건이 같게 한다
        setChannel(applied.channel);
        return setFailure(result.message);
      }
      setFailure(null);
      setPage(query.page);
      setPageSize(query.pageSize);
      setApplied({ keyword: query.keyword.trim(), channel: query.channel });
      setData(result);
    });
  };

  // 열 때 첫 쪽을 받는다 — 팝업은 열 때마다 새로 그린다(부르는 쪽이 닫으면 내린다)
  const loadFirst = useRef(load);
  useEffect(() => {
    loadFirst.current({ page: 1 });
  }, []);

  const columns: Column<TermsAgreement>[] = [
    { header: kind === "admin" ? "아이디" : "로그인 이메일", align: "left", cell: (a) => a.loginId ?? NIL },
    { header: "이름", width: "w-[100px]", cell: (a) => a.name ?? NIL },
    kind === "admin"
      ? { header: "권한", width: "w-[110px]", cell: (a) => a.roleName ?? NIL }
      : { header: "근무지", align: "left", cell: (a) => <span title={a.workplaceNames.join(", ")}>{listOf(a.workplaceNames)}</span> },
    { header: "BP", align: "left", cell: (a) => <span title={a.bpNames.join(", ")}>{listOf(a.bpNames)}</span> },
    { header: "동의 일시", width: "w-[140px]", cell: (a) => formatDateTime(a.agreedAt) },
    { header: "동의 경로", width: "w-[100px]", cell: (a) => (a.channel ? labelOf(channels, a.channel) : NIL) },
    { header: "접속 IP", width: "w-[130px]", cell: (a) => a.clientAddress ?? NIL },
  ];

  const filtered = applied.keyword !== "" || applied.channel !== "";
  return (
    <WideDialog
      open
      title={
        <span className="flex items-center gap-[8px]">
          동의 이력
          <span className="text-[14px] font-normal text-erp-label">
            {typeLabel} · {version.version}
          </span>
        </span>
      }
      titleAside={<HistoryTotalBar total={data?.total ?? null} pageSize={pageSize} disabled={loading} onPageSizeChange={(size) => load({ page: 1, pageSize: size })} />}
      onClose={onClose}
      footer={
        <Button variant="off" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="flex shrink-0 items-center gap-[6px]">
        <div className="w-[260px]">
          <SearchField
            value={keyword}
            onValueChange={setKeyword}
            onSearch={(value) => load({ page: 1, keyword: value })}
            onClear={() => load({ page: 1, keyword: "" })}
            maxLength={50}
            placeholder={kind === "admin" ? "아이디 · 이름으로 찾기" : "로그인 이메일 · 이름으로 찾기"}
            aria-label={kind === "admin" ? "아이디 · 이름으로 찾기" : "로그인 이메일 · 이름으로 찾기"}
          />
        </div>
        {kind === "location" ? (
          <GuideNote inline>위치정보 동의는 동의 경로 · 접속 IP 를 남기지 않습니다.</GuideNote>
        ) : (
          <div className="w-[160px]">
            <Select
              aria-label="동의 경로"
              value={channel}
              disabled={loading}
              onChange={(e) => {
                setChannel(e.target.value);
                // 경로만 바꿔 조회한다 — 검색어는 [검색]을 누른 것(applied)을 그대로 둔다
                load({ page: 1, channel: e.target.value });
              }}
            >
              <option value="">동의 경로 전체</option>
              {channels.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        {/* 입력한 검색어와 Select 에 보이는 경로로 조회한다 */}
        <Button variant="soft" onClick={() => load({ page: 1, keyword, channel })} disabled={loading}>
          검색
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-[12px]" aria-busy={loading}>
        {failure && <FailedBand message={failure} />}
        <HistoryScroll>
          <DataTable
            columns={columns}
            rows={data?.items ?? []}
            // 관리자 · 직원 · 위치정보 동의 표가 달라 같은 id 가 다른 유형에서 다시 나올 수 있지만, 한 팝업은 한 버전(한 유형)이라 겹치지 않는다
            rowKey={(a) => a.agreementId}
            empty={
              failure && !data
                ? "동의 이력을 불러오지 못했습니다."
                : loading && !data
                  ? "불러오는 중입니다."
                  : filtered
                    ? "조건에 맞는 동의 이력이 없습니다."
                    : "동의 이력이 없습니다."
            }
          />
        </HistoryScroll>
        {/* 한 쪽뿐이어도 쪽 이동(1)을 보인다 — 변경이력 팝업과 같다 */}
        {data && data.total > 0 && (
          <div className="shrink-0 pt-[6px]">
            <Pagination page={page} totalPages={Math.max(1, Math.ceil(data.total / pageSize))} onPageChange={(p) => load({ page: p })} />
          </div>
        )}
      </div>
    </WideDialog>
  );
}
