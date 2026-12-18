"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { Button } from "@/components/common";
import { WideDialog } from "@/components/site/wide-dialog";

// 옵션 입력 방법 - 처음 쓰는 사람용이라 길어 팝업으로 연다(데모는 「옵션」 제목 옆 i 에 뜨는 상자). 문구 · 그림은 데모 products-new.mjs 와 같다.

const STEPS: ReactNode[] = [
  <><b className="font-semibold">[옵션 묶음 만들기]</b>를 눌러 묶음을 만듭니다.</>,
  <>묶음 이름을 쓰고 <b className="font-semibold">필수 · 다중선택</b>을 정합니다.</>,
  <>묶음 안에 옵션을 넣고 가격 · 수량을 정합니다.</>,
  <>오른쪽 <b className="font-semibold">주문 화면 미리보기</b>로 손님 화면을 확인하고 저장합니다.</>,
];

const FIELDS: [string, ReactNode][] = [
  ["옵션 묶음 이름", "손님 주문 화면에 보이는 묶음 제목입니다. 예: 원두 선택, 추가, 사이즈"],
  ["필수", "켜면 손님이 이 묶음에서 옵션을 꼭 골라야 주문할 수 있습니다."],
  ["다중선택", "켜면 여러 개를 고를 수 있고, 끄면 하나만 고릅니다."],
  ["옵션 이름", "옵션 상품 관리에 등록한 옵션을 찾아 고릅니다. 없는 이름을 쓰면 「새 옵션」으로 함께 등록됩니다."],
  ["추가 가격", "이 옵션을 고르면 상품 가격에 더하는 금액입니다. 추가 금액이 없으면 비워 둡니다(0원)."],
  [
    "수량",
    <>
      손님이 개수를 고르게 하려면 <b className="font-semibold">최대</b>를 넣습니다. 비우면 개수 없이 고르기만 합니다. 최대를 넣으면 <b className="font-semibold">기본</b> 칸이 생기고, 기본 수량은 가격에 포함됩니다 - 기본을 넘긴 개수만큼만 추가 가격을 더합니다.
      기본을 비우면 개수와 상관없이 추가 가격은 한 번만 더합니다.
    </>,
  ],
  ["기본 선택", "주문 화면을 열 때 미리 골라 둘 옵션입니다. 묶음마다 하나만 됩니다."],
  ["사용", "끄면 지우지 않고 손님 화면에서만 숨깁니다. 묶음 줄의 사용은 묶음 전체를 숨깁니다."],
  ["즐겨찾기 옵션", "자주 쓰는 옵션을 눌러 바로 넣습니다. 옵션 상품 관리에서 ☆ 로 고릅니다."],
  ["옵션 직접 추가", "빈 줄을 하나 더 만들어 옵션을 넣습니다. 줄 끝 ×는 그 옵션을 뺍니다."],
];

const RESULTS: ReactNode[] = [
  <><b className="font-semibold">원두 선택</b>은 필수 · 하나만이라 손님이 꼭 하나를 골라야 합니다.</>,
  <><b className="font-semibold">추가</b>는 다중선택이라 샷 추가와 바닐라 시럽을 함께 고를 수 있습니다.</>,
  <><b className="font-semibold">샷 추가</b>는 최대 3 · 기본 1이라 처음부터 1개가 골라져 있고 3개까지 올립니다. 기본 1개는 가격에 포함되어, 2개로 올리면 500원, 3개면 1,000원이 더해집니다.</>,
  <>바닐라 시럽은 수량이 없어 고르면 500원이 한 번 더해집니다.</>,
];

const SET_NOTES: ReactNode[] = [
  <>
    옵션 위 버튼 줄에서 고칠 곳을 고릅니다. <b className="font-semibold">세트 공통</b>은 세트 전체에 한 번 묻는 옵션(예: 포장), 연결 상품 버튼은 그 상품에 붙는 옵션(예: 아메리카노 1의 원두 선택)입니다.
  </>,
  <>세트 구성에 상품을 넣을 때 그 상품의 옵션 묶음을 가져올 수 있습니다. 가져온 뒤에는 세트에서 따로 고칩니다.</>,
];

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-[10px]">
    <h3 className="border-b border-erp-divider pb-[8px] text-[14px] font-semibold text-erp-ink">{title}</h3>
    {children}
  </section>
);
const Dots = ({ items }: { items: ReactNode[] }) => (
  <ul className="flex list-disc flex-col gap-[6px] pl-[18px] text-[13px] leading-[1.5]">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

export function OptionHelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <WideDialog
      open={open}
      title="옵션 입력 방법"
      onClose={onClose}
      footer={
        <Button variant="off" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <div className="flex flex-col gap-[24px] text-[14px] leading-[1.6] text-erp-ink">
        {/* 안내 상자 색은 공지 「게시일」 꼬리표와 같은 연한 노랑이다(데모와 같다) */}
        <p className="rounded-[4px] border border-[#e8a33d]/50 bg-[#fff6e5] px-[14px] py-[10px] font-medium text-[#956013]">
          옵션은 손님이 주문할 때 함께 고르는 선택입니다. 「원두 선택」 · 「추가」처럼 같은 종류끼리 <b className="font-semibold">옵션 묶음</b>을 만들고, 묶음 안에 옵션을 넣습니다.
        </p>
        <Section title="이 순서로 씁니다">
          <ol className="grid grid-cols-4 gap-[10px]">
            {STEPS.map((step, i) => (
              <li key={i} className="flex flex-col gap-[2px] rounded-[4px] bg-erp-thead-bg px-[10px] py-[8px] text-[13px] leading-[1.5]">
                <span className="text-[12px] font-semibold text-erp-point">STEP {i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="칸마다 이렇게 씁니다">
          <Image src="/icons/option-guide-edit.png" width={860} height={535} alt="옵션 묶음 입력 칸에 번호를 붙인 화면 - 원두 선택 묶음과 추가 묶음" className="h-auto w-full rounded-[4px] border border-erp-panel-line" />
          <ol className="grid grid-cols-2 gap-x-[24px] gap-y-[8px] text-[13px] leading-[1.5]">
            {FIELDS.map(([name, text], i) => (
              <li key={name} className="flex gap-[8px]">
                <span className="mt-px grid size-[20px] shrink-0 place-items-center rounded-full bg-erp-point text-[12px] leading-none font-semibold text-white">{i + 1}</span>
                <span>
                  <b className="font-semibold">{name}</b> - {text}
                </span>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="위처럼 넣으면 손님 화면은 이렇습니다">
          <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-[18px]">
            <Image src="/icons/option-guide-preview.png" width={300} height={327} alt="주문 화면 미리보기 - 원두 선택(필수)과 추가(여러 개, 샷 추가 1개 기본 선택)" className="rounded-[8px]" />
            <Dots items={RESULTS} />
          </div>
        </Section>
        <Section title="세트 상품이면">
          <Dots items={SET_NOTES} />
        </Section>
      </div>
    </WideDialog>
  );
}
