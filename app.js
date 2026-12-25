const STORAGE_KEY = "recipe_app_recipes_v1";

const form = document.getElementById("recipeForm");
const editingIdInput = document.getElementById("editingId");
const urlInput = document.getElementById("urlInput");
const fetchButton = document.getElementById("fetchButton");
const fetchMessage = document.getElementById("fetchMessage");
const pasteHtmlInput = document.getElementById("pasteHtmlInput");
const parsePasteButton = document.getElementById("parsePasteButton");
const nameInput = document.getElementById("nameInput");
const ingredientsInput = document.getElementById("ingredientsInput");
const servingsInput = document.getElementById("servingsInput");
const stepsInput = document.getElementById("stepsInput");
const photoInput = document.getElementById("photoInput");
const photoPreviewRow = document.getElementById("photoPreviewRow");
const photoPreview = document.getElementById("photoPreview");
const removePhotoButton = document.getElementById("removePhotoButton");
const starButtons = document.querySelectorAll(".star-button");
const noteInput = document.getElementById("noteInput");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const searchBox = document.getElementById("searchBox");
const tabButtons = document.querySelectorAll(".tab-button");
const listEl = document.getElementById("list");
const cardTemplate = document.getElementById("cardTemplate");
const randomPickButton = document.getElementById("randomPickButton");
const togglePlannerButton = document.getElementById("togglePlannerButton");
const plannerPanel = document.getElementById("plannerPanel");
const plannerDaysEl = document.getElementById("plannerDays");
const buildShoppingListButton = document.getElementById("buildShoppingListButton");
const recipesTabButton = document.getElementById("recipesTabButton");
const shoppingTabButton = document.getElementById("shoppingTabButton");
const recipesView = document.getElementById("recipesView");
const shoppingView = document.getElementById("shoppingView");
const shoppingItemInput = document.getElementById("shoppingItemInput");
const addShoppingItemButton = document.getElementById("addShoppingItemButton");
const shoppingListEl = document.getElementById("shoppingListEl");
const clearCheckedButton = document.getElementById("clearCheckedButton");
const clearAllButton = document.getElementById("clearAllButton");
const toggleTimerButton = document.getElementById("toggleTimerButton");
const timerPanel = document.getElementById("timerPanel");
const timerDisplay = document.getElementById("timerDisplay");
const timerStatus = document.getElementById("timerStatus");
const presetButtons = document.querySelectorAll(".preset-button");
const timerCustomMinutes = document.getElementById("timerCustomMinutes");
const timerStartCustomButton = document.getElementById("timerStartCustomButton");
const timerPauseResumeButton = document.getElementById("timerPauseResumeButton");
const timerResetButton = document.getElementById("timerResetButton");
const installBanner = document.getElementById("installBanner");
const installBannerText = document.getElementById("installBannerText");
const installActionButton = document.getElementById("installActionButton");
const dismissInstallBannerButton = document.getElementById("dismissInstallBannerButton");
const toggleBackupButton = document.getElementById("toggleBackupButton");
const backupPanel = document.getElementById("backupPanel");
const exportDataButton = document.getElementById("exportDataButton");
const importDataInput = document.getElementById("importDataInput");
const backupMessage = document.getElementById("backupMessage");
const sortSelect = document.getElementById("sortSelect");
const updateNoticeOverlay = document.getElementById("updateNoticeOverlay");
const updateNoticeTitle = document.getElementById("updateNoticeTitle");
const updateNoticeBody = document.getElementById("updateNoticeBody");
const closeUpdateNoticeButton = document.getElementById("closeUpdateNoticeButton");

const WEEK_PLAN_KEY = "recipe_app_week_plan_v1";
const DAY_NAMES = ["月", "火", "水", "木", "金", "土", "日"];
const SHOPPING_LIST_KEY = "recipe_app_shopping_list_v1";

// アップデート通知を出す前に、このブラウザで一度もレシピを保存したことがないか(初めて使う人か)を覚えておく
const isFirstRun = localStorage.getItem(STORAGE_KEY) === null;

// 壊れたデータの印。読み込み(下の3行)より前に作っておく(後ろにあると、壊れていたとき起動で止まる・12/10)
let brokenData = false;
let brokenNotKept = false; // 壊れた中身を取っておけなかった
const brokenNames = []; // 読めなかったもの(レシピ・買い物リスト・献立)。お知らせに名前を出す(12/10 夜勤報告の採用)

let recipes = loadRecipes();
let weekPlan = loadWeekPlan();
let shoppingList = loadShoppingList();
let currentSort = "default";
let currentStatusFilter = "all";
let pendingPhotoDataUrl = null;
let pendingRating = 0;

function generateId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// 保存データを読む。壊れていて読めないときは、壊れた中身を「〜_broken」に取っておいてから空で始める
// (上書きで消さないため)。起動後にバックアップの読み込みへ案内する
// (brokenData などの入れ物は、読み込みより前に作っておく必要があるので「let recipes = loadRecipes()」の上にある)
function keepBroken(key, raw) {
  brokenData = true;
  const name = { [STORAGE_KEY]: "レシピ", [WEEK_PLAN_KEY]: "献立", [SHOPPING_LIST_KEY]: "買い物リスト" }[key] || key;
  if (!brokenNames.includes(name)) brokenNames.push(name);
  try {
    localStorage.setItem(key + "_broken", raw);
  } catch {
    // 容量いっぱいなどで取っておけなくても、起動は続ける（お知らせの文を変える）
    brokenNotKept = true;
  }
}

// isOk: 読めた中身の形が正しいかを見る関数。形が違うときも「壊れている」として取っておく
function readSaved(key, empty, isOk) {
  const raw = localStorage.getItem(key);
  if (!raw) return empty;
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    keepBroken(key, raw);
    return empty;
  }
  if (isOk && !isOk(data)) {
    keepBroken(key, raw);
    return empty;
  }
  return data;
}

// 1件ぶんのレシピの形をそろえる(★が6以上・チェック欄が配列でない等で一覧が真っ白にならないように)
// id は文字にそろえ、重複なら作り直す(削除や献立の取り違えを防ぐ)。名前・作った日がなくても一覧が止まらないように
function tidyRecipe(r, usedIds = new Set()) {
  const rating = Math.round(Number(r.rating));
  let id = r.id === undefined || r.id === null || r.id === "" ? generateId() : String(r.id);
  if (usedIds.has(id)) id = generateId();
  usedIds.add(id);
  return {
    ...r,
    id,
    name: String(r.name ?? "").trim() || "(名前なし)",
    createdAt: Number.isFinite(Number(r.createdAt)) ? Number(r.createdAt) : Date.now(),
    status: r.status === "made" ? "made" : "interested", // 変な値だと編集でエラーになる
    ingredients: String(r.ingredients ?? ""),
    steps: String(r.steps ?? ""),
    rating: rating >= 1 && rating <= 5 ? rating : undefined,
    checkedIngredients: Array.isArray(r.checkedIngredients) ? r.checkedIngredients : [],
  };
}

function loadRecipes() {
  const usedIds = new Set();
  const raw = readSaved(STORAGE_KEY, [], Array.isArray).filter((r) => r && typeof r === "object");
  const list = raw.map((r) => tidyRecipe(r, usedIds));
  // id を作り直したレシピがあれば1回だけ保存する(読み直すたびに id が変わって献立や編集が外れないように)
  if (list.some((r, i) => r.id !== raw[i].id)) trySave(STORAGE_KEY, list);
  return list;
}

// 端末に保存する。失敗したら(容量いっぱいなど)画面に出して false を返す。保存はすべてここを通る
function trySave(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    alert("保存できませんでした。端末の保存容量がいっぱいかもしれません。写真の多いレシピを減らしてから、もう一度試してください。");
    return false;
  }
}

function saveRecipes() {
  return trySave(STORAGE_KEY, recipes);
}

// 保存して、失敗したら端末に残っている前の中身を読み直す(画面だけ変わって再読み込みで戻る、を防ぐ)。
// 保存に失敗したとき端末の中身は変わっていないので、読み直せば変更前に戻る。呼ぶ側は false なら描き直す
function saveRecipesOrUndo() {
  if (saveRecipes()) return true;
  recipes = loadRecipes();
  return false;
}

function saveShoppingListOrUndo() {
  if (saveShoppingList()) return true;
  shoppingList = loadShoppingList();
  return false;
}

function saveWeekPlanOrUndo() {
  if (saveWeekPlan()) return true;
  weekPlan = loadWeekPlan();
  return false;
}

function loadWeekPlan() {
  return readSaved(WEEK_PLAN_KEY, {}) || {};
}

function saveWeekPlan() {
  return trySave(WEEK_PLAN_KEY, weekPlan);
}

function loadShoppingList() {
  const list = readSaved(SHOPPING_LIST_KEY, [], Array.isArray);
  // text のない項目が混ざっていると一覧の描き出しで止まるので、使えない項目だけ外す
  // 残りは無事なので「読み込むで戻せます」のお知らせは出さない(古いバックアップで巻き戻さないため)。
  // 元の中身は「_broken」に控えてから、外したあとの一覧をすぐ保存する(毎回外し直さないため)
  const good = list.filter((i) => i && typeof i === "object" && typeof i.text === "string");
  if (good.length !== list.length) {
    try {
      localStorage.setItem(SHOPPING_LIST_KEY + "_broken", localStorage.getItem(SHOPPING_LIST_KEY));
      localStorage.setItem(SHOPPING_LIST_KEY, JSON.stringify(good));
    } catch {
      // 容量いっぱいなどで保存できなくても、外した一覧で起動は続ける
    }
  }
  return good;
}

function saveShoppingList() {
  return trySave(SHOPPING_LIST_KEY, shoppingList);
}

// 同じ材料・同じ出どころのものがもうあれば足さない(献立から2回押しても二重にならない)。足した数を返す
// save=false のときは保存しない(献立のように何回か足してから、呼ぶ側で1回だけ保存する)
// 保存に失敗したら足した分を戻して -1 を返す
// recipeId は「どのレシピから入れたか」(同じ名前のレシピや、名前を直したあとも見分けられるように・12/21)
function addShoppingItems(lines, source, save = true, recipeId = null) {
  const before = shoppingList.slice();
  let added = 0;
  lines.forEach((text) => {
    // 買い終えた行(チェック済み)は数えない。来週また同じ料理を入れられるように(12/25 夜勤報告の採用)
    const exists = shoppingList.some((item) => !item.checked && item.text === text && item.source === (source || null));
    if (exists) return;
    shoppingList.push({ id: generateId(), text, checked: false, source: source || null, recipeId });
    added++;
  });
  if (save && added > 0 && !saveShoppingList()) {
    shoppingList = before;
    added = -1;
  }
  renderShoppingList();
  return added;
}

function buildShoppingItemRow(item) {
  const li = document.createElement("li");
  if (item.checked) li.classList.add("checked");

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = item.checked;
  checkbox.addEventListener("change", () => {
    item.checked = checkbox.checked;
    saveShoppingListOrUndo();
    renderShoppingList();
  });

  const span = document.createElement("span");
  span.className = "shopping-item-text";
  span.textContent = item.text;
  if (item.source) {
    const sourceSpan = document.createElement("span");
    sourceSpan.className = "shopping-item-source";
    sourceSpan.textContent = `(${item.source})`;
    span.appendChild(sourceSpan);
  }

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "shopping-item-delete";
  deleteButton.textContent = "×";
  deleteButton.addEventListener("click", () => {
    shoppingList = shoppingList.filter((i) => i.id !== item.id);
    saveShoppingListOrUndo();
    renderShoppingList();
  });

  li.appendChild(checkbox);
  li.appendChild(span);
  li.appendChild(deleteButton);
  return li;
}

function renderShoppingList() {
  shoppingListEl.innerHTML = "";
  // 未チェックを上、チェック済みを下にして、スーパーで見やすくする
  const sortedList = [...shoppingList].sort((a, b) => Number(a.checked) - Number(b.checked));

  // カテゴリごとにグループ化して見出し付きで表示する(材料タグと同じ辞書を流用)
  const categoryOrder = [...Object.keys(INGREDIENT_CATEGORIES), "その他"];
  const grouped = new Map(categoryOrder.map((cat) => [cat, []]));
  sortedList.forEach((item) => {
    grouped.get(getItemCategory(item.text)).push(item);
  });

  categoryOrder.forEach((category) => {
    const items = grouped.get(category);
    if (items.length === 0) return;

    const heading = document.createElement("li");
    heading.className = "shopping-category-heading";
    heading.textContent = category;
    shoppingListEl.appendChild(heading);

    items.forEach((item) => {
      shoppingListEl.appendChild(buildShoppingItemRow(item));
    });
  });
}

function setRatingDisplay(value) {
  starButtons.forEach((btn) => {
    btn.classList.toggle("filled", Number(btn.dataset.value) <= value);
  });
}

function resetForm() {
  form.reset();
  editingIdInput.value = "";
  submitButton.textContent = "追加";
  cancelEditButton.classList.add("hidden");
  fetchMessage.textContent = "";
  pendingPhotoDataUrl = null;
  photoPreview.src = "";
  photoPreviewRow.classList.add("hidden");
  pendingRating = 0;
  setRatingDisplay(0);
}

function startEdit(recipe) {
  nameInput.value = recipe.name;
  urlInput.value = recipe.url || "";
  ingredientsInput.value = recipe.ingredients || "";
  servingsInput.value = recipe.servings || "";
  stepsInput.value = recipe.steps || "";
  noteInput.value = recipe.note || "";
  form.querySelector(`input[name="status"][value="${recipe.status}"]`).checked = true;
  editingIdInput.value = recipe.id;
  submitButton.textContent = "更新";
  cancelEditButton.classList.remove("hidden");
  fetchMessage.textContent = "";

  pendingRating = recipe.rating || 0;
  setRatingDisplay(pendingRating);

  pendingPhotoDataUrl = recipe.photo || null;
  if (recipe.photo) {
    photoPreview.src = recipe.photo;
    photoPreviewRow.classList.remove("hidden");
  } else {
    photoPreview.src = "";
    photoPreviewRow.classList.add("hidden");
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function buildShareText(recipe) {
  let text = `【${recipe.name}】\n`;
  if (recipe.ingredients) {
    text += `材料:\n${recipe.ingredients}\n`;
  }
  if (recipe.steps) {
    text += `作り方:\n${recipe.steps}\n`;
  }
  if (recipe.url) {
    text += `リンク: ${recipe.url}\n`;
  }
  return text.trim();
}

// 材料タグ・買い物リストのカテゴリ分けに使うキーワード辞書(ベストエフォート。網羅は目指さない)
const INGREDIENT_CATEGORIES = {
  "肉・魚": ["鶏肉", "豚肉", "牛肉", "ひき肉", "ベーコン", "ソーセージ", "ハム", "魚", "鮭", "さば", "まぐろ", "えび", "いか", "たこ", "ツナ"],
  "卵・豆腐・乳製品": ["卵", "豆腐", "納豆", "牛乳", "チーズ", "バター", "ヨーグルト"],
  "野菜": ["玉ねぎ", "にんじん", "じゃがいも", "キャベツ", "白菜", "ほうれん草", "トマト", "きゅうり", "なす", "ピーマン", "もやし", "ねぎ", "大根", "きのこ", "しいたけ", "えのき", "ブロッコリー", "アスパラ"],
  "主食": ["米", "ごはん", "パスタ", "うどん", "そば", "パン"],
};

const INGREDIENT_TAGS = Object.values(INGREDIENT_CATEGORIES).flat();

// 12/9 夜勤報告の採用：「パン粉→パン」「玉ねぎ→ねぎも」を出さない・「鶏もも肉」「豚バラ」も肉のタグに
// 「ニンジン」「人参」も「にんじん」として比べる(カタカナ→ひらがな・漢字の言いかえ。12/23 夜勤報告の採用)
const INGREDIENT_ALIASES = [["人参", "にんじん"], ["茄子", "なす"], ["玉葱", "玉ねぎ"], ["たまねぎ", "玉ねぎ"], ["長葱", "長ねぎ"], ["葱", "ねぎ"],
  ["馬鈴薯", "じゃがいも"], ["胡瓜", "きゅうり"], ["椎茸", "しいたけ"], ["大蒜", "にんにく"]];
// 「つなぎ」は「ツナ」に当たらないよう先に取り除く(12/23 見直し部)
function normIng(s) {
  let t = normSearch(s).split("つなぎ").join("、");
  INGREDIENT_ALIASES.forEach(([from, to]) => { t = t.split(from).join(to); });
  return t;
}

function extractIngredientTags(ingredientsText) {
  if (!ingredientsText) return [];
  let text = normIng(ingredientsText);
  const hasOnion = text.includes("玉ねぎ");
  // 先に「パン粉」「フライパン」「玉ねぎ」などを取り除いてから探す
  NOT_CATEGORIZED_WORDS.concat(["玉ねぎ"]).forEach((word) => { text = text.split(normIng(word)).join("、"); });
  return INGREDIENT_TAGS.filter((tag) =>
    tag === "玉ねぎ" ? hasOnion
    : tag === "鶏肉" ? text.includes("鶏")
    : tag === "豚肉" ? text.includes("豚")
    : tag === "ひき肉" ? /[ひび]き肉|挽き?肉/.test(text) // 「合いびき肉」「挽肉」も(12/21 夜勤報告の採用)
    : text.includes(normIng(tag)));
}

// 買い物リストの項目テキストから、どのカテゴリ見出しの下に並べるかを判定する
// 見出し分けだけに使う追加の言葉(「鶏もも肉」「豚バラ」なども肉に入れる。タグには使わない)
const EXTRA_CATEGORY_WORDS = { "肉・魚": ["鶏", "豚", "合いびき", "合びき", "びき肉", "挽肉", "挽き肉", "牛こま", "牛もも", "牛バラ", "牛ロース", "牛薄切り"] };

// 「パン」「鶏」などを含んでいても主食・肉ではないもの(先に「その他」へ回す)
const NOT_CATEGORIZED_WORDS = ["パン粉", "鶏がら", "鶏ガラ", "フライパン", "米酢", "米油", "米みそ", "米味噌", "米麹", "米こうじ", "そばつゆ", "スイカ"];

function getItemCategory(text) {
  text = normIng(text);
  if (NOT_CATEGORIZED_WORDS.some((word) => text.includes(normIng(word)))) return "その他";
  for (const [category, keywords] of Object.entries(INGREDIENT_CATEGORIES)) {
    const words = keywords.concat(EXTRA_CATEGORY_WORDS[category] || []);
    if (words.some((keyword) => text.includes(normIng(keyword)))) return category;
  }
  return "その他";
}

function splitIngredientLines(ingredients) {
  return (ingredients || "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

// 分量計算(人数変更): 材料の各行にある数値・簡単な分数(例:1/2)を比率倍にする
// あくまで自由記述テキストへのベストエフォートな置換であり、完璧な計算は保証しない
function scaleIngredientLine(line, ratio) {
  if (!ratio || ratio === 1) return line;
  // 全角数字は半角にそろえてから計算する。「1と1/2」は1つの数(1.5)として倍にする(12/9 夜勤報告の採用)
  line = line.replace(/[０-９／．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  return line.replace(/\d+\s*と\s*\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?/g, (match) => {
    let value;
    const mixed = match.match(/^(\d+)\s*と\s*(\d+)\/(\d+)$/);
    if (mixed) {
      const [, w, n, d] = mixed.map(Number);
      value = d ? w + n / d : w;
    } else if (match.includes("/")) {
      const [n, d] = match.split("/").map(Number);
      value = d ? n / d : n;
    } else {
      value = Number(match);
    }
    const scaled = Math.round(value * ratio * 100) / 100;
    return String(scaled);
  });
}

function renderIngredientsChecklist(listEl, recipe, ratio) {
  listEl.innerHTML = "";
  const lines = splitIngredientLines(recipe.ingredients);
  const checked = new Set(recipe.checkedIngredients || []);

  lines.forEach((line, index) => {
    const li = document.createElement("li");
    if (checked.has(index)) li.classList.add("checked");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = checked.has(index);
    checkbox.addEventListener("change", () => {
      const set = new Set(recipe.checkedIngredients || []);
      if (checkbox.checked) {
        set.add(index);
      } else {
        set.delete(index);
      }
      recipe.checkedIngredients = [...set];
      li.classList.toggle("checked", checkbox.checked);
      if (!saveRecipesOrUndo()) renderList();
    });

    const span = document.createElement("span");
    span.textContent = scaleIngredientLine(line, ratio);

    li.appendChild(checkbox);
    li.appendChild(span);
    listEl.appendChild(li);
  });
}

function buildCard(recipe) {
  const node = cardTemplate.content.cloneNode(true);
  const card = node.querySelector(".card");

  const statusBadge = card.querySelector(".status-badge");
  statusBadge.textContent = recipe.status === "made" ? "作った" : "気になる";
  statusBadge.classList.add(recipe.status);

  card.querySelector(".card-name").textContent = recipe.name;

  const ratingEl = card.querySelector(".card-rating");
  if (recipe.rating) {
    ratingEl.textContent = "★".repeat(recipe.rating) + "☆".repeat(5 - recipe.rating);
  }

  const tagsEl = card.querySelector(".card-tags");
  const tags = extractIngredientTags(recipe.ingredients);
  // タグの名前で検索したときは、このタグがついたレシピも出す(「合いびき肉」「挽肉」が「ひき肉」タグで消えないように・12/25)
  card.dataset.tags = tags.map(normSearch).join("|");
  tags.forEach((tag) => {
    const tagButton = document.createElement("button");
    tagButton.type = "button";
    tagButton.className = "tag-button";
    tagButton.textContent = tag;
    tagButton.addEventListener("click", () => {
      // 「鶏肉」「豚肉」タグは「鶏もも肉」「豚バラ」にも付くので、検索は「鶏」「豚」で探す(そのレシピ自身が消えないように・12/15 夜勤報告の採用)
      searchBox.value = tag === "鶏肉" ? "鶏" : tag === "豚肉" ? "豚" : tag;
      applyFilters();
    });
    tagsEl.appendChild(tagButton);
  });

  const thumbEl = card.querySelector(".card-thumb");
  const photoFullEl = card.querySelector(".card-photo-full");
  if (recipe.photo) {
    thumbEl.src = recipe.photo;
    thumbEl.classList.remove("hidden");
    photoFullEl.src = recipe.photo;
    photoFullEl.classList.remove("hidden");
  }

  const linkEl = card.querySelector(".card-link");
  if (recipe.url) {
    linkEl.href = recipe.url;
    linkEl.textContent = recipe.url;
  } else {
    linkEl.classList.add("hidden");
  }

  const detailEl = card.querySelector(".card-detail");
  const stepsEl = card.querySelector(".card-steps");
  stepsEl.textContent = recipe.steps ? `作り方:\n${recipe.steps}` : "";

  const noteEl = card.querySelector(".card-note");
  noteEl.textContent = recipe.note ? `メモ: ${recipe.note}` : "";

  const ingredientsListEl = card.querySelector(".ingredients-checklist");
  const ingredientsLabelEl = card.querySelector(".ingredients-label");
  const resetCheckButton = card.querySelector(".reset-check-button");
  const ingredientLines = splitIngredientLines(recipe.ingredients);
  let currentRatio = 1;

  if (ingredientLines.length > 0) {
    ingredientsLabelEl.classList.remove("hidden");
    resetCheckButton.classList.remove("hidden");
  }

  const cookCountText = card.querySelector(".cook-count-text");
  const cookCountButton = card.querySelector(".cook-count-button");
  cookCountText.textContent = `作った回数: ${recipe.cookCount || 0}回`;
  cookCountButton.addEventListener("click", () => {
    recipe.cookCount = (recipe.cookCount || 0) + 1;
    if (!saveRecipesOrUndo()) return renderList();
    cookCountText.textContent = `作った回数: ${recipe.cookCount}回`;
  });

  const servingsControl = card.querySelector(".servings-control");
  const servingsInputEl = card.querySelector(".servings-input");
  if (recipe.servings) {
    servingsControl.classList.remove("hidden");
    servingsInputEl.value = recipe.servings;
    servingsInputEl.addEventListener("input", () => {
      const newServings = Number(servingsInputEl.value);
      currentRatio = newServings > 0 ? newServings / recipe.servings : 1;
      renderIngredientsChecklist(ingredientsListEl, recipe, currentRatio);
    });
  }

  renderIngredientsChecklist(ingredientsListEl, recipe, currentRatio);

  resetCheckButton.addEventListener("click", () => {
    recipe.checkedIngredients = [];
    if (!saveRecipesOrUndo()) return renderList();
    renderIngredientsChecklist(ingredientsListEl, recipe, currentRatio);
  });

  const toggleDetailButton = card.querySelector(".toggle-detail-button");
  toggleDetailButton.addEventListener("click", () => {
    const isHidden = detailEl.classList.toggle("hidden");
    toggleDetailButton.textContent = isHidden ? "詳細" : "閉じる";
  });

  const toggleStatusButton = card.querySelector(".toggle-status-button");
  if (recipe.status === "interested") {
    toggleStatusButton.classList.remove("hidden");
    toggleStatusButton.addEventListener("click", () => {
      recipe.status = "made";
      saveRecipesOrUndo();
      renderList();
    });
  }

  const sendToShoppingButton = card.querySelector(".send-to-shopping-button");
  const copyMessageEl = card.querySelector(".copy-message");
  sendToShoppingButton.addEventListener("click", () => {
    const lines = splitIngredientLines(recipe.ingredients).map((line) =>
      scaleIngredientLine(line, currentRatio)
    );
    if (lines.length === 0) {
      copyMessageEl.textContent = "材料が登録されていません。";
      return;
    }
    // 人数を変えると材料の文字が変わるので、同じ料理の材料がもう入っていたら足さない(二重を防ぐ・12/19)
    // 献立から入れた分も見る。recipeId のない前からの行は料理名で見る(12/21)
    const fromThis = (item) => item.recipeId ? String(item.recipeId) === String(recipe.id) : (item.source === recipe.name || String(item.source).endsWith(`: ${recipe.name}`));
    if (shoppingList.some((item) => !item.checked && fromThis(item))) { // 買い終わった行は数えない
      copyMessageEl.textContent = "この料理はもう買い物リストに入っています。人数を変えたときは、先にリストから消してください。";
      return;
    }
    const added = addShoppingItems(lines, recipe.name, true, recipe.id);
    if (added === -1) copyMessageEl.textContent = "追加できませんでした。";
    else if (added === 0) copyMessageEl.textContent = "すでに買い物リストに追加ずみです。";
    else copyMessageEl.textContent = `${added}件を買い物リストに追加しました。`;
  });

  const sendButton = card.querySelector(".send-button");
  sendButton.addEventListener("click", async () => {
    const text = buildShareText(recipe);
    try {
      await navigator.clipboard.writeText(text);
      copyMessageEl.textContent = "コピーしました!LINEやメールに貼り付けてください。";
    } catch (e) {
      copyMessageEl.textContent = "コピーに失敗しました。お使いのブラウザではこの機能が使えないかもしれません。";
    }
  });

  card.querySelector(".edit-button").addEventListener("click", () => {
    startEdit(recipe);
  });

  card.querySelector(".delete-button").addEventListener("click", () => {
    if (!confirm(`「${recipe.name}」を削除しますか?`)) return;
    recipes = recipes.filter((r) => r.id !== recipe.id);
    if (!saveRecipesOrUndo()) return renderList(); // 消せなかったときはフォームもそのまま
    // 今フォームで編集中のレシピを消したなら、フォームも空に戻す(消えたレシピを「更新」で復活させないため)
    if (editingIdInput.value === recipe.id) resetForm();
    renderList();
  });

  card.dataset.id = recipe.id;
  card.dataset.name = normSearch(recipe.name);
  card.dataset.ingredients = normSearch(recipe.ingredients);
  card.dataset.status = recipe.status;

  return card;
}

function sortRecipesForDisplay(list) {
  const sorted = [...list];
  if (currentSort === "name") {
    sorted.sort((a, b) => a.name.localeCompare(b.name, "ja"));
  } else if (currentSort === "newest") {
    sorted.sort((a, b) => b.createdAt - a.createdAt);
  } else if (currentSort === "cookCount") {
    sorted.sort((a, b) => (b.cookCount || 0) - (a.cookCount || 0));
  }
  return sorted;
}

function renderList() {
  listEl.innerHTML = "";
  for (const recipe of sortRecipesForDisplay(recipes)) {
    listEl.appendChild(buildCard(recipe));
  }
  applyFilters();
  renderPlannerDays();
}

sortSelect.addEventListener("change", () => {
  currentSort = sortSelect.value;
  renderList();
});

// 検索の表記ゆれをそろえる：全角/半角・大文字/小文字・カタカナ→ひらがな(12/9 夜勤報告の採用)
function normSearch(s) {
  return (s || "").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

function applyFilters() {
  const keyword = normSearch(searchBox.value.trim());
  let shown = 0;
  listEl.querySelectorAll(".card").forEach((card) => {
    const matchesKeyword =
      !keyword || card.dataset.name.includes(keyword) || card.dataset.ingredients.includes(keyword)
      || (card.dataset.tags || "").split("|").includes(keyword);
    const matchesStatus = currentStatusFilter === "all" || card.dataset.status === currentStatusFilter;
    const show = matchesKeyword && matchesStatus;
    card.classList.toggle("hidden-by-filter", !show);
    if (show) shown++;
  });
  // 0件のときは何も出ないと壊れたように見えるので、1行だけ出す
  const emptyMessage = document.getElementById("emptyMessage");
  emptyMessage.textContent = recipes.length === 0 ? "まだレシピがありません。" : "見つかりませんでした。";
  emptyMessage.classList.toggle("hidden", shown > 0);
}

// --- 写真添付(任意。localStorageの容量を圧迫しないよう、保存前に縮小・圧縮する) ---

function resizeImageFile(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;
  // 縮めている間に「追加」を押すと写真なしで保存されるので、その間は押せなくする(12/10 夜勤報告の採用)
  const label = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = "写真を準備中…";
  try {
    pendingPhotoDataUrl = await resizeImageFile(file);
    photoPreview.src = pendingPhotoDataUrl;
    photoPreviewRow.classList.remove("hidden");
  } catch (e) {
    alert("写真の読み込みに失敗しました。別の写真でお試しください。");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = label;
  }
});

removePhotoButton.addEventListener("click", () => {
  pendingPhotoDataUrl = null;
  photoInput.value = "";
  photoPreview.src = "";
  photoPreviewRow.classList.add("hidden");
});

// --- お気に入り度(★) ---

starButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const value = Number(btn.dataset.value);
    pendingRating = pendingRating === value ? 0 : value;
    setRatingDisplay(pendingRating);
  });
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;

  const recipeData = {
    name,
    url: urlInput.value.trim(),
    ingredients: ingredientsInput.value.trim(),
    servings: servingsInput.value ? Number(servingsInput.value) : undefined,
    steps: stepsInput.value.trim(),
    photo: pendingPhotoDataUrl || undefined,
    rating: pendingRating || undefined,
    note: noteInput.value.trim(),
    status: form.querySelector('input[name="status"]:checked').value,
    checkedIngredients: [],
  };

  // 保存に失敗したら元に戻すため、変える前の形を取っておく(戻さないと、もう一度押したとき二重に登録される)
  const before = recipes.map((r) => ({ ...r }));

  if (editingIdInput.value) {
    const target = recipes.find((r) => r.id === editingIdInput.value);
    if (target) {
      // 材料の文が変わっていなければ、買い物のチェックは残す(メモだけ直したときなど)
      if (target.ingredients === recipeData.ingredients) {
        recipeData.checkedIngredients = target.checkedIngredients || [];
      }
      Object.assign(target, recipeData);
    }
  } else {
    recipes.push({ id: generateId(), createdAt: Date.now(), cookCount: 0, ...recipeData });
  }
  const savedId = editingIdInput.value || recipes[recipes.length - 1].id;

  if (!saveRecipes()) {
    recipes = before;
    renderList(); // カードのボタンが戻したほうのレシピを指すように描き直す
    return;
  }

  resetForm();
  // 絞り込み中でも保存したレシピが見えるように、検索とタブを戻してそのカードへ(12/21 夜勤報告の採用)
  searchBox.value = "";
  tabButtons.forEach((b) => b.classList.toggle("active", b.dataset.status === "all"));
  currentStatusFilter = "all";
  renderList();
  const savedCard = listEl.querySelector(`.card[data-id="${savedId}"]`);
  if (savedCard) {
    savedCard.scrollIntoView({ behavior: "smooth", block: "center" });
    savedCard.classList.add("highlight");
    setTimeout(() => savedCard.classList.remove("highlight"), 1600);
  }
});

cancelEditButton.addEventListener("click", resetForm);
searchBox.addEventListener("input", applyFilters);

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentStatusFilter = btn.dataset.status;
    applyFilters();
  });
});

// --- レシピ一覧/買い物リストのタブ切り替え ---

function showRecipesView() {
  recipesView.classList.remove("hidden");
  shoppingView.classList.add("hidden");
  recipesTabButton.classList.add("active");
  shoppingTabButton.classList.remove("active");
}

function showShoppingView() {
  shoppingView.classList.remove("hidden");
  recipesView.classList.add("hidden");
  shoppingTabButton.classList.add("active");
  recipesTabButton.classList.remove("active");
}

recipesTabButton.addEventListener("click", showRecipesView);
shoppingTabButton.addEventListener("click", showShoppingView);

// --- 買い物リスト(手入力・チェック・削除) ---

addShoppingItemButton.addEventListener("click", () => {
  const text = shoppingItemInput.value.trim();
  if (!text) return;
  if (addShoppingItems([text], null) >= 0) shoppingItemInput.value = ""; // 失敗したら打った文字は残す
});

shoppingItemInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addShoppingItemButton.click();
  }
});

clearCheckedButton.addEventListener("click", () => {
  shoppingList = shoppingList.filter((item) => !item.checked);
  saveShoppingListOrUndo();
  renderShoppingList();
});

clearAllButton.addEventListener("click", () => {
  if (shoppingList.length === 0) return;
  if (!confirm("買い物リストをすべて削除しますか?")) return;
  shoppingList = [];
  saveShoppingListOrUndo();
  renderShoppingList();
});

// --- 今日のごはんをおまかせ ---

randomPickButton.addEventListener("click", () => {
  const madeRecipes = recipes.filter((r) => r.status === "made");
  if (madeRecipes.length === 0) {
    alert("「作った」レシピがまだ登録されていません。");
    return;
  }

  const picked = madeRecipes[Math.floor(Math.random() * madeRecipes.length)];

  searchBox.value = "";
  tabButtons.forEach((b) => b.classList.toggle("active", b.dataset.status === "made"));
  currentStatusFilter = "made";
  applyFilters();

  const card = listEl.querySelector(`.card[data-id="${picked.id}"]`);
  if (!card) return;

  const detailEl = card.querySelector(".card-detail");
  const toggleDetailButton = card.querySelector(".toggle-detail-button");
  detailEl.classList.remove("hidden");
  toggleDetailButton.textContent = "閉じる";

  card.scrollIntoView({ behavior: "smooth", block: "center" });
  card.classList.add("highlight");
  setTimeout(() => card.classList.remove("highlight"), 1600);
});

// --- 週間献立プランナー ---

function renderPlannerDays() {
  // 消したレシピの曜日を空にする。ただしレシピが読めなかった日・0件の日は掃除しない
  // （全部「消えたレシピ」に見えて、献立まで空で保存されてしまうため・12/13 夜勤報告の採用）
  if (!brokenData && recipes.length > 0) {
    const validIds = new Set(recipes.map((r) => String(r.id))); // 古いデータのidが数字でも合うように文字でそろえる
    let changed = false;
    DAY_NAMES.forEach((day) => {
      if (weekPlan[day] && !validIds.has(String(weekPlan[day]))) {
        weekPlan[day] = "";
        changed = true;
      }
    });
    if (changed) saveWeekPlan();
  }

  plannerDaysEl.innerHTML = "";
  DAY_NAMES.forEach((day) => {
    const row = document.createElement("div");
    row.className = "planner-day-row";

    const label = document.createElement("span");
    label.className = "day-label";
    label.textContent = day;

    const select = document.createElement("select");
    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "-- 未定 --";
    select.appendChild(emptyOption);

    recipes.forEach((recipe) => {
      const option = document.createElement("option");
      option.value = recipe.id;
      option.textContent = recipe.name;
      if (String(weekPlan[day]) === String(recipe.id)) option.selected = true;
      select.appendChild(option);
    });

    select.addEventListener("change", () => {
      weekPlan[day] = select.value;
      if (!saveWeekPlanOrUndo()) select.value = weekPlan[day] || ""; // 選ぶ前に戻す
    });

    row.appendChild(label);
    row.appendChild(select);
    plannerDaysEl.appendChild(row);
  });
}

togglePlannerButton.addEventListener("click", () => {
  plannerPanel.classList.toggle("hidden");
});

buildShoppingListButton.addEventListener("click", () => {
  const before = shoppingList.slice();
  let addedCount = 0;
  let hasMenu = false; // 材料のある献立が1つでもあったか

  DAY_NAMES.forEach((day) => {
    const recipeId = weekPlan[day];
    if (!recipeId) return;
    const recipe = recipes.find((r) => String(r.id) === String(recipeId));
    if (!recipe) return;
    const lines = splitIngredientLines(recipe.ingredients);
    if (lines.length === 0) return;

    hasMenu = true;
    // カードの「買い物リストへ」で先に入れた分(まだ買っていない)があれば、その料理は足さない(二重を防ぐ・12/23 夜勤報告の採用)
    // 献立どうし(同じ料理を2日)は2回分買う意味なので、今までどおり足す
    const fromCard = (item) => !item.checked && !DAY_NAMES.some((d) => String(item.source).startsWith(`${d}: `)) &&
      (item.recipeId ? String(item.recipeId) === String(recipe.id) : item.source === recipe.name);
    if (shoppingList.some(fromCard)) return;
    addedCount += addShoppingItems(lines, `${day}: ${recipe.name}`, false, recipe.id);
  });

  // 保存は全部足してから1回だけ(失敗のお知らせが何回も出ないように)
  if (addedCount > 0 && !saveShoppingList()) {
    shoppingList = before;
    renderShoppingList();
    return;
  }

  if (!hasMenu) {
    alert("献立が選択されていません。曜日ごとにレシピを選んでください。");
    return;
  }
  if (addedCount === 0) {
    alert("献立の材料は、すでに買い物リストに追加ずみです。");
  }

  showShoppingView();
});

// --- リンクからの自動取得(補助機能。失敗しても手入力を妨げない) ---

function isYouTubeUrl(url) {
  try {
    const host = new URL(url).hostname;
    return host === "youtu.be" || host.endsWith("youtube.com");
  } catch {
    return false;
  }
}

// 10秒で諦める合図。古いiPhone(iOS15以前)には AbortSignal.timeout が無いので、そのときは付けない
const timeout10s = () => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(10000) } : {});

async function fetchYouTubeTitle(url) {
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
  const res = await fetch(oembedUrl, timeout10s());
  if (!res.ok) throw new Error("oEmbed request failed");
  const data = await res.json();
  return data.title;
}

// レシピサイトはCORSで直接fetchできないことが多いため、公開プロキシ経由でHTMLを取得する。
// (corsproxy.ioは有料APIキー必須になったため2026-09に利用をやめた)
const CORS_PROXIES = [
  (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
];

async function fetchHtmlViaProxies(url) {
  let lastError;
  for (const buildProxyUrl of CORS_PROXIES) {
    try {
      const res = await fetch(buildProxyUrl(url), timeout10s());
      if (!res.ok) throw new Error("proxy request failed");
      return await res.text();
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error("all proxies failed");
}

// JSON-LD(schema.org Recipe)→OGPの順で探す。ネットワーク取得とは独立しているので、
// 自動取得(fetchRecipeSiteData)・手動貼り付け(parsePasteButton)の両方から使える
function parseRecipeHtml(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]');

  for (const script of scripts) {
    let data;
    try {
      data = JSON.parse(script.textContent);
    } catch {
      continue;
    }
    const found = findRecipeObject(data);
    if (found) return found;
  }

  return extractOgFallback(doc);
}

// JSON-LDが無いサイト向けの最終手段。og:titleがあれば料理名だけでも拾う
function extractOgFallback(doc) {
  const ogTitle = doc.querySelector('meta[property="og:title"]');
  const title = ogTitle ? ogTitle.getAttribute("content") : null;
  if (!title) return null;
  return { name: title, ingredients: "", steps: "" };
}

// クラシルやクックパッドなど大手サイトは、CORSプロキシ自体がサイト側にブロックされて
// 失敗することがある。その場合はJina AI Readerという別方式(読みやすいテキストに変換して
// 返してくれる無料サービス)で再挑戦する
async function fetchMarkdownViaJinaReader(url) {
  const res = await fetch(`https://r.jina.ai/${url}`, timeout10s());
  if (!res.ok) throw new Error("jina reader request failed");
  return await res.text();
}

// Jina Readerが返す文章から、画像・リンクなどの見た目情報を取り除いて文字だけにする
function stripMarkdownNoise(text) {
  return text
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .split("\n")
    .map((line) => line.replace(/^\s*[*\-]\s*/, "").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

// 「## 材料」「## 作り方」のような見出しから、次の見出しが出てくるまでの内容を取り出す
function extractMarkdownSection(markdown, headingPattern) {
  const lines = markdown.split("\n");
  let capturing = false;
  let level = 0; // 「材料」見出しの # の数。これより深い小見出し(「### たれ」など)は止めずに続ける(12/10 夜勤報告の採用)
  const captured = [];
  for (const line of lines) {
    const head = line.match(/^(#{1,6})\s/);
    if (head) {
      if (capturing && head[1].length > level) {
        captured.push(line.replace(/^#+\s*/, "■")); // 小見出しは「■たれ」の形で残す
        continue;
      }
      if (capturing) break;
      capturing = head[1].length <= 3 && headingPattern.test(line);
      level = head[1].length;
      continue;
    }
    if (capturing) captured.push(line);
  }
  return captured.join("\n");
}

function parseRecipeMarkdown(markdown) {
  const titleMatch = markdown.match(/^Title:\s*(.+)$/m);
  const name = titleMatch ? titleMatch[1].trim() : "";
  const ingredients = stripMarkdownNoise(extractMarkdownSection(markdown, /材料/));
  const steps = stripMarkdownNoise(extractMarkdownSection(markdown, /(作り方|手順)/));

  if (!name && !ingredients && !steps) return null;
  return { name, ingredients, steps };
}

async function fetchRecipeSiteData(url) {
  let titleOnly = null;
  try {
    const html = await fetchHtmlViaProxies(url);
    const recipe = parseRecipeHtml(html);
    if (recipe && (recipe.ingredients || recipe.steps)) return recipe;
    titleOnly = recipe; // 料理名だけ取れた → 材料・作り方を求めてJinaも試す
  } catch (e) {
    // プロキシ経由が失敗しても、下のJina Reader方式で再挑戦する
  }

  try {
    const markdown = await fetchMarkdownViaJinaReader(url);
    const recipe = parseRecipeMarkdown(markdown);
    if (recipe && (recipe.ingredients || recipe.steps)) {
      return { ...recipe, name: recipe.name || (titleOnly && titleOnly.name) || "" };
    }
    if (titleOnly) return titleOnly;
    return recipe;
  } catch (e) {
    if (titleOnly) return titleOnly; // Jinaもだめなら、料理名だけの結果を使う
    throw e;
  }
}

// schema.orgのRecipe構造はサイトによって配列/@graph/入れ子など形が異なるため再帰的に探す
function findRecipeObject(data) {
  const candidates = Array.isArray(data) ? data : [data];
  for (const item of candidates) {
    if (!item || typeof item !== "object") continue;
    if (item["@graph"]) {
      const found = findRecipeObject(item["@graph"]);
      if (found) return found;
    }
    const types = Array.isArray(item["@type"]) ? item["@type"] : [item["@type"]];
    if (types.includes("Recipe")) {
      return {
        name: decodeText(item.name || ""),
        ingredients: decodeText(extractIngredients(item.recipeIngredient)),
        steps: decodeText(extractSteps(item.recipeInstructions)),
      };
    }
  }
  return null;
}

// サイトの JSON には「&amp;」「<br>」などが文字のまま入っていることがあるので、ふつうの文字に直す。
// textarea に入れて .value を読むと記号だけ直る(タグは動かない)。div の innerHTML は使わない
function decodeText(s) {
  const text = String(s)
    .replace(/<br\s*\/?>|<\/p>/gi, "\n") // 改行・段落の終わりは改行にする
    .replace(/<\/?(p|span|b|strong|em|i|a)(\s[^>]*)?>/gi, ""); // よく混ざるタグだけ消す(「1 < 2」は残す)
  const box = document.createElement("textarea");
  box.innerHTML = text;
  return box.value;
}

function extractIngredients(list) {
  if (!list) return "";
  return Array.isArray(list) ? list.join("\n") : String(list);
}

function extractSteps(instructions) {
  if (!instructions) return "";
  if (typeof instructions === "string") return instructions;
  if (!Array.isArray(instructions)) return "";
  // 「下準備」「本番」のようにグループ分けされたサイトでも、番号は最後まで通しで振る。
  // グループ名は「■下準備」の形で残す
  const lines = [];
  let n = 0;
  const walk = (list) => list.forEach((step) => {
    if (typeof step === "string") lines.push(`${++n}. ${step}`);
    else if (step && step.text) lines.push(`${++n}. ${step.text}`);
    else if (step && step.itemListElement) {
      if (step.name) lines.push(`■${step.name}`);
      walk([].concat(step.itemListElement));
    }
  });
  walk(instructions);
  return lines.join("\n");
}

// 読み込みを待つ間に文字を打っていたら、黙って上書きせずに聞く(欄が空なら聞かない)
function okToReplace(inputs) {
  if (inputs.every((i) => !i.value.trim())) return true;
  if (confirm("取れました。今の入力を置き換えますか？")) return true;
  fetchMessage.textContent = "取り込みをやめました。今の入力はそのままです。";
  return false;
}

fetchButton.addEventListener("click", async () => {
  const url = urlInput.value.trim();
  if (!url) {
    fetchMessage.textContent = "URLを入力してください。";
    return;
  }

  fetchMessage.textContent = "読み込み中...";
  fetchButton.disabled = true; // 読み込み中は二重に押せないようにする(finally で必ず戻す)
  try {
    if (isYouTubeUrl(url)) {
      const title = await fetchYouTubeTitle(url);
      if (!title) throw new Error("no title");
      if (!okToReplace([nameInput])) return;
      nameInput.value = title;
      fetchMessage.textContent = "動画タイトルを取得しました。材料・作り方は手入力してください。";
    } else {
      const recipe = await fetchRecipeSiteData(url);
      if (!recipe) throw new Error("no recipe data");
      if (!okToReplace([nameInput, ingredientsInput, stepsInput])) return;
      if (recipe.name) nameInput.value = recipe.name;
      if (recipe.ingredients) ingredientsInput.value = recipe.ingredients;
      if (recipe.steps) stepsInput.value = recipe.steps;
      if (!recipe.ingredients && !recipe.steps) {
        fetchMessage.textContent = "料理名だけ取れました。材料と作り方は貼り付けてください。";
      } else {
        fetchMessage.textContent = "レシピ情報を取得しました。内容を確認してください。";
      }
    }
  } catch (e) {
    fetchMessage.textContent = "自動取得できませんでした。レシピのページの文章をコピーして、下の欄に貼り付けてください。";
    // 貼り付け欄を開いて、すぐ貼れるようにする
    pasteHtmlInput.closest("details").open = true;
    pasteHtmlInput.focus();
  } finally {
    fetchButton.disabled = false;
  }
});

parsePasteButton.addEventListener("click", () => {
  const html = pasteHtmlInput.value.trim();
  if (!html) {
    fetchMessage.textContent = "貼り付け内容が空です。";
    return;
  }

  // ページのソース(HTML)ならそこから、ふつうの文章なら「材料」「作り方」の見出しで分けて読む
  const looksLikeHtml = /<html|<head|<script|<meta/i.test(html);
  // HTMLから料理名しか取れなかったときは、文章読みも試してから料理名だけに戻る(自動取得と同じ考え方・12/19)
  // ソースのときは、タグを外した本文を文章読みに渡し、料理名はHTMLから取れた名前を優先する
  const fromHtml = looksLikeHtml ? parseRecipeHtml(html) : null;
  const plain = looksLikeHtml
    ? html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|dt|dd)>/gi, "\n").replace(/<[^>]+>/g, "")
    : html;
  const fromText = parseRecipeText(plain);
  const recipe =
    (fromHtml && (fromHtml.ingredients || fromHtml.steps) && fromHtml) ||
    (fromText && fromHtml ? { ...fromText, name: fromHtml.name || fromText.name } : fromText) ||
    fromHtml;
  if (!recipe) {
    fetchMessage.textContent = "貼り付けた内容からは読み取れませんでした。「材料」「作り方」が入っているか確かめてください。";
    return;
  }

  if (recipe.name) nameInput.value = recipe.name;
  if (recipe.ingredients) ingredientsInput.value = recipe.ingredients;
  if (recipe.steps) stepsInput.value = recipe.steps;
  fetchMessage.textContent = "貼り付けた内容から取り込みました。内容を確認してください。";
});

// ページの文章をそのまま貼り付けたとき用。「材料」の行から下を材料、「作り方」「手順」の行から下を作り方とみなす
// 料理名は「材料」より上の最初の行(長すぎる行は飛ばす)
function parseRecipeText(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // 見出しは「材料」「材料(2人分)」「【作り方】」の形だけ。「材料を混ぜる」「作り方のコツ」は見出しにしない(12/23 夜勤報告の採用)
  const isIngHead = (l) => /^[【\[■●◆]?\s*材料\s*([】\]（(〔:：【［＜<・/]|\d|$)/.test(l) && l.length <= 20;
  const isStepHead = (l) => /^[【\[■●◆]?\s*(作り方|手順|つくりかた)\s*([】\]（(〔:：]|$)/.test(l) && l.length <= 20;
  const isHead = (l) => isIngHead(l) || isStepHead(l);
  // ページの上の目次(「材料」「作り方」が続けて並ぶ行)は飛ばし、すぐ下に中身がある見出しを使う
  const hasBody = (i) => i + 1 < lines.length && !isHead(lines[i + 1]);
  const ingAt = lines.findIndex((l, i) => isIngHead(l) && hasBody(i));
  let stepAt = lines.findIndex((l, i) => i > ingAt && isStepHead(l) && hasBody(i));
  if (stepAt < 0) stepAt = lines.findIndex((l, i) => isStepHead(l) && hasBody(i));
  if (ingAt < 0 && stepAt < 0) return null;

  const ingEnd = stepAt > ingAt ? stepAt : lines.length;
  const ingredients = ingAt >= 0 ? lines.slice(ingAt + 1, ingEnd).join("\n") : "";
  const steps = stepAt >= 0 ? lines.slice(stepAt + 1).join("\n") : "";
  const top = Math.min(...[ingAt, stepAt].filter((n) => n >= 0));
  const name = lines.slice(0, top).find((l) => l.length <= 40) || "";
  return { name, ingredients, steps };
}

// --- 調理タイマー(レシピとは独立したシンプルなキッチンタイマー。同時に1つだけ) ---

let timerRemainingSeconds = 0;
let timerIntervalId = null;
let timerRunning = false;
let timerEndAt = 0; // 終わる時刻。画面が消えて処理が止まっても、戻ったときに正しい残りを出せる
let audioCtx = null; // 音の準備。iPhoneは押した操作の中で作らないと鳴らないことがあるので、開始ボタンで作る

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function updateTimerDisplay() {
  timerDisplay.textContent = formatTime(Math.max(0, timerRemainingSeconds));
}

function tickTimer() {
  timerRemainingSeconds = Math.ceil((timerEndAt - Date.now()) / 1000);
  updateTimerDisplay();
  if (timerRemainingSeconds <= 0) {
    stopTimerInterval();
    onTimerFinish();
  }
}

// 画面を閉じている間はタイマーが止まることがあるので、戻ったらすぐ確かめる(終わっていれば「終了」を出す)
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && timerRunning) tickTimer();
});

function startTimerInterval() {
  clearInterval(timerIntervalId);
  prepareAudio();
  timerEndAt = Date.now() + timerRemainingSeconds * 1000;
  timerIntervalId = setInterval(tickTimer, 250); // こまめに確かめる(残りは終わる時刻から計算するのでずれない)
  timerRunning = true;
  timerPauseResumeButton.disabled = false;
  timerPauseResumeButton.textContent = "一時停止";
}

function stopTimerInterval() {
  clearInterval(timerIntervalId);
  timerIntervalId = null;
  timerRunning = false;
}

function setAndStartTimer(minutes) {
  timerPanel.classList.remove("timer-finished");
  timerStatus.textContent = "";
  timerRemainingSeconds = Math.round(minutes * 60);
  updateTimerDisplay();
  startTimerInterval();
}

// 音声ファイルなしで、その場で短いビープ音を鳴らす
// 開始・再開ボタンを押したときに呼ぶ(押した操作の中で音の準備をしておく)
function prepareAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playBeep() {
  if (!audioCtx) return;
  const ctx = audioCtx;
  if (ctx.state === "suspended") ctx.resume();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 880;
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
  oscillator.start();
  oscillator.stop(ctx.currentTime + 0.8);
}

function onTimerFinish() {
  playBeep();
  setTimeout(playBeep, 900);
  if (navigator.vibrate) navigator.vibrate([300, 100, 300, 100, 300]);
  timerStatus.textContent = "タイマー終了!";
  timerPanel.classList.add("timer-finished");
  timerPauseResumeButton.disabled = true;
}

toggleTimerButton.addEventListener("click", () => {
  timerPanel.classList.toggle("hidden");
});

presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    setAndStartTimer(Number(btn.dataset.minutes));
  });
});

timerStartCustomButton.addEventListener("click", () => {
  const minutes = Number(timerCustomMinutes.value);
  if (!minutes || Math.round(minutes * 60) < 1) return; // 1秒に満たない値はすぐ「終了」になるので始めない
  setAndStartTimer(minutes);
});

timerPauseResumeButton.addEventListener("click", () => {
  if (timerRemainingSeconds <= 0) return;
  if (timerRunning) {
    stopTimerInterval();
    timerPauseResumeButton.textContent = "再開";
  } else {
    startTimerInterval();
  }
});

timerResetButton.addEventListener("click", () => {
  stopTimerInterval();
  timerRemainingSeconds = 0;
  updateTimerDisplay();
  timerStatus.textContent = "";
  timerPanel.classList.remove("timer-finished");
  timerPauseResumeButton.disabled = true;
  timerPauseResumeButton.textContent = "一時停止";
});

updateTimerDisplay();
timerPauseResumeButton.disabled = true;

// --- データのバックアップ(書き出し/読み込み) ---

toggleBackupButton.addEventListener("click", () => {
  backupPanel.classList.toggle("hidden");
});

exportDataButton.addEventListener("click", () => {
  // レシピが0件(読めなかった・まだ無い)のときは、空のバックアップで前のファイルを上書きしないよう先に聞く(12/15 夜勤報告の採用)
  const isEmpty = recipes.length === 0;
  if (isEmpty && !confirm("いまレシピが0件です（読めなかったか、まだ登録がありません）。\nこのまま空のファイルを書き出しますか？")) return;
  const backupData = {
    recipes,
    weekPlan,
    shoppingList,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  // ファイル名はスマホの日付で作る（toISOStringは世界標準時なので、日本の朝9時までは前日になってしまう）
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const a = document.createElement("a");
  a.href = url;
  a.download = `recipe-app-backup-${dateStr}${isEmpty ? "-empty" : ""}.json`; // 空のときは名前を変えて、いつものファイルを上書きしない
  a.click();
  // iPhoneでは保存の画面を閉じても「書き出した」ことになってしまうので、保存できたか聞いてから記録する
  setTimeout(() => URL.revokeObjectURL(url), 30000); // 保存の準備が遅い端末のため、書き出し用の住所は30秒あとに消す
  setTimeout(() => {
    if (isEmpty) {
      // 空のファイルは「書き出し済み」に数えない(バックアップのすすめは出たままにする)
      backupMessage.textContent = "空のファイルを書き出しました（バックアップの記録には残していません）。";
    } else if (confirm("バックアップのファイルは保存できましたか？\n(できていなければ「キャンセル」)")) {
      backupMessage.textContent = "書き出しました。";
      localStorage.setItem(LAST_EXPORT_KEY, new Date().toISOString());
    } else {
      backupMessage.textContent = "保存できていなければ、もう一度「書き出す」を押してください。";
    }
  }, 1000);
});

importDataInput.addEventListener("change", () => {
  const file = importDataInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try {
      data = JSON.parse(reader.result);
    } catch (e) {
      backupMessage.textContent = "ファイルの読み込みに失敗しました。正しいバックアップファイルか確認してください。";
      importDataInput.value = "";
      return;
    }

    if (!data || !Array.isArray(data.recipes)) {
      backupMessage.textContent = "バックアップファイルの形式が正しくありません。";
      importDataInput.value = "";
      return;
    }
    // 中の1件がこわれていても一覧が真っ白にならないよう、使えない項目は捨てて形をそろえる
    const usedRecipeIds = new Set();
    const cleanRecipes = data.recipes
      .filter((r) => r && typeof r === "object") // 名前がないものも捨てず「(名前なし)」で残す(起動時と同じ)
      .map((r) => tidyRecipe(r, usedRecipeIds)); // id のそろえ・重複の作り直しも tidyRecipe の中
    const usedItemIds = new Set();
    const cleanShopping = Array.isArray(data.shoppingList)
      ? data.shoppingList
        .filter((i) => i && typeof i === "object" && typeof i.text === "string")
        .map((i) => {
          // 削除は id で見分けるので、必ず付けて重複もなくす
          let id = i.id ? String(i.id) : generateId();
          if (usedItemIds.has(id)) id = generateId();
          usedItemIds.add(id);
          return { ...i, id };
        })
      : shoppingList; // ファイルに買い物リストが無いとき(古い形)は、今のリストを残す(黙って空にしない・12/19)
    const cleanWeekPlan = data.weekPlan && typeof data.weekPlan === "object" && !Array.isArray(data.weekPlan)
      ? data.weekPlan
      : weekPlan; // 献立も同じ

    // 件数を見せてから聞く。読み込む側が0件で今あるときは、さらに強く聞く
    if (!confirm(`今のレシピ${recipes.length}件を、読み込むレシピ${cleanRecipes.length}件で上書きします。よろしいですか?この操作は元に戻せません。`)) {
      importDataInput.value = "";
      return;
    }
    if (cleanRecipes.length === 0 && recipes.length > 0 && !confirm(`読み込むレシピは0件です。今の${recipes.length}件が全部消えます。本当に空にしますか?`)) {
      importDataInput.value = "";
      return;
    }

    const old = { recipes, weekPlan, shoppingList }; // 失敗したら元に戻すため
    recipes = cleanRecipes;
    weekPlan = cleanWeekPlan;
    shoppingList = cleanShopping;
    if (!(saveRecipes() && saveWeekPlan() && saveShoppingList())) {
      // 端末の保存容量がいっぱい（写真が多いときなど）→ 前のデータに戻して保存し直す(新旧が混ざらないように)
      recipes = old.recipes;
      weekPlan = old.weekPlan;
      shoppingList = old.shoppingList;
      saveRecipes();
      saveWeekPlan();
      saveShoppingList();
      backupMessage.textContent = "保存する容量がいっぱいで、読み込みきれませんでした。写真の多いレシピを減らすか、ブラウザの空きを作ってからもう一度お試しください。";
      importDataInput.value = "";
      return;
    }
    brokenData = false; // 読み込みに成功したので「壊れた印」は外す(献立の掃除が動くように)
    // 読み込みで一覧が入れ替わるので、編集中だったらフォームも空に戻す(古い中身で上書きしないため)
    if (editingIdInput.value) resetForm();
    renderList();
    renderShoppingList();
    backupMessage.textContent = "読み込みました。";
    importDataInput.value = "";
  };
  reader.readAsText(file);
});

// --- ホーム画面追加バナー(すでにホーム画面から開いている場合は出さない) ---

let deferredInstallPrompt = null;

function isRunningStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function setupInstallBanner() {
  if (isRunningStandalone()) return;

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isIOS) {
    installBannerText.textContent =
      "共有ボタン(□に↑のアイコン)をタップして「ホーム画面に追加」を選ぶと、アプリのように使えます。";
  } else {
    installBannerText.textContent = "ホーム画面に追加すると、アプリのようにワンタップで開けます。";
    installActionButton.classList.remove("hidden");
  }
  installBanner.classList.remove("hidden");
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installActionButton.classList.remove("hidden");
});

installActionButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    alert("ブラウザのメニューから「ホーム画面に追加」または「アプリをインストール」を選んでください。");
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBanner.classList.add("hidden");
});

dismissInstallBannerButton.addEventListener("click", () => {
  installBanner.classList.add("hidden");
});

setupInstallBanner();

// --- アップデートのお知らせ ---
// 新しい更新を知らせたい時は、ここのversionとitemsを書き換えるだけでOK。
// versionを前回のデプロイから変えると、次に開いた人に自動で1回だけお知らせが表示される
const LATEST_UPDATE = {
  version: "2026-09-12",
  title: "📢 アップデートのお知らせ",
  items: [
    "クラシルなど一部のレシピサイトで「読み取る」がうまく動かなかった問題を改善しました",
    "買い物リストが「肉・魚」「野菜」などのカテゴリ別に自動で並ぶようになりました",
  ],
};
const UPDATE_SEEN_KEY = "recipe_app_seen_update";

// お知らせの画面に、題名と文を出す(アップデート・バックアップのおすすめ・データが読めなかったとき で共用)
function showNotice(title, items) {
  updateNoticeTitle.textContent = title;
  updateNoticeBody.innerHTML = "";
  items.forEach((text) => {
    const p = document.createElement("p");
    p.className = "update-notice-item";
    p.textContent = text;
    updateNoticeBody.appendChild(p);
  });
  updateNoticeOverlay.classList.remove("hidden");
}

// 出したら true を返す(同じ日にお知らせを2つ重ねないため)
function maybeShowUpdateNotice() {
  if (isFirstRun) {
    // 初めて使う人には「アップデート」を出さず、既読扱いにしておく
    localStorage.setItem(UPDATE_SEEN_KEY, LATEST_UPDATE.version);
    return false;
  }
  if (localStorage.getItem(UPDATE_SEEN_KEY) === LATEST_UPDATE.version) return false;

  showNotice(LATEST_UPDATE.title, LATEST_UPDATE.items.map((text) => `・${text}`));
  localStorage.setItem(UPDATE_SEEN_KEY, LATEST_UPDATE.version);
  return true;
}

// --- バックアップのおすすめ ---
// レシピはこの端末の中だけにあるので、書き出しから30日たったら(一度もなければ)すすめる。断っても次は7日あける
const LAST_EXPORT_KEY = "recipe_app_last_export";
const BACKUP_NUDGE_KEY = "recipe_app_backup_nudged";
const DAY_MS = 24 * 60 * 60 * 1000;

function maybeNudgeBackup() {
  if (!recipes.length) return;
  const daysSince = (key) => {
    const at = localStorage.getItem(key);
    return at ? (Date.now() - new Date(at).getTime()) / DAY_MS : Infinity;
  };
  if (daysSince(LAST_EXPORT_KEY) < 30 || daysSince(BACKUP_NUDGE_KEY) < 7) return;

  const last = localStorage.getItem(LAST_EXPORT_KEY);
  showNotice("💾 バックアップしませんか?", [
    last ? `最後に書き出してから${Math.floor(daysSince(LAST_EXPORT_KEY))}日たちました。` : "まだ一度もバックアップを書き出していません。",
    "レシピはこの端末の中だけに保存されているので、故障や機種変更で消えてしまいます。",
    "下に開いた「データのバックアップ」の「書き出す」を押すと、ファイルに保存できます。",
  ]);
  backupPanel.classList.remove("hidden");
  localStorage.setItem(BACKUP_NUDGE_KEY, new Date().toISOString());
}

// 保存データが壊れていて読めなかったとき
function showBrokenDataNotice() {
  showNotice("⚠ 保存データが読めませんでした", [
    `読めなかったのは「${brokenNames.join("・")}」です。ここだけ空の状態で開きました（ほかは無事です）。`,
    "書き出したバックアップファイルがあれば、「データのバックアップ」の「読み込む」から戻せます。",
    brokenNotKept ? "(容量がいっぱいで、読めなかったデータは取っておけませんでした)" : "(読めなかったデータは、消さずに別に取ってあります)",
  ]);
  backupPanel.classList.remove("hidden");
}

closeUpdateNoticeButton.addEventListener("click", () => {
  updateNoticeOverlay.classList.add("hidden");
});

// --- PWA化: ホーム画面追加・オフライン閲覧に対応 ---
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

renderList();
renderShoppingList();
if (brokenData) showBrokenDataNotice();
else if (!maybeShowUpdateNotice()) maybeNudgeBackup();
