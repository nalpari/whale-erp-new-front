"use client";

import Link from "next/link";
import type { ReactNode } from "react";

/** 저장하지 않은 일정이 있으면 묻고 옮기는 링크. 새 탭 · 새 창으로 여는 것은 이 화면을 떠나지 않아 묻지 않는다 */
export function GuardedLink({ href, confirmLeave, className, children }: { href: string; confirmLeave: () => boolean; className: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={className}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !confirmLeave()) e.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}
