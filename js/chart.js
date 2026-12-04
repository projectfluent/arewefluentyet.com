// Like the built-in "index" hover mode, but only considers points inside the
// chart area. When a range is selected, points before the start of the range
// are still part of the data, and could otherwise be picked when hovering near
// the left edge of the chart.
function indexInAreaMode(chart, e) {
  // Chart events already carry the position relative to the canvas.
  let position = e.native
    ? { x: e.x, y: e.y }
    : Chart.helpers.getRelativePosition(e, chart.chart);
  let area = chart.chartArea;
  let visible = chart.data.datasets
    .map((dataset, i) => i)
    .filter((i) => chart.isDatasetVisible(i));
  if (!visible.length) {
    return [];
  }

  // All datasets share the same x values, so the first one is enough to find
  // the nearest index.
  let nearest = null;
  let minDistance = Infinity;
  chart.getDatasetMeta(visible[0]).data.forEach((element, index) => {
    let x = element._view.x;
    if (x < area.left || x > area.right) {
      return;
    }
    let distance = Math.abs(position.x - x);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = index;
    }
  });
  if (nearest === null) {
    return [];
  }

  return visible
    .map((i) => chart.getDatasetMeta(i).data[nearest])
    .filter((element) => element && !element._view.skip);
}

function get_chart(ctx, data) {
  Chart.Interaction.modes.indexInArea = indexInAreaMode;
  return new Chart(ctx, {
    data: data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      title: {
        display: true,
        position: "top",
        text: Page.getActiveMilestone().title,
        fontStyle: State.theme.title.font.weight,
        fontSize: Page.getTitleFontSize(),
        fontFamily: State.theme.main.font.family,
        fontColor: State.theme.main.font.color,
      },
      animation: {
        duration: 0,
      },
      scales: {
        yAxes: [
          {
            stacked: true,
            id: "main-y-axis",
            display: true,
            gridLines: {
              display: false,
            },
            ticks: {
              padding: Page.getYAxisPadding(),
              fontStyle: State.theme.main.font.weight,
              fontSize: Page.getChartFontSize(),
              fontFamily: State.theme.main.font.family,
              fontColor: State.theme.axes.font.color,
            },
          },
        ],
        xAxes: [
          {
            display: true,
            id: "main-x-axis",
            type: "time",
            time: {
              unit: "quarter",
              stepSize: 1,
            },
            ticks: {
              lineHeight: 2.4,
              fontStyle: State.theme.main.font.weight,
              fontSize: Page.getChartFontSize(),
              fontFamily: State.theme.main.font.family,
              fontColor: State.theme.axes.font.color,
            },
            gridLines: {
              display: false,
            },
          },
        ],
      },
      tooltips: {
        enabled: false,
      },
      hover: {
        mode: "indexInArea",
        intersect: false,
        animationDuration: 0,
        onHover: function (event, elements) {
          if (elements.length == 0) {
            return;
          }
          let index = elements[0]._index;
          let ctx = this.chart.ctx;
          let [[x, y], [x2, y2]] = getBarPosition(this.chart, index);

          var boxHeight =
            (Page.getActiveMilestone().categories.length + 1) * 22.4;
          var boxHeightHalf = boxHeight / 2;
          let distance = Math.abs(y2 - y);
          if (boxHeight >= distance) {
            return;
          }

          let distanceHalf = distance / 2;
          ctx.save();
          (ctx.lineWith = State.theme.bar.width),
            (ctx.strokeStyle = State.theme.bar.color),
            ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y - distanceHalf + boxHeightHalf);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x, y - distanceHalf - boxHeightHalf);
          ctx.lineTo(x, y - distance);
          ctx.stroke();

          ctx.restore();
        },
      },
      elements: {
        point: {
          borderColor: State.theme.points.color,
          borderWidth: State.theme.points.border.width,
          hoverBorderWidth: State.theme.points.border.width,
          hoverRadius: State.theme.points.radius,
          hoverBorderColor: State.theme.points.color,
          radius: State.theme.points.radius,
        },
      },
      legend: {
        display: Page.shouldDisplayLegend(),
        position: "bottom",
        labels: {
          filter: function (l) {
            return Page.getActiveMilestone().categories.includes(l.text);
          },
        },
      },
    },
  });
}
