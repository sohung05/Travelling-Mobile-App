import { createSlice, createSelector, PayloadAction } from '@reduxjs/toolkit';
import { FilterOptions } from '../../components/FilterModal';

/**
 * Redux Toolkit Slice quản lý Bộ lọc & Từ khóa tìm kiếm (Client State)
 * Áp dụng nguyên tắc Bài 5 (Kết hợp TanStack Query và Redux Toolkit):
 * - Server State (danh sách điểm đến từ API/MongoDB) -> quản lý bởi TanStack Query (useDestinations)
 * - Client State (từ khóa tìm kiếm, khoảng giá, phạm vi, danh mục, đánh giá) -> quản lý bởi Redux Toolkit
 */

export const DEFAULT_EXPLORE_FILTERS: FilterOptions = {
  priceRange: { min: 0, max: 70000000 },
  locationScope: 'all',
  ratingRange: { min: 0, max: 5 },
  category: null,
};

export interface ExploreFilterState {
  searchQuery: string;
  filters: FilterOptions;
}

const initialState: ExploreFilterState = {
  searchQuery: '',
  filters: DEFAULT_EXPLORE_FILTERS,
};

const exploreFilterSlice = createSlice({
  name: 'exploreFilter',
  initialState,
  reducers: {
    setExploreSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
    },
    setExploreFilters: (state, action: PayloadAction<FilterOptions>) => {
      state.filters = action.payload;
    },
    resetExploreFilters: (state) => {
      state.searchQuery = '';
      state.filters = DEFAULT_EXPLORE_FILTERS;
    },
  },
  selectors: {
    selectExploreSearchQuery: (sliceState) => sliceState.searchQuery,
    selectExploreFilters: (sliceState) => sliceState.filters,
  },
});

export const {
  setExploreSearchQuery,
  setExploreFilters,
  resetExploreFilters,
} = exploreFilterSlice.actions;

export const {
  selectExploreSearchQuery,
  selectExploreFilters,
} = exploreFilterSlice.selectors;

// Memoized selectors kiểm tra bộ lọc đang kích hoạt
export const selectHasActiveExploreFilters = createSelector(
  [selectExploreSearchQuery, selectExploreFilters],
  (searchQuery, filters): boolean => {
    const locationScope = filters.locationScope || 'all';
    return Boolean(
      searchQuery.trim() ||
        filters.category ||
        locationScope !== 'all' ||
        filters.ratingRange.min > 0 ||
        filters.ratingRange.max < 5 ||
        filters.priceRange.min > 0 ||
        filters.priceRange.max < 70000000
    );
  }
);

export const selectActiveExploreFilterCount = createSelector(
  [selectExploreFilters],
  (filters): number => {
    let count = 0;
    if (filters.category) count += 1;
    if ((filters.locationScope || 'all') !== 'all') count += 1;
    if (filters.priceRange.min > 0 || filters.priceRange.max < 70000000) count += 1;
    if (filters.ratingRange.min > 0 || filters.ratingRange.max < 5) count += 1;
    return count;
  }
);

export default exploreFilterSlice.reducer;
