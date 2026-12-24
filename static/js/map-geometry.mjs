function roundedPath(points) {
  let path = `M${points[0]}`;
  for (let index = 1; index < points.length - 1; index++) {
    const corner = points[index];
    const toward = point => {
      const length = Math.hypot(point[0] - corner[0], point[1] - corner[1]);
      const proportion = length ? Math.min(16 / length, 0.5) : 0;
      return [
        corner[0] + (point[0] - corner[0]) * proportion,
        corner[1] + (point[1] - corner[1]) * proportion,
      ];
    };
    path += `L${toward(points[index - 1])}Q${corner} ${toward(points[index + 1])}`;
  }
  return `${path}L${points.at(-1)}`;
}

// Transit tracks use horizontal or vertical segments joined by a 45-degree bend.
export function trackPath(stops, diagonalAfter = []) {
  if (stops.length < 2) return '';

  const points = [stops[0].position];
  for (let index = 1; index < stops.length; index++) {
    const previous = stops[index - 1];
    const [x1, y1] = previous.position;
    const [x2, y2] = stops[index].position;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
    if (diagonal >= 2) {
      const stepX = Math.sign(dx) * diagonal;
      const stepY = Math.sign(dy) * diagonal;
      points.push(diagonalAfter.includes(previous.id)
        ? [x1 + stepX, y1 + stepY]
        : [x2 - stepX, y2 - stepY]);
    }
    points.push(stops[index].position);
  }
  return roundedPath(points);
}
