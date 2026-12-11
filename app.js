import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { get, getDatabase, ref, set } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const initial = {
  goals: { calories: 2000, protein: 110, carbs: 220, fat: 65, minutes: 300 },
  profile: { sex: "average", age: "", height: "", weight: "", targetWeight: "", direction: "maintain", activity: "1.375" },
  intake: { calories: 0, protein: 0, carbs: 0, fat: 0 },
  burn: 0,
  week: Array(7).fill(0),
  sessions: 0,
  records: [],
  meals: [],
  activityEntries: [],
};
function isoLocalDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function dateOffset(offset) {
  const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() + offset); return isoLocalDate(date);
}
function makeId(prefix = "entry") { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; }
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
const cloneData = value => JSON.parse(JSON.stringify(value));
let activeUser = null;
let firebaseAuth = null;
let userDatabase = null;
let firebaseInitError = "";
const firebaseConfigured = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"].every(key => typeof firebaseConfig[key] === "string" && firebaseConfig[key] && !firebaseConfig[key].startsWith("YOUR_"));
if (firebaseConfigured) {
  try {
    const firebaseApp = initializeApp(firebaseConfig);
    firebaseAuth = getAuth(firebaseApp);
    userDatabase = getDatabase(firebaseApp);
  } catch (error) {
    console.error("Firebase initialization failed", error);
    firebaseInitError = error.message || "Firebase initialization failed";
  }
}
let state = cloneData(initial);
function hydrateState(savedState) {
  state = savedState ? { ...cloneData(initial), ...savedState } : cloneData(initial);
  state.goals = { ...initial.goals, ...(savedState?.goals || {}) };
  state.profile = { ...initial.profile, ...(savedState?.profile || {}) };
  state.intake = { ...initial.intake, ...(savedState?.intake || {}) };
  state.week = Array.isArray(savedState?.week) ? savedState.week : Array(7).fill(0);
  state.records = Array.isArray(savedState?.records) ? savedState.records : [];
  state.meals = Array.isArray(savedState?.meals) ? savedState.meals : [];
  if (!Array.isArray(state.activityEntries)) state.activityEntries = savedState ? migrateActivityEntries(state) : [];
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
}
hydrateState(null);
let uiPreferences = { theme: "green", language: "zh-TW" };
let currentLanguage = uiPreferences.language;
document.body.dataset.theme = uiPreferences.theme;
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
const translations = {
  en: {
    "健康管理":"Wellness", "今日總覽":"Overview", "運動紀錄":"Workout records", "目標設定":"Goals", "記錄飲食":"Log food", "記錄運動":"Log workout", "你的健康節奏":"YOUR DAILY RHYTHM", "早安，今天也為自己":"Good morning. Make a little", "留一點時間。":"time for yourself today.", "一點點持續，會慢慢變成很大的改變。":"Small steps add up over time.",
    "今日熱量":"TODAY'S CALORIES", "攝取與消耗":"Intake & burn", "已攝取 kcal":"kcal consumed", "攝取":"Intake", "運動消耗":"Exercise burn", "每日目標":"Daily goal", "運動消耗另列，目標已含日常活動量估算":"Exercise is shown separately; the goal includes daily activity.", "營養目標":"NUTRITION GOALS", "今天吃得均衡嗎？":"How balanced is today?", "蛋白質":"Protein", "碳水化合物":"Carbohydrates", "脂肪":"Fat", "✦ 均衡進行中":"✦ Balanced so far", "調整目標":"Adjust goals", "飲食紀錄":"Food log", "今日運動":"Today's workouts", "已完成":"Completed", "已記錄":"Logged", "TODAY":"TODAY", "NUTRITION":"NUTRITION",
    "運動紀錄，看見每一步累積。":"Workout records. Every step adds up.", "掌握近期活動、長期進度和本週的小目標。":"Track recent activity, long-term progress, and weekly goals.", "運動累積":"Activity totals", "每週":"Weekly", "每月":"Monthly", "自開始以來":"All time", "分鐘":"min", "次":"sessions", "本週運動時間":"This week's workout time", "本週完成活動":"Workouts this week", "每日運動時間":"Daily workout time", "本週小目標":"Weekly goals", "累積運動時間":"Workout minutes", "運動次數":"Workout sessions", "每週 5 次活動":"5 sessions per week", "再一次，就達成目標了":"One more to reach your goal", "安排一段喜歡的運動吧":"Plan a workout you enjoy", "TODAY":"TODAY",
    "偏好設定":"Preferences", "依你喜歡的方式使用。":", your way.", "調整色調與介面語言，設定會儲存在這台裝置。":"Choose a theme and language. Preferences are saved on this device.", "返回今日總覽":"Back to overview", "選擇色調":"Choose a theme", "選擇你喜歡的主色，套用到整個介面。":"Choose an accent color for the entire interface.", "黃色系":"Yellow", "綠色系":"Green", "藍色系":"Blue", "橙色系":"Orange", "明亮溫暖":"Warm and bright", "自然清新":"Fresh and natural", "沉靜清爽":"Calm and cool", "活力明快":"Bright and lively", "介面語言":"Interface language", "選擇日日顯示的語言。":"Choose the language used throughout the app.", "顯示語言":"Display language", "繁體中文":"Traditional Chinese", "日本語":"Japanese", "語言變更會立即套用至所有頁面。":"Language changes apply across all pages immediately.", "設定":"Settings", "個人空間":"Personal space", "我的健康計畫":"My wellness plan",
    "記錄一場運動":"Log a workout", "每一次活動都算數，記下今天的努力。":"Every bit of movement counts. Log today's effort.", "運動項目":"Activity", "紀錄名稱":"Workout name", "例如：晨間慢跑":"e.g. Morning run", "運動時間":"Duration", "消耗熱量":"Calories burned", "依運動強度與個人體重估算":"Estimated from activity and your weight", "套用估算":"Use estimate", "估算值可手動調整":"You can adjust this estimate", "個人資料設定":"Profile settings", "儲存運動紀錄":"Save workout", "更改運動紀錄":"Edit workout", "儲存修改":"Save changes", "刪除這筆運動紀錄":"Delete this workout", "跑步":"Running", "快走":"Brisk walking", "騎自行車":"Cycling", "重量訓練":"Strength training", "瑜伽":"Yoga", "游泳":"Swimming", "其他活動":"Other activity", "晨間慢跑":"Morning run", "午休散步":"Lunch walk", "伸展瑜伽":"Stretch yoga",
    "記錄飲食":"Log food", "更改飲食紀錄":"Edit food entry", "搜尋常見食物，或自行輸入營養資訊。":"Search common foods or enter nutrition manually.", "搜尋食物":"Search foods", "手動輸入":"Enter manually", "例如：雞胸肉、香蕉":"e.g. chicken breast, banana", "每 100 克 · 資料為估算值":"per 100 g · estimated values", "份量":"Serving", "克":"g", "餐別":"Meal", "早餐":"Breakfast", "午餐":"Lunch", "晚餐":"Dinner", "點心":"Snack", "新增這份食物":"Add food", "新增飲食紀錄":"Add food entry", "刪除這筆飲食紀錄":"Delete this food entry", "食品營養為一般估值，實際數值依份量與品牌而異。":"Nutrition values are estimates and vary by portion and brand.", "熱量":"Calories", "例如：自製蔬菜蛋餅":"e.g. Homemade vegetable omelet",
    "設定個人目標":"Set personal goals", "填入基本資料，取得每日熱量與營養素建議。":"Enter your details to get daily calorie and nutrient suggestions.", "個人資料":"Personal details", "用於估算每日需求":"Used to estimate daily needs", "公式參考":"Formula reference", "女性":"Female", "男性":"Male", "不指定（取平均）":"Unspecified (average)", "年齡":"Age", "歲":"years", "身高":"Height", "公分":"cm", "目前體重":"Current weight", "公斤":"kg", "體重方向":"Weight goal", "減脂":"Lose fat", "維持":"Maintain", "增肌／增重":"Build muscle / gain weight", "活動量":"Activity level", "久坐為主":"Mostly sedentary", "輕度活動":"Lightly active", "中度活動":"Moderately active", "高度活動":"Very active", "目標體重（選填）":"Target weight (optional)", "留空則以目前體重估算":"Leave blank to use current weight", "計算我的建議":"Calculate my suggestions", "你的每日建議":"Your daily suggestion", "kcal / 日":"kcal / day", "套用這組建議":"Apply these suggestions", "依基礎代謝、活動量與目標方向估算":"Estimated from basal metabolism, activity, and your goal", "每日與每週目標":"Daily and weekly goals", "可在套用建議後自行微調":"Adjust after applying suggestions", "每週運動時間":"Weekly workout time", "儲存目標":"Save goals", "建議值以 Mifflin–St Jeor 基礎代謝公式估算，作為日常規劃參考。":"Suggestions use the Mifflin–St Jeor equation as a planning estimate.", "儲存個人目標":"Save personal goals", "調整營養目標":"Adjust nutrition goals",
    "請先設定體重":"Set your weight first", "需先設定體重":"Set weight first", "尚未設定有效體重，請先填寫個人資料":"No valid weight is set. Add it in your profile settings.", "請先在目標設定填入體重":"Add your weight in Goals first", "運動紀錄已新增，上方消耗與累積已更新":"Workout added. Calories and totals are updated.", "飲食紀錄已新增，營養進度已更新":"Food entry added. Nutrition progress is updated.", "運動紀錄已更改，上方消耗與累積已更新":"Workout updated. Calories and totals are updated.", "飲食紀錄已更改，上方熱量與營養進度已更新":"Food entry updated. Calories and nutrition are updated.", "運動紀錄已刪除，熱量與累積已更新":"Workout deleted. Calories and totals are updated.", "飲食紀錄已刪除，每日熱量與營養進度已更新":"Food entry deleted. Calories and nutrition are updated.", "個人目標已更新":"Goals updated", "色調已更新":"Theme updated", "語言已更新":"Language updated"
  },
  ja: {
    "健康管理":"健康管理", "今日總覽":"今日の概要", "運動紀錄":"運動記録", "目標設定":"目標設定", "記錄飲食":"食事を記録", "記錄運動":"運動を記録", "你的健康節奏":"今日のリズム", "早安，今天也為自己":"おはようございます。今日も", "留一點時間。":"自分のための時間を。", "一點點持續，會慢慢變成很大的改變。":"小さな積み重ねが、大きな変化になります。",
    "今日熱量":"今日のカロリー", "攝取與消耗":"摂取と消費", "已攝取 kcal":"摂取 kcal", "攝取":"摂取", "運動消耗":"運動消費", "每日目標":"1日の目標", "運動消耗另列，目標已含日常活動量估算":"運動消費は別表示。目標には日常活動量を含みます。", "營養目標":"栄養目標", "今天吃得均衡嗎？":"今日はバランスよく食べられた？", "蛋白質":"たんぱく質", "碳水化合物":"炭水化物", "脂肪":"脂質", "✦ 均衡進行中":"✦ バランスよく進行中", "調整目標":"目標を調整", "飲食紀錄":"食事記録", "今日運動":"今日の運動", "已完成":"完了", "已記錄":"記録済み", "TODAY":"今日", "NUTRITION":"栄養",
    "運動紀錄，看見每一步累積。":"運動記録。一歩ずつ積み重ねよう。", "掌握近期活動、長期進度和本週的小目標。":"最近の活動、長期の進捗、今週の目標を確認しましょう。", "運動累積":"運動の累計", "每週":"毎週", "每月":"毎月", "自開始以來":"開始から", "分鐘":"分", "次":"回", "本週運動時間":"今週の運動時間", "本週完成活動":"今週の運動回数", "每日運動時間":"1日の運動時間", "本週小目標":"今週の小さな目標", "累積運動時間":"運動時間の累計", "運動次數":"運動回数", "每週 5 次活動":"週5回の運動", "再一次，就達成目標了":"あと1回で目標達成", "安排一段喜歡的運動吧":"好きな運動を予定しましょう",
    "偏好設定":"設定", "依你喜歡的方式使用。":"自分好みにカスタマイズ。", "調整色調與介面語言，設定會儲存在這台裝置。":"テーマと言語を選びます。設定はこの端末に保存されます。", "返回今日總覽":"今日の概要に戻る", "選擇色調":"テーマを選択", "選擇你喜歡的主色，套用到整個介面。":"お好みのアクセントカラーを選びます。", "黃色系":"イエロー", "綠色系":"グリーン", "藍色系":"ブルー", "橙色系":"オレンジ", "明亮溫暖":"明るく温かい", "自然清新":"自然で爽やか", "沉靜清爽":"落ち着いて爽やか", "活力明快":"活気があり明るい", "介面語言":"表示言語", "選擇日日顯示的語言。":"アプリの表示言語を選択します。", "顯示語言":"表示言語", "繁體中文":"繁体中国語", "日本語":"日本語", "語言變更會立即套用至所有頁面。":"言語の変更はすべての画面にすぐ反映されます。", "設定":"設定", "個人空間":"マイスペース", "我的健康計畫":"健康プラン",
    "記錄一場運動":"運動を記録", "每一次活動都算數，記下今天的努力。":"どんな運動も大切です。今日の頑張りを記録しましょう。", "運動項目":"運動の種類", "紀錄名稱":"記録名", "例如：晨間慢跑":"例：朝のジョギング", "運動時間":"運動時間", "消耗熱量":"消費カロリー", "依運動強度與個人體重估算":"運動強度と体重から推定", "套用估算":"推定値を適用", "估算值可手動調整":"推定値は手動で変更できます", "個人資料設定":"プロフィール設定", "儲存運動紀錄":"運動を保存", "更改運動紀錄":"運動記録を編集", "儲存修改":"変更を保存", "刪除這筆運動紀錄":"この運動記録を削除", "跑步":"ランニング", "快走":"早歩き", "騎自行車":"サイクリング", "重量訓練":"筋力トレーニング", "瑜伽":"ヨガ", "游泳":"水泳", "其他活動":"その他の運動", "晨間慢跑":"朝のジョギング", "午休散步":"昼休みの散歩", "伸展瑜伽":"ストレッチヨガ",
    "記錄飲食":"食事を記録", "更改飲食紀錄":"食事記録を編集", "搜尋常見食物，或自行輸入營養資訊。":"食品を検索するか、栄養情報を入力してください。", "搜尋食物":"食品を検索", "手動輸入":"手動入力", "例如：雞胸肉、香蕉":"例：鶏むね肉、バナナ", "每 100 克 · 資料為估算值":"100 gあたり・推定値", "份量":"分量", "克":"g", "餐別":"食事", "早餐":"朝食", "午餐":"昼食", "晚餐":"夕食", "點心":"間食", "新增這份食物":"食品を追加", "新增飲食紀錄":"食事記録を追加", "刪除這筆飲食紀錄":"この食事記録を削除", "食品營養為一般估值，實際數值依份量與品牌而異。":"栄養値は目安です。分量や製品によって異なります。", "熱量":"カロリー", "例如：自製蔬菜蛋餅":"例：野菜入り卵焼き",
    "設定個人目標":"個人目標を設定", "填入基本資料，取得每日熱量與營養素建議。":"基本情報を入力して、1日のカロリーと栄養の目安を計算します。", "個人資料":"プロフィール", "用於估算每日需求":"1日の必要量を推定します", "公式參考":"計算式", "女性":"女性", "男性":"男性", "不指定（取平均）":"指定なし（平均）", "年齡":"年齢", "歲":"歳", "身高":"身長", "公分":"cm", "目前體重":"現在の体重", "公斤":"kg", "體重方向":"目標", "減脂":"脂肪を減らす", "維持":"維持", "增肌／增重":"筋肉を増やす／増量", "活動量":"活動量", "久坐為主":"座りがち", "輕度活動":"軽い活動", "中度活動":"中程度の活動", "高度活動":"活発", "目標體重（選填）":"目標体重（任意）", "留空則以目前體重估算":"空欄の場合は現在の体重を使用", "計算我的建議":"目安を計算", "你的每日建議":"1日の目安", "kcal / 日":"kcal / 日", "套用這組建議":"この目安を適用", "依基礎代謝、活動量與目標方向估算":"基礎代謝、活動量、目標から推定", "每日與每週目標":"1日・1週間の目標", "可在套用建議後自行微調":"適用後に調整できます", "每週運動時間":"週間運動時間", "儲存目標":"目標を保存", "建議值以 Mifflin–St Jeor 基礎代謝公式估算，作為日常規劃參考。":"Mifflin–St Jeor式による日常計画の目安です。", "儲存個人目標":"個人目標を保存", "調整營養目標":"栄養目標を調整",
    "請先設定體重":"先に体重を設定してください", "需先設定體重":"先に体重を設定してください", "尚未設定有效體重，請先填寫個人資料":"有効な体重が未設定です。プロフィールで入力してください。", "請先在目標設定填入體重":"目標設定で体重を入力してください", "運動紀錄已新增，上方消耗與累積已更新":"運動を追加しました。カロリーと累計を更新しました。", "飲食紀錄已新增，營養進度已更新":"食事を追加しました。栄養の進捗を更新しました。", "運動紀錄已更改，上方消耗與累積已更新":"運動を更新しました。カロリーと累計を更新しました。", "飲食紀錄已更改，上方熱量與營養進度已更新":"食事を更新しました。カロリーと栄養を更新しました。", "運動紀錄已刪除，熱量與累積已更新":"運動を削除しました。カロリーと累計を更新しました。", "飲食紀錄已刪除，每日熱量與營養進度已更新":"食事を削除しました。カロリーと栄養を更新しました。", "個人目標已更新":"目標を更新しました", "色調已更新":"テーマを更新しました", "語言已更新":"言語を更新しました"
  }
};
Object.assign(translations.en, {
  "找不到這項食物，試試手動輸入營養數值。":"Food not found. Try entering nutrition manually.", "每 100 克 · 蛋白質":"per 100 g · Protein", "雞胸肉":"Chicken breast", "白飯":"White rice", "茶葉蛋":"Tea egg", "香蕉":"Banana", "無糖豆漿":"Unsweetened soy milk", "鮭魚":"Salmon", "地瓜":"Sweet potato", "酪梨":"Avocado", "燕麥":"Oats", "原味優格":"Plain yogurt", "花椰菜":"Broccoli", "雞胸肉藜麥沙拉":"Chicken quinoa salad", "香蕉與無糖豆漿":"Banana and soy milk", "鮭魚酪梨吐司":"Salmon avocado toast", "燕麥優格杯":"Oat yogurt cup", "還沒有運動紀錄，開始記錄今天的活動吧。":"No workouts yet. Log today's activity to get started.", "還沒有飲食紀錄，搜尋食物或手動新增。":"No food entries yet. Search or add one manually.", "PREFERENCES":"PREFERENCES", "COLOR THEME":"COLOR THEME", "LANGUAGE":"LANGUAGE", "YOUR FOCUS":"YOUR FOCUS", "TRAINING LOG":"TRAINING LOG", "MOVEMENT":"MOVEMENT", "DAILY RECOMMENDATION":"DAILY RECOMMENDATION", "設定":"Settings", "輸入有效的年齡、身高與體重":"Enter a valid age, height, and weight", "請填入有效的年齡、身高與體重":"Enter a valid age, height, and weight", "請確認運動時間":"Check the workout duration", "請確認運動時間和體重":"Check the workout duration and your weight", "請先填入餐點名稱":"Enter a food name first", "請填完整熱量與營養數值；沒有的項目可填 0":"Enter calories and all nutrient values. Use 0 if none.", "尚未設定有效體重，請先填寫個人資料":"No valid weight set. Add it in profile settings.", "使用個人資料體重":"Using profile weight", "約":"About", "每週運動時間":"Weekly workout time", "累積":"All time", "每月運動時間":"Monthly workout time", "通知":"Notifications", "主要導覽":"Main navigation", "編輯運動紀錄：":"Edit workout: ", "編輯飲食紀錄：":"Edit food entry: ", "本週":"This week", "近四個月運動時間":"Workout time · 4 months", "近四個月完成活動":"Workouts · 4 months", "累積完成活動":"All-time workouts", "依每日分鐘數累積":"Daily totals", "最近四個月累積":"Last four months", "當前月份":"Current month", "今天的活動":"today's activity", "再試一次":"Try again"
});
Object.assign(translations.ja, {
  "找不到這項食物，試試手動輸入營養數值。":"食品が見つかりません。栄養情報を手動で入力してください。", "每 100 克 · 蛋白質":"100 gあたり・たんぱく質", "雞胸肉":"鶏むね肉", "白飯":"白米", "茶葉蛋":"茶葉卵", "香蕉":"バナナ", "無糖豆漿":"無糖豆乳", "鮭魚":"サーモン", "地瓜":"さつまいも", "酪梨":"アボカド", "燕麥":"オートミール", "原味優格":"プレーンヨーグルト", "花椰菜":"ブロッコリー", "雞胸肉藜麥沙拉":"鶏むね肉とキヌアのサラダ", "香蕉與無糖豆漿":"バナナと無糖豆乳", "鮭魚酪梨吐司":"サーモンとアボカドのトースト", "燕麥優格杯":"オートミールヨーグルト", "還沒有運動紀錄，開始記錄今天的活動吧。":"運動記録はまだありません。今日の活動を記録しましょう。", "還沒有飲食紀錄，搜尋食物或手動新增。":"食事記録はまだありません。食品を検索するか手動で追加してください。", "PREFERENCES":"設定", "COLOR THEME":"テーマカラー", "LANGUAGE":"言語", "YOUR FOCUS":"今週の目標", "TRAINING LOG":"運動記録", "MOVEMENT":"運動", "DAILY RECOMMENDATION":"1日の目安", "當前月份":"今月", "最近四個月累積":"過去4か月の累計", "依每日分鐘數累積":"日ごとの合計", "每週累積":"週間合計", "已達成本週目標":"今週の目標達成", "每週目標":"週間目標", "每週運動時間":"週間運動時間", "已超出每日目標":"1日の目標を超過", "距離每日目標還有":"1日の目標まであと", "尚未設定有效體重，請先填寫個人資料":"有効な体重が未設定です。プロフィールで入力してください。", "使用個人資料體重":"プロフィールの体重を使用", "約":"約", "累積":"累計", "近四個月":"過去4か月", "通知":"通知", "主要導覽":"メインナビゲーション", "編輯運動紀錄：":"運動記録を編集：", "編輯飲食紀錄：":"食事記録を編集：", "還有":"残り", "本週":"今週", "近四個月運動時間":"4か月の運動時間", "近四個月完成活動":"4か月の運動回数", "累積完成活動":"運動回数の累計"
});
Object.assign(translations.en, {
  "工作空間":"Workspace", "關閉":"Close", "分鐘":"min", "克 / 日":"g / day", "克":"g", "歲":"years", "以目前體重估算":"using current weight", "記錄名稱":"Workout name", "目標體重（選填）":"Target weight (optional)", "填寫目標體重":"Enter a target weight", "自製蔬菜蛋餅":"Homemade vegetable omelet", "例如 28":"e.g. 28", "例如 165":"e.g. 165", "例如 60":"e.g. 60", "例如：1 份":"e.g. 1 serving", "營養資訊":"Nutrition information", "每週目標":"Weekly goal", "飲食紀錄":"Food log", "個人空間":"Personal space", "個人資料":"Personal details", "每日熱量目標":"Daily calorie goal", "本週運動時間":"This week's workout time", "目前體重":"Current weight", "目標體重（選填）":"Target weight (optional)", "記錄飲食":"Log food", "運動時間":"Duration", "消耗熱量":"Calories burned", "約":"About", "設定體重":"Set your weight first", "確認運動時間":"Check the workout duration", "請先到個人資料設定填入有效體重":"Add a valid weight in profile settings first", "搜尋常見食物，或自行輸入營養資訊。":"Search common foods or enter nutrition manually.", "每日與每週目標":"Daily and weekly goals", "資料為估算值":"estimated values", "午餐":"Lunch", "早餐":"Breakfast", "晚餐":"Dinner", "點心":"Snack", "儲存目標":"Save goals", "設定個人目標":"Set personal goals", "編輯運動紀錄：":"Edit workout: ", "編輯飲食紀錄：":"Edit food entry: ", "運動項目":"Activity", "紀錄名稱":"Workout name", "運動時間":"Duration", "消耗熱量":"Calories burned", "依運動強度與個人體重估算":"Estimated from activity and your weight", "個人資料設定":"Profile settings", "使用目標設定中的目前體重":"Using current weight from Goals", "設定色調":"Choose a theme", "選擇你喜歡的主色，套用到整個介面。":"Choose an accent color for the entire interface.", "顯示語言":"Display language", "語言變更會立即套用至所有頁面。":"Language changes apply across all pages immediately.", "偏好設定":"Preferences", "返回今日總覽":"Back to overview", "還沒有運動紀錄，開始記錄今天的活動吧。":"No workouts yet. Log today's activity to get started.", "還沒有飲食紀錄，搜尋食物或手動新增。":"No food entries yet. Search or add one manually.", "設定":"Settings", "選擇色調":"Choose a theme", "選擇你喜歡的主色，套用到整個介面。":"Choose an accent color for the entire interface.", "選擇介面顯示的語言。":"Choose the language used throughout the app.", "明亮溫暖":"Warm and bright", "自然清新":"Fresh and natural", "沉靜清爽":"Calm and cool", "活力明快":"Bright and lively", "介面語言":"Interface language", "繁體中文":"Traditional Chinese", "日本語":"Japanese", "色調已更新":"Theme updated", "語言已更新":"Language updated", "儲存修改":"Save changes", "儲存運動紀錄":"Save workout", "新增這份食物":"Add food", "儲存目標":"Save goals", "計算我的建議":"Calculate my suggestions", "套用這組建議":"Apply these suggestions", "已帶入建議數值；確認後儲存目標":"Suggestions applied. Review and save your goals.", "早餐":"Breakfast", "午餐":"Lunch", "晚餐":"Dinner", "點心":"Snack", "運動時間":"Duration", "分鐘":"min", "目前體重":"Current weight", "不指定（取平均）":"Unspecified (average)", "目標設定":"Goals", "運動紀錄":"Workout records", "記錄運動":"Log workout", "記錄飲食":"Log food", "目標設定":"Goals", "今日運動":"Today's workouts", "每週運動時間":"This week's workout time", "每日熱量目標":"Daily calorie goal", "已完成":"Completed", "你的紀錄只屬於你":"Your records are yours alone"
});
Object.assign(translations.ja, {
  "工作空間":"ワークスペース", "每一點進步":"小さな進歩も", "都值得被記錄。":"記録する価値があります。", "慢慢來，也很好。":"自分のペースで大丈夫。", "你的紀錄只屬於你":"記録はあなただけのものです", "編輯營養目標":"栄養目標を編集", "編輯本週目標":"今週の目標を編集", "選擇介面顯示的語言。":"アプリの表示言語を選択します。", "設定個人目標":"個人目標を設定", "運動項目":"運動の種類", "紀錄名稱":"記録名", "例如：晨間慢跑":"例：朝のジョギング", "分鐘":"分", "套用估算":"推定値を適用", "估算值可手動調整":"推定値は手動で変更できます", "使用目標設定中的目前體重":"目標設定の現在の体重を使用", "設定體重":"先に体重を設定してください", "使用個人資料體重":"プロフィールの体重を使用", "更改運動紀錄":"運動記録を編集", "記錄一場運動":"運動を記録", "儲存修改":"変更を保存", "新增飲食紀錄":"食事記録を追加", "刪除這筆運動紀錄":"この運動記録を削除", "刪除這筆飲食紀錄":"この食事記録を削除", "搜尋食物":"食品を検索", "每 100 克 · 資料為估算值":"100 gあたり・推定値", "新增這份食物":"食品を追加", "選擇介面顯示的語言。":"アプリの表示言語を選択します。", "返回今日總覽":"今日の概要に戻る", "請輸入有效的份量":"有効な分量を入力してください", "請填入有效的份量":"有効な分量を入力してください", "請填入餐點名稱":"食品名を入力してください", "請確認運動時間":"運動時間を確認してください", "請先到個人資料設定填入有效體重":"プロフィール設定で有効な体重を入力してください", "通知":"通知", "主要導覽":"メインナビゲーション", "日日首頁":"日日ホーム", "健康管理":"健康管理", "設定":"設定", "我的健康計畫":"健康プラン", "個人空間":"マイスペース", "運動紀錄已新增，上方消耗與累積已更新":"運動を追加しました。カロリーと累計を更新しました。", "飲食紀錄已新增，營養進度已更新":"食事を追加しました。栄養の進捗を更新しました。", "運動紀錄已更改，上方消耗與累積已更新":"運動を更新しました。カロリーと累計を更新しました。", "飲食紀錄已更改，上方熱量與營養進度已更新":"食事を更新しました。カロリーと栄養を更新しました。", "運動紀錄已刪除，熱量與累積已更新":"運動を削除しました。カロリーと累計を更新しました。", "飲食紀錄已刪除，每日熱量與營養進度已更新":"食事を削除しました。カロリーと栄養を更新しました。", "已帶入建議數值；確認後儲存目標":"目安を反映しました。確認して目標を保存してください。", "個人目標已更新":"目標を更新しました", "色調已更新":"テーマを更新しました", "語言已更新":"言語を更新しました", "找不到這筆運動紀錄，請重新整理後再試":"運動記録が見つかりません。再読み込みしてお試しください。", "找不到這筆飲食紀錄，請重新整理後再試":"食事記録が見つかりません。再読み込みしてお試しください。", "已記錄":"記録済み", "年齡":"年齢", "目前體重":"現在の体重", "目標體重（選填）":"目標体重（任意）", "活動量":"活動量", "女性":"女性", "男性":"男性", "維持":"維持", "減脂":"脂肪を減らす", "增肌／增重":"筋肉を増やす／増量", "久坐為主":"座りがち", "輕度活動":"軽い活動", "中度活動":"中程度の活動", "高度活動":"活発", "每週運動時間":"週間運動時間", "儲存目標":"目標を保存", "計算我的建議":"目安を計算", "套用這組建議":"この目安を適用", "請填入有效的年齡、身高與體重":"有効な年齢、身長、体重を入力してください", "請確認運動時間和體重":"運動時間と体重を確認してください", "請填完整熱量與營養數值；沒有的項目可填 0":"カロリーと栄養を入力してください。不明な項目は0を入力してください。", "填入基本資料，取得每日熱量與營養素建議。":"基本情報を入力して、1日のカロリーと栄養の目安を計算します。", "個人資料":"プロフィール", "用於估算每日需求":"1日の必要量を推定します", "留空則以目前體重估算":"空欄の場合は現在の体重を使用", "每日與每週目標":"1日・1週間の目標", "可在套用建議後自行微調":"適用後に調整できます", "保存運動紀錄":"運動を保存", "儲存運動紀錄":"運動を保存", "記錄飲食":"食事を記録", "更改飲食紀錄":"食事記録を編集", "搜尋常見食物，或自行輸入營養資訊。":"食品を検索するか、栄養情報を入力してください。", "手動輸入":"手動入力", "例如：雞胸肉、香蕉":"例：鶏むね肉、バナナ", "食品營養為一般估值，實際數值依份量與品牌而異。":"栄養値は目安です。分量や製品によって異なります。", "例如：自製蔬菜蛋餅":"例：野菜入り卵焼き", "今日總覽":"今日の概要", "運動紀錄":"運動記録", "目標設定":"目標設定", "記錄運動":"運動を記録", "記錄飲食":"食事を記録", "今日運動":"今日の運動", "飲食紀錄":"食事記録", "蛋白質":"たんぱく質", "碳水化合物":"炭水化物", "脂肪":"脂質", "熱量":"カロリー", "份量":"分量", "餐別":"食事", "早餐":"朝食", "午餐":"昼食", "晚餐":"夕食", "點心":"間食", "公分":"cm", "公斤":"kg", "公式參考":"計算式", "體重方向":"目標", "你的每日建議":"1日の目安", "每日熱量目標":"1日のカロリー目標", "每週運動時間":"週間運動時間", "個人目標已更新":"目標を更新しました", "設定":"設定", "今日的活動":"今日の活動", "最近四個月累積":"過去4か月の累計", "每週累積":"週間合計", "當前月份":"今月", "還有":"残り", "已超出每日目標":"1日の目標を超過", "距離每日目標還有":"1日の目標まであと", "距離每週目標":"週間目標まであと", "已達成本週目標":"今週の目標達成", "每週目標":"週間目標", "每週 5 次活動":"週5回の運動", "運動消耗":"運動消費", "每日目標":"1日の目標", "本週":"今週", "近四個月":"過去4か月", "累積":"累計", "每月運動時間":"月間運動時間", "自開始以來":"開始から", "每週":"毎週", "每月":"毎月", "登入":"ログイン", "PREFERENCES":"設定", "COLOR THEME":"テーマカラー", "LANGUAGE":"言語", "YOUR FOCUS":"今週の目標", "TRAINING LOG":"運動記録", "MOVEMENT":"運動", "DAILY RECOMMENDATION":"1日の目安"
});
Object.assign(translations.en, {
  "日日｜健康儀表板":"Riri | Wellness dashboard", "，依你喜歡的方式使用。":", your way.", "色調選擇":"Theme selection"
});
Object.assign(translations.ja, {
  "日日｜健康儀表板":"日日｜健康ダッシュボード", "，依你喜歡的方式使用。":"。お好みに合わせて使えます。", "色調選擇":"テーマ選択"
});
Object.assign(translations.en, {
  "YOUR PERSONAL WELLNESS SPACE":"YOUR PERSONAL WELLNESS SPACE", "登入你的個人空間":"Sign in to your personal space", "使用 Google 帳號登入，開始記錄專屬於你的健康計畫。":"Sign in with Google to start your personal wellness plan.", "使用 Google 登入":"Continue with Google", "登入後，你的資料會與其他使用者分開保存。":"Your data is kept separate from other users after you sign in.", "Firebase 尚未設定完成，請填入 Firebase 網頁應用程式設定。":"Firebase is not configured yet. Add your Firebase web app settings.", "雲端同步失敗，資料暫存在這台裝置":"Cloud sync failed. Your changes are saved on this device.", "正在以 Google 帳號登入…":"Signing in with Google…", "此網站網域尚未加入 Firebase 授權網域。":"This website domain is not authorized in Firebase yet.", "Google 登入失敗，請再試一次。":"Google sign-in failed. Please try again.", "Firebase 初始化失敗，請確認 Firebase 設定。":"Firebase could not start. Check the Firebase configuration.", "尚未連接 Firebase 專案。填入網頁應用程式設定後即可登入。":"No Firebase project is connected. Add the web app configuration to sign in.", "正在載入這個帳號的資料…":"Loading this account's data…", "無法載入這個帳號的資料，請檢查網路與資料庫設定後重新載入。":"Could not load this account's data. Check the network and database settings, then reload.", "目前使用此帳號在這台裝置上儲存的資料，雲端暫時無法連線。":"Using this account's data saved on this device while the cloud is unavailable.", "Google 使用者":"Google user", "登出":"Sign out", "個人空間":"Personal space"
});
Object.assign(translations.ja, {
  "YOUR PERSONAL WELLNESS SPACE":"あなたの健康管理スペース", "登入你的個人空間":"個人スペースにログイン", "使用 Google 帳號登入，開始記錄專屬於你的健康計畫。":"Googleアカウントでログインして、自分の健康プランを記録しましょう。", "使用 Google 登入":"Googleでログイン", "登入後，你的資料會與其他使用者分開保存。":"ログイン後、データは他のユーザーと分けて保存されます。", "Firebase 尚未設定完成，請填入 Firebase 網頁應用程式設定。":"Firebaseの設定が未完了です。ウェブアプリの設定を入力してください。", "雲端同步失敗，資料暫存在這台裝置":"クラウド同期に失敗しました。この端末に変更を保存しています。", "正在以 Google 帳號登入…":"Googleでログインしています…", "此網站網域尚未加入 Firebase 授權網域。":"このウェブサイトのドメインはFirebaseの承認済みドメインに登録されていません。", "Google 登入失敗，請再試一次。":"Googleログインに失敗しました。もう一度お試しください。", "Firebase 初始化失敗，請確認 Firebase 設定。":"Firebaseを初期化できません。設定を確認してください。", "尚未連接 Firebase 專案。填入網頁應用程式設定後即可登入。":"Firebaseプロジェクトが接続されていません。ウェブアプリの設定を入力してください。", "正在載入這個帳號的資料…":"アカウントのデータを読み込んでいます…", "無法載入這個帳號的資料，請檢查網路與資料庫設定後重新載入。":"アカウントのデータを読み込めません。ネットワークとデータベースの設定を確認して再読み込みしてください。", "目前使用此帳號在這台裝置上儲存的資料，雲端暫時無法連線。":"クラウドに接続できないため、この端末に保存されたアカウントデータを使用しています。", "Google 使用者":"Googleユーザー", "登出":"ログアウト", "個人空間":"マイスペース"
});
Object.assign(translations.en, { "個人化":"Personalization", "盈餘":"Surplus", "缺口":"Deficit", "平衡":"Balanced" });
Object.assign(translations.ja, { "個人化":"カスタマイズ", "盈餘":"余剰", "缺口":"不足", "平衡":"均衡" });
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const number = (value) => Number(value || 0);
const comma = (value) => Math.round(value).toLocaleString("zh-TW");
const userStateStorageKey = uid => `riri-health-v2-${uid}`;
const userPreferencesStorageKey = uid => `riri-ui-preferences-v2-${uid}`;
let remoteWriteQueue = Promise.resolve();
const save = () => {
  if (!activeUser || !userDatabase) return;
  const uid = activeUser.uid;
  const payload = JSON.stringify(state);
  localStorage.setItem(userStateStorageKey(uid), payload);
  remoteWriteQueue = remoteWriteQueue.catch(() => {}).then(() => set(ref(userDatabase, `users/${uid}/state`), payload)).catch(error => {
    console.error("Cloud save failed", error);
    toast("雲端同步失敗，資料暫存在這台裝置");
  });
};
function ensurePeriodReset() {
  const today = isoLocalDate(new Date());
  const thisWeekStart = isoLocalDate(startOfWeek(new Date()));
  let changed = false;

  if (!state.dailyDate) {
    state.dailyDate = today;
    changed = true;
  } else if (state.dailyDate !== today) {
    state.dailyDate = today;
    state.records = [];
    state.meals = [];
    state.intake = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    state.burn = 0;
    changed = true;
  }

  if (!state.weekStartDate) {
    state.weekStartDate = thisWeekStart;
    changed = true;
  } else if (state.weekStartDate !== thisWeekStart) {
    state.weekStartDate = thisWeekStart;
    state.week = Array(7).fill(0);
    state.sessions = 0;
    changed = true;
  }

  if (changed) save();
  return changed;
}
const toast = (message) => { const el = $("#toast"); el.textContent = t(message); el.classList.add("show"); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2400); };
let activityRange = "week";
let editingWorkoutId = null;
let editingMealId = null;
const originalTextNodes = new WeakMap();
const originalAttributes = new WeakMap();
const languageLocales = { "zh-TW": "zh-TW", en: "en-US", ja: "ja-JP" };
function t(text) { return translations[currentLanguage]?.[text] || text; }
function estimateText(value) {
  const formatted = comma(value);
  return currentLanguage === "en" ? `About ${formatted} kcal` : currentLanguage === "ja" ? `約 ${formatted} kcal` : `約 ${formatted} kcal`;
}
function refreshSuggestionMethod() {
  if (!calculatedSuggestion) return;
  const form = $("#goalsForm");
  const activity = number(form.elements.activity.value);
  const direction = t(form.elements.direction.selectedOptions[0].textContent);
  const { bmr } = calculatedSuggestion;
  $("#suggestionMethod").textContent = currentLanguage === "en"
    ? `BMR about ${comma(bmr)} kcal × activity factor ${activity}; adjusted for ${direction}.`
    : currentLanguage === "ja"
      ? `基礎代謝 約${comma(bmr)} kcal × 活動係数 ${activity}、「${direction}」に合わせて調整`
      : `基礎代謝約 ${comma(bmr)} kcal × 活動係數 ${activity}；依「${direction}」方向調整`;
}
function translatePage(language = currentLanguage) {
  const dictionary = translations[language] || {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
    const original = originalTextNodes.get(node);
    const key = original.trim();
    if (!key) continue;
    const leading = original.match(/^\s*/)?.[0] || "";
    const trailing = original.match(/\s*$/)?.[0] || "";
    node.nodeValue = `${leading}${dictionary[key] || key}${trailing}`;
  }
  document.querySelectorAll("[placeholder], [aria-label], [title]").forEach(element => {
    const saved = originalAttributes.get(element) || {};
    ["placeholder", "aria-label", "title"].forEach(attribute => {
      if (!element.hasAttribute(attribute)) return;
      if (!(attribute in saved)) saved[attribute] = element.getAttribute(attribute);
      element.setAttribute(attribute, dictionary[saved[attribute]] || saved[attribute]);
    });
    originalAttributes.set(element, saved);
  });
  document.querySelectorAll("[data-i18n-key]").forEach(element => { const key = element.dataset.i18nKey; element.textContent = dictionary[key] || key; });
  document.documentElement.lang = languageLocales[language] || "zh-TW";
  document.title = dictionary["日日｜健康儀表板"] || "日日｜健康儀表板";
  const selector = $("#languagePreference");
  if (selector) selector.value = language;
  $$("[data-theme-choice]").forEach(button => {
    const active = button.dataset.themeChoice === uiPreferences.theme;
    button.setAttribute("aria-pressed", String(active));
  });
  const date = new Date();
  $("#todayLabel").textContent = new Intl.DateTimeFormat(languageLocales[language] || "zh-TW", { month: "long", day: "numeric", weekday: "long" }).format(date);
  if ($("#workoutDialog").open) {
    const editing = Boolean(editingWorkoutId);
    $("#workoutDialogTitle").textContent = t(editing ? "更改運動紀錄" : "記錄一場運動");
    $("#saveWorkoutButton").innerHTML = `${t(editing ? "儲存修改" : "儲存運動紀錄")} <span>→</span>`;
  }
  if ($("#mealDialog").open) {
    const editing = Boolean(editingMealId);
    $("#mealDialogTitle").textContent = t(editing ? "更改飲食紀錄" : "記錄飲食");
    $("#saveManualMeal").innerHTML = `${t(editing ? "儲存修改" : "新增飲食紀錄")} <span>→</span>`;
  }
  refreshSuggestionMethod();
}

function render() {
  const calorieGoal = Math.max(0, number(state.goals.calories));
  const intakeCalories = number(state.intake.calories);
  const burnCalories = number(state.burn);
  const netCalories = intakeCalories - burnCalories;
  const balanceLabel = netCalories > 0 ? "盈餘" : netCalories < 0 ? "缺口" : "平衡";
  const calorieOver = intakeCalories > calorieGoal;
  document.body.classList.toggle("calorie-over", calorieOver);
  $("#balanceLabel").dataset.i18nKey = balanceLabel;
  $("#balanceLabel").textContent = t(balanceLabel);
  $("#netCaloriesValue").textContent = comma(Math.abs(netCalories));
  $("#intakeValue").textContent = comma(intakeCalories);
  $("#burnValue").textContent = comma(burnCalories);
  $("#calorieGoalValue").textContent = comma(calorieGoal);
  const intakePct = calorieGoal > 0 ? Math.max(0, Math.min(100, intakeCalories / calorieGoal * 100)) : 0;
  const burnPct = calorieGoal > 0 ? Math.max(0, Math.min(100, burnCalories / calorieGoal * 100)) : 0;
  const intakeColor = calorieOver ? "#c85e62" : "#e78a58";
  const intakeRest = calorieOver ? "#f2d9d9" : "#f7e8dd";
  const intakeAngle = intakePct * 3.6;
  const burnAngle = burnPct * 3.6;
  $("#intakeRing").style.background = `conic-gradient(${intakeColor} 0deg ${intakeAngle}deg,${intakeRest} ${intakeAngle}deg 360deg)`;
  $("#burnRing").style.background = `conic-gradient(#78a986 0deg ${burnAngle}deg,#eaf3ed ${burnAngle}deg 360deg)`;
  const ringLabel = currentLanguage === "en"
    ? `${comma(intakeCalories)} kcal intake minus ${comma(burnCalories)} kcal exercise burn: ${t(balanceLabel)} ${comma(Math.abs(netCalories))} kcal, daily goal ${comma(calorieGoal)} kcal`
    : currentLanguage === "ja"
      ? `摂取 ${comma(intakeCalories)} kcal − 運動消費 ${comma(burnCalories)} kcal：${t(balanceLabel)} ${comma(Math.abs(netCalories))} kcal、目標 ${comma(calorieGoal)} kcal`
      : `攝取 ${comma(intakeCalories)} 大卡減去運動消耗 ${comma(burnCalories)} 大卡：${balanceLabel} ${comma(Math.abs(netCalories))} 大卡，每日目標 ${comma(calorieGoal)} 大卡`;
  $("#calorieRing").setAttribute("aria-label", ringLabel);
  const remaining = state.goals.calories - state.intake.calories;
  $("#remainingNote").textContent = currentLanguage === "en"
    ? remaining >= 0 ? `${comma(remaining)} kcal remaining today` : `${comma(Math.abs(remaining))} kcal over today's goal`
    : currentLanguage === "ja"
      ? remaining >= 0 ? `今日の目標まであと ${comma(remaining)} kcal` : `今日の目標を ${comma(Math.abs(remaining))} kcal 超過`
      : remaining >= 0 ? `距離每日目標還有 ${comma(remaining)} kcal` : `已超出每日目標 ${comma(Math.abs(remaining))} kcal`;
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
  translatePage(currentLanguage);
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
  const monthLabel = date => new Intl.DateTimeFormat(languageLocales[currentLanguage], { month: "short" }).format(date);
  let buckets = [], periodLabel = t("本週"), unitLabel = t("每日運動時間"), rangeNote = t("每週累積");
  if (activityRange === "week") {
    const start = startOfWeek(today);
    const dayNames = currentLanguage === "en" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : currentLanguage === "ja" ? ["月", "火", "水", "木", "金", "土", "日"] : ["一", "二", "三", "四", "五", "六", "日"];
    buckets = dayNames.map((label, index) => {
      const date = new Date(start); date.setDate(date.getDate() + index); const key = isoLocalDate(date);
      return { key, label, entries: entries.filter(entry => entry.date === key) };
    });
    periodLabel = t("本週"); unitLabel = t("每日運動時間"); rangeNote = t("依每日分鐘數累積");
  } else if (activityRange === "month") {
    buckets = Array.from({ length: 4 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth() - 3 + index, 1, 12);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const label = date.getFullYear() === today.getFullYear() ? monthLabel(date) : `${date.getFullYear()} ${monthLabel(date)}`;
      return { key, label, entries: entries.filter(entry => entry.date.startsWith(key)) };
    });
    periodLabel = t("近四個月"); unitLabel = t("每月運動時間"); rangeNote = t("最近四個月累積");
  } else {
    const oldestKey = entries.length ? entries.reduce((oldest, entry) => entry.date < oldest ? entry.date : oldest, todayKey) : todayKey;
    const oldest = new Date(`${oldestKey}T12:00:00`);
    let cursor = new Date(oldest.getFullYear(), oldest.getMonth(), 1, 12);
    const endMonth = new Date(today.getFullYear(), today.getMonth(), 1, 12);
    while (cursor <= endMonth) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({ key, label: cursor.getFullYear() === today.getFullYear() ? monthLabel(cursor) : `${cursor.getFullYear()} ${monthLabel(cursor)}`, entries: entries.filter(entry => entry.date.startsWith(key)) });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    periodLabel = t("累積"); unitLabel = t("每月運動時間");
    rangeNote = currentLanguage === "en" ? `Since ${oldest.getFullYear()}/${oldest.getMonth() + 1}` : currentLanguage === "ja" ? `${oldest.getFullYear()}年${oldest.getMonth() + 1}月から` : `自 ${oldest.getFullYear()}/${oldest.getMonth() + 1} 開始`;
  }
  const values = buckets.map(bucket => bucket.entries.reduce((sum, entry) => sum + number(entry.minutes), 0));
  const totalMinutes = values.reduce((sum, value) => sum + value, 0);
  const sessionCount = buckets.reduce((sum, bucket) => sum + bucket.entries.length, 0);
  const peak = Math.max(0, ...values), scale = Math.max(30, Math.ceil(peak / 30) * 30);
  $("#rangeMinutes").textContent = comma(totalMinutes);
  $("#rangeSessions").textContent = comma(sessionCount);
  $("#activityRangeLabel").textContent = activityRange === "week" ? t("本週運動時間") : activityRange === "month" ? t("近四個月運動時間") : t("累積運動時間");
  $("#sessionRangeLabel").textContent = activityRange === "week" ? t("本週完成活動") : activityRange === "month" ? t("近四個月完成活動") : t("累積完成活動");
  $("#chartLegendLabel").textContent = unitLabel;
  $("#chartRangeLabel").textContent = rangeNote;
  if (activityRange === "week") {
    const remaining = Math.max(0, state.goals.minutes - totalMinutes);
    $("#rangeInsight").textContent = currentLanguage === "en" ? remaining ? `${comma(remaining)} min to weekly goal` : "Weekly goal reached" : currentLanguage === "ja" ? remaining ? `週目標まであと ${comma(remaining)} 分` : "今週の目標達成" : remaining ? `距離每週目標 ${comma(remaining)} 分鐘` : "已達成本週目標";
    $("#rangeInsightNote").textContent = currentLanguage === "en" ? `Weekly goal: ${comma(state.goals.minutes)} min` : currentLanguage === "ja" ? `週間目標：${comma(state.goals.minutes)} 分` : `每週目標 ${comma(state.goals.minutes)} 分鐘`;
  } else {
    const currentMonth = new Intl.DateTimeFormat(languageLocales[currentLanguage], { year: "numeric", month: "long" }).format(today);
    $("#rangeInsight").textContent = activityRange === "month" ? currentMonth : currentLanguage === "en" ? `${state.activityEntries.length} workout entries` : currentLanguage === "ja" ? `${state.activityEntries.length}件の運動記録` : `${state.activityEntries.length} 筆運動紀錄`;
    $("#rangeInsightNote").textContent = activityRange === "month" ? t("當前月份") : rangeNote;
  }
  const ticks = [scale, Math.round(scale * 2 / 3), Math.round(scale / 3), 0];
  $("#chartYLabels").innerHTML = ticks.map(value => `<span>${comma(value)}</span>`).join("");
  const chartWidth = buckets.length * (buckets.length > 14 ? 44 : 25);
  $("#chartMain").style.setProperty("--chart-content-width", `${chartWidth}px`);
  const dayNames = currentLanguage === "en" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : currentLanguage === "ja" ? ["月", "火", "水", "木", "金", "土", "日"] : ["一", "二", "三", "四", "五", "六", "日"];
  $("#weekChart").setAttribute("aria-label", currentLanguage === "en" ? `${periodLabel} workout minutes` : currentLanguage === "ja" ? `${periodLabel}の運動時間（分）` : `${periodLabel}運動分鐘數`);
  $("#weekChart").innerHTML = buckets.map((bucket, index) => {
    const value = values[index], height = Math.max(0, Math.min(100, value / scale * 100));
    const isToday = activityRange === "week" && bucket.key === todayKey;
    const label = activityRange === "week" ? dayNames[index] : bucket.label;
    const ariaLabel = currentLanguage === "en" ? `${bucket.label}: ${comma(value)} min` : currentLanguage === "ja" ? `${bucket.label}：${comma(value)}分` : `${bucket.label} ${comma(value)} 分鐘`;
    return `<div class="bar-column ${isToday ? "today-column" : ""}" aria-label="${ariaLabel}"><div class="bar-track"><span class="bar-fill ${isToday ? "today" : ""}" style="--bar-height:${height}%"></span></div><span class="bar-label">${label}</span></div>`;
  }).join("");
}
function renderRecords() {
  $("#recordList").innerHTML = state.records.length ? state.records.slice(0, 4).map(item => {
    const activity = item.activity || item.detail?.split(" · ")[0] || "其他活動";
    const duration = number(item.minutes) || Number(item.detail?.match(/(\d+)\s*分鐘/)?.[1] || 0);
    const detail = currentLanguage === "en" ? `${t(activity)} · ${duration} min` : currentLanguage === "ja" ? `${t(activity)} · ${duration}分` : `${activity} · ${duration} 分鐘`;
    return `<div class="record-item" data-edit-workout="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="${escapeHtml(t("編輯運動紀錄：") + t(item.name))}"><div class="record-icon" aria-hidden="true">${activityIcon(activity)}</div><div class="item-main"><b>${escapeHtml(t(item.name))}</b><span>${escapeHtml(detail)}</span></div><div class="item-value"><b>-${comma(item.calories)} kcal</b><span>${escapeHtml(t("已完成"))}</span></div></div>`;
  }).join("") : `<div class="empty-state">${escapeHtml(t("還沒有運動紀錄，開始記錄今天的活動吧。"))}</div>`;
}
function renderMeals() {
  $("#mealList").innerHTML = state.meals.length ? state.meals.slice(0, 4).map(item => {
    const type = item.type || item.detail?.split(" · ")[0] || "點心";
    const serving = item.serving || item.detail?.split(" · ")[1] || "1 份";
    const localizedServing = currentLanguage === "en" ? serving.replace(/(\d+(?:\.\d+)?)\s*份/g, "$1 serving").replace(/克/g, "g") : currentLanguage === "ja" ? serving.replace(/(\d+(?:\.\d+)?)\s*份/g, "$1人前").replace(/克/g, "g") : serving;
    const detail = `${t(type)} · ${localizedServing}`;
    return `<div class="meal-item" data-edit-meal="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="${escapeHtml(t("編輯飲食紀錄：") + t(item.name))}"><div class="meal-icon">${item.icon || "◉"}</div><div class="item-main"><b>${escapeHtml(t(item.name))}</b><span>${escapeHtml(detail)}</span></div><div class="item-value"><b>${comma(item.calories)} kcal</b><span>${escapeHtml(t("已記錄"))}</span></div></div>`;
  }).join("") : `<div class="empty-state">${escapeHtml(t("還沒有飲食紀錄，搜尋食物或手動新增。"))}</div>`;
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char])); }
function activityIcon(activity) {
  return ({ "跑步": "🏃", "快走": "🚶", "騎自行車": "🚴", "重量訓練": "🏋️", "瑜伽": "🧘", "游泳": "🏊", "其他活動": "🤸" })[activity] || "🏅";
}
function openDialog(name) { $(`#${name}Dialog`).showModal(); }
function closeDialogs() { $$("dialog[open]").forEach(dialog => dialog.close()); }
function renderFoodOptions(query = "") {
  const search = query.trim().toLowerCase();
  const filtered = foods.filter(food => food.name.toLowerCase().includes(search) || t(food.name).toLowerCase().includes(search));
  const per100 = currentLanguage === "en" ? "per 100 g" : currentLanguage === "ja" ? "100 gあたり" : "每 100 克";
  const proteinLabel = t("蛋白質");
  $("#foodResults").innerHTML = filtered.length ? filtered.map(food => `<button type="button" class="food-option" data-food="${foods.indexOf(food)}"><span class="food-emoji">${food.icon}</span><span><b>${escapeHtml(t(food.name))}</b><small>${per100} · ${proteinLabel} ${food.protein}g</small></span><span class="food-kcal">${food.calories} kcal</span></button>`).join("") : `<div class="empty-state">${escapeHtml(t("找不到這項食物，試試手動輸入營養數值。"))}</div>`;
  translatePage(currentLanguage);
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
  $("#workoutDialogTitle").textContent = t(record ? "更改運動紀錄" : "記錄一場運動");
  $("#saveWorkoutButton").innerHTML = `${t(record ? "儲存修改" : "儲存運動紀錄")} <span>→</span>`;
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
  translatePage(currentLanguage);
}
function openMealEditor(meal = null) {
  const form = $("#mealForm");
  editingMealId = meal?.id || null;
  form.reset();
  $(".meal-tabs").classList.toggle("hidden", Boolean(meal));
  $("#mealDialogTitle").textContent = t(meal ? "更改飲食紀錄" : "記錄飲食");
  $("#saveManualMeal").innerHTML = `${t(meal ? "儲存修改" : "新增飲食紀錄")} <span>→</span>`;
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
  translatePage(currentLanguage);
}
function updateEstimate() {
  const form = $("#workoutForm");
  const option = $("#activitySelect").selectedOptions[0];
  const weight = number(state.profile.weight);
  if (weight < 25 || weight > 250) {
    $("#estimateCalories").textContent = t("需先設定體重");
    $("#workoutWeightNote").textContent = t("尚未設定有效體重，請先填寫個人資料");
    return 0;
  }
  $("#workoutWeightNote").textContent = currentLanguage === "en" ? `Using profile weight ${comma(weight)} kg` : currentLanguage === "ja" ? `プロフィールの体重を使用：${comma(weight)} kg` : `使用個人資料體重 ${comma(weight)} kg`;
  const calories = number(option.dataset.met) * 3.5 * weight / 200 * number(form.elements.duration.value);
  $("#estimateCalories").textContent = estimateText(calories);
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
  refreshSuggestionMethod();
  $("#suggestionPanel").classList.remove("hidden");
  return calculatedSuggestion;
}

function setAuthMessage(message, isError = false) {
  const status = $("#authStatus");
  status.textContent = t(message);
  status.classList.toggle("error", isError);
}
function setUserPreferences(uid) {
  const saved = JSON.parse(localStorage.getItem(userPreferencesStorageKey(uid)) || "null") || {};
  uiPreferences = {
    theme: ["yellow", "green", "blue", "orange"].includes(saved.theme) ? saved.theme : "green",
    language: ["zh-TW", "en", "ja"].includes(saved.language) ? saved.language : "zh-TW",
  };
  currentLanguage = uiPreferences.language;
  document.body.dataset.theme = uiPreferences.theme;
}
function setProfileMenuOpen(isOpen, focusItem = false) {
  const avatarButton = $("#profileAvatar");
  const menu = $("#profileMenu");
  avatarButton.setAttribute("aria-expanded", String(isOpen));
  menu.hidden = !isOpen;
  if (isOpen && focusItem) $("#signOutButton").focus();
}
async function loadUserState(user) {
  const cachedState = localStorage.getItem(userStateStorageKey(user.uid));
  try {
    const snapshot = await get(ref(userDatabase, `users/${user.uid}/state`));
    const remoteValue = snapshot.exists() ? snapshot.val() : null;
    const saved = remoteValue ? JSON.parse(remoteValue) : cachedState ? JSON.parse(cachedState) : null;
    hydrateState(saved);
  } catch (error) {
    if (!cachedState) throw error;
    hydrateState(JSON.parse(cachedState));
    setAuthMessage("目前使用此帳號在這台裝置上儲存的資料，雲端暫時無法連線。", true);
  }
}
function showAuthenticatedApp(user) {
  $("#profileName").textContent = user.displayName || t("Google 使用者");
  $("#profileEmail").textContent = user.email || t("個人空間");
  $("#profileAvatar").textContent = (user.displayName || user.email || "G").trim().charAt(0).toUpperCase();
  $("#authView").hidden = true;
  $("#appShell").hidden = false;
  ensurePeriodReset();
  render();
  renderFoodOptions();
  switchView(location.hash === "#movement" ? "movement" : location.hash === "#settings" ? "settings" : "overview", false);
}

$("#googleSignInButton").addEventListener("click", async () => {
  if (!firebaseAuth) return;
  const button = $("#googleSignInButton");
  button.disabled = true;
  setAuthMessage("正在以 Google 帳號登入…");
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(firebaseAuth, provider);
  } catch (error) {
    console.error("Google sign-in failed", error);
    setAuthMessage(error.code === "auth/unauthorized-domain" ? "此網站網域尚未加入 Firebase 授權網域。" : "Google 登入失敗，請再試一次。", true);
  } finally {
    button.disabled = false;
  }
});
$("#signOutButton").addEventListener("click", async () => {
  if (!firebaseAuth) return;
  const button = $("#signOutButton");
  button.disabled = true;
  try {
    await remoteWriteQueue.catch(() => {});
    await signOut(firebaseAuth);
    setProfileMenuOpen(false);
  } catch (error) {
    console.error("Firebase sign-out failed", error);
    button.focus();
  } finally {
    button.disabled = false;
  }
});
$("#profileAvatar").addEventListener("click", () => {
  setProfileMenuOpen($("#profileMenu").hidden, true);
});
document.addEventListener("click", event => {
  if (!$("#profileMenuContainer").contains(event.target)) setProfileMenuOpen(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("#profileMenu").hidden) {
    setProfileMenuOpen(false);
    $("#profileAvatar").focus();
  }
});

if (!firebaseConfigured || !firebaseAuth || !userDatabase) {
  $("#googleSignInButton").disabled = true;
  $("#authSetupHint").classList.remove("hidden");
  setAuthMessage(firebaseInitError ? "Firebase 初始化失敗，請確認 Firebase 設定。" : "尚未連接 Firebase 專案。填入網頁應用程式設定後即可登入。", true);
  translatePage(currentLanguage);
} else {
  $("#authSetupHint").classList.add("hidden");
  onAuthStateChanged(firebaseAuth, async user => {
    setProfileMenuOpen(false);
    $("#appShell").hidden = true;
    $("#authView").hidden = false;
    activeUser = null;
    hydrateState(null);
    if (!user) {
      uiPreferences = { theme: "green", language: "zh-TW" };
      currentLanguage = uiPreferences.language;
      document.body.dataset.theme = uiPreferences.theme;
      $("#googleSignInButton").disabled = false;
      setAuthMessage("登入後，你的資料會與其他使用者分開保存。");
      translatePage(currentLanguage);
      return;
    }
    activeUser = user;
    $("#googleSignInButton").disabled = true;
    setAuthMessage("正在載入這個帳號的資料…");
    try {
      setUserPreferences(user.uid);
      await loadUserState(user);
      showAuthenticatedApp(user);
    } catch (error) {
      console.error("User data load failed", error);
      activeUser = null;
      setAuthMessage("無法載入這個帳號的資料，請檢查網路與資料庫設定後重新載入。", true);
      $("#googleSignInButton").disabled = false;
      translatePage(currentLanguage);
    }
  });
}

$("#foodSearch").addEventListener("input", event => renderFoodOptions(event.target.value));
$("#foodResults").addEventListener("click", event => {
  const button = event.target.closest("[data-food]"); if (!button) return;
  const food = foods[number(button.dataset.food)];
  const selected = $("#selectedFood");
  selected.classList.remove("hidden");
  selected.innerHTML = `<div class="selected-head"><span>${food.icon}</span><div><b>${food.name}</b><small>每 100 克 · 資料為估算值</small></div><span class="selected-kcal" id="selectedKcal">${food.calories} kcal</span></div><div class="form-row"><label>份量<input id="foodGrams" type="number" min="1" max="3000" value="100"><small>克</small></label><label>餐別<select id="foodMealType"><option>${mealTypeNow()}</option><option>早餐</option><option>午餐</option><option>晚餐</option><option>點心</option></select></label></div><button type="button" class="button button-primary button-full" id="addSelectedFood">新增這份食物 <span>→</span></button>`;
  translatePage(currentLanguage);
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
  const calories = number(form.elements.calories.value);
  const autoName = currentLanguage === "en" ? `${t(option.value)} workout` : currentLanguage === "ja" ? `${t(option.value)}トレーニング` : `${option.value}訓練`;
  const name = form.elements.recordName.value.trim() || autoName;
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
    toast(currentLanguage === "en" ? `Logged ${minutes} min · ${comma(calories)} kcal burned` : currentLanguage === "ja" ? `${minutes}分を記録・${comma(calories)} kcal消費` : `已記錄 ${minutes} 分鐘，消耗 ${comma(calories)} kcal`);
  }
  editingWorkoutId = null;
  save(); render(); closeDialogs(); form.reset(); updateEstimate();
});
$("#deleteWorkoutButton").addEventListener("click", () => {
  const record = state.records.find(item => item.id === editingWorkoutId);
  const workoutConfirm = currentLanguage === "en" ? 'Delete “' + (record?.name || "") + '” workout? Calories and activity totals will be updated.' : currentLanguage === "ja" ? '「' + (record?.name || "") + '」の運動記録を削除しますか？カロリーと運動累計も更新されます。' : `確定刪除「${record?.name || ""}」這筆運動紀錄？相關熱量和運動累積也會更新。`;
  if (!record || !window.confirm(workoutConfirm)) return;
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
  const mealConfirm = currentLanguage === "en" ? 'Delete “' + (meal?.name || "") + '” food entry? Daily calories and nutrition progress will be updated.' : currentLanguage === "ja" ? '「' + (meal?.name || "") + '」の食事記録を削除しますか？カロリーと栄養の進捗も更新されます。' : `確定刪除「${meal?.name || ""}」這筆飲食紀錄？每日熱量和營養進度也會更新。`;
  if (!meal || !window.confirm(mealConfirm)) return;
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
  const selected = ["movement", "settings"].includes(view) ? view : "overview";
  $$('[data-view-panel]').forEach(panel => panel.classList.toggle("hidden", panel.dataset.viewPanel !== selected));
  $$('[data-section]').forEach(link => {
    const active = link.dataset.section === selected;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });
  const sectionName = selected === "movement" ? "運動紀錄" : selected === "settings" ? "偏好設定" : "今日總覽";
  $("#currentSectionLabel").dataset.i18nKey = sectionName;
  $("#currentSectionLabel").textContent = t(sectionName);
  if (updateAddress && location.hash !== `#${selected}`) history.replaceState(null, "", `#${selected}`);
  translatePage(currentLanguage);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$$('[data-section]').forEach(link => link.addEventListener("click", event => {
  event.preventDefault(); switchView(link.dataset.section);
}));
$(".brand").addEventListener("click", event => { event.preventDefault(); switchView("overview"); });
$("#profileSettingsButton").addEventListener("click", () => { setProfileMenuOpen(false); switchView("settings"); });
$$('[data-theme-choice]').forEach(button => button.addEventListener("click", () => {
  if (!activeUser) return;
  uiPreferences.theme = button.dataset.themeChoice;
  document.body.dataset.theme = uiPreferences.theme;
  localStorage.setItem(userPreferencesStorageKey(activeUser.uid), JSON.stringify(uiPreferences));
  translatePage(currentLanguage); toast("色調已更新");
}));
$("#languagePreference").addEventListener("change", event => {
  if (!activeUser) return;
  currentLanguage = event.target.value;
  uiPreferences.language = currentLanguage;
  localStorage.setItem(userPreferencesStorageKey(activeUser.uid), JSON.stringify(uiPreferences));
  render();
  renderFoodOptions($("#foodSearch").value);
  if ($("#workoutDialog").open) updateEstimate();
  toast("語言已更新");
});
document.addEventListener("visibilitychange", () => {
  if (activeUser && document.visibilityState === "visible" && ensurePeriodReset()) render();
});
$$('[data-range]').forEach(button => button.addEventListener("click", () => {
  activityRange = button.dataset.range;
  $$('[data-range]').forEach(item => { const selected = item === button; item.classList.toggle("active", selected); item.setAttribute("aria-pressed", String(selected)); });
  renderChart();
}));
