window.addEventListener("load", main);

async function main() {
  {
    // Manually trigger external font loading to prevent canvas from drawing before the fonts are ready.
    let firaSansRegular = new FontFace(
      "Fira Sans",
      "url(./vendor/fira/woff/FiraSans-Regular.woff)",
      {
        style: "normal",
        weight: "400",
      }
    );
    let firaSansLight = new FontFace(
      "Fira Sans",
      "url(./vendor/fira/woff/FiraSans-Light.woff)",
      {
        style: "normal",
        weight: "300",
      }
    );
    let firaSansMedium = new FontFace(
      "Fira Sans",
      "url(./vendor/fira/woff/FiraSans-Medium.woff)",
      {
        style: "normal",
        weight: "500",
      }
    );
    document.fonts.add(firaSansRegular);
    document.fonts.add(firaSansLight);
    document.fonts.add(firaSansMedium);
    firaSansRegular.load();
    firaSansLight.load();
    firaSansMedium.load();
    await Promise.all([
      firaSansRegular.loaded,
      firaSansLight.loaded,
      firaSansMedium,
    ]);
  }

  layout();
  updateAspectMode();

  let ms = Page.getActiveMilestone();
  let chartData = await prepare_data(`./data/${ms.code}/progress.json`);
  let chart = create_chart("#main-chart > canvas", chartData);
  State.charts.push(chart);

  if (!State.dashboard) {
    setupRangeSelector(chart, chartData.first_date, chartData.last_date);
  }

  //Page.updateMilestones();
  //Page.setListLinkTarget();

  if (State.dashboard) {
    //updateAspectMode();
    //await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  document.body.style.display = "block";
  window.addEventListener("resize", updateAspectMode);
}

function create_chart(selector, { all_labels, month_labels, data }) {
  // This hack allows us to draw shadow for the circles
  let draw = Chart.controllers.line.prototype.draw;
  Chart.controllers.line = Chart.controllers.line.extend({
    draw: function (ease) {
      draw.call(this, ease);
      let ctx = this.chart.chart.ctx;
      if (!ctx.stroke._fixed) {
        let _stroke = ctx.stroke;
        ctx.stroke = function () {
          ctx.save();
          if (this.strokeStyle == State.theme.points.color) {
            ctx.shadowColor = State.theme.points.shadow.color;
            ctx.shadowBlur = State.theme.points.shadow.blur;
            ctx.shadowOffsetX = State.theme.points.shadow.offsetX;
            ctx.shadowOffsetY = State.theme.points.shadow.offsetY;
          }
          _stroke.apply(this, arguments);
          ctx.restore();
        };
        ctx.stroke._fixed = true;
      }
    },
  });

  let ctx = document.querySelector(selector).getContext("2d");
  return get_chart(ctx, data, all_labels, month_labels);
}

const DAY = 1000 * 60 * 60 * 24;

// Available ranges for the range selector. `unit` is the time unit used for
// the x axis ticks when the range is selected.
const RANGES = [
  { id: "all", label: "All", days: null, unit: "quarter" },
  { id: "5y", label: "5Y", days: 5 * 365, unit: "quarter" },
  { id: "2y", label: "2Y", days: 2 * 365, unit: "quarter" },
  { id: "1y", label: "1Y", days: 365, unit: "month" },
  { id: "6m", label: "6M", days: 182, unit: "month" },
];

function setupRangeSelector(chart, firstDate, lastDate) {
  let container = document.getElementById("range-selector");
  if (!firstDate || !lastDate) {
    return;
  }

  // Only offer ranges that are shorter than the available data.
  let span = lastDate.getTime() - firstDate.getTime();
  let ranges = RANGES.filter((r) => r.days === null || r.days * DAY < span);
  if (ranges.length < 2) {
    return;
  }

  let requested = new URL(document.location).searchParams.get("range");
  let active = ranges.find((r) => r.id === requested) || ranges[0];

  for (let range of ranges) {
    let button = document.createElement("button");
    button.type = "button";
    button.textContent = range.label;
    button.dataset.range = range.id;
    button.addEventListener("click", () => {
      selectRange(chart, firstDate, lastDate, range);
      updateRangeUrl(range);
    });
    container.appendChild(button);
  }
  container.hidden = false;

  selectRange(chart, firstDate, lastDate, active);
}

function selectRange(chart, firstDate, lastDate, range) {
  let min, max;
  if (range.days !== null) {
    let rangeMs = range.days * DAY;
    min = new Date(lastDate.getTime() - rangeMs);
    // Keep some room on the right, proportional to the visible range, like
    // the padding label added in prepare_data() does for the full range.
    max = new Date(lastDate.getTime() + Math.round(rangeMs * 0.06));
  }

  for (let axis of chart.options.scales.xAxes) {
    axis.ticks.min = min;
    axis.ticks.max = max;
    axis.time.unit = range.unit;
    // Use a compact format for months to avoid overlapping labels on small
    // screens.
    axis.time.displayFormats = { month: "MMM YY" };
  }
  chart.update();

  for (let button of document.querySelectorAll("#range-selector button")) {
    let selected = button.dataset.range === range.id;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", selected);
  }
}

function updateRangeUrl(range) {
  let url = new URL(document.location);
  if (range.id === RANGES[0].id) {
    url.searchParams.delete("range");
  } else {
    url.searchParams.set("range", range.id);
  }
  history.replaceState(null, "", url);
}
