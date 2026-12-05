import type React from 'react'

export type StyleLabVariant = 'rounded' | 'box' | 'open'

export const STYLE_LAB_VARIANT_ORDER: StyleLabVariant[] = ['rounded', 'box', 'open']

export interface StyleLabTheme {
  id: StyleLabVariant
  code: 'A' | 'B' | 'C'
  label: string
  summary: string

  // 背景
  bgPage: string
  bgSubtle: string
  bgNav: string

  // 卡片底
  cardBg: string
  cardBgAlt: string
  cardPadding: string
  focusRowBg: string
  focusListGap: string

  // 边框与分割线
  borderColor: string
  borderStrong: string
  cardBorder: string
  dividerColor: string
  focusRowDivider: string
  quoteBorderLeft: string
  navBorderTop: string
  navItemDivider: string

  // 主色
  primary: string
  primarySoft: string
  primaryInk: string

  // 文字色与层级
  textPrimary: string
  textSecondary: string
  textMuted: string
  heroTitleSize: string
  heroTitleWeight: string
  heroTitleTracking: string
  sectionTitleSize: string
  sectionTitleWeight: string
  quoteTextSize: string

  // 圆角
  radiusCard: string
  radiusButton: string
  radiusIcon: string
  radiusBadge: string
  radiusCheckbox: string
  radiusNavPill: string

  // 阴影
  shadowCard: string
  shadowSearch: string
  shadowNav: string

  // 搜索框形状
  searchRadius: string
  searchBg: string
  searchBorder: string
  searchBorderBottom: string
  searchHeight: string
  searchPaddingX: string
  searchActionBg: string
  searchActionColor: string
  searchActionBorder: string
  searchActionPadding: string

  // 入口形状
  entryRadius: string
  entryBg: string
  entryBorder: string
  entryBorderBottom: string
  entryGridBg: string
  entryGridPadding: string
  entryGridRadius: string
  entryGap: string
  entryPadding: string
  entryAlign: 'center' | 'flex-start'
  entryTextAlign: 'center' | 'left'
  entryIconBg: string
  entryIconBorder: string
  entryIconColor: string
  entryIconSize: string
  entryActiveBg: string

  // 标签与底部导航形态
  tagBg: string
  tagBorder: string
  tagColor: string
  tagPadding: string
  navActiveBg: string
  navActiveColor: string
  navActiveBorder: string
  navActiveIndicatorColor: string

  // 间距与节奏
  pagePaddingX: string
  sectionGap: string
  focusRowPadding: string
}

export const STYLE_LAB_THEMES: Record<StyleLabVariant, StyleLabTheme> = {
  rounded: {
    id: 'rounded',
    code: 'A',
    label: 'A 圆润',
    summary: '浅灰蓝卡片 · 大圆角 · 胶囊搜索框 · 蓝色主色',

    bgPage: '#F6F9FD',
    bgSubtle: '#EEF4FC',
    bgNav: '#FFFFFF',

    cardBg: '#ECF2FA',
    cardBgAlt: '#E6EEF9',
    cardPadding: '16px 18px',
    focusRowBg: 'rgba(255, 255, 255, 0.72)',
    focusListGap: '8px',

    borderColor: '#D9E5F7',
    borderStrong: '#B7CEF2',
    cardBorder: '1px solid #D9E5F7',
    dividerColor: '#DCE6F5',
    focusRowDivider: 'none',
    quoteBorderLeft: 'none',
    navBorderTop: '1px solid #E6EEF8',
    navItemDivider: 'none',

    primary: '#0B57D0',
    primarySoft: '#D3E3FD',
    primaryInk: '#FFFFFF',

    textPrimary: '#162033',
    textSecondary: '#46566E',
    textMuted: '#6E7F99',
    heroTitleSize: '26px',
    heroTitleWeight: '600',
    heroTitleTracking: '-0.02em',
    sectionTitleSize: '15px',
    sectionTitleWeight: '600',
    quoteTextSize: '14.5px',

    radiusCard: '24px',
    radiusButton: '9999px',
    radiusIcon: '14px',
    radiusBadge: '9999px',
    radiusCheckbox: '9999px',
    radiusNavPill: '9999px',

    shadowCard: '0 2px 10px rgba(15, 42, 92, 0.04)',
    shadowSearch: '0 4px 16px rgba(11, 87, 208, 0.07)',
    shadowNav: '0 -2px 12px rgba(15, 42, 92, 0.04)',

    searchRadius: '9999px',
    searchBg: '#FFFFFF',
    searchBorder: '1px solid #D4E2F7',
    searchBorderBottom: '1px solid #D4E2F7',
    searchHeight: '54px',
    searchPaddingX: '16px',
    searchActionBg: '#EBF2FE',
    searchActionColor: '#0B57D0',
    searchActionBorder: '1px solid transparent',
    searchActionPadding: '5px 12px',

    entryRadius: '20px',
    entryBg: '#ECF2FA',
    entryBorder: '1px solid #D9E5F7',
    entryBorderBottom: '1px solid #D9E5F7',
    entryGridBg: 'transparent',
    entryGridPadding: '0px',
    entryGridRadius: '20px',
    entryGap: '10px',
    entryPadding: '14px 10px',
    entryAlign: 'center',
    entryTextAlign: 'center',
    entryIconBg: '#D8E7FD',
    entryIconBorder: '1px solid transparent',
    entryIconColor: '#0B57D0',
    entryIconSize: '36px',
    entryActiveBg: '#E0ECFC',

    tagBg: '#D8E7FD',
    tagBorder: '1px solid transparent',
    tagColor: '#0B57D0',
    tagPadding: '3px 10px',
    navActiveBg: '#D3E3FD',
    navActiveColor: '#0B57D0',
    navActiveBorder: '1px solid transparent',
    navActiveIndicatorColor: 'transparent',

    pagePaddingX: '16px',
    sectionGap: '16px',
    focusRowPadding: '11px 12px',
  },

  box: {
    id: 'box',
    code: 'B',
    label: 'B 方框',
    summary: '全零圆角 · 细边框 · 强对齐网格秩序',

    bgPage: '#F4F5F7',
    bgSubtle: '#ECEEF2',
    bgNav: '#FFFFFF',

    cardBg: '#FFFFFF',
    cardBgAlt: '#FFFFFF',
    cardPadding: '14px',
    focusRowBg: '#FFFFFF',
    focusListGap: '0px',

    borderColor: '#C5CCD6',
    borderStrong: '#1D222B',
    cardBorder: '1px solid #1D222B',
    dividerColor: '#C5CCD6',
    focusRowDivider: '1px solid #E2E6EC',
    quoteBorderLeft: 'none',
    navBorderTop: '1px solid #1D222B',
    navItemDivider: '1px solid #E2E6EC',

    primary: '#1554D1',
    primarySoft: '#EBF1FD',
    primaryInk: '#FFFFFF',

    textPrimary: '#111418',
    textSecondary: '#3C4452',
    textMuted: '#687182',
    heroTitleSize: '24px',
    heroTitleWeight: '700',
    heroTitleTracking: '-0.01em',
    sectionTitleSize: '14px',
    sectionTitleWeight: '700',
    quoteTextSize: '14px',

    radiusCard: '0px',
    radiusButton: '0px',
    radiusIcon: '0px',
    radiusBadge: '0px',
    radiusCheckbox: '0px',
    radiusNavPill: '0px',

    shadowCard: 'none',
    shadowSearch: 'none',
    shadowNav: 'none',

    searchRadius: '0px',
    searchBg: '#FFFFFF',
    searchBorder: '1px solid #1D222B',
    searchBorderBottom: '1px solid #1D222B',
    searchHeight: '48px',
    searchPaddingX: '12px',
    searchActionBg: '#1554D1',
    searchActionColor: '#FFFFFF',
    searchActionBorder: '1px solid #1554D1',
    searchActionPadding: '5px 10px',

    entryRadius: '0px',
    entryBg: '#FFFFFF',
    entryBorder: 'none',
    entryBorderBottom: 'none',
    entryGridBg: '#1D222B',
    entryGridPadding: '1px',
    entryGridRadius: '0px',
    entryGap: '1px',
    entryPadding: '12px 10px',
    entryAlign: 'flex-start',
    entryTextAlign: 'left',
    entryIconBg: '#F4F6F9',
    entryIconBorder: '1px solid #C5CCD6',
    entryIconColor: '#111418',
    entryIconSize: '30px',
    entryActiveBg: '#EBF1FD',

    tagBg: '#F4F6F9',
    tagBorder: '1px solid #C5CCD6',
    tagColor: '#3C4452',
    tagPadding: '2px 8px',
    navActiveBg: '#EBF1FD',
    navActiveColor: '#1554D1',
    navActiveBorder: '1px solid #1554D1',
    navActiveIndicatorColor: 'transparent',

    pagePaddingX: '14px',
    sectionGap: '14px',
    focusRowPadding: '11px 0px',
  },

  open: {
    id: 'open',
    code: 'C',
    label: 'C 开放',
    summary: '无框留白 · 大标题与字号层级 · 细线分隔',

    bgPage: '#FFFFFF',
    bgSubtle: 'transparent',
    bgNav: '#FFFFFF',

    cardBg: 'transparent',
    cardBgAlt: 'transparent',
    cardPadding: '0px',
    focusRowBg: 'transparent',
    focusListGap: '0px',

    borderColor: '#EAECEF',
    borderStrong: '#D5DCE6',
    cardBorder: 'none',
    dividerColor: '#EAECEF',
    focusRowDivider: '1px solid #EFF1F4',
    quoteBorderLeft: '2px solid #D5DCE6',
    navBorderTop: '1px solid #EFF1F4',
    navItemDivider: 'none',

    primary: '#1A56DB',
    primarySoft: 'transparent',
    primaryInk: '#FFFFFF',

    textPrimary: '#111418',
    textSecondary: '#4B5563',
    textMuted: '#8A93A2',
    heroTitleSize: '30px',
    heroTitleWeight: '700',
    heroTitleTracking: '-0.03em',
    sectionTitleSize: '18px',
    sectionTitleWeight: '600',
    quoteTextSize: '16px',

    radiusCard: '0px',
    radiusButton: '6px',
    radiusIcon: '0px',
    radiusBadge: '9999px',
    radiusCheckbox: '4px',
    radiusNavPill: '0px',

    shadowCard: 'none',
    shadowSearch: 'none',
    shadowNav: 'none',

    searchRadius: '0px',
    searchBg: 'transparent',
    searchBorder: 'none',
    searchBorderBottom: '1px solid #D8DDE6',
    searchHeight: '42px',
    searchPaddingX: '0px',
    searchActionBg: 'transparent',
    searchActionColor: '#1A56DB',
    searchActionBorder: 'none',
    searchActionPadding: '4px 0px',

    entryRadius: '0px',
    entryBg: 'transparent',
    entryBorder: 'none',
    entryBorderBottom: '1px solid #EAECEF',
    entryGridBg: 'transparent',
    entryGridPadding: '0px',
    entryGridRadius: '0px',
    entryGap: '16px',
    entryPadding: '10px 0px 12px',
    entryAlign: 'flex-start',
    entryTextAlign: 'left',
    entryIconBg: 'transparent',
    entryIconBorder: 'none',
    entryIconColor: '#1A56DB',
    entryIconSize: '20px',
    entryActiveBg: 'transparent',

    tagBg: 'transparent',
    tagBorder: 'none',
    tagColor: '#8A93A2',
    tagPadding: '0px',
    navActiveBg: 'transparent',
    navActiveColor: '#111418',
    navActiveBorder: 'none',
    navActiveIndicatorColor: '#111418',

    pagePaddingX: '20px',
    sectionGap: '30px',
    focusRowPadding: '12px 0px',
  },
}

export function styleLabThemeToCssVars(theme: StyleLabTheme): React.CSSProperties {
  return {
    '--lab-bg-page': theme.bgPage,
    '--lab-bg-subtle': theme.bgSubtle,
    '--lab-bg-nav': theme.bgNav,

    '--lab-card-bg': theme.cardBg,
    '--lab-card-bg-alt': theme.cardBgAlt,
    '--lab-card-padding': theme.cardPadding,
    '--lab-focus-row-bg': theme.focusRowBg,
    '--lab-focus-list-gap': theme.focusListGap,

    '--lab-border-color': theme.borderColor,
    '--lab-border-strong': theme.borderStrong,
    '--lab-card-border': theme.cardBorder,
    '--lab-divider-color': theme.dividerColor,
    '--lab-focus-row-divider': theme.focusRowDivider,
    '--lab-quote-border-left': theme.quoteBorderLeft,
    '--lab-nav-border-top': theme.navBorderTop,
    '--lab-nav-item-divider': theme.navItemDivider,

    '--lab-primary': theme.primary,
    '--lab-primary-soft': theme.primarySoft,
    '--lab-primary-ink': theme.primaryInk,

    '--lab-text-primary': theme.textPrimary,
    '--lab-text-secondary': theme.textSecondary,
    '--lab-text-muted': theme.textMuted,
    '--lab-hero-title-size': theme.heroTitleSize,
    '--lab-hero-title-weight': theme.heroTitleWeight,
    '--lab-hero-title-tracking': theme.heroTitleTracking,
    '--lab-section-title-size': theme.sectionTitleSize,
    '--lab-section-title-weight': theme.sectionTitleWeight,
    '--lab-quote-text-size': theme.quoteTextSize,

    '--lab-radius-card': theme.radiusCard,
    '--lab-radius-button': theme.radiusButton,
    '--lab-radius-icon': theme.radiusIcon,
    '--lab-radius-badge': theme.radiusBadge,
    '--lab-radius-checkbox': theme.radiusCheckbox,
    '--lab-radius-nav-pill': theme.radiusNavPill,

    '--lab-shadow-card': theme.shadowCard,
    '--lab-shadow-search': theme.shadowSearch,
    '--lab-shadow-nav': theme.shadowNav,

    '--lab-search-radius': theme.searchRadius,
    '--lab-search-bg': theme.searchBg,
    '--lab-search-border': theme.searchBorder,
    '--lab-search-border-bottom': theme.searchBorderBottom,
    '--lab-search-height': theme.searchHeight,
    '--lab-search-padding-x': theme.searchPaddingX,
    '--lab-search-action-bg': theme.searchActionBg,
    '--lab-search-action-color': theme.searchActionColor,
    '--lab-search-action-border': theme.searchActionBorder,
    '--lab-search-action-padding': theme.searchActionPadding,

    '--lab-entry-radius': theme.entryRadius,
    '--lab-entry-bg': theme.entryBg,
    '--lab-entry-border': theme.entryBorder,
    '--lab-entry-border-bottom': theme.entryBorderBottom,
    '--lab-entry-grid-bg': theme.entryGridBg,
    '--lab-entry-grid-padding': theme.entryGridPadding,
    '--lab-entry-grid-radius': theme.entryGridRadius,
    '--lab-entry-gap': theme.entryGap,
    '--lab-entry-padding': theme.entryPadding,
    '--lab-entry-align': theme.entryAlign,
    '--lab-entry-text-align': theme.entryTextAlign,
    '--lab-entry-icon-bg': theme.entryIconBg,
    '--lab-entry-icon-border': theme.entryIconBorder,
    '--lab-entry-icon-color': theme.entryIconColor,
    '--lab-entry-icon-size': theme.entryIconSize,
    '--lab-entry-active-bg': theme.entryActiveBg,

    '--lab-tag-bg': theme.tagBg,
    '--lab-tag-border': theme.tagBorder,
    '--lab-tag-color': theme.tagColor,
    '--lab-tag-padding': theme.tagPadding,
    '--lab-nav-active-bg': theme.navActiveBg,
    '--lab-nav-active-color': theme.navActiveColor,
    '--lab-nav-active-border': theme.navActiveBorder,
    '--lab-nav-active-indicator': theme.navActiveIndicatorColor,

    '--lab-page-padding-x': theme.pagePaddingX,
    '--lab-section-gap': theme.sectionGap,
    '--lab-focus-row-padding': theme.focusRowPadding,
  } as React.CSSProperties
}
