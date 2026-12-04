async function prepare_data(url) {
  let response = await fetch(url);
  let snapshots = response.status == 200 ? await response.json() : [];

  let all_labels = [];
  let all_points = {
    bar: [],
  };
  for (let category of Page.getCategories()) {
    all_points[category] = [];
  }

  let categoriesWithData = new Set();

  for (let { date, data } of snapshots) {
    let total = Object.values(data).reduce((a, b) => a + b);
    let snapshot = data;

    for (let [extension, count] of Object.entries(data)) {
      if (Page.getCategories().includes(extension)) {
        categoriesWithData.add(extension);
      }
    }
    let new_label = new Date(date);
    all_labels.push(new_label);
    for (let [format, count] of Object.entries(snapshot)) {
      if (all_points.hasOwnProperty(format)) {
        all_points[format].push(count);
      } else {
        all_points[format] = [count];
      }
    }
  }

  let len = 0;
  for (let cat of Object.values(all_points)) {
    if (cat.length > len) {
      len = cat.length;
    }
  }
  for (let cat of Object.values(all_points)) {
    for (let i = 0; i < len - cat.length; i++) {
      cat.push(0);
    }
  }

  // First and last dates with actual data, before any padding is added.
  let first_date = all_labels.length ? all_labels[0] : null;
  let last_date = all_labels.length ? all_labels[all_labels.length - 1] : null;

  // Add an artificial label on the far right to make the last data label
  // not be clipped.
  // We'll make it ~6% of the chart.
  if (all_labels.length) {
    let diff = last_date.getTime() - first_date.getTime();
    let new_date = new Date(last_date.getTime() + Math.round(diff * 0.06));
    all_labels.push(new_date);
  }

  for (let name in all_points) {
    if (!categoriesWithData.has(name)) {
      delete all_points[name];
    }
  }

  let datasets = [];
  let barCategories = getBarCategories(null, 1);
  for (category of Page.getCategories()) {
    let datalabels =
      category !== "ftl"
        ? { display: false }
        : {
            display: function (context) {
              return context.active;
            },
            anchor: "center",
            align: "start",
            offset: function (t) {
              let index = t.dataIndex;

              let idx = Page.getCategories().indexOf("ftl");
              let meta = t.chart.getDatasetMeta(idx);
              let ftlY = meta.data[index]._model.y;

              let [[x, y], [x2, y2]] = getBarPosition(t.chart, index);
              let distance = Math.abs(y2 - y);
              var boxHeight = (Page.getCategories().length + 1) * 22.4;
              let value = Math.round(y - ftlY - distance / 2 - boxHeight / 2);
              return value;
            },
            backgroundColor: State.theme.datalabels.background,
            borderRadius: State.theme.datalabels.border.radius,
            padding: {
              left: 8,
              right: 8,
            },
            color: State.theme.main.font.color,
            font: {
              family: State.theme.main.font.family,
              style: State.theme.main.font.weight,
              size: 14,
              lineHeight: 1.6,
            },
            formatter: function (value, ctx) {
              let chart = ctx.chart;
              let index = ctx.dataIndex;
              let label = ctx.chart.data.labels[index];
              let result = label.toLocaleString("en-US", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
              result += "\n";
              let values = [];
              for (let category of Page.getCategories()) {
                if (!categoriesWithData.has(category)) {
                  continue;
                }
                let label = State.theme.categories.labels[category];
                let value =
                  getDatasetByLabel(ctx.chart, label).data[index] || 0;
                values.push(`! \u2B24 ${label}|${value}`);
              }
              result += values.reverse().join("\n");
              return result;
            },
          };
    datasets.push({
      type: "line",
      label: State.theme.categories.labels[category],
      backgroundColor: State.theme.categories.colors[category],
      borderWidth: 0,
      borderColor: "rgb(0,0,0,0)",
      yAxisID: "main-y-axis",
      xAxisID: "background-x-axis",
      data: all_points[category],
      datalabels: datalabels,
      pointRadius: 0,
      pointHoverRadius: !barCategories.includes(category) ? 0 : 4,
    });
  }

  return {
    first_date: first_date,
    last_date: last_date,
    all_labels: all_labels,
    data: {
      labels: all_labels,
      datasets: datasets,
    },
  };
}
