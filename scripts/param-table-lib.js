function titleCaseWords(s) {
  return s
    .split(" ")
    .filter(Boolean)
    .map((w) => {
      if (/^(hh|h|l|ll|tbc|mdwf|wwf|vfd|scp|hmi|fm|gt|gc|ps|ab|pst)$/i.test(w)) {
        return w.toUpperCase();
      }
      if (w.length <= 3 && /^[a-z]+$/.test(w)) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(" ");
}

function slugToFullName(slug) {
  let s = slug
    .trim()
    .replace(/\s*\/\s*/g, " / ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ");
  if (/^t flowmeter channel rotation$/i.test(s)) return "Flowmeter channel rotation time";
  if (/flowmeter channel rotation time channel rotation/i.test(s))
    return "Flowmeter channel rotation time";
  if (/^t alarm reset window$/i.test(s)) return "Alarm reset acknowledgement window";
  if (/^t mode change settle$/i.test(s)) return "Mode change settle time";
  if (/^chg t$/i.test(s)) return "Channel changeover time";
  if (/^chg t fs$/i.test(s)) return "Fine screen channel changeover time";
  if (/^chg t cc$/i.test(s)) return "Conveyor / compactor changeover time";
  if (/^chg t gt$/i.test(s)) return "Grit trap changeover time";
  if (/^chg t gc$/i.test(s)) return "Grit classifier changeover time";
  if (/^chg t ps$/i.test(s)) return "Plant sewerage pump changeover time";
  if (/^chg t ab$/i.test(s)) return "Aeration blower changeover time";
  if (/^t ack reset$/i.test(s)) return "Alarm reset acknowledgement window";
  if (/^t mode settle$/i.test(s)) return "Mode change settle time";
  if (/^t q confirm$/i.test(s)) return "Inflow confirmation delay";
  if (/^t hh hold$/i.test(s)) return "High-high hold time";
  if (/^q pwwf$/i.test(s)) return "Peak wet weather flow setpoint";
  if (/^chg t fs$/i.test(s)) return "Fine screen channel changeover time";
  if (/^chg t cc$/i.test(s)) return "Conveyor / compactor changeover time";
  if (/^chg t gt$/i.test(s)) return "Grit trap changeover time";
  if (/^chg t gc$/i.test(s)) return "Grit classifier changeover time";
  if (/^chg t ps$/i.test(s)) return "Plant sewerage pump changeover time";
  if (/^chg t ab$/i.test(s)) return "Aeration blower changeover time";
  if (/^q inflow peak wwf$/i.test(s)) return "Inflow peak wet weather flow setpoint";
  if (/^q pwwf$/i.test(s)) return "Peak wet weather flow setpoint";
  s = s.replace(/\bT\s+(?=[A-Za-z])/g, "Time ");
  s = s.replace(/\bQ\s+(?=[A-Za-z])/g, "Flow ");
  s = s.replace(/\bLvl\b/gi, "Level");
  s = s.replace(/\bIc\b/gi, "inlet chamber");
  s = s.replace(/\bFm\b/gi, "flowmeter");
  s = s.replace(/\bFs\b/gi, "fine screen");
  s = s.replace(/\bGt\b/gi, "grit trap");
  s = s.replace(/\bGc\b/gi, "grit classifier");
  s = s.replace(/\bPs\b/gi, "plant sewerage");
  s = s.replace(/\bAb\b/gi, "aeration blower");
  s = s.replace(/\bPwwf\b/gi, "peak wet weather flow");
  s = s.replace(/\bConfirm\b/gi, "confirmation delay");
  return titleCaseWords(s);
}

function splitAdjustable(text) {
  const t = text.trim();
  const dash = t.indexOf(" - ");
  if (dash >= 0) {
    return { by: t.slice(0, dash).trim(), desc: t.slice(dash + 3).trim() };
  }
  return { by: t, desc: "" };
}

function fullNameFromDataS(ds) {
  const raw = (ds || "").trim();
  if (!raw) return "";
  const m = raw.match(/^([a-z0-9_/(). -]+?)\s+(?=[\d(]|tbc|fixed|-\s*\d)/i);
  const slug = m ? m[1] : raw.split(/\s+/)[0];
  return slugToFullName(slug);
}

function stripHtml(s) {
  return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

module.exports = {
  titleCaseWords,
  slugToFullName,
  splitAdjustable,
  fullNameFromDataS,
  stripHtml,
};