"use strict";

const dayMs = 86400000;
const fullTermDays = 280;
const daysFromConception = fullTermDays - 14;
const byId = id => document.getElementById(id);
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];

function dateField(id) {
  const input = byId(id);
  const wrapper = byId(id + "-field");
  const preview = byId(id + "-preview");
  const button = wrapper.querySelector("button");
  const today = wrapper.querySelector(".today");
  const calendar = wrapper.querySelector(".calendar");

  function isoValue() {
    const match = input.value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return match ? [match[3], match[2].padStart(2, "0"), match[1].padStart(2, "0")].join("-") : "";
  }

  function updatePreview() {
    let display = "";
    const iso = isoValue();
    if (iso) {
      try {
        const day = dayNumber(iso);
        display = iso.slice(8, 10) + " " + formatDay(day).split(" ").slice(1).join(" ");
      } catch {
        // A partial or invalid entry has no date preview.
      }
    }
    preview.textContent = display;
    preview.hidden = !display;
  }

  function set(iso = "") {
    input.value = iso.split("-").reverse().join("/");
    calendar.value = iso;
    updatePreview();
  }

  function normalizeDate() {
    const iso = isoValue();
    if (iso) set(iso);
  }

  input.addEventListener("input", updatePreview);
  input.addEventListener("blur", normalizeDate);
  button.addEventListener("click", () => {
    normalizeDate();
    calendar.value = isoValue();
    calendar.showPicker();
  });
  today.addEventListener("click", () => {
    set(localToday());
    input.dispatchEvent(new Event("input", {bubbles: true}));
  });

  function applyCalendarDate() {
    const display = calendar.value.split("-").reverse().join("/");
    if (input.value === display) return;
    input.value = display;
    input.dispatchEvent(new Event("input", {bubbles: true}));
  }

  calendar.addEventListener("input", applyCalendarDate);
  calendar.addEventListener("change", applyCalendarDate);

  return {
    isComplete(optional = false) {
      if (optional && !input.value.trim()) return true;
      try {
        dayNumber(isoValue());
        return true;
      } catch {
        return false;
      }
    },
    value(optional = false) {
      if (optional && !input.value.trim()) return null;
      const iso = isoValue();
      try {
        return dayNumber(iso);
      } catch {
        const label = byId(id + "-label")?.textContent || "Estimated date of conception";
        throw new Error(label + " must be a valid date in DD/MM/YYYY format.");
      }
    },
    set
  };
}

function dayNumber(isoDate) {
  const time = Date.parse(isoDate + "T00:00:00Z");
  if (isoDate < "1900-01-01" || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== isoDate) {
    throw new Error("Enter a valid calendar date.");
  }
  return time / dayMs;
}

function formatDay(day) {
  const date = new Date(day * dayMs);
  return date.getUTCDate() + " " + months[date.getUTCMonth()] + " " + date.getUTCFullYear();
}

function localToday() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

function gestationalAge(days) {
  return Math.floor(days / 7) + "+" + (days % 7);
}

function dueDate(method, anchor, weeks, days, cycleLength) {
  switch (method) {
    case "lmp": return anchor + fullTermDays + (cycleLength - 28);
    case "scan": return anchor + fullTermDays - (weeks * 7 + days);
    case "conception": return anchor + daysFromConception;
    case "edd": return anchor;
    default: throw new Error("Select a dating method.");
  }
}

const copyModes = {"copy-all": "all", "copy-text": "text", "copy-short": "short", "download-word": "word"};
let copyHighlightTimer;

function clearCopyHighlight() {
  clearTimeout(copyHighlightTimer);
  for (const id of Object.keys(copyModes)) byId(id).classList.remove("copied");
}



function copyResult(mode, button) {
  clearCopyHighlight();
  const rich = document.createElement("div");
  rich.style.cssText = "font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#16303a";
  const plain = [];
  const rows = [];
  let richTarget = rich;
  let panel = "";

  function styledText(content, size, color, bold = false) {
    const text = document.createElement(bold ? "strong" : "span");
    text.setAttribute("style", "font-family:Calibri,Arial,sans-serif;font-size:" + size +
      "pt;color:" + color + (bold ? ";font-weight:bold" : ""));
    text.textContent = content;
    return text;
  }

  function copyParagraph(after) {
    const p = document.createElement("p");
    p.setAttribute("style", "margin-top:0pt;margin-right:0pt;margin-bottom:" + after +
      "pt;margin-left:0pt;mso-margin-top-alt:0pt;mso-margin-bottom-alt:" + after +
      "pt;line-height:normal");
    return p;
  }

  function paragraph(id, size, color, after, bold = false) {
    const content = byId(id).textContent;
    const p = copyParagraph(after);
    p.append(styledText(content, size, color, bold));
    richTarget.append(p);
    plain.push(content);
    rows.push({text:content, size, color, after, bold, panel});
  }

  const labelColor = "#425861";
  const bodyColor = "#16303a";
  paragraph("edd-label", 10, labelColor, 2);
  paragraph("edd", 19, "#075e59", 10, true);
  if (!byId("comparison").hidden) paragraph("comparison", 10, bodyColor, 10);
  paragraph("ga-label", 10, labelColor, 2);
  paragraph("ga", 15, bodyColor, 10, true);
  paragraph("basis", 10, labelColor, 10);

  if (mode !== "short") {
    paragraph("milestone-label", 11, bodyColor, 4, true);
    const list = document.createElement("ul");
    list.setAttribute("style", "margin:0pt 0pt 0pt 18pt;list-style-type:disc");
    for (const milestone of byId("milestones").children) {
      const item = document.createElement("li");
      item.setAttribute("style", "margin-top:0pt;margin-bottom:0pt");
      const p = copyParagraph(2);
      p.append(styledText(milestone.textContent, 11, bodyColor));
      item.append(p);
      list.append(item);
      plain.push("• " + milestone.textContent);
      rows.push({text:milestone.textContent, size:11, color:bodyColor, after:2, bullet:true});
    }
    rich.append(list);
  }

  if (mode === "word") {
    saveWordReport(rows, "pregnancy-calculator-results.rtf");
    byId("copy-status").textContent = "Word file downloaded.";
    return;
  }

  const text = plain.join("\r\n");
  let copied = false;
  function handleCopy(event) {
    if (!event.clipboardData) return;
    event.clipboardData.setData("text/plain", text);
    if (mode !== "text") event.clipboardData.setData("text/html", rich.outerHTML);
    event.preventDefault();
    copied = true;
  }

  document.addEventListener("copy", handleCopy);
  try {
    document.execCommand("copy");
  } catch {
    // Clipboard access may be blocked by the browser.
  } finally {
    document.removeEventListener("copy", handleCopy);
  }
  if (copied) {
    button.classList.add("copied");
    copyHighlightTimer = setTimeout(clearCopyHighlight, 1200);
  }
  byId("copy-status").textContent = copied
    ? "Copied."
    : "Copy was blocked. Click in the results and use Ctrl+A, then Ctrl+C.";
}

for (const [id, mode] of Object.entries(copyModes)) {
  const button = byId(id);
  button.addEventListener("click", () => copyResult(mode, button));
}

const methods = {
  lmp: ["First day of the last menstrual period", "Use the usual length of a regular cycle. For uncertain LMP or irregular cycles, use established dating when available.", "Cycle-adjusted LMP"],
  scan: ["Date of the known gestational age", "Use a documented gestational age, such as the age reported on a dating ultrasound.", "Known gestational age"],
  conception: ["Estimated date of conception", "The estimated due date is 266 days after conception.", "Estimated conception date"],
  edd: ["Established estimated due date", "Use the due date documented in the clinical record.", "Established EDD"]
};

function clearResults() {
  clearCopyHighlight();
  for (const id of Object.keys(copyModes)) byId(id).disabled = true;
  byId("copy-status").textContent = "";
  byId("comparison").hidden = true;
  byId("results").hidden = true;
  byId("copy-hint").hidden = true;
  byId("empty").hidden = false;
  byId("error").hidden = true;
  for (const id of ["edd", "ga-label", "ga", "basis", "milestones", "error"]) {
    byId(id).textContent = "";
  }
}

function updateMethod() {
  const method = byId("method").value;
  const [label, hint] = methods[method];
  byId("anchor-label").textContent = label;
  byId("method-hint").textContent = hint;
  for (const group of ["scan", "cycle"]) {
    const active = method === (group === "cycle" ? "lmp" : group);
    byId(group).disabled = !active;
    byId(group).hidden = !active;
  }
}

const form = byId("form");
const anchorDate = dateField("anchor");
const referenceDate = dateField("reference");
const reportedLmpDate = dateField("reported-lmp");
referenceDate.set(localToday());

byId("results").addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
    event.preventDefault();
    const range = document.createRange();
    range.selectNodeContents(byId("results"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
});
updateMethod();
byId("method").addEventListener("change", () => {
  anchorDate.set();
  for (const id of ["weeks", "days"]) byId(id).value = "";
  updateMethod();
  clearResults();
});
form.addEventListener("reset", () => {
  clearResults();
  queueMicrotask(() => {
    anchorDate.set();
    referenceDate.set(localToday());
    reportedLmpDate.set();
    updateMethod();
  });
});

function calculateIfComplete() {
  // Wait for complete, valid inputs without interrupting date entry.
  if (!form.checkValidity() || !anchorDate.isComplete() ||
      !referenceDate.isComplete() || !reportedLmpDate.isComplete(true)) {
    clearResults();
    return;
  }
  calculate();
}

function handleInputChange(event) {
  // Method changes have their own reset handler. Calendar changes are
  // forwarded by dateField as input events on the corresponding text input.
  if (event.target.id === "method" || event.target.matches(".calendar")) return;
  calculateIfComplete();
}

form.addEventListener("input", handleInputChange);
form.addEventListener("change", handleInputChange);

form.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing &&
      event.target.matches('input[type="text"], input[type="number"]')) {
    event.preventDefault();
    calculateIfComplete();
  }
});

form.addEventListener("submit", event => {
  event.preventDefault();
  calculate();
});

function calculate() {
  clearResults();
  try {
    const method = byId("method").value;
    const anchor = anchorDate.value();
    const reference = referenceDate.value();
    const reportedLmp = reportedLmpDate.value(true);
    const weeks = byId("weeks").valueAsNumber;
    const days = Number(byId("days").value);
    const cycleLength = byId("cycle-days").valueAsNumber;
    const edd = dueDate(method, anchor, weeks, days, cycleLength);
    const age = reference - (edd - fullTermDays);
    if (age < 0) throw new Error("The selected date falls before 0+0 weeks. Check the dates.");
    if (age > 321) throw new Error("The selected date gives a gestational age of 46 weeks or more. Check the dates.");

    byId("edd").textContent = formatDay(edd);
    if (reportedLmp !== null) {
      const reportedCycleLength = method === "lmp" ? cycleLength : 28;
      const comparisonEdd = dueDate("lmp", reportedLmp, 0, 0, reportedCycleLength);
      const difference = comparisonEdd - edd;
      const signed = difference > 0 ? "+" + difference : String(difference);
      const unit = Math.abs(difference) === 1 ? "day" : "days";
      byId("comparison").textContent = "(EDC by patient-reported LMP: " + formatDay(comparisonEdd) +
        ", a difference of " + signed + " " + unit + ")";
      byId("comparison").hidden = false;
    }
    byId("ga-label").textContent = "Gestational age on " + formatDay(reference);
    byId("ga").textContent = gestationalAge(age) + " weeks";
    byId("basis").textContent = "Dating basis · " + methods[method][2] + " · " + formatDay(anchor) +
      (method === "scan" ? " at " + gestationalAge(weeks * 7 + days) + " weeks" : "") +
      (method === "lmp" ? " · " + cycleLength + "-day cycle" : "");
    const start = edd - fullTermDays;
    const milestones = [
      [method === "lmp" ? "First day of last menstrual period" : "Calculated LMP equivalent",
        method === "lmp" ? anchor : start],
      ["Estimated date of conception", edd - daysFromConception],
      ["End of first trimester (13+6)", start + 13 * 7 + 6],
      ["14+0 weeks", start + 14 * 7],
      ["20+0 weeks", start + 20 * 7],
      ["End of second trimester (27+6)", start + 27 * 7 + 6],
      ["28+0 weeks", start + 28 * 7],
      ["37+0 weeks", start + 37 * 7],
      ["39+0 weeks", start + 39 * 7],
      ["Projected end of third trimester (EDD, 40+0)", edd],
      ["41+0 weeks", start + 41 * 7],
      ["42+0 weeks", start + 42 * 7]
    ];
    for (const [label, date] of milestones) {
      const item = document.createElement("li");
      item.textContent = label + " – " + formatDay(date);
      byId("milestones").append(item);
    }
    byId("empty").hidden = true;
    byId("results").hidden = false;
    byId("copy-hint").hidden = false;
    for (const id of Object.keys(copyModes)) byId(id).disabled = false;
  } catch (error) {
    byId("error").textContent = error.message;
    byId("error").hidden = false;
  }
}
