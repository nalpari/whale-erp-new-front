import type { RawSearch } from "@/lib/base-info-list";
import { getCategoryList, getCategoryLists } from "@/lib/categories";
import { categoryDenied, DeniedPage } from "../category-denied";
import { pickedList } from "../category-model";
import { CategoryListsView } from "./category-lists-view";

// 카테고리 정보 관리 「카테고리 리스트」 탭. 정책서 PL-25 ~ 27. 고른 리스트는 ?list= 이고, 없거나 지워졌으면 맨 위 리스트를 보인다.
export default async function CategoryListsPage({ searchParams }: { searchParams: Promise<RawSearch> }) {
  const { list } = await searchParams;
  const loaded = await load(list).catch(categoryDenied);
  if ("notice" in loaded) return <DeniedPage notice={loaded.notice} />;
  return <CategoryListsView items={loaded.items} tree={loaded.tree} />;
}

async function load(raw: string | string[] | undefined) {
  const { items } = await getCategoryLists();
  const picked = pickedList(items, raw);
  return { items, tree: picked && (await getCategoryList(picked.categoryListId)) };
}
