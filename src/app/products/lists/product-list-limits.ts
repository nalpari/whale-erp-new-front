// 상품 리스트 화면 · 서버 액션이 같이 쓰는 값. 서버 전용 lib(product-lists.ts)를 팝업이 불러오지 않게 따로 둔다.

/** 한 번에 추가할 수 있는 상품 수 - api(AddProductListProductsDto)와 같다 */
export const BULK_MAX = 500;
