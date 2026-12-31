// js/config/themes.js
// 10 identidades visuais completas. Fonte única de verdade.
// Tokens aplicados no documentElement pelo theme-engine. Defaults em css/tokens.css.

export const THEMES = [
  // 01 — EMERALD SIGNATURE (light)
  {
    id: 'emerald-signature', name: 'Emerald Signature', mode: 'light',
    description: 'A identidade oficial: esmeralda profundo, sálvia e champagne.',
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
    tokens: {
      'tenant-primary': '#286354', 'tenant-primary-2': '#2F6D5C', 'tenant-primary-deep': '#173F38',
      'tenant-secondary': '#A9BDAF', 'tenant-accent': '#C9AE8B',
      'tenant-background': '#F5F6F1', 'tenant-surface': '#FFFFFF', 'tenant-text': '#303A35', 'tenant-border': '#E6DFD5',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(47,109,92,.40) 0%, rgba(47,109,92,0) 60%), linear-gradient(160deg, #0F231E 0%, #173F38 55%, #0B1F17 100%)',
      'sidebar-text': '#F5F6F1', 'sidebar-text-muted': 'rgba(245,246,241,.65)', 'sidebar-icon': 'rgba(245,246,241,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #286354 0%, #173F38 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.65)', 'header-text': '#303A35', 'header-border': '#E6DFD5',
      'surface-secondary': '#F8F5F0', 'surface-elevated': '#FFFFFF', 'surface-hover': '#F0F1EC',
      'text-secondary': '#5E6F67', 'text-muted': '#858A84',
      'btn-primary-bg': 'radial-gradient(120% 130% at 20% 0%, rgba(201,174,139,.30) 0%, rgba(201,174,139,0) 45%), linear-gradient(180deg, #2F6D5C 0%, #1E4A40 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'radial-gradient(120% 130% at 20% 0%, rgba(201,174,139,.38) 0%, rgba(201,174,139,0) 45%), linear-gradient(180deg, #357E6B 0%, #286354 100%)',
      'btn-secondary-text': '#173F38', 'btn-border': '#E6DFD5',
      'input-bg': '#FFFFFF', 'input-placeholder': '#A8A096', 'input-focus': '#286354',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(47,109,92,.38) 0%, rgba(47,109,92,0) 60%), linear-gradient(160deg, #0F231E 0%, #173F38 55%, #0B1F17 100%)',
      'op-surface': 'rgba(255,255,255,.04)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.65)',
      'op-accent': '#E8D4A6', 'op-border': 'rgba(255,255,255,.08)',
      'table-header-bg': '#FAF8F5', 'table-row-alt': '#FAF8F5', 'table-row-hover': '#F0F1EC',
      'chart-1': '#286354', 'chart-2': '#A9BDAF', 'chart-3': '#C9AE8B', 'chart-4': '#D6AAA2', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(23,63,56,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(40,99,84,.28)',
      'shadow-sm': '0 2px 8px rgba(23,63,56,.06)', 'shadow-md': '0 10px 28px rgba(23,63,56,.08)', 'shadow-lg': '0 20px 48px rgba(23,63,56,.14)',
    },
  },
  // 02 — BLUSH ATELIER (light)
  {
    id: 'blush-atelier', name: 'Blush Atelier', mode: 'light',
    description: 'Rosé sofisticado, nude e champagne para salões contemporâneos.',
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
    tokens: {
      'tenant-primary': '#945A60', 'tenant-primary-2': '#A46A70', 'tenant-primary-deep': '#74484C',
      'tenant-secondary': '#D9B5AC', 'tenant-accent': '#C7A17D',
      'tenant-background': '#FBF6F4', 'tenant-surface': '#FFFFFF', 'tenant-text': '#403536', 'tenant-border': '#EAD8D2',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(166,107,112,.40) 0%, rgba(166,107,112,0) 60%), linear-gradient(160deg, #3A2225 0%, #74484C 55%, #2A181B 100%)',
      'sidebar-text': '#FBF6F4', 'sidebar-text-muted': 'rgba(251,246,244,.65)', 'sidebar-icon': 'rgba(251,246,244,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #945A60 0%, #74484C 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.68)', 'header-text': '#403536', 'header-border': '#EAD8D2',
      'surface-secondary': '#F9F1ED', 'surface-elevated': '#FFFFFF', 'surface-hover': '#F4E8E3',
      'text-secondary': '#6B5658', 'text-muted': '#9A8587',
      'btn-primary-bg': 'linear-gradient(180deg, #A46A70 0%, #7E4A50 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #B07A80 0%, #945A60 100%)',
      'btn-secondary-text': '#74484C', 'btn-border': '#EAD8D2',
      'input-bg': '#FFFFFF', 'input-placeholder': '#B8A5A0', 'input-focus': '#945A60',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(166,107,112,.32) 0%, rgba(166,107,112,0) 60%), linear-gradient(160deg, #3A2225 0%, #74484C 55%, #2A181B 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#E4C9A8', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#F9F1ED', 'table-row-alt': '#F9F1ED', 'table-row-hover': '#F4E8E3',
      'chart-1': '#945A60', 'chart-2': '#D9B5AC', 'chart-3': '#C7A17D', 'chart-4': '#74484C', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(64,53,54,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(148,90,96,.30)',
      'shadow-sm': '0 2px 8px rgba(64,53,54,.06)', 'shadow-md': '0 10px 28px rgba(64,53,54,.08)', 'shadow-lg': '0 20px 48px rgba(64,53,54,.14)',
    },
  },
  // 03 — BOTANICAL SAGE (light)
  {
    id: 'botanical-sage', name: 'Botanical Sage', mode: 'light',
    description: 'Verde botânico, sálvia e tons naturais para espaços orgânicos.',
    typography: { sans: 'manrope', display: 'fraunces' },
    tokens: {
      'tenant-primary': '#637B65', 'tenant-primary-2': '#738C75', 'tenant-primary-deep': '#34483A',
      'tenant-secondary': '#A8B9A0', 'tenant-accent': '#B8A77D',
      'tenant-background': '#F5F6F0', 'tenant-surface': '#FFFFFF', 'tenant-text': '#303A31', 'tenant-border': '#DDD9C9',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(99,123,101,.40) 0%, rgba(99,123,101,0) 60%), linear-gradient(160deg, #1A2820 0%, #34483A 55%, #122016 100%)',
      'sidebar-text': '#F5F6F0', 'sidebar-text-muted': 'rgba(245,246,240,.65)', 'sidebar-icon': 'rgba(245,246,240,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #637B65 0%, #34483A 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.68)', 'header-text': '#303A31', 'header-border': '#DDD9C9',
      'surface-secondary': '#EEF1E9', 'surface-elevated': '#FFFFFF', 'surface-hover': '#E6EADF',
      'text-secondary': '#55615A', 'text-muted': '#88928A',
      'btn-primary-bg': 'linear-gradient(180deg, #738C75 0%, #50664F 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #819B83 0%, #637B65 100%)',
      'btn-secondary-text': '#34483A', 'btn-border': '#DDD9C9',
      'input-bg': '#FFFFFF', 'input-placeholder': '#A8B0A2', 'input-focus': '#637B65',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(99,123,101,.32) 0%, rgba(99,123,101,0) 60%), linear-gradient(160deg, #1A2820 0%, #34483A 55%, #122016 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#C9BC94', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#EEF1E9', 'table-row-alt': '#EEF1E9', 'table-row-hover': '#E6EADF',
      'chart-1': '#637B65', 'chart-2': '#A8B9A0', 'chart-3': '#B8A77D', 'chart-4': '#34483A', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(48,58,49,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(99,123,101,.30)',
      'shadow-sm': '0 2px 8px rgba(48,58,49,.06)', 'shadow-md': '0 10px 28px rgba(48,58,49,.08)', 'shadow-lg': '0 20px 48px rgba(48,58,49,.14)',
    },
  },
  // 04 — NOIR CHAMPAGNE (dark)
  {
    id: 'noir-champagne', name: 'Noir Champagne', mode: 'dark',
    description: 'Luxo escuro: preto esverdeado e detalhes em dourado champagne.',
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
    tokens: {
      'tenant-primary': '#C7A66B', 'tenant-primary-2': '#D4B47A', 'tenant-primary-deep': '#A88A56',
      'tenant-secondary': '#8A7A5C', 'tenant-accent': '#E0C99A',
      'tenant-background': '#151816', 'tenant-surface': '#202522', 'tenant-text': '#F5F0E5', 'tenant-border': '#353B37',
      'sidebar-bg': 'linear-gradient(160deg, #080C0A 0%, #0D1310 55%, #060908 100%)',
      'sidebar-text': '#F5F0E5', 'sidebar-text-muted': 'rgba(245,240,229,.55)', 'sidebar-icon': 'rgba(245,240,229,.65)',
      'sidebar-border': 'rgba(255,255,255,.06)', 'sidebar-item-hover': 'rgba(255,255,255,.06)',
      'sidebar-item-active': 'linear-gradient(180deg, #C7A66B 0%, #A88A56 100%)',
      'sidebar-item-active-text': '#151816', 'sidebar-item-active-icon': '#151816',
      'header-bg': 'rgba(13,19,16,.82)', 'header-text': '#F5F0E5', 'header-border': '#2A302C',
      'surface-secondary': '#292F2B', 'surface-elevated': '#2E3632', 'surface-hover': '#2F3733',
      'text-secondary': '#C9C4B6', 'text-muted': '#8E8A80',
      'btn-primary-bg': 'linear-gradient(180deg, #D4B47A 0%, #A88A56 100%)',
      'btn-primary-text': '#151816', 'btn-primary-hover': 'linear-gradient(180deg, #DEC088 0%, #B89A64 100%)',
      'btn-secondary-text': '#E0C99A', 'btn-border': '#3A403C',
      'input-bg': '#202522', 'input-placeholder': '#6E6A60', 'input-focus': '#C7A66B',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(199,166,107,.14) 0%, rgba(199,166,107,0) 60%), linear-gradient(160deg, #080C0A 0%, #151816 55%, #0A0E0C 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#F5F0E5', 'op-text-muted': 'rgba(245,240,229,.60)',
      'op-accent': '#E0C99A', 'op-border': 'rgba(255,255,255,.08)',
      'table-header-bg': '#1A1F1D', 'table-row-alt': '#1C2120', 'table-row-hover': '#252B28',
      'chart-1': '#C7A66B', 'chart-2': '#8A7A5C', 'chart-3': '#E0C99A', 'chart-4': '#6E634C', 'chart-5': '#7A8B7E', 'chart-6': '#B7791F',
      'overlay': 'rgba(0,0,0,.60)', 'modal-bg': 'rgba(32,37,34,.92)', 'focus-ring': 'rgba(199,166,107,.35)',
      'shadow-sm': '0 2px 8px rgba(0,0,0,.30)', 'shadow-md': '0 10px 28px rgba(0,0,0,.40)', 'shadow-lg': '0 20px 48px rgba(0,0,0,.50)',
    },
  },
  // 05 — SILVER MAISON (light)
  {
    id: 'silver-maison', name: 'Silver Maison', mode: 'light',
    description: 'Prata, grafite e azul acinzentado. Minimalismo tecnológico.',
    typography: { sans: 'manrope', display: 'instrument-serif' },
    tokens: {
      'tenant-primary': '#596979', 'tenant-primary-2': '#6A7C8D', 'tenant-primary-deep': '#303B45',
      'tenant-secondary': '#91A3AF', 'tenant-accent': '#B6BEC6',
      'tenant-background': '#F3F5F6', 'tenant-surface': '#FFFFFF', 'tenant-text': '#29333B', 'tenant-border': '#D5DCE2',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(89,105,121,.40) 0%, rgba(89,105,121,0) 60%), linear-gradient(160deg, #161D24 0%, #303B45 55%, #10161C 100%)',
      'sidebar-text': '#F3F5F6', 'sidebar-text-muted': 'rgba(243,245,246,.65)', 'sidebar-icon': 'rgba(243,245,246,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #596979 0%, #303B45 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.70)', 'header-text': '#29333B', 'header-border': '#D5DCE2',
      'surface-secondary': '#E9EDF0', 'surface-elevated': '#FFFFFF', 'surface-hover': '#E3E8EC',
      'text-secondary': '#4E5B66', 'text-muted': '#8492A0',
      'btn-primary-bg': 'linear-gradient(180deg, #6A7C8D 0%, #45525E 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #7A8E9F 0%, #596979 100%)',
      'btn-secondary-text': '#303B45', 'btn-border': '#D5DCE2',
      'input-bg': '#FFFFFF', 'input-placeholder': '#9AA6B1', 'input-focus': '#596979',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(89,105,121,.32) 0%, rgba(89,105,121,0) 60%), linear-gradient(160deg, #161D24 0%, #303B45 55%, #10161C 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#C5CBD0', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#E9EDF0', 'table-row-alt': '#E9EDF0', 'table-row-hover': '#E3E8EC',
      'chart-1': '#596979', 'chart-2': '#91A3AF', 'chart-3': '#B6BEC6', 'chart-4': '#303B45', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(41,51,59,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(89,105,121,.30)',
      'shadow-sm': '0 2px 8px rgba(41,51,59,.06)', 'shadow-md': '0 10px 28px rgba(41,51,59,.08)', 'shadow-lg': '0 20px 48px rgba(41,51,59,.14)',
    },
  },
  // 06 — COCOA COPPER (light)
  {
    id: 'cocoa-copper', name: 'Cocoa Copper', mode: 'light',
    description: 'Chocolate, cobre e areia. Aconchego e personalidade.',
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
    tokens: {
      'tenant-primary': '#765244', 'tenant-primary-2': '#8A6250', 'tenant-primary-deep': '#4B352E',
      'tenant-secondary': '#D8B69B', 'tenant-accent': '#BD805E',
      'tenant-background': '#F7F2ED', 'tenant-surface': '#FFFFFF', 'tenant-text': '#3E302B', 'tenant-border': '#E0D2C5',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(118,82,68,.40) 0%, rgba(118,82,68,0) 60%), linear-gradient(160deg, #241814 0%, #4B352E 55%, #1A100D 100%)',
      'sidebar-text': '#F7F2ED', 'sidebar-text-muted': 'rgba(247,242,237,.65)', 'sidebar-icon': 'rgba(247,242,237,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #765244 0%, #4B352E 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.68)', 'header-text': '#3E302B', 'header-border': '#E0D2C5',
      'surface-secondary': '#EFE5DC', 'surface-elevated': '#FFFFFF', 'surface-hover': '#E9DDD3',
      'text-secondary': '#5E4C44', 'text-muted': '#8F7B72',
      'btn-primary-bg': 'linear-gradient(180deg, #8A6250 0%, #5E3F33 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #99705C 0%, #765244 100%)',
      'btn-secondary-text': '#4B352E', 'btn-border': '#E0D2C5',
      'input-bg': '#FFFFFF', 'input-placeholder': '#B0A196', 'input-focus': '#765244',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(118,82,68,.32) 0%, rgba(118,82,68,0) 60%), linear-gradient(160deg, #241814 0%, #4B352E 55%, #1A100D 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#D8B69B', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#EFE5DC', 'table-row-alt': '#EFE5DC', 'table-row-hover': '#E9DDD3',
      'chart-1': '#765244', 'chart-2': '#D8B69B', 'chart-3': '#BD805E', 'chart-4': '#4B352E', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(62,48,43,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(118,82,68,.30)',
      'shadow-sm': '0 2px 8px rgba(62,48,43,.06)', 'shadow-md': '0 10px 28px rgba(62,48,43,.08)', 'shadow-lg': '0 20px 48px rgba(62,48,43,.14)',
    },
  },
  // 07 — LAVENDER AURA (light)
  {
    id: 'lavender-aura', name: 'Lavender Aura', mode: 'light',
    description: 'Lavanda, lilás e ameixa. Delicadeza contemporânea.',
    typography: { sans: 'manrope', display: 'instrument-serif' },
    tokens: {
      'tenant-primary': '#796A91', 'tenant-primary-2': '#897BA2', 'tenant-primary-deep': '#473B54',
      'tenant-secondary': '#B7A6CA', 'tenant-accent': '#C7B5D8',
      'tenant-background': '#F6F3F9', 'tenant-surface': '#FFFFFF', 'tenant-text': '#342F3C', 'tenant-border': '#E0D7EB',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(121,106,145,.40) 0%, rgba(121,106,145,0) 60%), linear-gradient(160deg, #1D1824 0%, #473B54 55%, #150F1C 100%)',
      'sidebar-text': '#F6F3F9', 'sidebar-text-muted': 'rgba(246,243,249,.65)', 'sidebar-icon': 'rgba(246,243,249,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #796A91 0%, #473B54 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.70)', 'header-text': '#342F3C', 'header-border': '#E0D7EB',
      'surface-secondary': '#EFEAF4', 'surface-elevated': '#FFFFFF', 'surface-hover': '#E8E1F0',
      'text-secondary': '#554B63', 'text-muted': '#8A7F98',
      'btn-primary-bg': 'linear-gradient(180deg, #897BA2 0%, #5E5070 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #978AB0 0%, #796A91 100%)',
      'btn-secondary-text': '#473B54', 'btn-border': '#E0D7EB',
      'input-bg': '#FFFFFF', 'input-placeholder': '#B0A4BE', 'input-focus': '#796A91',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(121,106,145,.32) 0%, rgba(121,106,145,0) 60%), linear-gradient(160deg, #1D1824 0%, #473B54 55%, #150F1C 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#D8CBE4', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#EFEAF4', 'table-row-alt': '#EFEAF4', 'table-row-hover': '#E8E1F0',
      'chart-1': '#796A91', 'chart-2': '#B7A6CA', 'chart-3': '#C7B5D8', 'chart-4': '#473B54', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(52,47,60,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(121,106,145,.30)',
      'shadow-sm': '0 2px 8px rgba(52,47,60,.06)', 'shadow-md': '0 10px 28px rgba(52,47,60,.08)', 'shadow-lg': '0 20px 48px rgba(52,47,60,.14)',
    },
  },
  // 08 — PEARL ROSE GOLD (light)
  {
    id: 'pearl-rose-gold', name: 'Pearl Rose Gold', mode: 'light',
    description: 'Pérola, rosé gold e taupe. Luxo delicado.',
    typography: { sans: 'plus-jakarta-sans', display: 'fraunces' },
    tokens: {
      'tenant-primary': '#8A6960', 'tenant-primary-2': '#9C7A70', 'tenant-primary-deep': '#53413D',
      'tenant-secondary': '#D7B8AA', 'tenant-accent': '#C58F7D',
      'tenant-background': '#FAF7F3', 'tenant-surface': '#FFFFFF', 'tenant-text': '#403431', 'tenant-border': '#E5D7CE',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(153,119,111,.40) 0%, rgba(153,119,111,0) 60%), linear-gradient(160deg, #2A201E 0%, #53413D 55%, #1E1513 100%)',
      'sidebar-text': '#FAF7F3', 'sidebar-text-muted': 'rgba(250,247,243,.65)', 'sidebar-icon': 'rgba(250,247,243,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #8A6960 0%, #53413D 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.70)', 'header-text': '#403431', 'header-border': '#E5D7CE',
      'surface-secondary': '#F0E8E1', 'surface-elevated': '#FFFFFF', 'surface-hover': '#EAE0D8',
      'text-secondary': '#63514C', 'text-muted': '#9A8680',
      'btn-primary-bg': 'linear-gradient(180deg, #9C7A70 0%, #6F544C 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #AA8880 0%, #8A6960 100%)',
      'btn-secondary-text': '#53413D', 'btn-border': '#E5D7CE',
      'input-bg': '#FFFFFF', 'input-placeholder': '#BBA9A1', 'input-focus': '#8A6960',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(153,119,111,.32) 0%, rgba(153,119,111,0) 60%), linear-gradient(160deg, #2A201E 0%, #53413D 55%, #1E1513 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#E2C7BC', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#F0E8E1', 'table-row-alt': '#F0E8E1', 'table-row-hover': '#EAE0D8',
      'chart-1': '#8A6960', 'chart-2': '#D7B8AA', 'chart-3': '#C58F7D', 'chart-4': '#53413D', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(64,52,49,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(138,105,96,.30)',
      'shadow-sm': '0 2px 8px rgba(64,52,49,.06)', 'shadow-md': '0 10px 28px rgba(64,52,49,.08)', 'shadow-lg': '0 20px 48px rgba(64,52,49,.14)',
    },
  },
  // 09 — OCEAN TEAL (light)
  {
    id: 'ocean-teal', name: 'Ocean Teal', mode: 'light',
    description: 'Petróleo, azul-esverdeado e areia. Frescor e modernidade.',
    typography: { sans: 'manrope', display: 'instrument-serif' },
    tokens: {
      'tenant-primary': '#347D79', 'tenant-primary-2': '#3F8D88', 'tenant-primary-deep': '#1F4646',
      'tenant-secondary': '#8FB6B0', 'tenant-accent': '#C3A77B',
      'tenant-background': '#F1F6F5', 'tenant-surface': '#FFFFFF', 'tenant-text': '#293B3A', 'tenant-border': '#CFDFDC',
      'sidebar-bg': 'radial-gradient(140% 45% at 50% 0%, rgba(52,125,121,.40) 0%, rgba(52,125,121,0) 60%), linear-gradient(160deg, #0F2424 0%, #1F4646 55%, #0A1A1A 100%)',
      'sidebar-text': '#F1F6F5', 'sidebar-text-muted': 'rgba(241,246,245,.65)', 'sidebar-icon': 'rgba(241,246,245,.72)',
      'sidebar-border': 'rgba(255,255,255,.08)', 'sidebar-item-hover': 'rgba(255,255,255,.08)',
      'sidebar-item-active': 'linear-gradient(180deg, #347D79 0%, #1F4646 100%)',
      'sidebar-item-active-text': '#FFFFFF', 'sidebar-item-active-icon': '#FFFFFF',
      'header-bg': 'rgba(255,255,255,.70)', 'header-text': '#293B3A', 'header-border': '#CFDFDC',
      'surface-secondary': '#E3EFED', 'surface-elevated': '#FFFFFF', 'surface-hover': '#DCEAE7',
      'text-secondary': '#4A5F5E', 'text-muted': '#7F928F',
      'btn-primary-bg': 'linear-gradient(180deg, #3F8D88 0%, #286561 100%)',
      'btn-primary-text': '#FFFFFF', 'btn-primary-hover': 'linear-gradient(180deg, #4C9D97 0%, #347D79 100%)',
      'btn-secondary-text': '#1F4646', 'btn-border': '#CFDFDC',
      'input-bg': '#FFFFFF', 'input-placeholder': '#9FAFAC', 'input-focus': '#347D79',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(52,125,121,.32) 0%, rgba(52,125,121,0) 60%), linear-gradient(160deg, #0F2424 0%, #1F4646 55%, #0A1A1A 100%)',
      'op-surface': 'rgba(255,255,255,.05)', 'op-text': '#FFFFFF', 'op-text-muted': 'rgba(255,255,255,.68)',
      'op-accent': '#D9C6A2', 'op-border': 'rgba(255,255,255,.10)',
      'table-header-bg': '#E3EFED', 'table-row-alt': '#E3EFED', 'table-row-hover': '#DCEAE7',
      'chart-1': '#347D79', 'chart-2': '#8FB6B0', 'chart-3': '#C3A77B', 'chart-4': '#1F4646', 'chart-5': '#2563A6', 'chart-6': '#B7791F',
      'overlay': 'rgba(41,59,58,.42)', 'modal-bg': 'rgba(255,255,255,.92)', 'focus-ring': 'rgba(52,125,121,.30)',
      'shadow-sm': '0 2px 8px rgba(41,59,58,.06)', 'shadow-md': '0 10px 28px rgba(41,59,58,.08)', 'shadow-lg': '0 20px 48px rgba(41,59,58,.14)',
    },
  },
  // 10 — ONYX PLATINUM (dark)
  {
    id: 'onyx-platinum', name: 'Onyx Platinum', mode: 'dark',
    description: 'Ônix, grafite e prata/platina. Luxo tecnológico frio.',
    typography: { sans: 'manrope', display: 'instrument-serif' },
    tokens: {
      'tenant-primary': '#9BAAB7', 'tenant-primary-2': '#ADBAC5', 'tenant-primary-deep': '#657480',
      'tenant-secondary': '#657480', 'tenant-accent': '#C5CBD0',
      'tenant-background': '#0A0F14', 'tenant-surface': '#1A2229', 'tenant-text': '#F1F4F6', 'tenant-border': '#2E3A44',
      'sidebar-bg': 'linear-gradient(160deg, #05080B 0%, #060A0E 55%, #030506 100%)',
      'sidebar-text': '#F1F4F6', 'sidebar-text-muted': 'rgba(241,244,246,.55)', 'sidebar-icon': 'rgba(241,244,246,.65)',
      'sidebar-border': 'rgba(255,255,255,.06)', 'sidebar-item-hover': 'rgba(255,255,255,.06)',
      'sidebar-item-active': 'linear-gradient(180deg, #9BAAB7 0%, #657480 100%)',
      'sidebar-item-active-text': '#0A0F14', 'sidebar-item-active-icon': '#0A0F14',
      'header-bg': 'rgba(10,15,20,.82)', 'header-text': '#F1F4F6', 'header-border': '#222C34',
      'surface-secondary': '#242D35', 'surface-elevated': '#2A343D', 'surface-hover': '#2E3842',
      'text-secondary': '#B8C2CB', 'text-muted': '#7E8B96',
      'btn-primary-bg': 'linear-gradient(180deg, #ADBAC5 0%, #657480 100%)',
      'btn-primary-text': '#0A0F14', 'btn-primary-hover': 'linear-gradient(180deg, #BDC8D1 0%, #788896 100%)',
      'btn-secondary-text': '#C5CBD0', 'btn-border': '#303C46',
      'input-bg': '#1A2229', 'input-placeholder': '#5F6C78', 'input-focus': '#9BAAB7',
      'op-bg': 'radial-gradient(60% 40% at 50% 0%, rgba(155,170,183,.16) 0%, rgba(155,170,183,0) 60%), linear-gradient(160deg, #05080B 0%, #0F1519 55%, #070A0D 100%)',
      'op-surface': 'rgba(255,255,255,.04)', 'op-text': '#F1F4F6', 'op-text-muted': 'rgba(241,244,246,.60)',
      'op-accent': '#C5CBD0', 'op-border': 'rgba(255,255,255,.08)',
      'table-header-bg': '#12191F', 'table-row-alt': '#141C22', 'table-row-hover': '#1F2A32',
      'chart-1': '#9BAAB7', 'chart-2': '#657480', 'chart-3': '#C5CBD0', 'chart-4': '#3E4C58', 'chart-5': '#7A8B96', 'chart-6': '#B7791F',
      'overlay': 'rgba(0,0,0,.62)', 'modal-bg': 'rgba(26,34,41,.92)', 'focus-ring': 'rgba(155,170,183,.35)',
      'shadow-sm': '0 2px 8px rgba(0,0,0,.35)', 'shadow-md': '0 10px 28px rgba(0,0,0,.45)', 'shadow-lg': '0 20px 48px rgba(0,0,0,.55)',
    },
  },
];

// Mantém compatibilidade com o Studio (que lê .colors para o editor de 7 cores)
const IDENTITY_KEYS = ['primary','secondary','accent','background','surface','text','border'];
THEMES.forEach(t => {
  t.colors = {};
  IDENTITY_KEYS.forEach(k => { t.colors[k] = t.tokens['tenant-' + k]; });
});

const PRESET_MIGRATION = {
  'emerald-original': 'emerald-signature',
  'blush-elegance': 'blush-atelier',
  'botanical': 'botanical-sage',
  'midnight-luxury': 'noir-champagne',
};

export const CUSTOM_BASE_ID = 'emerald-signature';

export const FONTS = {
  'plus-jakarta-sans': { id: 'plus-jakarta-sans', name: 'Plus Jakarta Sans', family: '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif', googleFamily: 'Plus+Jakarta+Sans:wght@400;500;600;700;800', license: 'SIL OFL', role: 'sans' },
  manrope: { id: 'manrope', name: 'Manrope', family: '"Manrope", system-ui, -apple-system, "Segoe UI", sans-serif', googleFamily: 'Manrope:wght@400;500;600;700;800', license: 'SIL OFL', role: 'sans' },
  fraunces: { id: 'fraunces', name: 'Fraunces', family: '"Fraunces", Georgia, "Times New Roman", serif', googleFamily: 'Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600', license: 'SIL OFL', role: 'display' },
  'instrument-serif': { id: 'instrument-serif', name: 'Instrument Serif', family: '"Instrument Serif", Georgia, "Times New Roman", serif', googleFamily: 'Instrument+Serif:ital@0;1', license: 'SIL OFL', role: 'display' },
};

export const FONT_PAIRS = [
  { id: 'emerald-default', name: 'Emerald (padrão)', sans: 'plus-jakarta-sans', display: 'fraunces' },
  { id: 'emerald-alt', name: 'Emerald Alternativo', sans: 'manrope', display: 'instrument-serif' },
];

export function getThemeById(id) {
  const mapped = PRESET_MIGRATION[id] || id;
  return THEMES.find(t => t.id === mapped) || THEMES[0];
}
export function getFontPairById(id) { return FONT_PAIRS.find(p => p.id === id) || FONT_PAIRS[0]; }
export function isHexColor(s) { return typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s); }

export function resolveColors(appearance) {
  if (!appearance) return THEMES[0].colors;
  const preset = getThemeById(appearance.preset);
  return { ...preset.colors, ...(appearance.colors || {}) };
}
export function resolveTypography(appearance) {
  if (!appearance) return THEMES[0].typography;
  if (appearance.typography) return appearance.typography;
  return getThemeById(appearance.preset).typography;
}
export function resolveMode(appearance) {
  if (!appearance) return 'light';
  return getThemeById(appearance.preset).mode || 'light';
}