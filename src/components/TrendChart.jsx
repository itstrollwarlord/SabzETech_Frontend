export default function TrendChart({ readings }) {
  const data = readings.slice(-20);

  if (data.length < 2) {
    return (
      <div className="empty-box">
        Waiting for at least 2 sensor readings to plot trends...
      </div>
    );
  }

  const width = 720;
  const height = 220;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toX = (index) => padLeft + (index / (data.length - 1)) * plotW;

  const toY = (val) => {
    const safeVal = Number(val ?? 0);
    const clamped = Math.max(0, Math.min(100, safeVal));
    return padTop + plotH - (clamped / 100) * plotH;
  };

  const buildPoints = (key) =>
    data.map((d, i) => `${toX(i).toFixed(1)},${toY(d[key]).toFixed(1)}`).join(' ');

  return (
    <div className="chart-container">
      <div className="chart-legend">
        <span><i style={{ background: '#264134' }} /> Soil Moisture (%)</span>
        <span><i style={{ background: '#4e8068' }} /> Air Humidity (%)</span>
        <span><i style={{ background: '#f27d59' }} /> Air Temp (°C)</span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg">
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padLeft}
              y1={toY(tick)}
              x2={width - padRight}
              y2={toY(tick)}
              stroke="rgba(38, 65, 52, 0.14)"
              strokeDasharray="3 3"
            />
            <text x={6} y={toY(tick) + 4} fill="#586960" fontSize="11">
              {tick}
            </text>
          </g>
        ))}

        <polyline fill="none" stroke="#264134" strokeWidth="2.5" points={buildPoints('soilMoisture')} />
        <polyline fill="none" stroke="#4e8068" strokeWidth="2.5" points={buildPoints('airHumidity')} />
        <polyline fill="none" stroke="#f27d59" strokeWidth="2.5" points={buildPoints('airTemperature')} />

        {data.map((d, i) => (
          <g key={d.id}>
            <circle cx={toX(i)} cy={toY(d.soilMoisture)} r="3" fill="#264134" />
            <circle cx={toX(i)} cy={toY(d.airHumidity)} r="3" fill="#4e8068" />
            <circle cx={toX(i)} cy={toY(d.airTemperature)} r="3" fill="#f27d59" />
            {(i === 0 || i === data.length - 1 || i % 4 === 0) && (
              <text
                x={toX(i)}
                y={height - 6}
                textAnchor="middle"
                fill="#586960"
                fontSize="10"
              >
                #{d.id}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}