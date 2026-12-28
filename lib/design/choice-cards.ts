/** Shared document-space layout for choice cards in the canvas and participant view. */
export function choiceCardLayout(width: number, height: number, options: readonly string[], adaptive = true) {
  const count = Math.max(1, options.length);
  const columns = adaptive && count > 4 && width >= height * 1.25 ? 2 : 1;
  const rows = Math.ceil(count / columns);
  const padding = Math.min(width, height) * 0.018;
  const gap = Math.min(height * 0.027, width * 0.022);
  const cellWidth = Math.max(1, (width - 2 * padding - (columns - 1) * gap) / columns);
  const cellHeight = Math.max(1, (height - 2 * padding - (rows - 1) * gap) / rows);
  const longest = Math.max(1, ...options.map(option => [...option].length));
  const innerPadding = Math.min(cellWidth * 0.055, cellHeight * 0.20);
  const indicatorSize = Math.min(cellHeight * 0.42, cellWidth * 0.12);
  const textWidth = Math.max(1, cellWidth - 3 * innerPadding - indicatorSize);
  // Size against both axes; long labels can wrap without sitting over other cards.
  const fontSize = Math.max(1, Math.min(cellHeight * 0.60, cellWidth * 0.14,
    longest > 18 ? Math.min(cellHeight * 0.39, textWidth * 2 / (longest * 0.58)) : textWidth / (longest * 0.58)));
  return { columns, rows, padding, gap, cellWidth, cellHeight, innerPadding, indicatorSize, textWidth, fontSize,
    radius: Math.min(cellHeight * 0.20, 14), borderWidth: Math.min(cellHeight * 0.045, 2) };
}
