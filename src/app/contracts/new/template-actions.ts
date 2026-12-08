"use server";

// 근로계약서 작성 템플릿(WHALEERP-816) — 목록 · 하나 · 저장 · 덮어쓰기 · 삭제. 템플릿은 탭 BP 안에서만 보인다(api 가 범위를 본다).

import { actionFailure, ApiError, authHeaders, expiredFailureOf, request, send, type ActionResult } from "@/lib/api";
import { nameTakenOf, type ContractTemplateBody, type ContractTemplateDetail, type ContractTemplateGroup } from "./contract-template-model";

const isId = (id: number) => Number.isInteger(id) && id > 0;
const NOT_FOUND = { ok: false as const, message: "템플릿을 찾을 수 없습니다.", messages: ["템플릿을 찾을 수 없습니다."] };

/** 템플릿 목록 — 근무지별 묶음 */
export async function listContractTemplates(): Promise<ActionResult<{ groups: ContractTemplateGroup[] }>> {
  try {
    const { groups } = await request<{ groups: ContractTemplateGroup[] }>("/contracts/templates", { method: "GET", headers: await authHeaders() });
    return { ok: true, groups };
  } catch (e) {
    return actionFailure(e, "템플릿 목록 조회", { feature: "근로계약 템플릿" }, { definite: true });
  }
}

/** 템플릿 하나 — 불러오기가 폼에 채운다 */
export async function getContractTemplate(contractTemplateId: number): Promise<ActionResult<{ template: ContractTemplateDetail }>> {
  if (!isId(contractTemplateId)) return NOT_FOUND;
  try {
    const template = await request<ContractTemplateDetail>(`/contracts/templates/${contractTemplateId}`, { method: "GET", headers: await authHeaders() });
    return { ok: true, template };
  } catch (e) {
    return actionFailure(e, "템플릿 조회", { feature: "근로계약 템플릿", contractTemplateId }, { definite: true });
  }
}

/** 저장 실패 — 이름이 겹치면(409) nameTaken 에 겹친 템플릿 ID(볼 수 없으면 null)를 싣는다. 화면이 덮어쓸지 · 다른 이름을 쓸지 묻는다 */
export type SaveTemplateResult = ActionResult<{ contractTemplateId: number }> | { ok: false; message: string; messages: string[]; nameTaken: { contractTemplateId: number | null } };

/** 새로 저장(contractTemplateId 없음) 또는 덮어쓰기 */
export async function saveContractTemplate(body: ContractTemplateBody, contractTemplateId?: number): Promise<SaveTemplateResult> {
  if (contractTemplateId !== undefined && !isId(contractTemplateId)) return NOT_FOUND;
  try {
    const saved =
      contractTemplateId === undefined
        ? await send<ContractTemplateDetail>("/contracts/templates", "POST", body)
        : await send<ContractTemplateDetail>(`/contracts/templates/${contractTemplateId}`, "PUT", body);
    return { ok: true, contractTemplateId: saved.contractTemplateId };
  } catch (e) {
    const expired = expiredFailureOf(e);
    if (expired) return expired;
    const nameTaken = e instanceof ApiError && e.status === 409 ? nameTakenOf(e.body) : undefined;
    if (nameTaken) return { ok: false, message: e instanceof ApiError ? e.message : "", messages: [], nameTaken };
    return actionFailure(e, "템플릿 저장", { feature: "근로계약 템플릿", contractTemplateId });
  }
}

/** 템플릿 삭제 */
export async function deleteContractTemplate(contractTemplateId: number): Promise<ActionResult> {
  if (!isId(contractTemplateId)) return NOT_FOUND;
  try {
    await send(`/contracts/templates/${contractTemplateId}`, "DELETE");
    return { ok: true };
  } catch (e) {
    return actionFailure(e, "템플릿 삭제", { feature: "근로계약 템플릿", contractTemplateId });
  }
}
