const initial = {
  goals: { calories: 2000, protein: 110, carbs: 220, fat: 65, minutes: 300 },
  profile: { sex: "average", age: "", height: "", weight: "", targetWeight: "", direction: "maintain", activity: "1.375" },
  intake: { calories: 1240, protein: 58, carbs: 128, fat: 41 },
  burn: 360,
  week: [28, 42, 0, 55, 35, 0, 55],
  sessions: 4,
  records: [
    { id: "seed-workout-run", name: "晨間慢跑", activity: "跑步", detail: "跑步 · 30 分鐘", minutes: 30, weight: 60, calories: 225, icon: "↗" },
    { id: "seed-workout-walk", name: "午休散步", activity: "快走", detail: "快走 · 22 分鐘", minutes: 22, weight: 60, calories: 75, icon: "⌁" },
    { id: "seed-workout-yoga", name: "伸展瑜伽", activity: "瑜伽", detail: "瑜伽 · 20 分鐘", minutes: 20, weight: 60, calories: 60, icon: "✳" },
  ],
  meals: [
    { id: "seed-meal-salad", name: "雞胸肉藜麥沙拉", type: "午餐", serving: "1 份", detail: "午餐 · 1 份", calories: 420, protein: 25, carbs: 36, fat: 18, icon: "🥗" },
    { id: "seed-meal-banana", name: "香蕉與無糖豆漿", type: "點心", serving: "1 份", detail: "點心 · 1 份", calories: 230, protein: 9, carbs: 36, fat: 5, icon: "🍌" },
    { id: "seed-meal-salmon", name: "鮭魚酪梨吐司", type: "早餐", serving: "1 份", detail: "早餐 · 1 份", calories: 390, protein: 18, carbs: 40, fat: 18, icon: "🍞" },
    { id: "seed-meal-oats", name: "燕麥優格杯", type: "早餐", serving: "1 份", detail: "早餐 · 1 份", calories: 200, protein: 6, carbs: 16, fat: 0, icon: "🥣" },
  ],
};
function isoLocalDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function dateOffset(offset) {
  const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() + offset); return isoLocalDate(date);
}
function makeId(prefix = "entry") { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
function buildSampleActivityEntries() {
  const entries = [], todayIndex = (new Date().getDay() + 6) % 7;
  const add = (date, name, minutes, calories = Math.round(minutes * 6.5)) => entries.push({ date, name, minutes, calories });
  const currentWeek = [28, 42, 0, 73, 0, 0, 0];
  currentWeek.forEach((minutes, weekday) => { if (weekday < todayIndex && minutes) add(dateOffset(weekday - todayIndex), "日常運動", minutes); });
  initial.records.forEach(item => {
    const minutes = Number(item.detail.match(/(\d+)\s*分鐘/)?.[1] || 0);
    entries.push({ id: item.id, date: dateOffset(0), name: item.name, minutes, calories: item.calories });
  });
  const activities = ["慢跑", "肌力訓練", "快走", "瑜伽"];
  for (let week = 1; week <= 20; week += 1) {
    [1, 3, 5].forEach((weekday, i) => {
      const minutes = 28 + ((week * 11 + i * 17) % 34);
      entries.push({ id: `demo-${week}-${i}`, date: dateOffset(weekday - todayIndex - week * 7), name: activities[(week + i) % activities.length], minutes, calories: Math.round(minutes * 6.5) });
    });
  }
  return entries;
}
initial.activityEntries = buildSampleActivityEntries();
function migrateActivityEntries(saved) {
  const todayIndex = (new Date().getDay() + 6) % 7, entries = [];
  (saved.records || []).forEach(item => {
    const minutes = Number(item.detail?.match(/(\d+)\s*分鐘/)?.[1] || 0);
    if (minutes) entries.push({ id: item.id, date: dateOffset(0), name: item.name, minutes, calories: item.calories || 0 });
  });
  (saved.week || []).forEach((minutes, weekday) => {
    if (weekday < todayIndex && minutes > 0) entries.push({ date: dateOffset(weekday - todayIndex), name: "運動紀錄", minutes, calories: Math.round(minutes * 6.5) });
  });
  return entries;
}
const storedState = JSON.parse(localStorage.getItem("riri-health-v1") || "null");
const state = storedState || initial;
state.profile ||= { ...initial.profile };
if (!Array.isArray(state.activityEntries)) state.activityEntries = migrateActivityEntries(state);
state.records ||= [];
state.meals ||= [];
state.records.forEach((record, index) => {
  record.id ||= `legacy-workout-${index}-${Date.now().toString(36)}`;
  record.minutes ||= Number(record.detail?.match(/(\d+)\s*分鐘/)?.[1] || 0);
  record.activity ||= record.detail?.split(" · ")[0] || "其他活動";
  record.weight ||= Number(state.profile.weight || 0) || 60;
});
state.records.forEach(record => {
  const match = state.activityEntries.find(entry => entry.id === record.id) || state.activityEntries.find(entry => !entry.id && entry.date === dateOffset(0) && Number(entry.minutes || 0) === Number(record.minutes || 0) && Number(entry.calories || 0) === Number(record.calories || 0));
  if (match) match.id = record.id;
});
state.meals.forEach((meal, index) => { meal.id ||= `legacy-meal-${index}-${Date.now().toString(36)}`; });
const mealsMissingMacros = state.meals.filter(meal => !["protein", "carbs", "fat"].every(key => meal[key] !== undefined && meal[key] !== null && Number.isFinite(Number(meal[key]))));
if (mealsMissingMacros.length) {
  ["protein", "carbs", "fat"].forEach(key => {
    const known = state.meals.filter(meal => !mealsMissingMacros.includes(meal)).reduce((sum, meal) => sum + Number(meal[key] || 0), 0);
    const remaining = Math.max(0, Number(state.intake[key] || 0) - known);
    const calorieWeight = mealsMissingMacros.reduce((sum, meal) => sum + Number(meal.calories || 0), 0) || mealsMissingMacros.length;
    let assigned = 0;
    mealsMissingMacros.forEach((meal, index) => {
      const value = index === mealsMissingMacros.length - 1 ? remaining - assigned : Math.round(remaining * (Number(meal.calories || 0) || 1) / calorieWeight * 10) / 10;
      meal[key] = value; assigned += value;
    });
  });
}
const foods = [
  { name: "雞胸肉", icon: "🍗", calories: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: "白飯", icon: "🍚", calories: 130, protein: 2.4, carbs: 28, fat: 0.3 },
  { name: "茶葉蛋", icon: "🥚", calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3 },
  { name: "香蕉", icon: "🍌", calories: 89, protein: 1.1, carbs: 23, fat: 0.3 },
  { name: "無糖豆漿", icon: "🥛", calories: 33, protein: 3.3, carbs: 1.8, fat: 1.8 },
  { name: "鮭魚", icon: "🐟", calories: 208, protein: 20, carbs: 0, fat: 13 },
  { name: "地瓜", icon: "🍠", calories: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  { name: "酪梨", icon: "🥑", calories: 160, protein: 2, carbs: 8.5, fat: 14.7 },
  { name: "燕麥", icon: "🥣", calories: 389, protein: 16.9, carbs: 66, fat: 6.9 },
  { name: "原味優格", icon: "🥣", calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3 },
  { name: "花椰菜", icon: "🥦", calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4 },
];
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const number = (value) => Number(value || 0);
const comma = (value) => Math.round(value).toLocaleString("zh-TW");
const save = () => localStorage.setItem("riri-health-v1", JSON.stringify(state));
const toast = (message) => { const el = $("#toast"); el.textContent = message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2400); };
let activityRange = "week";
let editingWorkoutId = null;
let editingMealId = null;

function render() {
  const calorieOver = state.intake.calories > state.goals.calories;
  document.body.classList.toggle("calorie-over", calorieOver);
  $("#calorieValue").textContent = comma(state.intake.calories);
  $("#intakeValue").textContent = comma(state.intake.calories);
  $("#burnValue").textContent = comma(state.burn);
  $("#calorieGoalValue").textContent = comma(state.goals.calories);
  const caloriePct = Math.min(100, state.intake.calories / state.goals.calories * 100);
  const ringColor = calorieOver ? "#c85e62" : "#e78a58";
  const ringRest = calorieOver ? "#f2d9d9" : "#f7e8dd";
  $("#calorieRing").style.background = `conic-gradient(${ringColor} 0deg ${caloriePct * 3.6}deg,${ringRest} ${caloriePct * 3.6}deg 360deg)`;
  $("#calorieRing").setAttribute("aria-label", `今日攝取 ${comma(state.intake.calories)}，目標 ${comma(state.goals.calories)} 大卡`);
  const remaining = state.goals.calories - state.intake.calories;
  $("#remainingNote").textContent = remaining >= 0 ? `距離每日目標還有 ${comma(remaining)} kcal` : `已超出每日目標 ${comma(Math.abs(remaining))} kcal`;
  [["protein", "protein"], ["carbs", "carbs"], ["fat", "fat"]].forEach(([key]) => {
    $(`#${key}Value`).textContent = comma(state.intake[key]);
    $(`#${key}GoalValue`).textContent = comma(state.goals[key]);
    $(`#${key}Bar`).style.width = `${Math.min(100, state.intake[key] / state.goals[key] * 100)}%`;
  });
  const currentWeekEntries = entriesForWeek(new Date());
  const weekTotal = currentWeekEntries.reduce((sum, item) => sum + number(item.minutes), 0);
  const weekSessions = currentWeekEntries.length;
  $("#weeklyGoalValue").textContent = comma(state.goals.minutes);
  $("#goalMinutes").textContent = comma(weekTotal);
  $("#goalTotal").textContent = comma(state.goals.minutes);
  $("#weeklyProgress").style.width = `${Math.min(100, weekTotal / state.goals.minutes * 100)}%`;
  $("#sessionCount").textContent = comma(weekSessions);
  $("#sessionProgress").style.width = `${Math.min(100, weekSessions / 5 * 100)}%`;
  renderChart(); renderRecords(); renderMeals();
}
function startOfWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}
function entriesForWeek(date) {
  const start = startOfWeek(date), startKey = isoLocalDate(start);
  const end = new Date(start); end.setDate(end.getDate() + 7);
  const endKey = isoLocalDate(end);
  return state.activityEntries.filter(entry => entry.date >= startKey && entry.date < endKey);
}
function renderChart() {
  const entries = state.activityEntries.filter(entry => entry.date && Number.isFinite(Date.parse(`${entry.date}T12:00:00`)));
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const todayKey = isoLocalDate(today);
  let buckets = [], periodLabel = "本週", unitLabel = "每日運動時間", rangeNote = "每週累積";
  if (activityRange === "week") {
    const start = startOfWeek(today), dayNames = ["一", "二", "三", "四", "五", "六", "日"];
    buckets = dayNames.map((label, index) => {
      const date = new Date(start); date.setDate(date.getDate() + index); const key = isoLocalDate(date);
      return { key, label, entries: entries.filter(entry => entry.date === key) };
    });
    periodLabel = "本週"; unitLabel = "每日運動時間"; rangeNote = "依每日分鐘數累積";
  } else if (activityRange === "month") {
    buckets = Array.from({ length: 4 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth() - 3 + index, 1, 12);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const label = date.getFullYear() === today.getFullYear() ? `${date.getMonth() + 1}月` : `${String(date.getFullYear()).slice(-2)}/${date.getMonth() + 1}`;
      return { key, label, entries: entries.filter(entry => entry.date.startsWith(key)) };
    });
    periodLabel = "近四個月"; unitLabel = "每月運動時間"; rangeNote = "最近四個月累積";
  } else {
    const oldestKey = entries.length ? entries.reduce((oldest, entry) => entry.date < oldest ? entry.date : oldest, todayKey) : todayKey;
    const oldest = new Date(`${oldestKey}T12:00:00`);
    let cursor = new Date(oldest.getFullYear(), oldest.getMonth(), 1, 12);
    const endMonth = new Date(today.getFullYear(), today.getMonth(), 1, 12);
    while (cursor <= endMonth) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({ key, label: cursor.getFullYear() === today.getFullYear() ? `${cursor.getMonth() + 1}月` : `${String(cursor.getFullYear()).slice(-2)}/${cursor.getMonth() + 1}`, entries: entries.filter(entry => entry.date.startsWith(key)) });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    periodLabel = "累積"; unitLabel = "每月運動時間"; rangeNote = `自 ${oldest.getFullYear()}/${oldest.getMonth() + 1} 開始`;
  }
  const values = buckets.map(bucket => bucket.entries.reduce((sum, entry) => sum + number(entry.minutes), 0));
  const totalMinutes = values.reduce((sum, value) => sum + value, 0);
  const sessionCount = buckets.reduce((sum, bucket) => sum + bucket.entries.length, 0);
  const peak = Math.max(0, ...values), scale = Math.max(30, Math.ceil(peak / 30) * 30);
  $("#rangeMinutes").textContent = comma(totalMinutes);
  $("#rangeSessions").textContent = comma(sessionCount);
  $("#activityRangeLabel").textContent = `${periodLabel}運動時間`;
  $("#sessionRangeLabel").textContent = `${periodLabel}完成活動`;
  $("#chartLegendLabel").textContent = unitLabel;
  $("#chartRangeLabel").textContent = rangeNote;
  if (activityRange === "week") {
    const remaining = Math.max(0, state.goals.minutes - totalMinutes);
    $("#rangeInsight").textContent = remaining ? `距離每週目標 ${comma(remaining)} 分鐘` : "已達成本週目標";
    $("#rangeInsightNote").textContent = `每週目標 ${comma(state.goals.minutes)} 分鐘`;
  } else {
    $("#rangeInsight").textContent = activityRange === "month" ? `${today.getFullYear()}年${today.getMonth() + 1}月` : `${state.activityEntries.length} 筆運動紀錄`;
    $("#rangeInsightNote").textContent = activityRange === "month" ? "當前月份" : rangeNote;
  }
  const ticks = [scale, Math.round(scale * 2 / 3), Math.round(scale / 3), 0];
  $("#chartYLabels").innerHTML = ticks.map(value => `<span>${comma(value)}</span>`).join("");
  const chartWidth = buckets.length * (buckets.length > 14 ? 44 : 25);
  $("#chartMain").style.setProperty("--chart-content-width", `${chartWidth}px`);
  const dayNames = ["一", "二", "三", "四", "五", "六", "日"];
  $("#weekChart").setAttribute("aria-label", `${periodLabel}運動分鐘數`);
  $("#weekChart").innerHTML = buckets.map((bucket, index) => {
    const value = values[index], height = Math.max(0, Math.min(100, value / scale * 100));
    const isToday = activityRange === "week" && bucket.key === todayKey;
    const label = activityRange === "week" ? dayNames[index] : bucket.label;
    return `<div class="bar-column ${isToday ? "today-column" : ""}" aria-label="${bucket.label} ${comma(value)} 分鐘"><div class="bar-track"><span class="bar-fill ${isToday ? "today" : ""}" style="--bar-height:${height}%"></span></div><span class="bar-label">${label}</span></div>`;
  }).join("");
}
function renderRecords() {
  $("#recordList").innerHTML = state.records.length ? state.records.slice(0, 4).map(item => `<div class="record-item" data-edit-workout="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="編輯運動紀錄：${escapeHtml(item.name)}"><div class="record-icon" aria-hidden="true">${activityIcon(item.activity || item.detail?.split(" · ")[0])}</div><div class="item-main"><b>${escapeHtml(item.name)}</b><span>${escapeHtml(item.detail)}</span></div><div class="item-value"><b>-${comma(item.calories)} kcal</b><span>已完成</span></div></div>`).join("") : `<div class="empty-state">還沒有運動紀錄，開始記錄今天的活動吧。</div>`;
}
function renderMeals() {
  $("#mealList").innerHTML = state.meals.length ? state.meals.slice(0, 4).map(item => `<div class="meal-item" data-edit-meal="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="編輯飲食紀錄：${escapeHtml(item.name)}"><div class="meal-icon">${item.icon || "◉"}</div><div class="item-main"><b>${escapeHtml(item.name)}</b><span>${escapeHtml(item.detail)}</span></div><div class="item-value"><b>${comma(item.calories)} kcal</b><span>已記錄</span></div></div>`).join("") : `<div class="empty-state">還沒有飲食紀錄，搜尋食物或手動新增。</div>`;
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }
function activityIcon(activity) {
  return ({ "跑步": "🏃", "快走": "🚶", "騎自行車": "🚴", "重量訓練": "🏋️", "瑜伽": "🧘", "游泳": "🏊", "其他活動": "🤸" })[activity] || "🏅";
}
function openDialog(name) { $(`#${name}Dialog`).showModal(); }
function closeDialogs() { $$("dialog[open]").forEach(dialog => dialog.close()); }
function renderFoodOptions(query = "") {
  const filtered = foods.filter(food => food.name.includes(query.trim()));
  $("#foodResults").innerHTML = filtered.length ? filtered.map((food, index) => `<button type="button" class="food-option" data-food="${index}"><span class="food-emoji">${food.icon}</span><span><b>${food.name}</b><small>每 100 克 · 蛋白質 ${food.protein}g</small></span><span class="food-kcal">${food.calories} kcal</span></button>`).join("") : `<div class="empty-state">找不到這項食物，試試手動輸入營養數值。</div>`;
}
function setMealMode(mode) {
  $$(".meal-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.mealTab === mode));
  $("#searchMode").classList.toggle("hidden", mode !== "search");
  $("#manualMode").classList.toggle("hidden", mode !== "manual");
}
function mealTypeNow() {
  const hour = new Date().getHours();
  return hour < 10 ? "早餐" : hour < 14 ? "午餐" : hour < 17 ? "點心" : "晚餐";
}
function addMeal(meal) {
  state.meals.unshift({ id: makeId("meal"), name: meal.name, type: meal.type, serving: meal.serving, detail: `${meal.type} · ${meal.serving}`, calories: number(meal.calories), protein: number(meal.protein), carbs: number(meal.carbs), fat: number(meal.fat), icon: meal.icon || "◉" });
  recalculateIntake();
  save(); render(); closeDialogs(); toast("飲食紀錄已新增，營養進度已更新");
}
function recalculateIntake() {
  ["calories", "protein", "carbs", "fat"].forEach(key => {
    state.intake[key] = Math.round(state.meals.reduce((sum, meal) => sum + number(meal[key]), 0) * 10) / 10;
  });
}
function openWorkoutEditor(record = null) {
  const form = $("#workoutForm");
  editingWorkoutId = record?.id || null;
  form.reset();
  $("#workoutDialogTitle").textContent = record ? "更改運動紀錄" : "記錄一場運動";
  $("#saveWorkoutButton").innerHTML = record ? '儲存修改 <span>→</span>' : '儲存運動紀錄 <span>→</span>';
  $("#deleteWorkoutButton").classList.toggle("hidden", !record);
  if (record) {
    const activity = record.activity || record.detail?.split(" · ")[0] || "跑步";
    if ([...$("#activitySelect").options].some(option => option.value === activity)) $("#activitySelect").value = activity;
    form.elements.recordName.value = record.name || "";
    form.elements.duration.value = record.minutes || Number(record.detail?.match(/(\d+)\s*分鐘/)?.[1] || 30);
    form.elements.calories.value = number(record.calories);
  } else {
    form.elements.calories.value = Math.round(updateEstimate());
  }
  updateEstimate();
  openDialog("workout");
}
function openMealEditor(meal = null) {
  const form = $("#mealForm");
  editingMealId = meal?.id || null;
  form.reset();
  $(".meal-tabs").classList.toggle("hidden", Boolean(meal));
  $("#mealDialogTitle").textContent = meal ? "更改飲食紀錄" : "記錄飲食";
  $("#saveManualMeal").innerHTML = meal ? '儲存修改 <span>→</span>' : '新增飲食紀錄 <span>→</span>';
  $("#deleteMealButton").classList.toggle("hidden", !meal);
  if (meal) {
    setMealMode("manual");
    form.elements.mealName.value = meal.name || "";
    form.elements.calories.value = number(meal.calories);
    form.elements.protein.value = number(meal.protein);
    form.elements.carbs.value = number(meal.carbs);
    form.elements.fat.value = number(meal.fat);
    form.elements.serving.value = meal.serving || meal.detail?.split(" · ")[1] || "1 份";
    form.elements.mealType.value = meal.type || meal.detail?.split(" · ")[0] || "午餐";
  } else {
    setMealMode("search");
    $("#selectedFood").classList.add("hidden");
    $("#foodSearch").value = "";
    renderFoodOptions();
  }
  openDialog("meal");
}
function updateEstimate() {
  const form = $("#workoutForm");
  const option = $("#activitySelect").selectedOptions[0];
  const weight = number(state.profile.weight);
  if (weight < 25 || weight > 250) {
    $("#estimateCalories").textContent = "需先設定體重";
    $("#workoutWeightNote").textContent = "尚未設定有效體重，請先填寫個人資料";
    return 0;
  }
  $("#workoutWeightNote").textContent = `使用個人資料體重 ${comma(weight)} kg`;
  const calories = number(option.dataset.met) * 3.5 * weight / 200 * number(form.elements.duration.value);
  $("#estimateCalories").textContent = `約 ${comma(calories)} kcal`;
  return calories;
}
let calculatedSuggestion = null;
function calculateGoalSuggestion() {
  const form = $("#goalsForm");
  const age = number(form.elements.age.value);
  const height = number(form.elements.height.value);
  const weight = number(form.elements.weight.value);
  const requestedTargetWeight = number(form.elements.targetWeight.value);
  const targetWeight = requestedTargetWeight || weight;
  const activity = number(form.elements.activity.value);
  const sex = form.elements.sex.value;
  const direction = form.elements.direction.value;
  if (age < 18 || age > 100 || height < 130 || height > 220 || weight < 30 || weight > 250 || (requestedTargetWeight && (requestedTargetWeight < 30 || requestedTargetWeight > 250))) {
    toast("請填入有效的年齡、身高與體重"); return null;
  }
  const sexAdjustment = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  const bmr = 10 * weight + 6.25 * height - 5 * age + sexAdjustment;
  const tdee = bmr * activity;
  let calories = tdee;
  if (direction === "lose") {
    const minimum = sex === "male" ? 1500 : 1200;
    const deficit = Math.min(500, Math.max(250, tdee * 0.15));
    calories = Math.min(tdee, Math.max(minimum, tdee - deficit));
  } else if (direction === "gain") {
    calories = tdee + Math.min(300, tdee * 0.1);
  }
  calories = Math.round(calories / 10) * 10;
  const proteinShare = direction === "maintain" ? 1.4 : 1.6;
  const protein = Math.round(Math.min(targetWeight * proteinShare, calories * 0.35 / 4));
  const fat = Math.round(calories * 0.27 / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  calculatedSuggestion = { calories, protein, carbs, fat, bmr: Math.round(bmr), tdee: Math.round(tdee) };
  $("#suggestedCalories").textContent = comma(calories);
  $("#suggestedProtein").textContent = comma(protein);
  $("#suggestedCarbs").textContent = comma(carbs);
  $("#suggestedFat").textContent = comma(fat);
  $("#suggestionMethod").textContent = `基礎代謝約 ${comma(bmr)} kcal × 活動係數 ${activity}；依「${form.elements.direction.selectedOptions[0].textContent}」方向調整`;
  $("#suggestionPanel").classList.remove("hidden");
  return calculatedSuggestion;
}

$("#todayLabel").textContent = new Intl.DateTimeFormat("zh-TW", { month: "long", day: "numeric", weekday: "long" }).format(new Date());
render();
renderFoodOptions();
switchView(location.hash === "#movement" ? "movement" : "overview", false);
$("#foodSearch").addEventListener("input", event => renderFoodOptions(event.target.value));
$("#foodResults").addEventListener("click", event => {
  const button = event.target.closest("[data-food]"); if (!button) return;
  const food = foods[number(button.dataset.food)];
  const selected = $("#selectedFood");
  selected.classList.remove("hidden");
  selected.innerHTML = `<div class="selected-head"><span>${food.icon}</span><div><b>${food.name}</b><small>每 100 克 · 資料為估算值</small></div><span class="selected-kcal" id="selectedKcal">${food.calories} kcal</span></div><div class="form-row"><label>份量<input id="foodGrams" type="number" min="1" max="3000" value="100"><small>克</small></label><label>餐別<select id="foodMealType"><option>${mealTypeNow()}</option><option>早餐</option><option>午餐</option><option>晚餐</option><option>點心</option></select></label></div><button type="button" class="button button-primary button-full" id="addSelectedFood">新增這份食物 <span>→</span></button>`;
  const grams = $("#foodGrams", selected);
  grams.addEventListener("input", () => { $("#selectedKcal").textContent = `${comma(food.calories * number(grams.value) / 100)} kcal`; });
  $("#addSelectedFood", selected).addEventListener("click", () => {
    const multiplier = number(grams.value) / 100;
    if (!number(grams.value)) return toast("請輸入有效的份量");
    addMeal({ ...Object.fromEntries(["calories", "protein", "carbs", "fat"].map(key => [key, Math.round(food[key] * multiplier)])), name: food.name, type: $("#foodMealType").value, serving: `${comma(grams.value)} 克`, icon: food.icon });
    selected.classList.add("hidden"); $("#foodSearch").value = ""; renderFoodOptions();
  });
});

$$("[data-open]").forEach(button => button.addEventListener("click", () => {
  const name = button.dataset.open;
  if (name === "meal") return openMealEditor();
  if (name === "workout") return openWorkoutEditor();
  if (name === "goals") {
    closeDialogs();
    const form = $("#goalsForm");
    Object.entries(state.goals).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
    Object.entries(state.profile).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
    calculatedSuggestion = null;
    $("#suggestionPanel").classList.add("hidden");
  }
  openDialog(name);
}));
$("#recordList").addEventListener("click", event => {
  const button = event.target.closest("[data-edit-workout]"); if (!button) return;
  const record = state.records.find(item => item.id === button.dataset.editWorkout);
  if (record) openWorkoutEditor(record);
});
$("#recordList").addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const row = event.target.closest("[data-edit-workout]"); if (!row) return;
  event.preventDefault();
  const record = state.records.find(item => item.id === row.dataset.editWorkout);
  if (record) openWorkoutEditor(record);
});
$("#mealList").addEventListener("click", event => {
  const button = event.target.closest("[data-edit-meal]"); if (!button) return;
  const meal = state.meals.find(item => item.id === button.dataset.editMeal);
  if (meal) openMealEditor(meal);
});
$("#mealList").addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const row = event.target.closest("[data-edit-meal]"); if (!row) return;
  event.preventDefault();
  const meal = state.meals.find(item => item.id === row.dataset.editMeal);
  if (meal) openMealEditor(meal);
});
$$("[data-close]").forEach(button => button.addEventListener("click", closeDialogs));
$$("dialog").forEach(dialog => dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); }));
$$(".meal-tab").forEach(tab => tab.addEventListener("click", () => setMealMode(tab.dataset.mealTab)));

const syncWorkoutEstimate = () => {
  const estimate = Math.round(updateEstimate());
  if (!editingWorkoutId) $("#workoutForm").elements.calories.value = estimate;
};
$("#activitySelect").addEventListener("change", syncWorkoutEstimate);
$("#workoutForm").elements.duration.addEventListener("input", syncWorkoutEstimate);
$("#recalculateWorkoutCalories").addEventListener("click", () => { $("#workoutForm").elements.calories.value = Math.round(updateEstimate()); });
$("#workoutForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget, option = $("#activitySelect").selectedOptions[0];
  const minutes = number(form.elements.duration.value), weight = number(state.profile.weight);
  if (minutes < 1) return toast("請確認運動時間");
  if (weight < 25 || weight > 250) return toast("請先到個人資料設定填入有效體重");
  if (form.elements.calories.value === "") form.elements.calories.value = Math.round(updateEstimate());
  const calories = number(form.elements.calories.value), name = form.elements.recordName.value.trim() || `${option.value}訓練`;
  const today = (new Date().getDay() + 6) % 7;
  if (editingWorkoutId) {
    const record = state.records.find(item => item.id === editingWorkoutId);
    if (!record) return toast("找不到這筆運動紀錄，請重新整理後再試");
    const previousMinutes = number(record.minutes), previousCalories = number(record.calories);
    state.burn = Math.max(0, state.burn + calories - previousCalories);
    state.week[today] = Math.max(0, state.week[today] + minutes - previousMinutes);
    Object.assign(record, { name, activity: option.value, detail: `${option.value} · ${minutes} 分鐘`, minutes, weight, calories, icon: activityIcon(option.value) });
    let entry = state.activityEntries.find(item => item.id === editingWorkoutId);
    if (!entry) entry = state.activityEntries.find(item => item.date === dateOffset(0) && number(item.minutes) === previousMinutes && number(item.calories) === previousCalories);
    if (entry) Object.assign(entry, { id: editingWorkoutId, name, minutes, calories });
    else state.activityEntries.push({ id: editingWorkoutId, date: dateOffset(0), name, minutes, calories });
    toast("運動紀錄已更改，上方消耗與累積已更新");
  } else {
    const id = makeId("workout");
    state.burn += calories; state.sessions += 1; state.week[today] += minutes;
    state.activityEntries.push({ id, date: dateOffset(0), name, minutes, calories });
    state.records.unshift({ id, name, activity: option.value, detail: `${option.value} · ${minutes} 分鐘`, minutes, weight, calories, icon: activityIcon(option.value) });
    toast(`已記錄 ${minutes} 分鐘，消耗 ${comma(calories)} kcal`);
  }
  editingWorkoutId = null;
  save(); render(); closeDialogs(); form.reset(); updateEstimate();
});
$("#deleteWorkoutButton").addEventListener("click", () => {
  const record = state.records.find(item => item.id === editingWorkoutId);
  if (!record || !window.confirm(`確定刪除「${record.name}」這筆運動紀錄？相關熱量和運動累積也會更新。`)) return;
  let entryIndex = state.activityEntries.findIndex(item => item.id === editingWorkoutId);
  if (entryIndex < 0) entryIndex = state.activityEntries.findIndex(item => item.date === dateOffset(0) && number(item.minutes) === number(record.minutes) && number(item.calories) === number(record.calories));
  if (entryIndex >= 0) state.activityEntries.splice(entryIndex, 1);
  state.burn = Math.max(0, state.burn - number(record.calories));
  const today = (new Date().getDay() + 6) % 7;
  state.week[today] = Math.max(0, number(state.week[today]) - number(record.minutes));
  state.sessions = Math.max(0, state.sessions - 1);
  state.records = state.records.filter(item => item.id !== editingWorkoutId);
  editingWorkoutId = null; save(); render(); closeDialogs(); toast("運動紀錄已刪除，熱量與累積已更新");
});
$("#saveManualMeal").addEventListener("click", () => {
  const form = $("#mealForm"), name = form.elements.mealName.value.trim();
  if (!name) return toast("請先填入餐點名稱");
  if (["calories", "protein", "carbs", "fat"].some(key => form.elements[key].value === "")) return toast("請填完整熱量與營養數值；沒有的項目可填 0");
  for (const key of ["calories", "protein", "carbs", "fat"]) if (!form.elements[key].checkValidity()) return form.elements[key].reportValidity();
  const mealData = { name, calories: number(form.elements.calories.value), protein: number(form.elements.protein.value), carbs: number(form.elements.carbs.value), fat: number(form.elements.fat.value), type: form.elements.mealType.value, serving: form.elements.serving.value.trim() || "1 份", icon: "◉" };
  if (editingMealId) {
    const index = state.meals.findIndex(item => item.id === editingMealId);
    if (index < 0) return toast("找不到這筆飲食紀錄，請重新整理後再試");
    state.meals[index] = { ...state.meals[index], ...mealData, icon: state.meals[index].icon || mealData.icon, id: editingMealId, detail: `${mealData.type} · ${mealData.serving}` };
    recalculateIntake(); save(); render(); closeDialogs(); toast("飲食紀錄已更改，上方熱量與營養進度已更新");
  } else {
    addMeal(mealData);
  }
  editingMealId = null; form.reset();
});
$("#deleteMealButton").addEventListener("click", () => {
  const meal = state.meals.find(item => item.id === editingMealId);
  if (!meal || !window.confirm(`確定刪除「${meal.name}」這筆飲食紀錄？每日熱量和營養進度也會更新。`)) return;
  state.meals = state.meals.filter(item => item.id !== editingMealId);
  recalculateIntake(); editingMealId = null; save(); render(); closeDialogs(); toast("飲食紀錄已刪除，每日熱量與營養進度已更新");
});
$("#calculateGoals").addEventListener("click", calculateGoalSuggestion);
$("#applySuggestion").addEventListener("click", () => {
  if (!calculatedSuggestion) return;
  const form = $("#goalsForm");
  Object.entries(calculatedSuggestion).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
  toast("已帶入建議數值；確認後儲存目標");
});
$("#goalsForm").addEventListener("submit", event => {
  event.preventDefault(); const form = event.currentTarget;
  ["calories", "protein", "carbs", "fat", "minutes"].forEach(key => state.goals[key] = number(form.elements[key].value));
  ["sex", "age", "height", "weight", "targetWeight", "direction", "activity"].forEach(key => state.profile[key] = form.elements[key].value);
  save(); render(); closeDialogs(); toast("個人目標已更新");
});
document.addEventListener("keydown", event => {
  if (event.target.matches('input[type="number"]') && (event.key === "ArrowUp" || event.key === "ArrowDown")) event.preventDefault();
});
document.addEventListener("wheel", event => {
  if (event.target.matches('input[type="number"]')) event.target.blur();
});
function switchView(view, updateAddress = true) {
  const selected = view === "movement" ? "movement" : "overview";
  $$('[data-view-panel]').forEach(panel => panel.classList.toggle("hidden", panel.dataset.viewPanel !== selected));
  $$('[data-section]').forEach(link => {
    const active = link.dataset.section === selected;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });
  $("#currentSectionLabel").textContent = selected === "movement" ? "運動紀錄" : "今日總覽";
  if (updateAddress && location.hash !== `#${selected}`) history.replaceState(null, "", `#${selected}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$$('[data-section]').forEach(link => link.addEventListener("click", event => {
  event.preventDefault(); switchView(link.dataset.section);
}));
$(".brand").addEventListener("click", event => { event.preventDefault(); switchView("overview"); });
$$('[data-range]').forEach(button => button.addEventListener("click", () => {
  activityRange = button.dataset.range;
  $$('[data-range]').forEach(item => { const selected = item === button; item.classList.toggle("active", selected); item.setAttribute("aria-pressed", String(selected)); });
  renderChart();
}));
