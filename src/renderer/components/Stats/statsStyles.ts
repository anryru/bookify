import type { CSSProperties } from 'react';

export const PAGE_STYLE: CSSProperties = {
  padding: '24px 32px',
  paddingBottom: 40,
};

export const HEADER_STYLE: CSSProperties = {
  marginBottom: 24,
};

export const SECTION_TITLE_STYLE: CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  margin: '24px 0 12px 0',
};

export const TABS_STYLE: CSSProperties = {
  display: 'flex',
  gap: 8,
};

export const CARDS_ROW_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: 16,
  marginBottom: 24,
};

export const BAR_CHART_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: 8,
  height: 160,
  padding: '16px 0',
};

export const BAR_WRAP_STYLE: CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 4,
  height: '100%',
  justifyContent: 'flex-end',
};
