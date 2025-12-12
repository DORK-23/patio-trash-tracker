// ===== CONFIGURATION: APARTMENT HOURS =====
// Change these if your building's "normal hours" are different.
const APARTMENT_HOURS_START = 8;   // 8 AM
const APARTMENT_HOURS_END   = 22;  // 10 PM

// ===== TIME HELPERS =====

// Use either "now" or the custom datetime from the UI
function getCurrentDateTime() {
    const useCustom = document.getElementById("useCustomTime")?.checked;
    const input = document.getElementById("customTimeInput");

    if (useCustom && input && input.value) {
        // datetime-local gives "YYYY-MM-DDTHH:MM"
        return new Date(input.value);
    }
    return new Date();
}

// Day vs night (simple clock rule)
function isDaytime(date) {
    const hour = date.getHours();
    return (hour >= 6 && hour < 18) ? "day" : "night";
}

// In-hours vs after-hours for the apartment
function isAfterApartmentHours(date) {
    const hour = date.getHours();
    const inHours = (hour >= APARTMENT_HOURS_START && hour < APARTMENT_HOURS_END);
    return !inHours;
}

// ===== PATIO EVENTS =====

let events = JSON.parse(localStorage.getItem("patioEvents") || "[]");

// Normalize old patio entries to ensure all fields exist
events = events.map(e => {
    const smokeFlag =
        typeof e.smoke === "boolean"
            ? e.smoke
            : (e.purpose === "smoke");

    const dateForOld = e.timestamp ? new Date(e.timestamp) : new Date();

    return {
        timestamp: e.timestamp,
        dayPart: e.dayPart || isDaytime(dateForOld),
        visitType: e.visitType || "auto",
        purpose: e.purpose || (smokeFlag ? "smoke" : "other"),
        smoke: smokeFlag,
        weather: e.weather || "unknown",
        note: e.note || "",
        afterApartmentHours:
            typeof e.afterApartmentHours === "boolean"
                ? e.afterApartmentHours
                : isAfterApartmentHours(dateForOld)
    };
});

function savePatioEvents() {
    localStorage.setItem("patioEvents", JSON.stringify(events));
}

// Stats for patio
function renderStats() {
    const total = events.length;
    const day = events.filter(e => e.dayPart === "day").length;
    const night = events.filter(e => e.dayPart === "night").length;
    const smoke = events.filter(e => e.smoke).length;
    const daySmoke = events.filter(e => e.smoke && e.dayPart === "day").length;
    const nightSmoke = events.filter(e => e.smoke && e.dayPart === "night").length;

    const dayVisits = events.filter(e => e.visitType === "day").length;
    const afterHoursVisitsMarked = events.filter(e => e.visitType === "after-hours").length;

    const aptAfter = events.filter(e => e.afterApartmentHours).length;
    const aptIn = total - aptAfter;

    document.getElementById("stats").innerHTML = `
        <h2>Patio Stats</h2>
        <p>Total visits: ${total}</p>
        <p>Day (by time rule): ${day}</p>
        <p>Night (by time rule): ${night}</p>
        <p>Smoke visits: ${smoke} (Day: ${daySmoke}, Night: ${nightSmoke})</p>
        <p>Marked as Day visits (button): ${dayVisits}</p>
        <p>Marked as After-hours visits (button): ${afterHoursVisitsMarked}</p>
        <p>Within apartment hours (by clock): ${aptIn}</p>
        <p>After apartment hours (by clock): ${aptAfter}</p>
    `;
}

// History for patio
function renderHistory() {
    let html = "<h2>Patio History</h2>";

    if (events.length === 0) {
        html += "<p>No visits logged yet.</p>";
    } else {
        events
            .slice()
            .sort((a, b) => b.timestamp - a.timestamp)
            .forEach(e => {
                const d = new Date(e.timestamp).toLocaleString();

                const dayTagClass = e.dayPart === "day" ? "tag-day" : "tag-night";
                const dayLabel = e.dayPart === "day" ? "Day" : "Night";

                const smokeTagClass = e.smoke ? "tag-smoke" : "tag-nosmoke";
                const smokeLabel = e.smoke ? "Smoke" : "No-smoke";

                const aptTagClass = e.afterApartmentHours ? "tag-apt-after" : "tag-apt-in";
                const aptLabel = e.afterApartmentHours
                    ? "After-hours (apt)"
                    : "In-hours (apt)";

                const weatherLabel = e.weather || "unknown";

                const notePart = e.note && e.note.trim() !== ""
                    ? ` | Note: ${e.note.trim()}`
                    : "";

                html += `
                    <p class="history-entry">
                        ${d}
                        <span class="tag ${dayTagClass}">${dayLabel}</span>
                        <span class="tag ${smokeTagClass}">${smokeLabel}</span>
                        <span class="tag tag-weather">${weatherLabel}</span>
                        <span class="tag ${aptTagClass}">${aptLabel}</span>
                        | Purpose: ${e.purpose}
                        | Type: ${e.visitType}
                        ${notePart}
                    </p>
                `;
            });
    }

    document.getElementById("history").innerHTML = html;
}

// Helper: get current patio context from UI
function getCurrentPatioContext() {
    const purposeSelect = document.getElementById("purposeSelect");
    const weatherSelect = document.getElementById("weatherSelect");
    const noteInput = document.getElementById("noteInput");

    const purpose = purposeSelect.value || "other";
    const weather = weatherSelect.value || "unknown";
    const note = noteInput.value || "";

    const isSmoke = (purpose === "smoke");

    return {
        purpose,
        weather,
        note,
        smoke: isSmoke
    };
}

// Log patio visit
function logVisit(mode) {
    const now = getCurrentDateTime();
    const ctx = getCurrentPatioContext();

    let dayPart;
    let visitType;
    let afterApartmentHours;

    if (mode === "auto") {
        dayPart = isDaytime(now) ? "day" : "night";
        visitType = "auto";
        afterApartmentHours = isAfterApartmentHours(now);
    } else if (mode === "day") {
        dayPart = "day";
        visitType = "day";
        afterApartmentHours = false;
    } else if (mode === "after-hours") {
        dayPart = isDaytime(now) ? "day" : "night";
        visitType = "after-hours";
        afterApartmentHours = true;
    } else {
        dayPart = isDaytime(now) ? "day" : "night";
        visitType = "auto";
        afterApartmentHours = isAfterApartmentHours(now);
    }

    events.push({
        timestamp: now.getTime(),
        dayPart: dayPart,
        visitType: visitType,
        purpose: ctx.purpose,
        smoke: ctx.smoke,
        weather: ctx.weather,
        note: ctx.note,
        afterApartmentHours: afterApartmentHours
    });

    savePatioEvents();
    renderStats();
    renderHistory();
}

// Hook patio buttons
document.getElementById("logAutoBtn").onclick = () => {
    logVisit("auto");
};

document.getElementById("logDayBtn").onclick = () => {
    logVisit("day");
};

document.getElementById("logNightBtn").onclick = () => {
    logVisit("after-hours");
};

// ===== TRASH EVENTS =====

let trashEvents = JSON.parse(localStorage.getItem("trashEvents") || "[]");

// Normalize old trash entries (if any)
trashEvents = trashEvents.map(t => {
    const dateForOld = t.timestamp ? new Date(t.timestamp) : new Date();
    return {
        timestamp: t.timestamp,
        dayPart: t.dayPart || isDaytime(dateForOld),
        afterApartmentHours:
            typeof t.afterApartmentHours === "boolean"
                ? t.afterApartmentHours
                : isAfterApartmentHours(dateForOld),
        trashType: t.trashType || "other",
        bagCount: typeof t.bagCount === "number" ? t.bagCount : 1,
        heavy: typeof t.heavy === "boolean" ? t.heavy : false,
        note: t.note || ""
    };
});

function saveTrashEvents() {
    localStorage.setItem("trashEvents", JSON.stringify(trashEvents));
}

// Stats for trash
function renderTrashStats() {
    const total = trashEvents.length;
    const day = trashEvents.filter(t => t.dayPart === "day").length;
    const night = trashEvents.filter(t => t.dayPart === "night").length;

    const aptAfter = trashEvents.filter(t => t.afterApartmentHours).length;
    const aptIn = total - aptAfter;

    const totalBags = trashEvents.reduce((sum, t) => sum + (t.bagCount || 0), 0);
    const heavyRuns = trashEvents.filter(t => t.heavy).length;

    const kitchen = trashEvents.filter(t => t.trashType === "kitchen").length;
    const bathroom = trashEvents.filter(t => t.trashType === "bathroom").length;
    const recycling = trashEvents.filter(t => t.trashType === "recycling").length;

    document.getElementById("trashStats").innerHTML = `
        <h2>Trash Stats</h2>
        <p>Total trash runs: ${total}</p>
        <p>Day: ${day} | Night: ${night}</p>
        <p>Within apartment hours: ${aptIn}</p>
        <p>After apartment hours: ${aptAfter}</p>
        <p>Total bags taken out: ${totalBags}</p>
        <p>Heavy runs: ${heavyRuns}</p>
        <p>Kitchen: ${kitchen} | Bathroom: ${bathroom} | Recycling: ${recycling}</p>
    `;
}

// History for trash
function renderTrashHistory() {
    let html = "<h2>Trash History</h2>";

    if (trashEvents.length === 0) {
        html += "<p>No trash runs logged yet.</p>";
    } else {
        trashEvents
            .slice()
            .sort((a, b) => b.timestamp - a.timestamp)
            .forEach(t => {
                const d = new Date(t.timestamp).toLocaleString();

                const dayTagClass = t.dayPart === "day" ? "tag-day" : "tag-night";
                const dayLabel = t.dayPart === "day" ? "Day" : "Night";

                const aptTagClass = t.afterApartmentHours ? "tag-apt-after" : "tag-apt-in";
                const aptLabel = t.afterApartmentHours
                    ? "After-hours (apt)"
                    : "In-hours (apt)";

                const trashTypeLabel = t.trashType || "other";
                const heavyPart = t.heavy
                    ? `<span class="tag tag-trash-heavy">Heavy</span>`
                    : "";

                const bagPart = `Bags: ${t.bagCount || 0}`;

                const notePart = t.note && t.note.trim() !== ""
                    ? ` | Note: ${t.note.trim()}`
                    : "";

                html += `
                    <p class="history-entry">
                        ${d}
                        <span class="tag ${dayTagClass}">${dayLabel}</span>
                        <span class="tag ${aptTagClass}">${aptLabel}</span>
                        <span class="tag tag-trash-type">${trashTypeLabel}</span>
                        ${heavyPart}
                        | ${bagPart}
                        ${notePart}
                    </p>
                `;
            });
    }

    document.getElementById("trashHistory").innerHTML = html;
}

// Helper: get trash context from UI
function getCurrentTrashContext() {
    const typeSelect = document.getElementById("trashTypeSelect");
    const bagsInput = document.getElementById("trashBagsInput");
    const heavyInput = document.getElementById("trashHeavyInput");
    const noteInput = document.getElementById("trashNoteInput");

    const trashType = typeSelect.value || "other";
    const bagCount = parseInt(bagsInput.value || "1", 10);
    const heavy = !!heavyInput.checked;
    const note = noteInput.value || "";

    return {
        trashType,
        bagCount: isNaN(bagCount) ? 1 : bagCount,
        heavy,
        note
    };
}

// Log trash run
function logTrash() {
    const now = getCurrentDateTime();
    const ctx = getCurrentTrashContext();

    const dayPart = isDaytime(now) ? "day" : "night";
    const afterApartmentHours = isAfterApartmentHours(now);

    trashEvents.push({
        timestamp: now.getTime(),
        dayPart,
        afterApartmentHours,
        trashType: ctx.trashType,
        bagCount: ctx.bagCount,
        heavy: ctx.heavy,
        note: ctx.note
    });

    saveTrashEvents();
    renderTrashStats();
    renderTrashHistory();
}

// Hook trash button
document.getElementById("logTrashBtn").onclick = () => {
    logTrash();
};

// ===== INITIAL RENDER =====
renderStats();
renderHistory();
renderTrashStats();
renderTrashHistory();
// ===== SERVICE WORKER REGISTRATION (PWA) =====
if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js")
        .then(() => {
            console.log("Service worker registered");
        })
        .catch(err => {
            console.error("Service worker registration failed:", err);
        });
}
