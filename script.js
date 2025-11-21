let tasksData = [];
let eventsData = [];
let allEvents = [];
let currentMonth = new Date(2025, 0, 1);
const today = new Date();
today.setHours(0, 0, 0, 0);

Chart.defaults.font.family = "'Montserrat', sans-serif";
Chart.defaults.color = "#1C1E47";

const CHART_COLORS = {
  primary: "#20A2A0",
  secondary: "#F2AE1D",
  accent: "#FF8CA9",
  neutral: "#1C1E47",
  primary_light: "#BCEAF4",
  secondary_light: "#FFFBE9",
  accent_light: "#FFF2F5",
};

function parseDateMDY(dateString) {
  if (!dateString) return null;
  const parts = dateString.split(/[\/-]/);
  if (parts.length === 3) {
    return new Date(parts[2], parts[0] - 1, parts[1]);
  }
  return new Date(dateString);
}

function getPeriodBoundaries(baseDate, filter, isPrevious = false) {
  let datePoint = new Date(baseDate.getTime());

  if (isPrevious) {
    if (filter === "week") {
      datePoint.setDate(datePoint.getDate() - 7);
    } else {
      datePoint.setMonth(datePoint.getMonth() - 1);
    }
  }

  let startDate, endDate;

  if (filter === "week") {
    const dayOfWeek = datePoint.getDay();
    startDate = new Date(datePoint);
    startDate.setDate(datePoint.getDate() - dayOfWeek);
    endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
  } else {
    startDate = new Date(datePoint.getFullYear(), datePoint.getMonth(), 1);
    endDate = new Date(datePoint.getFullYear(), datePoint.getMonth() + 1, 0);
  }

  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  return { startDate, endDate };
}

let filesLoaded = 0;
const totalFiles = 2;

function checkLoadingComplete() {
  filesLoaded++;
  if (filesLoaded === totalFiles) {
    processData();
  }
}

function processData() {
  const taskEvents = tasksData
    .filter((t) => t.Status === "Completed")
    .map((t) => ({
      id: "T" + t["Task ID"],
      name: t["Task Name"],
      date: t.Date,
      type: "deadline",
    }));

  allEvents = eventsData.map((e) => ({
    id: e[";lppppx"],
    name: e.Name,
    date: e.Date,
    type: e.Type,
  }));

  allEvents = allEvents
    .concat(taskEvents)
    .map((e) => {
      const dateObj = parseDateMDY(e.date.split(" ")[0]);
      return {
        ...e,
        timestamp: dateObj ? dateObj.getTime() : 0,
        dateObj: dateObj,
      };
    })
    .filter((e) => e.dateObj);

  allEvents.sort((a, b) => a.timestamp - b.timestamp);

  initializeDashboard();
  renderTasksList();
}

function loadData() {
  Papa.parse("tasks_clean.csv", {
    download: true,
    header: true,
    dynamicTyping: true,
    complete: function (results) {
      tasksData = results.data.filter((row) => row["Task ID"]);
      checkLoadingComplete();
    },
  });

  Papa.parse("events_clean.csv", {
    download: true,
    header: true,
    dynamicTyping: true,
    complete: function (results) {
      eventsData = results.data.filter((row) => row[";lppppx"]);
      checkLoadingComplete();
    },
  });
}

function switchView(viewId) {
  document
    .querySelectorAll(".view")
    .forEach((view) => view.classList.add("hidden"));
  document.getElementById(viewId).classList.remove("hidden");

  document
    .querySelectorAll(".menu-item")
    .forEach((item) => item.classList.remove("active"));
  document
    .querySelector(`.menu-item[data-view="${viewId}"]`)
    .classList.add("active");

  const title = viewId === "dashboard-view" ? "Dashboard" : "My Tasks";
  document.getElementById("page-title").textContent = title;
}

function renderTasksList() {
  const tasksListContainer = document.getElementById("tasks-list");
  tasksListContainer.innerHTML = "";

  const inProgressTasks = tasksData.filter((t) => t.Status === "In Progress");

  inProgressTasks.forEach((task) => {
    const fullDate = task.Date;
    const isPriority =
      task.Category === "Mathematics Analysis" ||
      task.Category === "Competition";
    const priorityText = isPriority ? "Priority" : "Not priority";
    const timePlaceholder = "1 p.m.";

    const taskItem = document.createElement("div");
    taskItem.className = `task-item ${isPriority ? "priority" : ""}`;

    taskItem.innerHTML = `
      <div class="task-item-content">${task["Task Name"]}</div>
      <div class="task-meta">
        <div class="meta-item"><span class="icon">🗓️</span> ${parseDateMDY(
          fullDate
        ).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })} at ${timePlaceholder}</div>
        <div class="meta-item"><span class="category-badge" data-category="${
          task.Category
        }">${task.Category}</span></div>
        <div class="meta-item"><span class="priority-indicator" data-priority="${priorityText}">${priorityText}</span></div>
        <div class="meta-item"><span class="icon">⏰</span> 1 hour</div>
      </div>
    `;
    tasksListContainer.appendChild(taskItem);
  });
}

function getFilteredData(filter) {
  const currentRange = getPeriodBoundaries(currentMonth, filter, false);

  const currentTasks = tasksData.filter((task) => {
    const d = parseDateMDY(task.Date);
    d.setHours(0, 0, 0, 0);
    return d >= currentRange.startDate && d <= currentRange.endDate;
  });

  const currentEvents = allEvents.filter((event) => {
    const d = event.dateObj;
    return d >= currentRange.startDate && d <= currentRange.endDate;
  });

  const previousRange = getPeriodBoundaries(currentMonth, filter, true);
  const previousTasks = tasksData.filter((task) => {
    const d = parseDateMDY(task.Date);
    d.setHours(0, 0, 0, 0);
    return d >= previousRange.startDate && d <= previousRange.endDate;
  });

  return {
    currentTasks,
    currentEvents,
    previousTasks,
    startDate: currentRange.startDate,
    endDate: currentRange.endDate,
  };
}

let progressChart, categoryChart, productivityChart;

function renderProgressChart(tasks) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.Status === "Completed").length;

  const completedPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  document.getElementById(
    "progress-percent"
  ).textContent = `${completedPercentage}%`;

  const data = {
    datasets: [
      {
        data: [completedTasks, Math.max(0, totalTasks - completedTasks)],
        backgroundColor: [CHART_COLORS.primary, CHART_COLORS.primary_light],
        borderWidth: 0,
      },
    ],
  };

  const config = {
    type: "doughnut",
    data: data,
    options: {
      cutout: "85%",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    },
  };

  if (progressChart) progressChart.destroy();
  progressChart = new Chart(document.getElementById("progressCircle"), config);
}

function renderCategoryPieChart(tasks) {
  const categoryCounts = tasks.reduce((acc, task) => {
    acc[task.Category] = (acc[task.Category] || 0) + 1;
    return acc;
  }, {});

  const labels = Object.keys(categoryCounts);
  const data = Object.values(categoryCounts);
  const backgroundColors = [
    CHART_COLORS.primary,
    CHART_COLORS.accent,
    CHART_COLORS.secondary,
    CHART_COLORS.primary_light,
    CHART_COLORS.accent_light,
  ];

  const chartData = {
    labels: labels,
    datasets: [
      {
        data: data,
        backgroundColor: labels.map(
          (_, i) => backgroundColors[i % backgroundColors.length]
        ),
        hoverOffset: 4,
        borderWidth: 0,
      },
    ],
  };

  const config = {
    type: "pie",
    data: chartData,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: 0 },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => ` ${context.label}: ${context.parsed} tasks`,
          },
        },
      },
    },
  };

  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(
    document.getElementById("categoryPieChart"),
    config
  );

  const legendContainer = document.getElementById("category-legend");
  legendContainer.innerHTML = "";
  labels.forEach((label, index) => {
    const item = document.createElement("div");
    item.className = "legend-item";
    item.innerHTML = `<span class="legend-color" style="background-color: ${
      backgroundColors[index % backgroundColors.length]
    }"></span>${label}`;
    legendContainer.appendChild(item);
  });
}

function renderProductivityLineChart(
  currentTasks,
  previousTasks,
  filter,
  startDate,
  endDate
) {
  let labels = [];
  let currentCounts = {};
  let previousCounts = {};

  if (filter === "week") {
    labels = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    labels.forEach((l) => {
      currentCounts[l] = 0;
      previousCounts[l] = 0;
    });

    const dayMap = {
      0: "Su",
      1: "Mo",
      2: "Tu",
      3: "We",
      4: "Th",
      5: "Fr",
      6: "Sa",
    };

    currentTasks
      .filter((t) => t.Status === "Completed")
      .forEach((t) => {
        const d = parseDateMDY(t.Date);
        currentCounts[dayMap[d.getDay()]]++;
      });
    previousTasks
      .filter((t) => t.Status === "Completed")
      .forEach((t) => {
        const d = parseDateMDY(t.Date);
        previousCounts[dayMap[d.getDay()]]++;
      });
  } else {
    labels = ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"];
    labels.forEach((l) => {
      currentCounts[l] = 0;
      previousCounts[l] = 0;
    });

    const getWeekLabel = (date) => {
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const weekNum = Math.ceil((date.getDate() + startOfMonth.getDay()) / 7);
      return `Week ${weekNum > 5 ? 5 : weekNum}`;
    };

    currentTasks
      .filter((t) => t.Status === "Completed")
      .forEach((t) => {
        currentCounts[getWeekLabel(parseDateMDY(t.Date))]++;
      });

    previousTasks
      .filter((t) => t.Status === "Completed")
      .forEach((t) => {
        previousCounts[getWeekLabel(parseDateMDY(t.Date))]++;
      });
  }

  const currentData = labels.map((l) => currentCounts[l]);
  const previousData = labels.map((l) => previousCounts[l]);

  const data = {
    labels: labels,
    datasets: [
      {
        label: "Current Period",
        data: currentData,
        borderColor: CHART_COLORS.accent,
        backgroundColor: CHART_COLORS.accent_light,
        tension: 0.4,
        pointRadius: 5,
      },
      {
        label: "Last Period",
        data: previousData,
        borderColor: CHART_COLORS.secondary,
        backgroundColor: CHART_COLORS.secondary_light,
        tension: 0.4,
        pointRadius: 5,
      },
    ],
  };

  const config = {
    type: "line",
    data: data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } },
        x: { grid: { display: false } },
      },
      plugins: { legend: { display: true } },
    },
  };

  if (productivityChart) productivityChart.destroy();
  productivityChart = new Chart(
    document.getElementById("productivityLineChart"),
    config
  );
}

function renderCalendar(events) {
  const calendarView = document.getElementById("calendar-view");
  const headerContainer = document.getElementById("calendar-header-container");

  calendarView.innerHTML = "";
  headerContainer.innerHTML = "";

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const header = document.createElement("div");
  header.className = "calendar-header";
  
  const prevBtn = document.createElement('span');
  prevBtn.className = 'nav-prev';
  prevBtn.textContent = '«';
  prevBtn.onclick = () => {
      currentMonth.setMonth(currentMonth.getMonth() - 1);
      updateDashboard(); 
  };

  const nextBtn = document.createElement('span');
  nextBtn.className = 'nav-next';
  nextBtn.textContent = '»';
  nextBtn.onclick = () => {
      currentMonth.setMonth(currentMonth.getMonth() + 1);
      updateDashboard(); 
  };

  const title = document.createElement('span');
  title.textContent = currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  header.appendChild(prevBtn);
  header.appendChild(title);
  header.appendChild(nextBtn);
  
  headerContainer.appendChild(header); 

  const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  weekdays.forEach((day) => {
    const dayEl = document.createElement("div");
    dayEl.className = "calendar-weekday";
    dayEl.textContent = day;
    calendarView.appendChild(dayEl);
  });

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const lastDateOfMonth = new Date(year, month + 1, 0).getDate();
  const eventDates = new Set(events.map((e) => e.dateObj.getDate()));

  for (let i = 0; i < firstDayOfMonth; i++) {
    const dateEl = document.createElement("div");
    dateEl.className = "calendar-date outside-month";
    calendarView.appendChild(dateEl);
  }

  for (let date = 1; date <= lastDateOfMonth; date++) {
    const dateEl = document.createElement("div");
    let classes = ["calendar-date"];
    const thisDateObj = new Date(year, month, date);
    
    if (thisDateObj.toDateString() === today.toDateString()) {
      classes.push("current-date");
    }
    if (eventDates.has(date)) {
      classes.push("has-event");
    }

    dateEl.className = classes.join(" ");
    dateEl.textContent = date;
    
    dateEl.addEventListener("click", () => {
      document.querySelectorAll(".calendar-date").forEach((d) => d.classList.remove("selected"));
      dateEl.classList.add("selected");
      
      const filterStr = `${thisDateObj.getMonth()+1}/${thisDateObj.getDate()}/${thisDateObj.getFullYear()}`;
      renderUpcomingEvents(allEvents, filterStr);
    });

    calendarView.appendChild(dateEl);
  }
  
  renderUpcomingEvents(events); 
}

function renderUpcomingEvents(events, selectedDateStr = null) {
  const upcomingList = document.getElementById("upcoming-events-list");
  upcomingList.innerHTML = "";

  let displayEvents = events;

  if (selectedDateStr) {
    displayEvents = events.filter((e) => {
      const d = e.dateObj;
      const dStr = `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
      return dStr === selectedDateStr;
    });
  } else {
    displayEvents = events
      .filter(
        (e) =>
          e.dateObj.getTime() >= today.getTime() &&
          e.dateObj.getMonth() === currentMonth.getMonth() &&
          e.dateObj.getFullYear() === currentMonth.getFullYear()
      )
      .slice(0, 5);
  }

  if (displayEvents.length === 0) {
    upcomingList.innerHTML =
      '<p style="text-align:center; color:var(--disabled); padding:20px; font-size:0.9rem;">No events found.</p>';
    return;
  }

  displayEvents.forEach((event) => {
    const d = event.dateObj;
    const day = String(d.getDate()).padStart(2, "0");
    const month = d
      .toLocaleDateString("en-US", { month: "short" })
      .toUpperCase();

    const el = document.createElement("div");
    el.className = "event-item";
    el.innerHTML = `
      <div class="event-date-box ${event.type.toLowerCase()}">
        <span class="event-day">${day}</span>
        <span class="event-month">${month}</span>
      </div>
      <div class="event-details">
        <p>${event.name}</p>
      </div>
    `;
    upcomingList.appendChild(el);
  });
}

function updateDashboard() {
  const filter = document.getElementById("time-filter").value;

  const data = getFilteredData(filter);

  renderProgressChart(data.currentTasks);
  renderCategoryPieChart(data.currentTasks);
  renderProductivityLineChart(
    data.currentTasks,
    data.previousTasks,
    filter,
    data.startDate,
    data.endDate
  );
  renderCalendar(data.currentEvents);
}

function initializeDashboard() {
  updateDashboard();

  document.querySelectorAll(".menu-item").forEach((item) => {
    item.addEventListener("click", (e) => {
      const viewId = e.currentTarget.dataset.view;
      if (viewId) {
        e.preventDefault();
        switchView(viewId);
      }
    });
  });

  document
    .getElementById("time-filter")
    .addEventListener("change", updateDashboard);
}

loadData();
