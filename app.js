/* مقايسة — حاسبة كميات التشطيب. بدون مكتبات خارجية. */
(function () {
  "use strict";

  var STORE_KEY = "muqayasa.v1";

  function arNum(v) {
    return String(v).replace(/[0-9]/g, function (d) {
      return "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"[d];
    });
  }
  function boqCount(n) {
    if (n === 1) return "بند واحد";
    if (n === 2) return "بندان";
    if (n >= 3 && n <= 10) return arNum(n) + " بنود";
    return arNum(n) + " بندًا";
  }
  function roundInput(v) {
    if (typeof v !== "number" || !isFinite(v)) return v;
    return Math.round(v * 10000) / 10000;
  }

  function fmt(n, d) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    d = d === undefined ? 2 : d;
    var s = Math.abs(n).toFixed(d);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var out = (n < 0 ? "\u061C-" : "") + parts.join(".");
    return arNum(out).replace(/,/g, "\u066C").replace(/\./g, "\u066B");
  }

  var PLURALS = {
    "شيكارة": ["شيكارة","شيكارتين","شكائر","شيكارة"],
    "بلاطة": ["بلاطة","بلاطتين","بلاطات","بلاطة"],
    "طوبة": ["طوبة","طوبتين","طوبات","طوبة"],
    "عبوة": ["عبوة","عبتين","عبوات","عبوة"]
  };
  function un(v, unit) {
    var f = PLURALS[unit];
    if (!f) return unit;
    var n = Math.round(Math.abs(v)) % 100;
    if (n === 1) return f[0];
    if (n === 2) return f[1];
    if (n >= 3 && n <= 10) return f[2];
    return f[3];
  }
  function num(v, def) {
    var n = parseFloat(v);
    return isFinite(n) ? n : (def || 0);
  }
  function ceil(n) { return Math.ceil(n - 1e-9); }

  /* ---------------- الحاسبات ---------------- */

  var CALCS = {
    plaster: {
      name: "محارة",
      intro: "كمية الأسمنت والرمل لمحارة الحوائط أو الأسقف.",
      fields: [
        { k: "area", label: "المساحة (م²)", def: 60, step: 0.1 },
        { k: "openings", label: "فتحات تُخصم (م²)", def: 0, step: 0.1, note: "اكتب صافي المساحة المخصومة بنفسك (قاعدة الخصم في صفحة المصادر)" },
        { k: "thick", label: "سُمك المحارة (مم)", def: 15, step: 1, note: "12–15 مم للحوائط، 6–12 مم للأسقف" },
        { k: "ratio", label: "أجزاء الرمل في الخلطة (1 : س)", def: 4, step: 1, note: "الخلطة الشائعة 1:4" },
        { k: "waste", label: "زيادة للسطح غير المستوي (%)", def: 10, step: 1 },
        { k: "bulk", label: "معامل الحجم الجاف", def: 1.33, step: 0.01, note: "1.27–1.33 في مراجع الحصر" }
      ],
      compute: function (v) {
        var area = Math.max(0, num(v.area) - num(v.openings));
        var wet = area * (num(v.thick) / 1000) * (1 + num(v.waste) / 100);
        var dry = wet * num(v.bulk, 1.33);
        var sandParts = Math.max(0, num(v.ratio, 4));
        var cementVol = dry / (1 + sandParts);
        var cementKg = cementVol * 1440;
        var sandM3 = (dry * sandParts) / (1 + sandParts);
        return {
          rows: [
            { label: "شكاير أسمنت (50 كجم)", value: ceil(cementKg / 50), unit: "شيكارة", key: true },
            { label: "أسمنت", value: cementKg, unit: "كجم" },
            { label: "رمل", value: sandM3, unit: "م³" },
            { label: "حجم المونة الجاف", value: dry, unit: "م³" }
          ],
          totals: { cementBags: ceil(cementKg / 50), sandM3: sandM3 },
          summary: fmt(ceil(cementKg / 50), 0) + " " + un(ceil(cementKg / 50), "شيكارة") + " أسمنت + " + fmt(sandM3, 2) + " م³ رمل"
        };
      },
      math: [
        "المساحة الصافية = المساحة − الفتحات (الرقم اللي بتكتبه يُخصم كما هو)",
        "الحجم المبلول = المساحة × السُمك بالمتر × (1 + نسبة الزيادة)",
        "الحجم الجاف = المبلول × <code>1.33</code> (فراغات وبطيخ الرمل)",
        "الأسمنت = الجاف ÷ (1 + أجزاء الرمل) × 1440 كجم/م³",
        "الرمل = الجاف × أجزاء الرمل ÷ (1 + أجزاء الرمل)"
      ],
      sources: [
        { t: "طريقة الحساب ومعامل 1.33 ونسب الخلط (12–20 مم)", u: "https://www.engineeringnepal.com.np/p/plaster-calculator.html" },
        { t: "قاعدة الخصم المرجعية (للعلم، الأداة لا تطبقها تلقائيًا): الفتحات 0.5–3 م² تُخصم من وجه واحد (IS 1200 Part 12)", u: "https://www.engineeringnepal.com.np/p/plaster-calculator.html" }
      ]
    },

    paint: {
      name: "دهان",
      intro: "لترات الدهان والبرايمر على أساس معدل التغطية.",
      fields: [
        { k: "area", label: "المساحة (م²)", def: 120, step: 0.1 },
        { k: "coats", label: "عدد أوجه الدهان", def: 2, step: 1 },
        { k: "coverage", label: "تغطية الوجه (م²/لتر)", def: 11, step: 0.5, note: "نموذجي 10–12 م²/لتر، يختلف حسب الماركة والسطح" },
        { k: "primerCoats", label: "أوجه البرايمر", def: 1, step: 1 },
        { k: "primerCoverage", label: "تغطية البرايمر (م²/لتر)", def: 10, step: 0.5, note: "افتراض بدون مصدر، راجع نشرة المنتج" },
        { k: "waste", label: "هالك (%)", def: 5, step: 1 }
      ],
      compute: function (v) {
        var area = Math.max(0, num(v.area));
        var cov = Math.max(0.1, num(v.coverage, 11));
        var paint = (area * num(v.coats, 2)) / cov * (1 + num(v.waste) / 100);
        var pCov = Math.max(0.1, num(v.primerCoverage, 10));
        var primer = (area * num(v.primerCoats, 0)) / pCov;
        return {
          rows: [
            { label: "دهان (إجمالي)", value: paint, unit: "لتر", key: true },
            { label: "عبوات 9 لتر", value: ceil(paint / 9), unit: "عبوة" },
            { label: "برايمر", value: primer, unit: "لتر" },
            { label: "إجمالي بما فيهم البرايمر", value: paint + primer, unit: "لتر" }
          ],
          totals: { paintLiters: paint + primer },
          summary: fmt(paint, 1) + " لتر دهان + " + fmt(primer, 1) + " لتر برايمر"
        };
      },
      math: [
        "الدهان = المساحة × عدد الأوجه ÷ معدل التغطية × (1 + الهالك)",
        "البرايمر = المساحة × عدد أوجه البرايمر ÷ تغطية البرايمر",
        "عبوات 9 لتر = تقريب لأعلى (الإجمالي ÷ 9)"
      ],
      sources: [
        { t: "تغطية نموذجية 10–12 م²/لتر للوجه، وتختلف حسب الماركة والسطح. مرجع إرشادي فقط: نشرة دهان مائي بريطانية (مش بيانات سوق مصري). راجع نشرة المنتج اللي هتشتريه", u: "https://www.edwardbulmerpaint.co.uk/app/uploads/2021/05/Emulsion-April-2021-2.pdf" }
      ]
    },

    tiles: {
      name: "بلاط",
      intro: "عدد البلاطات واللاصق والترويبة.",
      fields: [
        { k: "area", label: "المساحة (م²)", def: 40, step: 0.1 },
        { k: "l", label: "طول البلاطة (سم)", def: 60, step: 1 },
        { k: "w", label: "عرض البلاطة (سم)", def: 60, step: 1 },
        { k: "waste", label: "هالك القص (%)", def: 10, step: 1, note: "8–10% للتشكيلات العادية، أكثر للترابيع" },
        { k: "adhesive", label: "لاصق (كجم/م²)", def: "", step: 0.1, placeholder: "تلقائي", note: "سيب الخانة فاضية للقيمة التلقائية: بلاط 60 سم فأكثر = 5.5 (منتصف 5–6 بالمصدر)، غير كده 3.2 (منتصف 3.1–3.3 لمشط 6 مم)" },
        { k: "grout", label: "ترويبة (كجم/م²)", def: 0.5, step: 0.1, note: "افتراض بدون مصدر، يختلف حسب عرض الفوجة" }
      ],
      compute: function (v) {
        var area = Math.max(0, num(v.area));
        var tl = Math.max(1, num(v.l, 60)) / 100;
        var tw = Math.max(1, num(v.w, 60)) / 100;
        var perTile = tl * tw;
        var count = ceil((area * (1 + num(v.waste) / 100)) / perTile);
        var autoAd = Math.max(tl, tw) >= 0.6 ? 5.5 : 3.2;
        var adhesive = area * (v.adhesive === "" || v.adhesive === undefined ? autoAd : num(v.adhesive, autoAd));
        var grout = area * num(v.grout, 0.5);
        return {
          rows: [
            { label: "عدد البلاطات", value: count, unit: "بلاطة", key: true },
            { label: "مساحة البلاط الصافي", value: area, unit: "م²" },
            { label: "لاصق", value: adhesive, unit: "كجم" },
            { label: "شكاير لاصق (20 كجم)", value: ceil(adhesive / 20), unit: "شيكارة" },
            { label: "ترويبة", value: grout, unit: "كجم" }
          ],
          totals: { tiles: count, adhesiveKg: adhesive, groutKg: grout },
          effective: { adhesive: adhesive / (area || 1) },
          summary: fmt(count, 0) + " بلاطة " + fmt(num(v.l, 60), 0) + "×" + fmt(num(v.w, 60), 0) + " سم"
        };
      },
      math: [
        "مساحة البلاطة = الطول × العرض (بالمتر)",
        "العدد = تقريب لأعلى (المساحة × (1 + الهالك) ÷ مساحة البلاطة)",
        "اللاصق = المساحة × المعدل (تلقائي: 3.2 كجم/م²، أو 5.5 للبلاط 60 سم فأكثر، وهي منتصف مدى المصدر؛ أو رقمك)",
        "الترويبة = المساحة × معدل الترويبة"
      ],
      sources: [
        { t: "معدلات استهلاك اللاصق: 3.1–3.3 كجم/م² (مشط 6 مم)، 5–6 كجم/م² للمقاسات الكبيرة", u: "https://cdn-global.laticrete.com/-/media/project/laticrete-international/europe/product-documents/product-data-sheets/ds-408-en-latalastik.pdf" }
      ]
    },

    bricks: {
      name: "مباني طوب",
      intro: "عدد الطوب ومونة المباني للحيط.",
      fields: [
        { k: "area", label: "مساحة الحيط (م²)", def: 30, step: 0.1 },
        { k: "thick", label: "سُمك الحيط (سم)", def: 12, step: 1, note: "12 سم = طوبة واحدة، 25 سم = طوبتين" },
        { k: "bl", label: "طول الطوبة (سم)", def: 25, step: 0.5 },
        { k: "bh", label: "ارتفاع الطوبة (سم)", def: 6, step: 0.5 },
        { k: "bw", label: "عرض الطوبة (سم)", def: 12, step: 0.5 },
        { k: "joint", label: "سُمك اللحام (سم)", def: 1, step: 0.5 },
        { k: "ratio", label: "أجزاء الرمل في المونة (1 : س)", def: 4, step: 1, note: "افتراض شائع بدون مصدر محدد" },
        { k: "waste", label: "هالك (%)", def: 5, step: 1 }
      ],
      compute: function (v) {
        var area = Math.max(0, num(v.area));
        var bl = num(v.bl, 25) / 100, bh = num(v.bh, 6) / 100, bw = num(v.bw, 12) / 100;
        var joint = num(v.joint, 1) / 100;
        var perLeaf = 1 / ((bl + joint) * (bh + joint));
        var leaves = Math.max(1, Math.round(num(v.thick, 12) / Math.max(1, num(v.bw, 12))));
        var count = ceil(area * perLeaf * leaves * (1 + num(v.waste) / 100));
        var wallVol = area * (num(v.thick, 12) / 100);
        var brickVol = (count / (1 + num(v.waste) / 100)) * bl * bh * bw; /* الهالك لا يدخل في حجم الحيط */
        var mortarWet = Math.max(0, wallVol - brickVol);
        var dry = mortarWet * 1.33;
        var sandParts = Math.max(0, num(v.ratio, 4));
        var cementKg = (dry / (1 + sandParts)) * 1440;
        var sandM3 = (dry * sandParts) / (1 + sandParts);
        return {
          rows: [
            { label: "عدد الطوب", value: count, unit: "طوبة", key: true },
            { label: "شكاير أسمنت (50 كجم)", value: ceil(cementKg / 50), unit: "شيكارة" },
            { label: "رمل", value: sandM3, unit: "م³" },
            { label: "حجم المونة المبلول", value: mortarWet, unit: "م³" }
          ],
          totals: { bricks: count, cementBags: ceil(cementKg / 50), sandM3: sandM3 },
          summary: fmt(count, 0) + " " + un(count, "طوبة") + " + " + fmt(ceil(cementKg / 50), 0) + " " + un(ceil(cementKg / 50), "شيكارة") + " أسمنت"
        };
      },
      math: [
        "عدد الطوب في المتر المسطح للدور الواحد = 1 ÷ ((الطول + اللحام) × (الارتفاع + اللحام))",
        "عدد الأدوار = سُمك الحيط ÷ عرض الطوبة",
        "حجم المونة = حجم الحيط − حجم الطوب، ثم × <code>1.33</code> للحجم الجاف",
        "الأسمنت والرمل من نسبة الخلطة كما في المحارة"
      ],
      sources: [
        { t: "منطق الحساب: أبعاد الطوبة + لحام 1 سم (طريقة الحصر القياسية للمباني)", u: "https://www.elbashmadni.com/2026/10/bricks-per-square-meter.html" },
        { t: "معامل الحجم الجاف للمونة 1.33 (من مرجع المحارة). نسبة 1:4 افتراض", u: "https://www.engineeringnepal.com.np/p/plaster-calculator.html" }
      ]
    }
  };

  var ORDER = ["plaster", "paint", "tiles", "bricks"];
  var A = [0, 100000];
  var LIMITS = {
    plaster: { area: A, openings: A, thick: [1, 100], ratio: [1, 10], waste: [0, 100], bulk: [1, 2] },
    paint: { area: A, coats: [1, 5], coverage: [3, 30], primerCoats: [0, 3], primerCoverage: [3, 30], waste: [0, 50] },
    tiles: { area: A, l: [5, 300], w: [5, 300], waste: [0, 50], adhesive: [0, 15], grout: [0, 5] },
    bricks: { area: A, thick: [5, 100], bl: [5, 60], bh: [3, 30], bw: [5, 40], joint: [0, 3], ratio: [1, 10], waste: [0, 50] }
  };
  function clampVals(k, vals) {
    var out = {}, warns = [], byField = {};
    CALCS[k].fields.forEach(function (f) {
      var raw = vals[f.k];
      if (f.k === "adhesive" && (raw === "" || raw === undefined)) { out[f.k] = ""; return; }
      var lim = LIMITS[k][f.k] || A;
      var n = parseFloat(raw);
      var c = isFinite(n) ? Math.min(lim[1], Math.max(lim[0], n)) : lim[0];
      if (!isFinite(n)) { byField[f.k] = "أدخل قيمة. الحساب الآن بـ " + c; warns.push(byField[f.k]); }
      else if (c !== n) { byField[f.k] = "خارج المدى المسموح (" + lim[0] + " إلى " + lim[1] + "). الحساب بـ " + c; warns.push(byField[f.k]); }
      out[f.k] = c;
    });
    return { vals: out, warns: warns, byField: byField };
  }
  function effInputs(k, v, res) {
    var o = JSON.parse(JSON.stringify(v));
    if (k === "tiles" && o.adhesive === "" && res.effective) o.adhesive = Math.round(res.effective.adhesive * 100) / 100;
    return o;
  }
  function localDate() {
    var d = new Date();
    return arNum(d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2));
  }
  function rowsOf(o) {
    return o.rows.map(function (r) {
      return '<div class="res' + (r.key ? " key" : "") + '"><span>' + r.label + "</span><b>" + fq(r.value, r.unit) + (r.unit ? " " + un(r.value, r.unit) : "") + "</b></div>";
    }).join("");
  }
  function showFieldWarns(k, calc, cl, scroll) {
    calc.fields.forEach(function (f) {
      var w = document.getElementById("fw-" + k + "-" + f.k);
      var inp = document.getElementById("f-" + k + "-" + f.k);
      if (!w) return;
      w.textContent = cl.byField[f.k] ? "⚠ " + cl.byField[f.k] : "";
      if (inp) inp.classList.toggle("bad", !!cl.byField[f.k]);
    });
  }
  function warnHTML(w) { return w.length ? w.map(function (x) { return "<div>⚠ " + x + "</div>"; }).join("") : ""; }
  var INT_UNITS = { "شيكارة": 1, "بلاطة": 1, "طوبة": 1, "عبوة": 1 };
  function fq(v, unit) { return fmt(v, INT_UNITS[unit] ? 0 : 2); }

  /* ---------------- الحالة ---------------- */

  var state = load();
  var activeTab = "plaster";

  function blankState() { return { name: "", items: [], inputs: {}, tab: "plaster" }; }
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return blankState();
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object") return blankState();
      s.items = Array.isArray(s.items) ? s.items : [];
      s.inputs = s.inputs && typeof s.inputs === "object" ? s.inputs : {};
      if (ORDER.indexOf(s.tab) === -1) s.tab = "plaster";
      return s;
    } catch (e) { return blankState(); }
  }
  var saveTimer = null;
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { /* التخزين ممتلئ أو محجوب */ }
    var el = document.getElementById("saveState");
    if (el) { el.textContent = "تم الحفظ"; clearTimeout(saveTimer); saveTimer = setTimeout(function () { el.textContent = ""; }, 1600); }
  }

  /* ---------------- واجهة ---------------- */

  var main = document.getElementById("main");
  var tabsEl = document.getElementById("tabs");
  var nameEl = document.getElementById("projectName");
  var toastEl = document.getElementById("toast");

  function toast(msg) {
    var sl = document.getElementById("statusLine");
    sl.textContent = msg;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { sl.textContent = ""; }, 2600);
  }

  function renderTabs() {
    var tabs = ORDER.map(function (k) { return { id: k, label: CALCS[k].name }; });
    tabs.push({ id: "boq", label: "المقايسة" });
    tabs.push({ id: "sources", label: "المصادر" });
    tabsEl.innerHTML = tabs.map(function (t) {
      return '<button class="tab" role="tab" data-tab="' + t.id + '" aria-selected="' + (activeTab === t.id) + '">' + t.label + "</button>";
    }).join("");
    tabsEl.querySelectorAll(".tab").forEach(function (b) {
      b.addEventListener("click", function () { go(b.getAttribute("data-tab")); });
    });
  }

  function go(tab) {
    activeTab = tab;
    state.tab = tab;
    persist();
    renderTabs();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function render() {
    if (activeTab === "boq") return renderBOQ();
    if (activeTab === "sources") return renderSources();
    renderCalc(activeTab);
  }

  function getInputs(k) {
    var def = {};
    CALCS[k].fields.forEach(function (f) { def[f.k] = f.def; });
    var saved = state.inputs[k] || {};
    Object.keys(def).forEach(function (key) { if (saved[key] !== undefined && saved[key] !== "") def[key] = saved[key]; });
    return def;
  }

  function renderCalc(k) {
    var calc = CALCS[k];
    var vals = getInputs(k);
    var cl = clampVals(k, vals);
    var out = calc.compute(cl.vals);

    var fieldsHTML = calc.fields.map(function (f) {
      return '<div class="field"><label for="f-' + k + "-" + f.k + '">' + f.label + "</label>" +
        '<input id="f-' + k + "-" + f.k + '" data-field="' + f.k + '" type="number" inputmode="decimal" step="' + (f.step || 1) + '" min="' + (LIMITS[k][f.k] || A)[0] + '" max="' + (LIMITS[k][f.k] || A)[1] + '"' + (f.placeholder ? ' placeholder="' + f.placeholder + '"' : "") + ' value="' + roundInput(vals[f.k]) + '" />' +
        (f.note ? "<small>" + f.note + "</small>" : "") + '<div class="fwarn" id="fw-' + k + "-" + f.k + '" role="alert">' + (cl.byField[f.k] ? "⚠ " + cl.byField[f.k] : "") + "</div></div>";
    }).join("");

    var rowsHTML = out.rows.map(function (r) {
      return '<div class="res' + (r.key ? " key" : "") + '"><span>' + r.label + "</span><b>" + fq(r.value, r.unit) + (r.unit ? " " + un(r.value, r.unit) : "") + "</b></div>";
    }).join("");

    main.innerHTML =
      '<div class="grid">' +
        '<section class="card">' +
          "<h2>" + calc.name + "</h2>" +
          '<p class="hint">' + calc.intro + "</p>" +
          '<div class="fields">' + fieldsHTML + "</div>" +
          '<div class="btn-row"><button class="btn btn-primary" id="addItem">أضف للمقايسة</button>' +
          '<button class="btn btn-ghost" id="resetFields">القيم الافتراضية</button></div>' +
        "</section>" +
        '<section class="card">' +
          "<h2>النتيجة</h2>" +
          '<p class="hint">تتحدث مع كل تعديل</p>' +
          '<div class="results">' + rowsHTML + "</div>" +
          '<details class="math"><summary>المعادلة والمصادر</summary>' +
            "<ol>" + calc.math.map(function (m) { return "<li>" + m + "</li>"; }).join("") + "</ol>" +
            '<ul class="src-list">' + calc.sources.map(function (s) {
              return '<li>' + s.t + '<br/><a href="' + s.u + '" target="_blank" rel="noopener">' + s.u + "</a></li>";
            }).join("") + "</ul>" +
          "</details>" +
        "</section>" +
      "</div>";

    main.querySelectorAll("input[data-field]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        inp.dataset.was = inp.value;
        vals[inp.getAttribute("data-field")] = inp.value;
        state.inputs[k] = vals;
        persist();
        var cl2 = clampVals(k, vals);
        showFieldWarns(k, calc, cl2, false);
        var fresh = calc.compute(cl2.vals);
        var box = main.querySelector(".results");
        box.innerHTML = fresh.rows.map(function (r) {
          return '<div class="res' + (r.key ? " key" : "") + '"><span>' + r.label + "</span><b>" + fq(r.value, r.unit) + (r.unit ? " " + un(r.value, r.unit) : "") + "</b></div>";
        }).join("");
        main.dataset.summary = fresh.summary;
      });
    });

    main.querySelectorAll("input[data-field]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var key = inp.getAttribute("data-field");
        var c3 = clampVals(k, vals);
        if (c3.byField[key] !== undefined) {
          inp.value = c3.vals[key];
          vals[key] = c3.vals[key];
          state.inputs[k] = vals;
          persist();
          var w = document.getElementById("fw-" + k + "-" + key);
          w.textContent = (String(inp.dataset.was || "").trim() === "" ? "⚠ أدخل قيمة. رجعنا القيمة " + arNum(c3.vals[key]) + "." : "⚠ تم تعديل القيمة إلى " + arNum(c3.vals[key]) + " لأنها خارج المدى المسموح.");
          inp.classList.add("bad");
          w.scrollIntoView({ block: "center", behavior: "smooth" });
          var fresh2 = calc.compute(clampVals(k, vals).vals);
          main.querySelector(".results").innerHTML = rowsOf(fresh2);
        }
      });
    });

    document.getElementById("resetFields").addEventListener("click", function () {
      delete state.inputs[k];
      persist();
      renderCalc(k);
      toast("رجعت القيم الافتراضية");
    });

    document.getElementById("addItem").addEventListener("click", function () {
      var res = calc.compute(clampVals(k, vals).vals);
      var tv = Object.keys(res.totals || {}).map(function (t) { return Number(res.totals[t]) || 0; });
      if (!tv.length || tv.every(function (x) { return x <= 0; })) {
        toast("الكميات صفر. اكتب مساحة أكبر من صفر قبل الإضافة.");
        var ai = main.querySelector('input[data-field="area"]');
        if (ai) { ai.classList.add("bad"); ai.focus(); }
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      state.items.push({
        id: "it" + Date.now() + Math.floor(Math.random() * 1000),
        type: k,
        typeName: calc.name,
        inputs: effInputs(k, clampVals(k, vals).vals, res),
        summary: res.summary,
        rows: res.rows,
        totals: res.totals || {},
        at: new Date().toISOString()
      });
      persist();
      toast("اتضاف للمقايسة");
      go("boq");
    });
  }

  var MATERIALS = [
    { key: "cementBags", label: "أسمنت", unit: "شيكارة" },
    { key: "sandM3", label: "رمل", unit: "م³" },
    { key: "paintLiters", label: "دهان + برايمر", unit: "لتر" },
    { key: "tiles", label: "بلاط", unit: "بلاطة" },
    { key: "adhesiveKg", label: "لاصق بلاط", unit: "كجم" },
    { key: "groutKg", label: "ترويبة", unit: "كجم" },
    { key: "bricks", label: "طوب", unit: "طوبة" }
  ];

  function renderBOQ() {
    var items = state.items;
    if (!items.length) {
      main.innerHTML = '<section class="card"><h2>المقايسة</h2>' +
        '<p class="empty">لسه مفيش بنود. اختار حاسبة من فوق، دخل المقاسات، واضغط «أضف للمقايسة».</p></section>';
      return;
    }
    var totals = {};
    items.forEach(function (it) {
      Object.keys(it.totals || {}).forEach(function (key) { totals[key] = (totals[key] || 0) + it.totals[key]; });
    });

    var matHTML = MATERIALS.filter(function (m) { return totals[m.key] !== undefined; }).map(function (m) {
      var v = totals[m.key];
      return '<div class="res"><span>' + m.label + "</span><b>" + fq(v, m.unit) + " " + un(v, m.unit) + "</b></div>";
    }).join("");

    var rowsHTML = items.map(function (it, i) {
      return "<tr><td>" + arNum(i + 1) + "</td><td><b>" + it.typeName + "</b><br/><small>" + it.summary + "</small></td>" +
        "<td>" + describe(it) + "</td>" +
        '<td><button class="item-del" data-del="' + it.id + '">حذف</button></td></tr>';
    }).join("");

    main.innerHTML =
      '<div class="grid">' +
        '<section class="card"><h2>بنود المقايسة</h2>' +
          '<p class="hint">' + boqCount(items.length) + "</p>" +
          "<table><thead><tr><th>#</th><th>البند</th><th>المدخلات</th><th></th></tr></thead><tbody>" + rowsHTML + "</tbody></table>" +
          '<div class="btn-row"><button class="btn btn-primary" id="exportCsv">تصدير CSV</button>' +
          '<button class="btn btn-ghost" id="printBoq">طباعة / PDF</button>' +
          '<button class="btn btn-ghost" id="clearBoq">مسح الكل</button></div>' +
        "</section>" +
        '<section class="card totals-card"><h2>إجمالي الخامات</h2><p class="hint">مجموع كل البنود</p><div class="results">' + matHTML + "</div>" +
          '<p class="hint" style="margin-top:12px">الأسعار مش مضمنة — الأداة بتحسب الكميات بس، والسعر انت اللي بتحدده من السوق.</p>' +
        "</section>" +
      "</div>";

    main.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-del");
        state.items = state.items.filter(function (x) { return x.id !== id; });
        persist();
        renderBOQ();
      });
    });
    document.getElementById("exportCsv").addEventListener("click", exportCsv);
    document.getElementById("printBoq").addEventListener("click", function () {
      var ph = document.getElementById("printHead");
      ph.innerHTML = "<h1>مقايسة — " + esc(state.name || "بدون اسم") + "</h1><p>التاريخ: " + localDate() + " · الكميات تقديرية، راجع مهندس قبل الشراء</p>";
      window.print();
    });
    document.getElementById("clearBoq").addEventListener("click", function () {
      if (!state.items.length) return;
      if (!confirm("مسح كل بنود المقايسة؟")) return;
      state.items = [];
      persist();
      renderBOQ();
    });
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function describe(it) {
    return Object.keys(it.inputs).map(function (k) {
      var f = CALCS[it.type].fields.filter(function (x) { return x.k === k; })[0];
      return (f ? f.label.replace(/\s*\(.*\)$/, "") : k) + ": " + arNum(it.inputs[k]);
    }).join(" · ");
  }

  function exportCsv() {
    var lines = [];
    lines.push(["مقايسة", state.name || "بدون اسم", localDate()].map(csvCell).join(","));
    lines.push("");
    lines.push(["#", "البند", "المدخلات", "الخامة", "الكمية", "الوحدة"].map(csvCell).join(","));
    var totals = {};
    state.items.forEach(function (it, i) {
      it.rows.forEach(function (r, j) {
        lines.push([j === 0 ? i + 1 : "", j === 0 ? it.typeName : "", j === 0 ? describe(it) : "", r.label, r.value.toFixed(INT_UNITS[r.unit] ? 0 : 2), r.unit].map(csvCell).join(","));
      });
      Object.keys(it.totals || {}).forEach(function (k) { totals[k] = (totals[k] || 0) + it.totals[k]; });
    });
    lines.push("");
    lines.push(["", "إجمالي الخامات"].map(csvCell).join(","));
    MATERIALS.forEach(function (m) {
      if (totals[m.key] !== undefined) lines.push(["", m.label, "", totals[m.key].toFixed(INT_UNITS[m.unit] ? 0 : 2), m.unit].map(csvCell).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "muqayasa-boq.csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast("تم تصدير CSV");
  }
  function csvCell(c) {
    var s = String(c === undefined || c === null ? "" : c);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function renderSources() {
    var blocks = ORDER.map(function (k) {
      var c = CALCS[k];
      return '<section class="card" style="margin-bottom:16px"><h2>' + c.name + "</h2>" +
        "<ol>" + c.math.map(function (m) { return "<li>" + m + "</li>"; }).join("") + "</ol>" +
        '<ul class="src-list">' + c.sources.map(function (s) {
          return "<li>" + s.t + '<br/><a href="' + s.u + '" target="_blank" rel="noopener">' + s.u + "</a></li>";
        }).join("") + "</ul></section>";
    }).join("");

    main.innerHTML =
      '<section class="card" style="margin-bottom:16px"><h2>المصادر والقواعد</h2>' +
      '<p class="hint">كل معادلة في الأداة مكتوبة بالكامل، وكل ثابت قابل للتعديل. القيم المرتبطة بمصدر مذكورة تحت، وغير كده مكتوبة «افتراض».</p>' +
      "<ul class=\"src-list\">" +
      "<li><b>معامل الحجم الجاف 1.33 ونسب خلط المونة</b> — مراجع الحصر تستخدم 1.27–1.33 للمونة (بدون ركام خشن).</li>" +
      "<li><b>خصم الفتحات</b> — الفتحات من 0.5 إلى 3 م² تُخصم من وجه واحد (IS 1200 Part 12). الفتحات أقل من 0.5 م² لا تُخصم. الأداة لا تطبّق هذه القاعدة تلقائيًا: أنت تكتب صافي المساحة المخصومة بنفسك.</li>" +
      "<li><b>تغطية الدهان</b> — نموذجي 10–12 م²/لتر للوجه، يختلف حسب الماركة والسطح (مرجع إرشادي بريطاني، مش بيانات سوق مصري).</li>" +
      "<li><b>لاصق البلاط</b> — 3.1–3.3 كجم/م² لمشط 6 مم، 5–6 كجم/م² للمقاسات الكبيرة (Laticrete DS-408). الافتراضي التلقائي منتصف المدى المناسب لمقاس البلاط.</li>" +
      "<li><b>الأرقام</b> — الأداة تعرض الأرقام بالعربي-هندي (٠-٩) على الشاشة، والملفات المصدّرة (CSV) بالأرقام اللاتينية لتتوافق مع Excel والطباعة.</li><li><b>افتراضات بدون مصدر</b> — ترويبة 0.5 كجم/م²، برايمر 10 م²/لتر، عبوة دهان 9 لتر، شيكارة لاصق 20 كجم، شيكارة أسمنت 50 كجم، ومونة المباني 1:4. كلها قابلة للتعديل (أو مكتوبة في الشاشة) وراجعها مع المورد.</li><li><b>الأسعار</b> — مش موجودة. الأداة بتحسب كميات، والسعر بيتحدد من السوق وقت الشراء.</li>" +
      "</ul></section>" + blocks;
  }

  /* ---------------- التشغيل ---------------- */

  document.querySelectorAll("[data-go]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); go(a.getAttribute("data-go")); });
  });

  nameEl.value = state.name || "";
  nameEl.addEventListener("input", function () { state.name = nameEl.value; persist(); });

  activeTab = state.tab || "plaster";
  renderTabs();
  render();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* الأوفلاين اختياري */ });
    });
  }
})();
