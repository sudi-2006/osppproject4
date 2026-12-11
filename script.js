// ProcessFlow - fully frontend version (GitHub Pages compatible)
// All simulator data is stored in this browser using Local Storage.

const STORAGE_KEYS = {
    processes: "processFlowProcesses",
    history: "processFlowHistory",
    nextPid: "processFlowNextPid"
};

const STATES = ["New", "Ready", "Running", "Waiting", "Terminated"];

const TRANSITIONS = {
    admit:    { from: "New",     to: "Ready",     label: "Admit" },
    dispatch: { from: "Ready",   to: "Running",   label: "Dispatch" },
    preempt:  { from: "Running", to: "Ready",     label: "Preempt" },
    io:       { from: "Running", to: "Waiting",   label: "I/O Request" },
    complete: { from: "Waiting", to: "Ready",     label: "I/O Complete" },
    exit:     { from: "Running", to: "Terminated", label: "Exit" }
};

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        console.error("Could not read saved simulator data:", error);
        return fallback;
    }
}

function getProcesses() {
    return readStorage(STORAGE_KEYS.processes, []);
}

function getHistory() {
    return readStorage(STORAGE_KEYS.history, []);
}

function saveProcesses(processes) {
    localStorage.setItem(STORAGE_KEYS.processes, JSON.stringify(processes));
}

function saveHistory(history) {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
}

function addActivity(message) {
    const history = getHistory();
    const time = new Date().toLocaleString();
    history.unshift(`${time} — ${message}`);
    saveHistory(history.slice(0, 200));
}

function getNextPid() {
    const next = Number(localStorage.getItem(STORAGE_KEYS.nextPid) || "1");
    localStorage.setItem(STORAGE_KEYS.nextPid, String(next + 1));
    return `P${String(next).padStart(3, "0")}`;
}

function showMessage(text, type = "success") {
    const message = document.getElementById("message");
    if (!message) return;
    message.textContent = text;
    message.className = `process-message ${type}`;
}

function displayProcesses() {
    const processes = getProcesses();
    const processCards = document.getElementById("processCards");
    const processSelect = document.getElementById("processSelect");

    if (!processCards && !processSelect) return;

    const previousValue = processSelect ? processSelect.value : "";

    if (processSelect) {
        processSelect.innerHTML = '<option value="">Select a process</option>';
    }
    if (processCards) processCards.innerHTML = "";

    const stateDetails = {
        New: { badge: "badge-new", progress: 20 },
        Ready: { badge: "badge-ready", progress: 40 },
        Running: { badge: "badge-running", progress: 60 },
        Waiting: { badge: "badge-waiting", progress: 80 },
        Terminated: { badge: "badge-terminated", progress: 100 }
    };

    if (processes.length === 0 && processCards) {
        processCards.innerHTML = `
            <div class="empty-process-message">
                <i class="fas fa-folder-open"></i>
                <h3>No Processes Yet</h3>
                <p>Create your first process to start the simulation.</p>
            </div>`;
    }

    processes.forEach(process => {
        const details = stateDetails[process.state];
        if (!details) return;

        if (processSelect && process.state !== "Terminated") {
            const option = document.createElement("option");
            option.value = process.pid;
            option.textContent = `${process.pid} - ${process.name} (${process.state})`;
            processSelect.appendChild(option);
        }

        if (!processCards) return;

        const card = document.createElement("div");
        card.className = "process-item-card";

        const top = document.createElement("div");
        top.className = "process-item-top";

        const icon = document.createElement("div");
        icon.className = "process-item-icon";
        icon.innerHTML = '<i class="fas fa-microchip"></i>';

        const pid = document.createElement("span");
        pid.className = "process-pid";
        pid.textContent = process.pid;
        top.append(icon, pid);

        const name = document.createElement("h3");
        name.textContent = process.name;

        const badge = document.createElement("span");
        badge.className = `process-state-badge ${details.badge}`;
        badge.textContent = process.state.toUpperCase();

        const progressHeading = document.createElement("div");
        progressHeading.className = "process-progress-heading";

        const label = document.createElement("span");
        label.textContent = "Current state";

        const value = document.createElement("span");
        value.textContent = process.state;
        progressHeading.append(label, value);

        const progressBackground = document.createElement("div");
        progressBackground.className = "process-progress-bg";

        const progressFill = document.createElement("div");
        progressFill.className = "process-progress-fill";
        progressFill.style.width = `${details.progress}%`;
        progressBackground.appendChild(progressFill);

        card.append(top, name, badge, progressHeading, progressBackground);
        processCards.appendChild(card);
    });

    if (processSelect && previousValue &&
        [...processSelect.options].some(option => option.value === previousValue)) {
        processSelect.value = previousValue;
    }
}

function createProcess() {
    const nameInput = document.getElementById("processName");
    if (!nameInput) return;

    const name = nameInput.value.trim();
    if (!name) {
        alert("Please enter a process name!");
        nameInput.focus();
        return;
    }

    const processes = getProcesses();
    const process = { pid: getNextPid(), name, state: "New" };
    processes.push(process);
    saveProcesses(processes);
    addActivity(`${process.pid} (${process.name}) was created in New state.`);
    nameInput.value = "";
    refreshPageData();
    showMessage(`${process.pid} created successfully!`, "success");
}

function performTransition(action) {
    const processSelect = document.getElementById("processSelect");
    const pid = processSelect ? processSelect.value : "";
    const transition = TRANSITIONS[action];

    if (!pid) {
        showMessage("Please select a process first!", "error");
        return;
    }
    if (!transition) {
        showMessage("Unknown transition.", "error");
        return;
    }

    const processes = getProcesses();
    const process = processes.find(item => item.pid === pid);

    if (!process) {
        showMessage("Process not found. Refresh the page and try again.", "error");
        return;
    }
    if (process.state !== transition.from) {
        showMessage(`Invalid transition! ${transition.label} is only allowed from ${transition.from}. Current state: ${process.state}.`, "error");
        return;
    }

    const oldState = process.state;
    process.state = transition.to;
    saveProcesses(processes);
    addActivity(`${pid} (${process.name}) moved from ${oldState} to ${process.state} using ${transition.label}.`);
    refreshPageData();
    showMessage(`Success! ${pid} moved from ${oldState} to ${process.state}.`, "success");
}

function displayHistory() {
    const historyList = document.getElementById("history");
    if (!historyList) return;

    const history = getHistory();
    historyList.innerHTML = "";

    if (history.length === 0) {
        const item = document.createElement("li");
        item.textContent = "No activities yet. Create a process to get started!";
        historyList.appendChild(item);
        return;
    }

    history.forEach(activity => {
        const item = document.createElement("li");
        item.textContent = activity;
        historyList.appendChild(item);
    });
}

function clearHistory() {
    if (!confirm("Clear all activity history? This will not delete your processes.")) return;
    saveHistory([]);
    displayHistory();
}

function updateDashboard() {
    const processes = getProcesses();
    const counts = Object.fromEntries(STATES.map(state => [
        state, processes.filter(process => process.state === state).length
    ]));
    const total = processes.length;

    const values = {
        totalCount: total,
        readyCount: counts.Ready,
        runningCount: counts.Running,
        waitingCount: counts.Waiting
    };

    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    const distribution = [
        ["new", counts.New],
        ["ready", counts.Ready],
        ["running", counts.Running],
        ["waiting", counts.Waiting],
        ["terminated", counts.Terminated]
    ];

    distribution.forEach(([name, count]) => {
        const number = document.getElementById(`${name}Distribution`);
        const bar = document.getElementById(`${name}Bar`);
        if (number) number.textContent = count;
        if (bar) bar.style.width = `${total ? (count / total) * 100 : 0}%`;
    });
}

function updateDiagram() {
    const processes = getProcesses();

    STATES.forEach(state => {
        const card = document.getElementById(state);
        const count = document.getElementById(`${state}Count`);
        if (!card || !count) return;

        const container = card.querySelector(".state-processes");
        if (!container) return;

        const stateProcesses = processes.filter(process => process.state === state);
        container.innerHTML = "";
        count.textContent = stateProcesses.length;
        card.classList.toggle("active", stateProcesses.length > 0);

        stateProcesses.forEach(process => {
            const chip = document.createElement("div");
            chip.className = "process-chip";
            chip.textContent = `${process.pid} - ${process.name}`;
            container.appendChild(chip);
        });
    });
}

function refreshPageData() {
    displayProcesses();
    displayHistory();
    updateDashboard();
    updateDiagram();
}

// Set up controls only when their elements exist on the current page.
document.addEventListener("DOMContentLoaded", () => {
    const createBtn = document.getElementById("createBtn");
    if (createBtn) createBtn.addEventListener("click", createProcess);

    const nameInput = document.getElementById("processName");
    if (nameInput) {
        nameInput.addEventListener("keydown", event => {
            if (event.key === "Enter") createProcess();
        });
    }

    document.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => performTransition(button.dataset.action));
    });

    const clearButton = document.getElementById("clearHistory");
    if (clearButton) clearButton.addEventListener("click", clearHistory);

    refreshPageData();
});
