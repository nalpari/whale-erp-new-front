import type { RawSearch } from "@/lib/base-info-list";
import { ApiError } from "@/lib/api";
import { getCategoryList, getCategoryLists, type CategoryListItem, type CategoryTree } from "@/lib/categories";
import { categoryDenied, DeniedPage } from "../category-denied";
import { isMissingList, pickedList } from "../category-model";
import { CategoryListsView } from "./category-lists-view";

// 카테고리 정보 관리 「카테고리 리스트」 탭. 정책서 PL-25 ~ 27. 고른 리스트는 ?list= 이고, 없으면 맨 위 리스트를, 지워졌으면 그렇다고 알리고 맨 위 리스트를 보인다.
export default async function CategoryListsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const { list } = await searchParams;
  const loaded = await load(list).catch(categoryDenied);
  if ("notice" in loaded) return <DeniedPage notice={loaded.notice} />;
  return <CategoryListsView items={loaded.items} tree={loaded.tree} missing={isMissingList(loaded.items, list)} />;
}

async function load(raw: string | string[] | undefined) {
  return treeOf((await getCategoryLists()).items, raw);
}

/** 목록을 받은 사이 고른 리스트가 지워졌으면(404) 그것을 빼고 다시 고른다 */
async function treeOf(items: CategoryListItem[], raw: string | string[] | undefined): Promise<{ items: CategoryListItem[]; tree: CategoryTree | null }> {
  const picked = pickedList(items, raw);
  if (!picked) return { items, tree: null };
  try {
    return { items, tree: await getCategoryList(picked.categoryListId) };
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
    return treeOf(items.filter((l) => l !== picked), raw);
  }
}
