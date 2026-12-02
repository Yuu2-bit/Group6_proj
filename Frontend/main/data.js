var SUPABASE_URL = "https://qdqljodxhvxllldqzhof.supabase.co";
var SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFkcWxqb2R4aHZ4bGxsZHF6aG9mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzNzEwNjgsImV4cCI6MjExMDk0NzA2OH0.F4yoASDJ-UidPTTxWnSSlkecEpw9Dmni2CYPKpLhyfg";
var ONLINE_API_URL = "https://group6proj-seven.vercel.app"
var db = null;
var dbError = "";
var autoRefreshTimer = null;

if (SUPABASE_URL === "" || SUPABASE_KEY === "") {
    dbError = "The Supabase URL or key is empty.";
} else if (!window.supabase) {
    dbError = "The Supabase library did not load. Check your internet connection.";
} else {
    try {
        db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    } catch (error) {
        dbError = error.message;
    }
}

if (dbError !== "") {
    console.error("data.js: " + dbError);
}

var STATUS_LIST = [
    "For Checking",
    "In Repair",
    "Parts Available",
    "For Releasing Good",
    "Released",
    "Cancelled"
];

var SERVICE_LIST = [
    "Screen Repair",
    "Battery Replacement",
    "Laptop Repair",
    "Water Damage Fix",
    "Charging Port Repair",
    "Other"
];

// API CONNECTION
// All data goes through the Express backend (Backend/server.js).
//
// ONLINE (Vercel): if the website and the backend are in the SAME Vercel project, leave this empty.
// If the backend is a SEPARATE Vercel project, write its link here, example:
//   var ONLINE_API_URL = "https://my-backend.vercel.app";
var ONLINE_API_URL = "";

var API_BASE = (function () {
    var host = location.hostname;
    var onMyComputer = host === "localhost" || host === "127.0.0.1" ||
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);

    if (onMyComputer) {
        // same address as the page when opened from the backend (port 3000), otherwise (Live Server) port 3000
        return location.port === "3000" ? "" : "http://" + host + ":3000";
    }

    return ONLINE_API_URL;   // "" = same address as the page
})();

// The login page is the original one (admin / admin123), so the API runs with REQUIRE_AUTH=false.

var DATA_SCRIPT_SRC = document.currentScript ? document.currentScript.src : location.href;

// Kept so older pages that call it do not crash. Data now comes from the API, so there is nothing to show.
function showDemoNotice() {
}

function showApiError(message) {
    var bar = document.getElementById("api-error");

    if (!bar) {
        bar = document.createElement("div");
        bar.id = "api-error";
        bar.style.cssText =
            "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:200;" +
            "max-width:90vw;padding:10px 16px;border-radius:8px;" +
            "border:1px solid #7a2a2a;background:#3a1620;color:#ffd9d9;" +
            "font:500 13px Inter,Arial,sans-serif;text-align:center;";
        document.body.appendChild(bar);
    }

    bar.textContent = "Problem: " + message;
}

function goToLogin() {
    if (window.IS_LOGIN_PAGE) {
        return;
    }

    var url = new URL("../../Login.html", DATA_SCRIPT_SRC);
    window.location.replace(url.href);
}

async function getToken() {
    if (db === null) {
        return "";
    }

    var r = await db.auth.getSession();

    return (r && r.data && r.data.session) ? r.data.session.access_token : "";
}

async function api(method, path, body) {
    var headers = {};

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 15000);
    var res;

    try {
        res = await fetch(API_BASE + "/api" + path, {
            method: method,
            headers: headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: controller.signal
        });
    } catch (error) {
        clearTimeout(timer);

        if (error.name === "AbortError") {
            throw new Error("The server did not answer in 15 seconds. Check the backend black box for errors, and your Supabase URL/key in Backend/.env.");
        }

        throw new Error("Cannot reach the server (" + (API_BASE || location.origin) + "). Is the backend running?");
    }

    clearTimeout(timer);

    var data = null;

    try {
        data = await res.json();
    } catch (error) {
        data = null;
    }

    if (res.status === 401) {
        goToLogin();
        throw new Error((data && data.error) || "Please log in.");
    }

    if (!res.ok) {
        throw new Error((data && data.error) || ("Request failed (" + res.status + ")."));
    }

    return data;
}

// Gets every page of a list endpoint (the API returns at most `limit` rows per page)
async function apiGetAll(path, limit) {
    var all = [];
    var page = 1;
    var joiner = path.indexOf("?") === -1 ? "?" : "&";

    while (true) {
        var r = await api("GET", path + joiner + "limit=" + limit + "&page=" + page);
        var rows = r.data || [];

        all = all.concat(rows);

        if (rows.length < limit || all.length >= (r.total || 0)) {
            break;
        }

        page++;
    }

    return all;
}

var currentUserInfo = null;

async function getCurrentUser() {
    if (currentUserInfo === null) {
        try {
            currentUserInfo = await api("GET", "/me");
        } catch (error) {
            currentUserInfo = { name: "Admin" };
        }
    }

    return currentUserInfo;
}


// HELPER FUNCTIONS

function safe(text) {
    if (text == null || text === "") {
        return "—";
    }

    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function padNumber(n, size) {
    return String(n).padStart(size, "0");
}

function customerCode(c) {
    if (c.customer_code) {
        return c.customer_code;
    }

    return "CUST-" + padNumber(c.id, 6);
}

function jobCode(j) {
    return "JO-" + padNumber(j.id, 5);
}

function isOpen(j) {
    var status = String(j.status || "").trim().toLowerCase();

    return status !== "released" &&
        status !== "cancelled" &&
        status !== "canceled";
}

function toDate(dateText) {
    if (!dateText) {
        return null;
    }

    var d = new Date(dateText);

    return isNaN(d.getTime()) ? null : d;
}

function daysSince(dateText) {
    var d = toDate(dateText);

    if (d === null) {
        return 0;
    }

    return Math.floor((Date.now() - d.getTime()) / 86400000);
}

function formatDate(dateText) {
    var d = toDate(dateText);

    if (d === null) {
        return "—";
    }

    return padNumber(d.getMonth() + 1, 2) + "/" +
        padNumber(d.getDate(), 2) + "/" +
        d.getFullYear();
}

function formatDateTime(dateText) {
    var d = toDate(dateText);

    if (d === null) {
        return "—";
    }

    return d.toLocaleString("en-US", {
        month: "2-digit",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function getAging(j) {
    if (!isOpen(j)) {
        return null;
    }

    var days = daysSince(
        j.status_started || j.date_received || j.created_at
    );

    var level = "normal";

    if (days >= 8) {
        level = "critical";
    } else if (days >= 4) {
        level = "aging";
    }

    var word = days === 1 ? " day" : " days";

    return {
        days: days,
        level: level,
        text: days + word + " · " + level.toUpperCase()
    };
}


// GET CUSTOMERS

async function getCustomers() {
    try {
        var list = await apiGetAll("/customers", 500);

        list.sort(function (a, b) {
            return String(a.name || "").localeCompare(String(b.name || ""));
        });

        return list;

    } catch (error) {
        console.error("Get customers error:", error.message);
        showApiError(error.message);
        return [];
    }
}


// GET JOB ORDERS

async function getJobOrders() {
    try {
        var jobs = await apiGetAll("/job-orders", 300);

        for (var i = 0; i < jobs.length; i++) {
            var job = jobs[i];

            job.date_received =
                job.date_received ||
                job.created_at ||
                job.status_started ||
                null;

            job.status_started =
                job.status_started ||
                job.date_received;

            job.customer_name = job.customer_name || "—";
            job.customer_code = job.customer_code || "—";
        }

        jobs.sort(function (a, b) {
            return Number(b.id) - Number(a.id);
        });

        return jobs;

    } catch (error) {
        console.error("Get job orders error:", error.message);
        showApiError(error.message);
        return [];
    }
}


// GET PAYMENTS (all of them)

async function getPayments() {
    try {
        var r = await api("GET", "/payments?from=1970-01-01&to=2999-12-31");

        return r.data || [];

    } catch (error) {
        console.error("Get payments error:", error.message);
        showApiError(error.message);
        return [];
    }
}


// ADD CUSTOMER AND JOB ORDER
// (the server finds the customer by name, or creates a new one)

async function addJobOrder(info) {
    if (!info || !info.customerName || !info.device) {
        return "Customer name and device are required.";
    }

    try {
        await api("POST", "/job-orders", {
            customerName: info.customerName,
            contact: info.contact,
            address: info.address,
            device: info.device,
            serial: info.serial,
            service: info.service,
            issue: info.issue,
            status: info.status || "For Checking",
            amount: info.amount,
            receivedBy: info.received_by,
            dateReceived: info.date_received,
            formData: info.form_data
        });

        return null;

    } catch (error) {
        console.error("Add job order error:", error.message);

        return error.message || "An unexpected error occurred.";
    }
}


// UPDATE JOB ORDER STATUS

async function updateJobStatus(id, status) {
    if (!id || !status) {
        return "Job order ID and status are required.";
    }

    try {
        await api("PATCH", "/job-orders/" + encodeURIComponent(id) + "/status", { status: status });

        return null;

    } catch (error) {
        console.error("Update job status error:", error.message);

        return error.message || "Unable to update job status.";
    }
}


// DELETE CUSTOMER

async function deleteCustomer(id, deleteJobs) {
    if (!id) {
        return "Customer ID is required.";
    }

    try {
        await api("DELETE", "/customers/" + encodeURIComponent(id) + (deleteJobs ? "?deleteJobs=true" : ""));

        return null;

    } catch (error) {
        console.error("Delete customer error:", error.message);

        return error.message || "Unable to delete customer.";
    }
}


// AUTOMATIC REFRESH

function autoRefresh(fn) {
    window.removeEventListener("focus", fn);
    window.addEventListener("focus", fn);

    if (autoRefreshTimer !== null) {
        clearInterval(autoRefreshTimer);
    }

    autoRefreshTimer = setInterval(function () {
        if (!document.hidden) {
            fn();
        }
    }, 10000);
}