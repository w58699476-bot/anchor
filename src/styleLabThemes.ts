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
  focusCardPadding: string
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
  checkboxBorder: string

  // 主色与降饱和品牌色
  primary: string
  primarySoft: string
  primaryInk: string
  brandColor: string

  // 文字色与层级
  textPrimary: string
  textSecondary: string
  textMuted: string
  heroTitleSize: string
  heroTitleWeight: string
  heroTitleTracking: string
  sectionTitleSize: string
  sectionTitleWeight: string
  entryTitleSize: string
  entryTitleWeight: string
  focusTitleSize: string
  focusTitleWeight: string
  metaTextSize: string
  tagTextSize: string
  placeholderSize: string
  quoteTextSize: string

  // 图标规格
  entryIconGlyphSize: number
  searchIconGlyphSize: number
  navIconGlyphSize: number
  iconStrokeWidth: number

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
  searchIconBoxSize: string
  searchIconBg: string
  searchIconBorder: string
  searchIconColor: string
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
  entryGridBorder: string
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

  // 标签、故事按钮与底部导航形态
  tagBg: string
  tagBorder: string
  tagColor: string
  tagPadding: string
  storyToggleColor: string
  navActiveBg: string
  navActiveColor: string
  navActiveBorder: string
  navActiveIndicatorColor: string

  // 间距与节奏
  pagePaddingX: string
  sectionGap: string
  focusRowPadding: string
  scrollPaddingBottom: string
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
    focusCardPadding: '16px 18px',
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
    checkboxBorder: '#B7CEF2',

    primary: '#0B57D0',
    primarySoft: '#D3E3FD',
    primaryInk: '#FFFFFF',
    brandColor: '#0B57D0',

    textPrimary: '#162033',
    textSecondary: '#46566E',
    textMuted: '#6E7F99',
    heroTitleSize: '26px',
    heroTitleWeight: '600',
    heroTitleTracking: '-0.02em',
    sectionTitleSize: '15px',
    sectionTitleWeight: '600',
    entryTitleSize: '13.5px',
    entryTitleWeight: '600',
    focusTitleSize: '14px',
    focusTitleWeight: '500',
    metaTextSize: '12px',
    tagTextSize: '11px',
    placeholderSize: '14px',
    quoteTextSize: '14.5px',

    entryIconGlyphSize: 17,
    searchIconGlyphSize: 16,
    navIconGlyphSize: 17,
    iconStrokeWidth: 1.85,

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
    searchIconBoxSize: '28px',
    searchIconBg: '#D3E3FD',
    searchIconBorder: 'none',
    searchIconColor: '#0B57D0',
    searchActionBg: '#EBF2FE',
    searchActionColor: '#0B57D0',
    searchActionBorder: '1px solid transparent',
    searchActionPadding: '5px 12px',

    entryRadius: '20px',
    entryBg: '#ECF2FA',
    entryBorder: '1px solid #D9E5F7',
    entryBorderBottom: '1px solid #D9E5F7',
    entryGridBg: 'transparent',
    entryGridBorder: 'none',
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
    storyToggleColor: '#0B57D0',
    navActiveBg: '#D3E3FD',
    navActiveColor: '#0B57D0',
    navActiveBorder: '1px solid transparent',
    navActiveIndicatorColor: 'transparent',

    pagePaddingX: '16px',
    sectionGap: '16px',
    focusRowPadding: '11px 12px',
    scrollPaddingBottom: '22px',
  },

  box: {
    id: 'box',
    code: 'B',
    label: 'B 方框',
    summary: '暖米纸张底 · 零圆角网格 · 克制墨蓝与细线分隔',

    bgPage: '#F3F1EC',
    bgSubtle: '#F0ECE4',
    bgNav: '#FCFBF8',

    cardBg: '#FCFBF8',
    cardBgAlt: '#FCFBF8',
    cardPadding: '18px',
    focusCardPadding: '0px 16px',
    focusRowBg: '#FCFBF8',
    focusListGap: '0px',

    borderColor: '#D8D2C7',
    borderStrong: '#262A31',
    cardBorder: '1px solid #262A31',
    dividerColor: '#D8D2C7',
    focusRowDivider: '1px solid #D8D2C7',
    quoteBorderLeft: 'none',
    navBorderTop: '1px solid #262A31',
    navItemDivider: '1px solid #D8D2C7',
    checkboxBorder: '#A8A296',

    primary: '#234E7A',
    primarySoft: 'rgba(35, 78, 122, 0.08)',
    primaryInk: '#FCFBF8',
    brandColor: '#6F737A',

    textPrimary: '#191C20',
    textSecondary: '#6F737A',
    textMuted: '#6F737A',
    heroTitleSize: '30px',
    heroTitleWeight: '650',
    heroTitleTracking: '-0.025em',
    sectionTitleSize: '20px',
    sectionTitleWeight: '650',
    entryTitleSize: '17px',
    entryTitleWeight: '600',
    focusTitleSize: '16px',
    focusTitleWeight: '560',
    metaTextSize: '13px',
    tagTextSize: '13px',
    placeholderSize: '15px',
    quoteTextSize: '15.5px',

    entryIconGlyphSize: 22,
    searchIconGlyphSize: 22,
    navIconGlyphSize: 22,
    iconStrokeWidth: 1.7,

    radiusCard: '0px',
    radiusButton: '0px',
    radiusIcon: '0px',
    radiusBadge: '0px',
    radiusCheckbox: '0px',
    radiusNavPill: '0px',

    shadowCard: '0 1px 0 rgba(25, 28, 32, 0.04)',
    shadowSearch: '0 1px 0 rgba(25, 28, 32, 0.04)',
    shadowNav: 'none',

    searchRadius: '0px',
    searchBg: '#FCFBF8',
    searchBorder: '1px solid #262A31',
    searchBorderBottom: '1px solid #262A31',
    searchHeight: '52px',
    searchPaddingX: '12px',
    searchIconBoxSize: '34px',
    searchIconBg: '#F0ECE4',
    searchIconBorder: '1px solid #D8D2C7',
    searchIconColor: '#2B3138',
    searchActionBg: '#234E7A',
    searchActionColor: '#FCFBF8',
    searchActionBorder: '1px solid #234E7A',
    searchActionPadding: '6px 12px',

    entryRadius: '0px',
    entryBg: '#FCFBF8',
    entryBorder: 'none',
    entryBorderBottom: 'none',
    entryGridBg: '#D8D2C7',
    entryGridBorder: '1px solid #262A31',
    entryGridPadding: '0px',
    entryGridRadius: '0px',
    entryGap: '1px',
    entryPadding: '14px 12px',
    entryAlign: 'flex-start',
    entryTextAlign: 'left',
    entryIconBg: '#F0ECE4',
    entryIconBorder: '1px solid #D8D2C7',
    entryIconColor: '#2B3138',
    entryIconSize: '40px',
    entryActiveBg: '#F0ECE4',

    tagBg: 'transparent',
    tagBorder: '1px solid #CFC8BA',
    tagColor: '#6F737A',
    tagPadding: '2px 8px',
    storyToggleColor: '#6F737A',
    navActiveBg: 'rgba(35, 78, 122, 0.08)',
    navActiveColor: '#234E7A',
    navActiveBorder: '1px solid #234E7A',
    navActiveIndicatorColor: 'transparent',

    pagePaddingX: '20px',
    sectionGap: '24px',
    focusRowPadding: '16px 0px',
    scrollPaddingBottom: 'calc(64px + 28px + env(safe-area-inset-bottom, 0px))',
  },

  open: {
    id: 'open',
    code: 'C',
    label: 'C 开放',
    summary: '柔白纸底 · 无框留白 · 字阶秩序与细线分区',

    bgPage: '#FAF8F3',
    bgSubtle: 'transparent',
    bgNav: '#FAF8F3',

    cardBg: 'transparent',
    cardBgAlt: 'transparent',
    cardPadding: '0px',
    focusCardPadding: '0px',
    focusRowBg: 'transparent',
    focusListGap: '0px',

    borderColor: '#E4DED2',
    borderStrong: '#CFC8BA',
    cardBorder: 'none',
    dividerColor: '#E4DED2',
    focusRowDivider: '1px solid #E4DED2',
    quoteBorderLeft: '2px solid #CFC8BA',
    navBorderTop: '1px solid #E4DED2',
    navItemDivider: 'none',
    checkboxBorder: '#BFB8AC',

    primary: '#2C5A86',
    primarySoft: 'transparent',
    primaryInk: '#FAF8F3',
    brandColor: '#7B7F86',

    textPrimary: '#17191D',
    textSecondary: '#7B7F86',
    textMuted: '#7B7F86',
    heroTitleSize: '30px',
    heroTitleWeight: '650',
    heroTitleTracking: '-0.025em',
    sectionTitleSize: '20px',
    sectionTitleWeight: '650',
    entryTitleSize: '17px',
    entryTitleWeight: '600',
    focusTitleSize: '16px',
    focusTitleWeight: '560',
    metaTextSize: '13px',
    tagTextSize: '13px',
    placeholderSize: '15px',
    quoteTextSize: '16px',

    entryIconGlyphSize: 22,
    searchIconGlyphSize: 22,
    navIconGlyphSize: 22,
    iconStrokeWidth: 1.7,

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
    searchBorderBottom: '1px solid #CFC8BA',
    searchHeight: '48px',
    searchPaddingX: '0px',
    searchIconBoxSize: '24px',
    searchIconBg: 'transparent',
    searchIconBorder: 'none',
    searchIconColor: '#2C5A86',
    searchActionBg: 'transparent',
    searchActionColor: '#2C5A86',
    searchActionBorder: 'none',
    searchActionPadding: '4px 0px',

    entryRadius: '0px',
    entryBg: 'transparent',
    entryBorder: 'none',
    entryBorderBottom: '1px solid #E4DED2',
    entryGridBg: 'transparent',
    entryGridBorder: 'none',
    entryGridPadding: '0px',
    entryGridRadius: '0px',
    entryGap: '16px',
    entryPadding: '12px 0px 14px',
    entryAlign: 'flex-start',
    entryTextAlign: 'left',
    entryIconBg: 'transparent',
    entryIconBorder: 'none',
    entryIconColor: '#2B3138',
    entryIconSize: '24px',
    entryActiveBg: 'transparent',

    tagBg: 'transparent',
    tagBorder: 'none',
    tagColor: '#7B7F86',
    tagPadding: '0px',
    storyToggleColor: '#7B7F86',
    navActiveBg: 'transparent',
    navActiveColor: '#17191D',
    navActiveBorder: 'none',
    navActiveIndicatorColor: '#17191D',

    pagePaddingX: '20px',
    sectionGap: '28px',
    focusRowPadding: '16px 0px',
    scrollPaddingBottom: 'calc(64px + 28px + env(safe-area-inset-bottom, 0px))',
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
    '--lab-focus-card-padding': theme.focusCardPadding,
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
    '--lab-checkbox-border': theme.checkboxBorder,

    '--lab-primary': theme.primary,
    '--lab-primary-soft': theme.primarySoft,
    '--lab-primary-ink': theme.primaryInk,
    '--lab-brand-color': theme.brandColor,

    '--lab-text-primary': theme.textPrimary,
    '--lab-text-secondary': theme.textSecondary,
    '--lab-text-muted': theme.textMuted,
    '--lab-hero-title-size': theme.heroTitleSize,
    '--lab-hero-title-weight': theme.heroTitleWeight,
    '--lab-hero-title-tracking': theme.heroTitleTracking,
    '--lab-section-title-size': theme.sectionTitleSize,
    '--lab-section-title-weight': theme.sectionTitleWeight,
    '--lab-entry-title-size': theme.entryTitleSize,
    '--lab-entry-title-weight': theme.entryTitleWeight,
    '--lab-focus-title-size': theme.focusTitleSize,
    '--lab-focus-title-weight': theme.focusTitleWeight,
    '--lab-meta-text-size': theme.metaTextSize,
    '--lab-tag-text-size': theme.tagTextSize,
    '--lab-placeholder-size': theme.placeholderSize,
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
    '--lab-search-icon-box-size': theme.searchIconBoxSize,
    '--lab-search-icon-bg': theme.searchIconBg,
    '--lab-search-icon-border': theme.searchIconBorder,
    '--lab-search-icon-color': theme.searchIconColor,
    '--lab-search-action-bg': theme.searchActionBg,
    '--lab-search-action-color': theme.searchActionColor,
    '--lab-search-action-border': theme.searchActionBorder,
    '--lab-search-action-padding': theme.searchActionPadding,

    '--lab-entry-radius': theme.entryRadius,
    '--lab-entry-bg': theme.entryBg,
    '--lab-entry-border': theme.entryBorder,
    '--lab-entry-border-bottom': theme.entryBorderBottom,
    '--lab-entry-grid-bg': theme.entryGridBg,
    '--lab-entry-grid-border': theme.entryGridBorder,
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
    '--lab-story-toggle-color': theme.storyToggleColor,
    '--lab-nav-active-bg': theme.navActiveBg,
    '--lab-nav-active-color': theme.navActiveColor,
    '--lab-nav-active-border': theme.navActiveBorder,
    '--lab-nav-active-indicator': theme.navActiveIndicatorColor,

    '--lab-page-padding-x': theme.pagePaddingX,
    '--lab-section-gap': theme.sectionGap,
    '--lab-focus-row-padding': theme.focusRowPadding,
    '--lab-scroll-padding-bottom': theme.scrollPaddingBottom,
  } as React.CSSProperties
}
