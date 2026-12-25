async function adminGet(url) {
    const response = await fetch(url);
    if (response.status === 401) {
        location.href = "login.html";
        throw new Error("Please log in.");
    }
    if (response.status === 403) {
        location.href = "dashboard.html";
        throw new Error("Administrator access required.");
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Unable to load administrator data.");
    return result;
}

document.addEventListener("DOMContentLoaded", async () => {
    try {
        const summary = await adminGet("/api/admin/summary");
        for (const [id, value] of Object.entries(summary)) {
            const element = document.getElementById(id);
            if (element) element.textContent = value;
        }

        const { users } = await adminGet("/api/admin/users");
        const usersBody = document.getElementById("usersTableBody");
        if (usersBody) {
            usersBody.replaceChildren();
            users.forEach((user) => {
                const row = usersBody.insertRow();
                [user.User_ID, user.User_Name, user.Email, user.Phone_No, user.Location, user.Role]
                    .forEach((value) => { row.insertCell().textContent = value || ""; });
            });
        }

        const { records } = await adminGet("/api/admin/records");
        const recordsBody = document.getElementById("recordsTableBody");
        if (recordsBody) {
            recordsBody.replaceChildren();
            records.forEach((record) => {
                const row = recordsBody.insertRow();
                row.dataset.category = record.Category;
                [record.Record_ID, record.User_Name, record.Category, record.Value,
                    record.Record_Date ? new Date(`${record.Record_Date}T00:00:00`).toLocaleDateString() : ""]
                    .forEach((value) => { row.insertCell().textContent = value || ""; });
            });
        }
    } catch (error) {
        const message = document.getElementById("recordMessage");
        if (message) message.textContent = error.message;
        else console.error("Admin dashboard error:", error);
    }

    document.getElementById("categoryFilter")?.addEventListener("change", (event) => {
        const category = event.target.value;
        document.querySelectorAll("#recordsTableBody tr").forEach((row) => {
            row.hidden = category !== "all" && row.dataset.category !== category;
        });
    });
    document.getElementById("userSearch")?.addEventListener("input", (event) => {
        const query = event.target.value.toLowerCase();
        document.querySelectorAll("#usersTableBody tr").forEach((row) => {
            row.hidden = !row.textContent.toLowerCase().includes(query);
        });
    });
    document.getElementById("logoutButton")?.addEventListener("click", async () => {
        const response = await fetch("/api/logout", { method: "POST" });
        if (!response.ok) {
            const result = await response.json();
            throw new Error(result.message || "Unable to log out.");
        }
        location.href = "login.html";
    });
});
