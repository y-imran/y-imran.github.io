export type TooltipRow = [label: string, value: string];

/**
 * Render a consistent, readable tooltip:
 *
 *   Title
 *   Filter context
 *   ─────────────────
 *   Label        Value
 *   Label        Value
 *
 * The markup is shared by every Himalayan Expeditions chart so the
 * typography, spacing and alignment stay identical.
 */
export const renderTooltip = (
  tooltip: HTMLElement,
  title: string,
  subtitle: string,
  rows: TooltipRow[],
): void => {
  const titleElement = document.createElement('span');
  titleElement.className = 'tooltip-title';
  titleElement.textContent = title;

  const subtitleElement = document.createElement('span');
  subtitleElement.className = 'tooltip-subtitle';
  subtitleElement.textContent = subtitle;

  const grid = document.createElement('div');
  grid.className = 'tooltip-rows';

  rows.forEach(([label, value]) => {
    const labelElement = document.createElement('span');
    labelElement.className = 'tooltip-label';
    labelElement.textContent = label;

    const valueElement = document.createElement('span');
    valueElement.className = 'tooltip-value';
    valueElement.textContent = value;

    grid.append(labelElement, valueElement);
  });

  tooltip.replaceChildren(titleElement, subtitleElement, grid);
};
