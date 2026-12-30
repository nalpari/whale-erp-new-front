import { getCategoryLists, getStandardCategories } from "@/lib/categories";
import { StandardCategoriesView } from "./categories-view";
import { categoryDenied, DeniedPage } from "./category-denied";

// 카테고리 정보 관리 「표준 카테고리」 탭(기초정보관리). 데모 docs/demo/src/master-categories-parts.mjs. 정책서 PL-20 ~ 24.
// 화면 주소는 탭 BP 주소 /bp/{id}/categories 다 - proxy 가 그 BP 를 X-Bp-Code-Id 로 싣는다(플랫폼 계정은 없으면 api 400).
export default async function CategoriesPage() {
  const loaded = await Promise.all([getStandardCategories(), getCategoryLists()]).catch(categoryDenied);
  if ("notice" in loaded) return <DeniedPage notice={loaded.notice} />;
  const [tree, lists] = loaded;
  return <StandardCategoriesView tree={tree} listCount={lists.total} listNames={lists.items.map((l) => l.name)} />;
}
