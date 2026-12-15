
const $ = id => document.getElementById(id);

const KEY = "4dManagerTickets";
const ACCOUNT_KEY = "4dManagerAccount";
const PASS_KEY = "4dManagerPassword";
const COUNTER_KEY = "4dManagerReceiptCounter";

const API = "https://4dlivetoday.com/api/v1";

const RACES = {
  "1": "M",
  "2": "P",
  "3": "T",
  "4": "S",
  "5": "K",
  "6": "W",
  "7": "D",
  "8": "H",
  "9": "E",
  "0": "N"
};

const OPERATORS = {
  M: "magnum",
  P: "damacai",
  T: "toto",
  S: "sg",
  K: "sabah88",
  W: "cashsweep",
  D: "stc",
  H: "gd",
  E: "9lotto",
  N: "perdana"
};

let tickets = JSON.parse(localStorage.getItem(KEY) || "[]");
let activeInput = null;
let savedAccount = localStorage.getItem(ACCOUNT_KEY) || "VM8888";
let strikeLoading = false;

function today() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDate(date) {
  if (!date) return "";
  const parts = date.split("-");
  return parts[2] + "/" + parts[1];
}

function receiptDateCode(date) {
  return date.replaceAll("-", "").slice(2);
}

function saveData() {
  localStorage.setItem(KEY, JSON.stringify(tickets));
}

function money(amount) {
  return Number(amount || 0).toFixed(2);
}

function amountText(amount) {
  return Number(amount || 0).toFixed(2)
    .replace(/\.?0+$/, "");
}

// ------------------------------------
// PARSE NUMBER ENTRIES
// ------------------------------------

function parseEntry(value) {
  value = String(value || "").trim();

  const parts = value.split("#");

  if (parts.length === 4 && /^\d{4}$/.test(parts[0])) {
    const amounts = parts.slice(1).map(Number);

    if (amounts.every(n => Number.isFinite(n) && n >= 0)) {
      return {
        number: parts[0],
        big: amounts[0],
        small: amounts[1],
        a1: amounts[2],
        total: amounts.reduce((a, b) => a + b, 0)
      };
    }
  }

  const match = value.match(
    /^(\d{4})(#{1,3})(\d+(?:\.\d{1,2})?)$/
  );

  if (!match) return null;

  const number = match[1];
  const type = match[2].length;
  const amount = Number(match[3]);

  return {
    number,
    big: type === 1 ? amount : 0,
    small: type === 2 ? amount : 0,
    a1: type === 3 ? amount : 0,
    total: amount
  };
}

// ------------------------------------
// RACE ROW
// ------------------------------------

function parseRaceRow(value) {
  const match = String(value || "").trim().match(
    /^#([0-9]+)-?$/
  );

  if (!match) return null;

  const digits = [...new Set(match[1].split(""))];

  return {
    digits,
    codes: digits.map(digit => RACES[digit])
  };
}

function getSections(entries) {
  const sections = [];
  let current = null;

  (entries || []).forEach(raw => {
    const value = String(raw || "").trim();

    if (!value) return;
    if (value.toUpperCase() === "D") return;

    const race = parseRaceRow(value);

    if (race) {
      current = {
        digits: race.digits,
        codes: race.codes,
        entries: []
      };

      sections.push(current);
      return;
    }

    const parsed = parseEntry(value);

    if (parsed) {
      if (!current) {
        current = {
          digits: [],
          codes: [],
          entries: [],
          legacy: true
        };

        sections.push(current);
      }

      current.entries.push({
        raw: value,
        parsed
      });
    }
  });

  return sections.filter(section => section.entries.length > 0);
}

// ------------------------------------
// TOTAL CALCULATION
// ------------------------------------

function getTicketTotal(ticket) {
  const sections = getSections(
    ticket.entries || ticket.numbers || []
  );

  return sections.reduce((grandTotal, section) => {
    const sectionTotal = section.entries.reduce(
      (sum, item) => sum + item.parsed.total,
      0
    );

    const raceCount = section.codes.length || 1;

    return grandTotal + sectionTotal * raceCount;
  }, 0);
}

function updateTotal() {
  const entries = [
    ...document.querySelectorAll(".entry-input")
  ].map(input => input.value.trim());

  $("total").textContent = money(getTicketTotal({ entries }));
}

// ------------------------------------
// ACCOUNT
// ------------------------------------

$("accountName").value = savedAccount;

function fillAccounts() {
  ["account", "receiptAccount", "strikeAccount"].forEach(id => {
    const select = $(id);
    if (!select) return;

    select.innerHTML = "";

    const option = document.createElement("option");
    option.value = savedAccount;
    option.textContent = savedAccount;

    select.appendChild(option);
  });
}

fillAccounts();

$("accountSave").addEventListener("click", () => {
  const name = $("accountName").value.trim();

  if (!name) {
    alert("Enter account name");
    return;
  }

  savedAccount = name;
  localStorage.setItem(ACCOUNT_KEY, name);
  fillAccounts();

  alert("Account saved");
});

// ------------------------------------
// NAVIGATION
// ------------------------------------

function showPage(page) {
  [
    "buy",
    "receipt",
    "strike",
    "reports",
    "password",
    "account"
  ].forEach(p => {
    $(p + "Screen").hidden = p !== page;
  });

  const titles = {
    buy: "Buy (MYR)",
    receipt: "Receipt | Void",
    strike: "Strike",
    reports: "Reports",
    password: "Password",
    account: "Account Manager"
  };

  $("pageHeader").textContent = titles[page];

  if (page === "strike") {
    autoStrikeCheck();
  }
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// ------------------------------------
// CREATE 20 ENTRY ROWS
// ------------------------------------

function createRows() {
  $("numberRows").innerHTML = "";

  for (let i = 1; i <= 20; i++) {
    const row = document.createElement("div");
    row.className = "number-row";

    const label = document.createElement("span");
    label.className = "row-no";
    label.textContent = String(i).padStart(2, "0");

    const input = document.createElement("input");
    input.className = "entry-input";
    input.placeholder = "";
    input.inputMode = "text";
    input.autocomplete = "off";

    input.addEventListener("focus", () => {
      activeInput = input;
    });

    input.addEventListener("input", () => {
      input.value = input.value
        .toUpperCase()
        .replace(/[^0-9#.\-D]/g, "");

      updateTotal();
    });

    row.appendChild(label);
    row.appendChild(input);

    $("numberRows").appendChild(row);
  }

  activeInput = document.querySelector(".entry-input");
  updateTotal();
}

createRows();

// ------------------------------------
// KEYPAD
// ------------------------------------

document.querySelectorAll("[data-key]").forEach(button => {
  button.addEventListener("click", () => {
    const key = button.dataset.key;

    const inputs = [
      ...document.querySelectorAll(".entry-input")
    ];

    if (key === "next" || key === "enter") {
      let index = inputs.indexOf(activeInput);

      if (index < 0) index = 0;

      if (index < inputs.length - 1) {
        inputs[index + 1].focus();
        inputs[index + 1].scrollIntoView({
          block: "nearest"
        });
      }

      return;
    }

    if (!activeInput) {
      activeInput = inputs[0];
      activeInput.focus();
    }

    if (key === "back") {
      activeInput.value = activeInput.value.slice(0, -1);
    } else if (key === "del") {
      activeInput.value = "";
    } else if (/^[0-9#.\-D]$/i.test(key)) {
      activeInput.value += key.toUpperCase();
    }

    updateTotal();
  });
});

// ------------------------------------
// RECEIPT NUMBER
// ------------------------------------

function nextReceiptNumber(date) {
  const counters = JSON.parse(
    localStorage.getItem(COUNTER_KEY) || "{}"
  );

  const code = receiptDateCode(date);

  counters[code] = (counters[code] || 0) + 1;

  localStorage.setItem(COUNTER_KEY, JSON.stringify(counters));

  return (
    code + " " +
    String(counters[code]).padStart(4, "0") +
    " (1)"
  );
}

// ------------------------------------
// VALIDATE ROWS
// ------------------------------------

function validateEntries(entries) {
  let raceSelected = false;
  let hasNumber = false;

  for (const raw of entries) {
    const value = raw.trim();

    if (!value) continue;
    if (value.toUpperCase() === "D") continue;

    const race = parseRaceRow(value);

    if (race) {
      raceSelected = true;
      continue;
    }

    if (parseEntry(value)) {
      if (!raceSelected) {
        return {
          valid: false,
          message: "Please enter a race selection before your number rows."
        };
      }

      hasNumber = true;
      continue;
    }

    return {
      valid: false,
      message: "Invalid entry: " + value
    };
  }

  if (!hasNumber) {
    return {
      valid: false,
      message: "Please enter at least one 4-digit number."
    };
  }

  return { valid: true };
}

// ------------------------------------
// BUY / SAVE RECORD
// ------------------------------------

$("saveBtn").textContent = "BUY";

$("saveBtn").addEventListener("click", () => {
  const entries = [
    ...document.querySelectorAll(".entry-input")
  ]
    .map(input => input.value.trim())
    .filter(Boolean);

  if (!entries.length) {
    alert("Please enter your records first.");
    return;
  }

  const validation = validateEntries(entries);

  if (!validation.valid) {
    alert(validation.message);
    return;
  }

  const date = today();

  const ticket = {
    id: Date.now(),
    receipt: nextReceiptNumber(date),
    account: savedAccount,
    date,
    drawDate: date,
    remark: $("remark").value.trim(),
    entries,
    status: "ACTIVE"
  };

  tickets.unshift(ticket);

  saveData();
  renderHistory();

  $("remark").value = "";
  createRows();

  alert(
    "Record saved!\n\n" +
    "Receipt: " + ticket.receipt + "\n" +
    "Account: " + ticket.account + "\n" +
    "GT: " + amountText(getTicketTotal(ticket))
  );
});

// ------------------------------------
// RECEIPT DISPLAY FORMAT
// ------------------------------------

function makeReceiptText(ticket) {
  const entries = ticket.entries || ticket.numbers || [];
  const sections = getSections(entries);

  let lines = [];

  lines.push(ticket.receipt);
  lines.push(ticket.account);
  lines.push(formatDate(ticket.date));

  sections.forEach(section => {
    lines.push("*" + (section.codes.join("") || "LEGACY"));

    section.entries.forEach(item => {
      const p = item.parsed;
      const parts = [];

      if (p.big > 0) parts.push(amountText(p.big) + "B");
      if (p.small > 0) parts.push(amountText(p.small) + "S");
      if (p.a1 > 0) parts.push(amountText(p.a1) + "A1");

      lines.push(p.number + "=" + parts.join(" "));
    });
  });

  lines.push("");
  lines.push("GT=" + amountText(getTicketTotal(ticket)));

  if (ticket.status === "VOID") {
    lines.push("VOID");
  }

  return lines.join("\n");
}

// ------------------------------------
// PERSONAL RECORD HISTORY
// ------------------------------------

function renderHistory() {
  $("history").innerHTML = "";

  tickets.slice(0, 30).forEach(ticket => {
    const item = document.createElement("div");
    item.className = "history-item";

    item.textContent =
      makeReceiptText(ticket) + "\n" +
      "Status: " + ticket.status;

    $("history").appendChild(item);
  });
}

renderHistory();

// ------------------------------------
// RECEIPT SEARCH AND PRINT
// ------------------------------------

$("receiptDate").value = today();

function printTicket(ticket) {
  const receiptText = makeReceiptText(ticket);
  const w = window.open("", "_blank");

  if (!w) {
    alert("Allow pop-ups to print the receipt.");
    return;
  }

  const style = w.document.createElement("style");

  style.textContent =
    "body{font-family:monospace;font-size:15px;padding:15px}" +
    "pre{white-space:pre-wrap;line-height:1.6}";

  const pre = w.document.createElement("pre");
  pre.textContent = receiptText;

  w.document.head.appendChild(style);
  w.document.body.appendChild(pre);
  w.document.close();
  w.print();
}

$("receiptSubmit").addEventListener("click", () => {
  const receipt = $("receiptNumber").value.trim().toLowerCase();
  const number = $("searchNumber").value.trim();
  const date = $("receiptDate").value;

  const dateType = document.querySelector(
    'input[name="dateType"]:checked'
  )?.value || "bet";

  const found = tickets.filter(ticket => {
    const ticketDate = dateType === "draw"
      ? (ticket.drawDate || ticket.date)
      : ticket.date;

    const entries = ticket.entries || ticket.numbers || [];

    const numberMatch = !number || entries.some(raw => {
      const parsed = parseEntry(raw);
      return parsed && parsed.number.startsWith(number);
    });

    return (
      (!date || ticketDate === date) &&
      (!receipt ||
        String(ticket.receipt).toLowerCase().includes(receipt)) &&
      numberMatch
    );
  });

  $("receiptList").innerHTML = "";
  $("receiptPreview").innerHTML = "";

  found.forEach(ticket => {
    const box = document.createElement("div");
    box.className = "history-item";

    const info = document.createElement("pre");
    info.textContent =
      makeReceiptText(ticket) +
      "\nStatus: " + ticket.status;

    box.appendChild(info);

    const print = document.createElement("button");
    print.textContent = "PRINT";
    print.onclick = () => printTicket(ticket);

    box.appendChild(print);

    if (ticket.status === "ACTIVE") {
      const voidBtn = document.createElement("button");
      voidBtn.textContent = "VOID";

      voidBtn.onclick = () => {
        if (!confirm("Void this record?")) return;

        ticket.status = "VOID";

        saveData();
        renderHistory();
        $("receiptSubmit").click();
      };

      box.appendChild(voidBtn);
    }

    $("receiptList").appendChild(box);
  });

  if (!found.length) {
    $("receiptList").textContent = "No records found.";
  }
});

// ------------------------------------
// AUTOMATIC ONLINE STRIKE RESULTS
// ------------------------------------

$("strikeDate").value = today();

async function getOnlineResults(date) {
  const response = await fetch(
    API + "/results/" + encodeURIComponent(date),
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("Online results service error: " + response.status);
  }

  const json = await response.json();

  if (!json.data || !Array.isArray(json.data.results)) {
    throw new Error("Unexpected results format.");
  }

  return json.data.results;
}

function getWinningNumbers(draw) {
  const list = [];

  if (draw.first) {
    list.push({ number: String(draw.first).padStart(4, "0"), tier: "1st Prize" });
  }

  if (draw.second) {
    list.push({ number: String(draw.second).padStart(4, "0"), tier: "2nd Prize" });
  }

  if (draw.third) {
    list.push({ number: String(draw.third).padStart(4, "0"), tier: "3rd Prize" });
  }

  (draw.special || []).forEach(number => {
    list.push({ number: String(number).padStart(4, "0"), tier: "Special" });
  });

  (draw.consolation || []).forEach(number => {
    list.push({ number: String(number).padStart(4, "0"), tier: "Consolation" });
  });

  return list;
}

function displayStrikeMessage(message) {
  $("strikeResults").textContent = message;
}

async function autoStrikeCheck() {
  if (strikeLoading) return;

  const date = $("strikeDate").value;

  if (!date) {
    displayStrikeMessage("Please select a draw date.");
    return;
  }

  strikeLoading = true;
  $("strikeSubmit").disabled = true;
  $("strikeSubmit").textContent = "FETCHING RESULTS...";

  displayStrikeMessage(
    "Connecting to online results...\nPlease wait."
  );

  try {
    const draws = await getOnlineResults(date);

    const drawMap = {};

    draws.forEach(draw => {
      drawMap[draw.operator] = draw;
    });

    const matches = [];
    let availableRaces = 0;

    tickets.forEach(ticket => {
      if (
        (ticket.drawDate || ticket.date) !== date ||
        ticket.status !== "ACTIVE"
      ) return;

      const sections = getSections(
        ticket.entries || ticket.numbers || []
      );

      sections.forEach(section => {
        section.codes.forEach(code => {
          const operator = OPERATORS[code];
          if (!operator) return;

          const draw = drawMap[operator];
          if (!draw) return;

          availableRaces++;

          const winningNumbers = getWinningNumbers(draw);

          section.entries.forEach(item => {
            const found = winningNumbers.filter(
              result => result.number === item.parsed.number
            );

            found.forEach(result => {
              matches.push({
                number: item.parsed.number,
                race: code,
                tier: result.tier,
                ticket: ticket,
                drawDate: draw.date,
                resultStatus: draw.status || "unconfirmed"
              });
            });
          });
        });
      });
    });

    $("strikeResults").innerHTML = "";

    const heading = document.createElement("div");
    heading.className = "history-item";
    heading.textContent =
      "ONLINE RESULTS DATE: " + date + "\n" +
      "SOURCE: 4DLIVETODAY.COM\n" +
      "RACE RESULTS AVAILABLE: " + availableRaces;

    $("strikeResults").appendChild(heading);

    if (!draws.length) {
      displayStrikeMessage(
        "No published results were found for " + date +
        ".\nPlease check the selected date later."
      );
      return;
    }

    if (!matches.length) {
      const result = document.createElement("div");
      result.className = "history-item";
      result.textContent =
        "No matching numbers found in the available results.\n\n" +
        "Please verify the draw date and official results.";

      $("strikeResults").appendChild(result);
      return;
    }

    matches.forEach(match => {
      const div = document.createElement("div");
      div.className = "history-item";

      div.textContent =
        "MATCHED NUMBER: " + match.number + "\n" +
        "RACE: " + match.race + "\n" +
        "PRIZE: " + match.tier + "\n" +
        "RECEIPT: " + match.ticket.receipt + "\n" +
        "RESULT STATUS: " + match.resultStatus;

      $("strikeResults").appendChild(div);
    });

    const footer = document.createElement("div");
    footer.className = "history-item";
    footer.textContent =
      "Results source: 4dlivetoday.com\n" +
      "Please verify with the operator's official results.";

    $("strikeResults").appendChild(footer);

  } catch (error) {
    console.error(error);

    displayStrikeMessage(
      "Unable to fetch online results.\n\n" +
      "Check your internet connection and try again.\n" +
      "Details: " + error.message
    );

  } finally {
    strikeLoading = false;
    $("strikeSubmit").disabled = false;
    $("strikeSubmit").textContent = "CHECK ONLINE STRIKE";
  }
}

$("strikeSubmit").textContent = "CHECK ONLINE STRIKE";

$("strikeSubmit").addEventListener("click", () => {
  autoStrikeCheck();
});

$("strikeDate").addEventListener("change", () => {
  autoStrikeCheck();
});

// ------------------------------------
// REPORTS
// ------------------------------------

$("reportDate").value = today();

$("reportSubmit").addEventListener("click", () => {
  const date = $("reportDate").value;

  const records = tickets.filter(t => t.date === date);
  const active = records.filter(t => t.status === "ACTIVE");
  const voided = records.filter(t => t.status === "VOID");

  const grandTotal = active.reduce(
    (sum, ticket) => sum + getTicketTotal(ticket),
    0
  );

  $("reportOutput").textContent =
    "DATE: " + date + "\n" +
    "TOTAL RECORDS: " + records.length + "\n" +
    "ACTIVE RECORDS: " + active.length + "\n" +
    "VOID RECORDS: " + voided.length + "\n" +
    "GRAND TOTAL: RM" + money(grandTotal);
});

// ------------------------------------
// BACKUP
// ------------------------------------

$("backupBtn").addEventListener("click", () => {
  const blob = new Blob(
    [JSON.stringify(tickets, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = "4d-manager-backup.json";
  a.click();

  URL.revokeObjectURL(url);
});

// ------------------------------------
// PASSWORD
// ------------------------------------

$("passwordSave").addEventListener("click", () => {
  const oldPass = $("oldPassword").value;
  const newPass = $("newPassword").value;

  const existing =
    localStorage.getItem(PASS_KEY) || "1234";

  if (oldPass !== existing) {
    alert("Current password is incorrect.");
    return;
  }

  if (newPass.length < 4) {
    alert("New password must have at least 4 characters.");
    return;
  }

  localStorage.setItem(PASS_KEY, newPass);

  $("oldPassword").value = "";
  $("newPassword").value = "";

  alert("Password changed.");
});

// ------------------------------------
// START APP
// ------------------------------------

showPage("buy");
