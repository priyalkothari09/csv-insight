const fileInput = document.querySelector("#csvFile");
const dropZone = document.querySelector("#dropZone");
const loadSample = document.querySelector("#loadSample");
const resetApp = document.querySelector("#resetApp");
const datasetTitle = document.querySelector("#datasetTitle");
const emptyState = document.querySelector("#emptyState");
const summaryGrid = document.querySelector("#summaryGrid");
const profileSection = document.querySelector("#profileSection");
const chartSection = document.querySelector("#chartSection");
const profileBody = document.querySelector("#profileBody");
const chartGrid = document.querySelector("#chartGrid");
const chartCount = document.querySelector("#chartCount");
const chartFilter = document.querySelector("#chartFilter");
const metricTemplate = document.querySelector("#metricTemplate");
const chartTemplate = document.querySelector("#chartTemplate");

let activeCharts = [];
let activeRecipes = [];

const SAMPLE_CSV = `Order Date,Region,Sales Channel,Representative,Product,Units Sold,Unit Price,Discount %,Revenue,Customer Rating,Customer ID,Renewed
2025-01-03,North,Online,Avery,Analytics Suite,18,199,0.05,3402.90,4.7,C-1001,true
2025-01-08,West,Partner,Morgan,Workflow Pro,7,349,0.10,2198.70,4.1,C-1002,false
2025-01-17,South,Online,Riley,Data Studio,24,129,0.00,3096.00,4.8,C-1003,true
2025-02-04,East,Field,Jordan,Analytics Suite,11,199,0.08,2014.88,4.3,C-1004,true
2025-02-12,North,Partner,Taylor,Workflow Pro,15,349,0.07,4868.55,4.5,C-1005,true
2025-02-19,West,Online,Avery,Data Studio,30,129,0.03,3753.90,4.9,C-1006,false
2025-03-02,South,Field,Morgan,Analytics Suite,9,199,0.12,1576.08,3.9,C-1007,false
2025-03-14,East,Online,Riley,Workflow Pro,13,349,0.05,4310.15,4.4,C-1008,true
2025-03-22,North,Field,Jordan,Data Studio,28,129,0.04,3467.52,4.6,C-1009,true
2025-04-01,West,Online,Taylor,Analytics Suite,21,199,0.06,3927.66,4.8,C-1010,true
2025-04-13,South,Partner,Avery,Workflow Pro,8,349,0.02,2736.16,4.0,C-1011,false
2025-04-25,East,Field,Morgan,Data Studio,33,129,0.05,4044.15,4.7,C-1012,true
2025-05-05,North,Online,Riley,Analytics Suite,17,199,0.03,3280.51,4.6,C-1013,true
2025-05-18,West,Field,Jordan,Workflow Pro,10,349,0.08,3210.80,4.2,C-1014,false
2025-05-29,South,Online,Taylor,Data Studio,36,129,0.01,4597.56,4.9,C-1015,true
2025-06-09,East,Partner,Avery,Analytics Suite,14,199,0.09,2535.26,4.1,C-1016,true`;

const chartColors = [
  "#0f766e",
  "#2563eb",
  "#b45309",
  "#9333ea",
  "#dc2626",
  "#0891b2",
  "#4d7c0f",
  "#be123c",
  "#475569",
  "#7c3aed",
];

fileInput.addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (file) readFile(file);
});

dropZone.addEventListener("dragover", event => {
  event.preventDefault();
  dropZone.classList.add("is-over");
});

dropZone.addEventListener("dragleave", () => dropZone.classList.remove("is-over"));
dropZone.addEventListener("drop", event => {
  event.preventDefault();
  dropZone.classList.remove("is-over");
  const file = event.dataTransfer.files?.[0];
  if (file) readFile(file);
});

loadSample.addEventListener("click", () => parseAndAnalyze(SAMPLE_CSV, "Sample sales dashboard"));
resetApp.addEventListener("click", resetDashboard);
chartFilter.addEventListener("change", () => filterCharts(chartFilter.value));

function readFile(file) {
  const reader = new FileReader();
  reader.onload = () => parseAndAnalyze(String(reader.result || ""), file.name);
  reader.readAsText(file);
}

function parseAndAnalyze(csvText, name) {
  const parsed = parseCsv(csvText);
  if (!parsed.rows.length || !parsed.headers.length) {
    showEmpty("No usable rows were found. Please upload a CSV with headers in the first row.");
    return;
  }

  const analysis = analyzeDataset(parsed.headers, parsed.rows);
  renderDashboard(analysis, name);
}

function parseCsv(csvText) {
  if (window.Papa) {
    const result = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      transformHeader: header => header.trim() || "Unnamed Column",
    });
    const headers = result.meta.fields || [];
    return {
      headers,
      rows: result.data.filter(row => Object.values(row).some(value => String(value ?? "").trim() !== "")),
    };
  }

  const rows = fallbackParse(csvText);
  const headers = rows.shift()?.map(header => header.trim() || "Unnamed Column") || [];
  return {
    headers,
    rows: rows.map(row => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]))),
  };
}

function fallbackParse(text) {
  const rows = [];
  let cell = "";
  let row = [];
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter(item => item.some(value => value.trim() !== ""));
}

function analyzeDataset(headers, rows) {
  const columns = headers.map(header => analyzeColumn(header, rows.map(row => row[header]), rows.length));
  const numeric = columns.filter(column => ["number", "currency", "percent"].includes(column.type));
  const categorical = columns.filter(column => ["common text", "boolean"].includes(column.type));
  const dates = columns.filter(column => ["date", "datetime"].includes(column.type));
  const text = columns.filter(column => ["text", "id", "mixed"].includes(column.type));
  const missingCells = columns.reduce((sum, column) => sum + column.missing, 0);
  const totalCells = rows.length * headers.length;

  return {
    headers,
    rows,
    columns,
    numeric,
    categorical,
    dates,
    text,
    rowCount: rows.length,
    columnCount: headers.length,
    missingCells,
    totalCells,
    missingRate: totalCells ? missingCells / totalCells : 0,
  };
}

function analyzeColumn(name, values, rowCount) {
  const cleaned = values.map(value => String(value ?? "").trim());
  const present = cleaned.filter(value => value !== "");
  const unique = new Set(present);
  const numericValues = present.map(parseNumberLike).filter(Number.isFinite);
  const dateValues = present.map(parseDateLike).filter(date => date instanceof Date && !Number.isNaN(date));
  const booleanValues = present.filter(isBooleanLike);
  const currencyHits = present.filter(value => /[$€£¥]/.test(value) || /^\(\s*[$€£¥]?[\d,]+(\.\d+)?\s*\)$/.test(value)).length;
  const percentHits = present.filter(value => /^[-+]?[\d,.]+\s*%$/.test(value)).length;
  const currencyName = /\b(price|revenue|sales|cost|amount|total|profit|income|expense|value)\b/i.test(name);
  const percentName = /%|\b(percent|percentage|rate|discount|margin)\b/i.test(name);
  const missing = rowCount - present.length;
  const validRatio = present.length ? numericValues.length / present.length : 0;
  const dateRatio = present.length ? dateValues.length / present.length : 0;
  const booleanRatio = present.length ? booleanValues.length / present.length : 0;
  const uniqueRatio = present.length ? unique.size / present.length : 0;

  let type = "text";
  if (!present.length) type = "empty";
  else if (booleanRatio >= 0.9) type = "boolean";
  else if (dateRatio >= 0.85) type = hasTimeValues(present) ? "datetime" : "date";
  else if (validRatio >= 0.9 && (percentHits / present.length >= 0.6 || percentName)) type = "percent";
  else if (validRatio >= 0.9 && (currencyHits / present.length >= 0.6 || currencyName)) type = "currency";
  else if (validRatio >= 0.9) type = "number";
  else if (uniqueRatio > 0.92 && present.length > 8) type = "id";
  else if (unique.size <= Math.max(20, Math.ceil(present.length * 0.35))) type = "common text";
  else if (validRatio >= 0.25 || dateRatio >= 0.25) type = "mixed";

  const stats = buildStats(type, present, numericValues, dateValues, unique, rowCount, missing);
  return {
    name,
    type,
    raw: cleaned,
    present,
    missing,
    valid: stats.valid,
    unique: unique.size,
    uniqueRatio,
    stats,
  };
}

function buildStats(type, present, numericValues, dateValues, unique, rowCount, missing) {
  const valid = ["number", "currency", "percent"].includes(type)
    ? numericValues.length
    : ["date", "datetime"].includes(type)
      ? dateValues.length
      : present.length;
  const base = {
    valid,
    missingPct: rowCount ? missing / rowCount : 0,
    completeness: rowCount ? present.length / rowCount : 0,
  };

  if (["number", "currency", "percent"].includes(type)) {
    const sorted = [...numericValues].sort((a, b) => a - b);
    const mean = average(sorted);
    const variance = sorted.length > 1
      ? sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (sorted.length - 1)
      : 0;
    return {
      ...base,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean,
      median: quantile(sorted, 0.5),
      q1: quantile(sorted, 0.25),
      q3: quantile(sorted, 0.75),
      stdDev: Math.sqrt(variance),
      sum: sorted.reduce((sum, value) => sum + value, 0),
      values: numericValues,
    };
  }

  if (["date", "datetime"].includes(type)) {
    const timestamps = dateValues.map(date => date.getTime()).sort((a, b) => a - b);
    return {
      ...base,
      minDate: new Date(timestamps[0]),
      maxDate: new Date(timestamps[timestamps.length - 1]),
      timestamps,
    };
  }

  const counts = countValues(present);
  return {
    ...base,
    topValues: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
    values: present,
    entropy: entropy([...counts.values()]),
    uniqueCount: unique.size,
  };
}

function renderDashboard(analysis, name) {
  destroyCharts();
  emptyState.hidden = true;
  summaryGrid.hidden = false;
  profileSection.hidden = false;
  chartSection.hidden = false;
  datasetTitle.textContent = name;
  renderSummary(analysis);
  renderProfile(analysis);
  activeRecipes = buildCharts(analysis).slice(0, 40);
  renderCharts(activeRecipes);
}

function renderSummary(analysis) {
  const metrics = [
    ["Rows", formatInt(analysis.rowCount), "Records analyzed"],
    ["Columns", formatInt(analysis.columnCount), "Headers from first row"],
    ["Numeric", formatInt(analysis.numeric.length), "Number-like fields"],
    ["Categories", formatInt(analysis.categorical.length), "Common text and boolean"],
    ["Dates", formatInt(analysis.dates.length), "Time-aware fields"],
    ["Missing", formatPct(analysis.missingRate), "All blank cells"],
  ];

  summaryGrid.innerHTML = "";
  metrics.forEach(([label, value, note]) => {
    const card = metricTemplate.content.firstElementChild.cloneNode(true);
    card.querySelector("span").textContent = label;
    card.querySelector("strong").textContent = value;
    card.querySelector("small").textContent = note;
    summaryGrid.append(card);
  });
}

function renderProfile(analysis) {
  profileBody.innerHTML = "";
  analysis.columns.forEach(column => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td><strong>${escapeHtml(column.name)}</strong></td>
      <td><span class="type-pill ${typeClass(column.type)}">${escapeHtml(column.type)}</span></td>
      <td>${formatInt(column.valid)}</td>
      <td>${formatInt(column.missing)} <small>(${formatPct(column.stats.missingPct)})</small></td>
      <td>${formatInt(column.unique)} <small>(${formatPct(column.uniqueRatio)})</small></td>
      <td>${escapeHtml(describeColumn(column))}</td>
    `;
    profileBody.append(row);
  });
}

function renderCharts(recipes) {
  destroyCharts();
  chartGrid.innerHTML = "";
  chartCount.textContent = `${recipes.length} charts selected`;

  recipes.forEach(recipe => {
    const card = chartTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.group = recipe.group;
    card.querySelector("h4").textContent = recipe.title;
    card.querySelector(".chart-header p").textContent = recipe.subtitle;
    card.querySelector(".badge").textContent = recipe.group;
    card.querySelector(".chart-note").textContent = recipe.note;
    chartGrid.append(card);

    const canvas = card.querySelector("canvas");
    if (recipe.emptyMessage && isAllZeroData(recipe.data)) {
      const state = document.createElement("div");
      state.className = "empty-chart-state";
      state.innerHTML = `<strong>${escapeHtml(recipe.emptyMessage)}</strong><span>Every column is complete in this dataset.</span>`;
      card.querySelector(".chart-box").append(state);
      return;
    }

    if (window.Chart) {
      activeCharts.push(new Chart(canvas, {
        type: recipe.type,
        data: recipe.data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: recipe.legend ?? false, position: "bottom" },
            tooltip: { mode: "index", intersect: false },
          },
          scales: recipe.scales || defaultScales(recipe.type),
        },
      }));
    } else {
      activeCharts.push(drawFallbackChart(canvas, recipe));
    }
  });

  filterCharts(chartFilter.value);
}

function buildCharts(analysis) {
  const recipes = [];
  addQualityCharts(recipes, analysis);
  addNumericCharts(recipes, analysis);
  addCategoricalCharts(recipes, analysis);
  addRelationshipCharts(recipes, analysis);
  addTimeCharts(recipes, analysis);
  return recipes.sort((a, b) => b.score - a.score);
}

function addQualityCharts(recipes, analysis) {
  recipes.push({
    group: "quality",
    score: 95,
    type: "bar",
    title: "Missing values by column",
    subtitle: "Blank cell count per header",
    note: "Formula: missing count = total rows - nonblank rows.",
    emptyMessage: "No missing values detected",
    data: datasetForColumns(analysis.columns, column => column.missing),
  });
  recipes.push({
    group: "quality",
    score: 94,
    type: "bar",
    title: "Completeness by column",
    subtitle: "Share of nonblank rows",
    note: "Formula: completeness = nonblank / row count.",
    data: datasetForColumns(analysis.columns, column => column.stats.completeness * 100, "% complete"),
  });
  recipes.push({
    group: "quality",
    score: 92,
    type: "doughnut",
    title: "Detected data types",
    subtitle: "Column count by inferred type",
    note: "Types are assigned by parse success ratios and uniqueness thresholds.",
    legend: true,
    data: doughnutFromCounts(countValues(analysis.columns.map(column => column.type))),
    scales: {},
  });
  recipes.push({
    group: "quality",
    score: 88,
    type: "bar",
    title: "Unique ratio by column",
    subtitle: "Distinct values divided by present values",
    note: "High unique ratio often marks IDs or free text.",
    data: datasetForColumns(analysis.columns, column => column.uniqueRatio * 100, "% unique"),
  });
}

function addNumericCharts(recipes, analysis) {
  analysis.numeric.forEach((column, index) => {
    recipes.push({
      group: "distribution",
      score: 86 - index,
      type: "bar",
      title: `${column.name} histogram`,
      subtitle: "Frequency by numeric bin",
      note: "Bins use equal-width intervals from min to max.",
      data: histogramData(column, 10),
    });
    recipes.push({
      group: "distribution",
      score: 84 - index,
      type: "bar",
      title: `${column.name} quartiles`,
      subtitle: "Minimum, Q1, median, Q3, maximum",
      note: "Quartiles use linear interpolation on sorted numeric values.",
      data: simpleBar(["Min", "Q1", "Median", "Q3", "Max"], [column.stats.min, column.stats.q1, column.stats.median, column.stats.q3, column.stats.max]),
    });
    recipes.push({
      group: "distribution",
      score: 82 - index,
      type: "bar",
      title: `${column.name} summary`,
      subtitle: "Sum, mean, median, and standard deviation",
      note: "Sample standard deviation divides by n - 1.",
      data: simpleBar(["Sum", "Mean", "Median", "Std Dev"], [column.stats.sum, column.stats.mean, column.stats.median, column.stats.stdDev]),
    });
  });

  if (analysis.numeric.length >= 2) {
    recipes.push({
      group: "comparison",
      score: 87,
      type: "bar",
      title: "Numeric means",
      subtitle: "Average value for each numeric column",
      note: "Formula: mean = sum(x) / n.",
      data: datasetForColumns(analysis.numeric, column => column.stats.mean, "mean"),
    });
    recipes.push({
      group: "comparison",
      score: 85,
      type: "bar",
      title: "Numeric ranges",
      subtitle: "Max minus min by numeric column",
      note: "Formula: range = max(x) - min(x).",
      data: datasetForColumns(analysis.numeric, column => column.stats.max - column.stats.min, "range"),
    });
  }
}

function addCategoricalCharts(recipes, analysis) {
  analysis.categorical.forEach((column, index) => {
    const topValues = column.stats.topValues.slice(0, 10);
    recipes.push({
      group: "comparison",
      score: 83 - index,
      type: "bar",
      title: `${column.name} frequency`,
      subtitle: "Top categories by row count",
      note: "Common text is selected when repeated labels dominate the column.",
      data: simpleBar(topValues.map(([label]) => label), topValues.map(([, count]) => count), "count"),
    });
    recipes.push({
      group: "comparison",
      score: 78 - index,
      type: "doughnut",
      title: `${column.name} share`,
      subtitle: "Top category proportion",
      note: "Formula: category share = category count / present rows.",
      legend: true,
      data: doughnutFromPairs(topValues),
      scales: {},
    });
  });

  analysis.categorical.forEach(category => {
    analysis.numeric.slice(0, 4).forEach((metric, metricIndex) => {
      recipes.push({
        group: "comparison",
        score: 81 - metricIndex,
        type: "bar",
        title: `${metric.name} by ${category.name}`,
        subtitle: "Average numeric value by category",
        note: "Formula: grouped mean = sum(values in category) / category n.",
        data: groupedNumericData(category, metric),
      });
    });
  });
}

function addRelationshipCharts(recipes, analysis) {
  for (let first = 0; first < analysis.numeric.length; first += 1) {
    for (let second = first + 1; second < analysis.numeric.length; second += 1) {
      const x = analysis.numeric[first];
      const y = analysis.numeric[second];
      recipes.push({
        group: "relationship",
        score: 80 - recipes.length * 0.1,
        type: "scatter",
        title: `${x.name} vs ${y.name}`,
        subtitle: `Correlation ${formatNumber(correlation(x.stats.values, y.stats.values))}`,
        note: "Formula: correlation = covariance(x,y) / (std(x) * std(y)).",
        data: {
          datasets: [{
            label: `${x.name} vs ${y.name}`,
            data: pairedValues(x, y).map(([a, b]) => ({ x: a, y: b })),
            backgroundColor: chartColors[1],
          }],
        },
      });
    }
  }
}

function addTimeCharts(recipes, analysis) {
  analysis.dates.forEach(dateColumn => {
    analysis.numeric.slice(0, 6).forEach((metric, index) => {
      recipes.push({
        group: "time",
        score: 89 - index,
        type: "line",
        title: `${metric.name} over ${dateColumn.name}`,
        subtitle: "Monthly average trend",
        note: "Dates are bucketed by month; each point is the mean for that period.",
        data: timeSeriesData(dateColumn, metric),
      });
    });
  });
}

function datasetForColumns(columns, valueAccessor, label = "value") {
  return simpleBar(columns.map(column => column.name), columns.map(valueAccessor), label);
}

function simpleBar(labels, values, label = "value") {
  return {
    labels,
    datasets: [{
      label,
      data: values,
      backgroundColor: labels.map((_, index) => chartColors[index % chartColors.length]),
      borderColor: labels.map((_, index) => chartColors[index % chartColors.length]),
      borderWidth: 1,
    }],
  };
}

function histogramData(column, bins) {
  const values = column.stats.values.filter(Number.isFinite);
  const min = column.stats.min;
  const max = column.stats.max;
  const width = max === min ? 1 : (max - min) / bins;
  const counts = Array.from({ length: bins }, () => 0);

  values.forEach(value => {
    const bucket = Math.min(bins - 1, Math.floor((value - min) / width));
    counts[bucket] += 1;
  });

  const labels = counts.map((_, index) => {
    const start = min + width * index;
    const end = start + width;
    return `${formatNumber(start)}-${formatNumber(end)}`;
  });

  return simpleBar(labels, counts, "frequency");
}

function groupedNumericData(category, metric) {
  const groups = new Map();
  category.raw.forEach((label, index) => {
    const value = parseNumberLike(metric.raw[index]);
    if (!label || !Number.isFinite(value)) return;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(value);
  });

  const pairs = [...groups.entries()]
    .map(([label, values]) => [label, average(values)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  return simpleBar(pairs.map(([label]) => label), pairs.map(([, value]) => value), "average");
}

function timeSeriesData(dateColumn, metric) {
  const buckets = new Map();
  dateColumn.raw.forEach((dateValue, index) => {
    const date = parseDateLike(dateValue);
    const value = parseNumberLike(metric.raw[index]);
    if (!date || !Number.isFinite(value)) return;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(value);
  });

  const labels = [...buckets.keys()].sort();
  return {
    labels,
    datasets: [{
      label: metric.name,
      data: labels.map(label => average(buckets.get(label))),
      borderColor: chartColors[1],
      backgroundColor: "rgba(37, 99, 235, 0.16)",
      tension: 0.28,
      fill: true,
    }],
  };
}

function doughnutFromCounts(counts) {
  return doughnutFromPairs([...counts.entries()].sort((a, b) => b[1] - a[1]));
}

function doughnutFromPairs(pairs) {
  return {
    labels: pairs.map(([label]) => label),
    datasets: [{
      data: pairs.map(([, count]) => count),
      backgroundColor: pairs.map((_, index) => chartColors[index % chartColors.length]),
    }],
  };
}

function pairedValues(first, second) {
  return first.raw.map((value, index) => [parseNumberLike(value), parseNumberLike(second.raw[index])])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
}

function isAllZeroData(data) {
  const values = data.datasets?.flatMap(dataset => dataset.data || []) || [];
  return values.length > 0 && values.every(value => {
    const numeric = typeof value === "object" ? Number(value.y) : Number(value);
    return Number.isFinite(numeric) && numeric === 0;
  });
}

function parseNumberLike(value) {
  if (typeof value === "number") return value;
  const text = String(value ?? "").trim();
  if (!text) return NaN;
  const isNegativeAccounting = /^\(.*\)$/.test(text);
  const normalized = text.replace(/[,$%\s]/g, "").replace(/[()]/g, "");
  if (!/^[-+]?\d*\.?\d+$/.test(normalized)) return NaN;
  const number = Number(normalized);
  return isNegativeAccounting ? -number : number;
}

function parseDateLike(value) {
  const text = String(value ?? "").trim();
  if (!text || /^[-+]?\d*\.?\d+$/.test(text)) return null;
  const hasDateShape = (
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(text) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(text) ||
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{2,4}/i.test(text) ||
    /^\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{2,4}/i.test(text)
  );
  if (!hasDateShape) return null;
  const timestamp = Date.parse(text);
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp);
}

function isBooleanLike(value) {
  return /^(true|false|yes|no|y|n|0|1)$/i.test(String(value).trim());
}

function hasTimeValues(values) {
  return values.some(value => /\d{1,2}:\d{2}/.test(value));
}

function countValues(values) {
  const counts = new Map();
  values.forEach(value => counts.set(value, (counts.get(value) || 0) + 1));
  return counts;
}

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const position = (sorted.length - 1) * q;
  const base = Math.floor(position);
  const rest = position - base;
  return sorted[base + 1] === undefined ? sorted[base] : sorted[base] + rest * (sorted[base + 1] - sorted[base]);
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function entropy(counts) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  return counts.reduce((sum, count) => {
    const p = count / total;
    return sum - p * Math.log2(p);
  }, 0);
}

function correlation(firstValues, secondValues) {
  const paired = firstValues.map((value, index) => [value, secondValues[index]])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (paired.length < 2) return 0;
  const xs = paired.map(([x]) => x);
  const ys = paired.map(([, y]) => y);
  const meanX = average(xs);
  const meanY = average(ys);
  const covariance = paired.reduce((sum, [x, y]) => sum + (x - meanX) * (y - meanY), 0) / (paired.length - 1);
  const stdX = Math.sqrt(xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0) / (paired.length - 1));
  const stdY = Math.sqrt(ys.reduce((sum, y) => sum + (y - meanY) ** 2, 0) / (paired.length - 1));
  return stdX && stdY ? covariance / (stdX * stdY) : 0;
}

function describeColumn(column) {
  if (["number", "currency", "percent"].includes(column.type)) {
    return `mean ${formatNumber(column.stats.mean)}, median ${formatNumber(column.stats.median)}, range ${formatNumber(column.stats.min)} to ${formatNumber(column.stats.max)}`;
  }
  if (["date", "datetime"].includes(column.type)) {
    return `${formatDate(column.stats.minDate)} to ${formatDate(column.stats.maxDate)}`;
  }
  if (column.stats.topValues?.length) {
    const [label, count] = column.stats.topValues[0];
    return `top value "${label}" appears ${count} times`;
  }
  return "No nonblank values detected";
}

function defaultScales(type) {
  if (type === "doughnut") return {};
  if (type === "scatter") {
    return {
      x: { grid: { color: "#edf1f5" } },
      y: { grid: { color: "#edf1f5" } },
    };
  }
  return {
    x: { ticks: { maxRotation: 45, minRotation: 0 }, grid: { display: false } },
    y: { beginAtZero: true, grid: { color: "#edf1f5" } },
  };
}

function drawFallbackChart(canvas, recipe) {
  const resize = () => {
    const box = canvas.parentElement.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(320, Math.floor(box.width * ratio));
    canvas.height = Math.max(220, Math.floor(box.height * ratio));
    canvas.style.width = `${box.width}px`;
    canvas.style.height = `${box.height}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawCanvasChart(ctx, box.width, box.height, recipe);
  };

  resize();
  window.addEventListener("resize", resize);
  return {
    destroy() {
      window.removeEventListener("resize", resize);
    },
  };
}

function drawCanvasChart(ctx, width, height, recipe) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  if (recipe.type === "doughnut") {
    drawDoughnut(ctx, width, height, recipe.data);
    return;
  }

  const padding = { top: 18, right: 18, bottom: 54, left: 52 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const points = extractCanvasPoints(recipe);
  if (!points.length) return;

  const yValues = points.map(point => point.y);
  const xValues = recipe.type === "scatter" ? points.map(point => point.x) : points.map((_, index) => index);
  const minY = Math.min(0, ...yValues);
  const maxY = Math.max(...yValues);
  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  const scaleY = value => padding.top + plotHeight - ((value - minY) / (maxY - minY || 1)) * plotHeight;
  const scaleX = value => padding.left + ((value - minX) / (maxX - minX || 1)) * plotWidth;

  drawAxes(ctx, padding, width, height, minY, maxY);

  if (recipe.type === "line") {
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = scaleX(index);
      const y = scaleY(point.y);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = chartColors[1];
    ctx.lineWidth = 2.5;
    ctx.stroke();
    points.forEach((point, index) => drawDot(ctx, scaleX(index), scaleY(point.y), chartColors[1]));
  } else if (recipe.type === "scatter") {
    points.forEach(point => drawDot(ctx, scaleX(point.x), scaleY(point.y), chartColors[1]));
  } else {
    const barGap = 6;
    const barWidth = Math.max(4, plotWidth / points.length - barGap);
    points.forEach((point, index) => {
      const x = padding.left + index * (plotWidth / points.length) + barGap / 2;
      const y = scaleY(point.y);
      ctx.fillStyle = chartColors[index % chartColors.length];
      ctx.fillRect(x, y, barWidth, padding.top + plotHeight - y);
    });
    drawCategoryLabels(ctx, recipe.data.labels || [], padding, plotWidth, height);
  }
}

function extractCanvasPoints(recipe) {
  const dataset = recipe.data.datasets?.[0];
  if (!dataset) return [];
  return (dataset.data || []).map((value, index) => {
    if (typeof value === "object") return { x: Number(value.x), y: Number(value.y) };
    return { x: index, y: Number(value) };
  }).filter(point => Number.isFinite(point.x) && Number.isFinite(point.y));
}

function drawAxes(ctx, padding, width, height, minY, maxY) {
  ctx.strokeStyle = "#dce1e8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, height - padding.bottom);
  ctx.lineTo(width - padding.right, height - padding.bottom);
  ctx.stroke();

  ctx.fillStyle = "#687386";
  ctx.font = "11px system-ui";
  ctx.textAlign = "right";
  ctx.fillText(formatNumber(maxY), padding.left - 8, padding.top + 8);
  ctx.fillText(formatNumber(minY), padding.left - 8, height - padding.bottom);
}

function drawCategoryLabels(ctx, labels, padding, plotWidth, height) {
  const maxLabels = Math.min(labels.length, 6);
  if (!maxLabels) return;
  ctx.fillStyle = "#687386";
  ctx.font = "10px system-ui";
  ctx.textAlign = "center";
  for (let index = 0; index < maxLabels; index += 1) {
    const sourceIndex = Math.floor(index * (labels.length - 1) / Math.max(1, maxLabels - 1));
    const label = String(labels[sourceIndex]).slice(0, 14);
    const x = padding.left + (sourceIndex + 0.5) * (plotWidth / labels.length);
    ctx.fillText(label, x, height - 22);
  }
}

function drawDot(ctx, x, y, color) {
  ctx.beginPath();
  ctx.arc(x, y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawDoughnut(ctx, width, height, data) {
  const values = data.datasets?.[0]?.data || [];
  const labels = data.labels || [];
  const total = values.reduce((sum, value) => sum + Number(value || 0), 0);
  const centerX = width / 2;
  const centerY = height / 2 - 8;
  const radius = Math.min(width, height) * 0.28;
  let start = -Math.PI / 2;

  values.forEach((value, index) => {
    const angle = total ? (Number(value) / total) * Math.PI * 2 : 0;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, start, start + angle);
    ctx.closePath();
    ctx.fillStyle = chartColors[index % chartColors.length];
    ctx.fill();
    start += angle;
  });

  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  ctx.fillStyle = "#687386";
  ctx.font = "11px system-ui";
  ctx.textAlign = "center";
  labels.slice(0, 4).forEach((label, index) => {
    ctx.fillText(`${label}: ${formatNumber(values[index])}`, centerX, height - 42 + index * 14);
  });
}

function filterCharts(group) {
  [...chartGrid.children].forEach(card => {
    card.classList.toggle("is-hidden", group !== "all" && card.dataset.group !== group);
  });
}

function destroyCharts() {
  activeCharts.forEach(chart => chart.destroy());
  activeCharts = [];
}

function resetDashboard() {
  destroyCharts();
  activeRecipes = [];
  fileInput.value = "";
  datasetTitle.textContent = "Upload a CSV to start analysis";
  emptyState.hidden = false;
  summaryGrid.hidden = true;
  profileSection.hidden = true;
  chartSection.hidden = true;
  summaryGrid.innerHTML = "";
  profileBody.innerHTML = "";
  chartGrid.innerHTML = "";
}

function showEmpty(message) {
  resetDashboard();
  emptyState.querySelector("h3").textContent = "Could not analyze this CSV.";
  emptyState.querySelector("p").textContent = message;
}

function typeClass(type) {
  if (["number", "currency", "percent"].includes(type)) return "type-number";
  if (["date", "datetime"].includes(type)) return "type-date";
  if (type === "id") return "type-id";
  return "type-text";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

function formatInt(value) {
  return new Intl.NumberFormat().format(value || 0);
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

function formatPct(value) {
  return `${formatNumber((value || 0) * 100)}%`;
}

function formatDate(date) {
  return date instanceof Date && !Number.isNaN(date)
    ? new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "2-digit" }).format(date)
    : "n/a";
}
