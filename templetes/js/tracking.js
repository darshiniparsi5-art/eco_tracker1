const trackingForms = {
    carbonForm: "/api/carbon",
    electricityForm: "/api/electricity",
    waterForm: "/api/water",
    wasteForm: "/api/waste"
};

document.addEventListener("DOMContentLoaded", async () => {
    const form = document.querySelector("form[id]");
    const endpoint = trackingForms[form?.id];
    if (!form || !endpoint) return;

    const message = document.createElement("p");
    message.id = "formMessage";
    message.setAttribute("role", "status");
    form.append(message);

    try {
        const response = await fetch("/api/me");
        if (response.status === 401) return location.href = "login.html";
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load account.");
        const userName = document.querySelector(".dashboard-user strong");
        if (userName) userName.textContent = result.user.User_Name;

        const summaryResponse = await fetch("/api/dashboard");
        const summary = await summaryResponse.json();
        if (!summaryResponse.ok) throw new Error(summary.message || "Unable to load tracking totals.");
        const metric = {
            carbonForm: [summary.totalCarbon, "kg CO₂"],
            electricityForm: [summary.totalElectricity, "kWh"],
            waterForm: [summary.totalWater, "L"],
            wasteForm: [summary.totalWaste, "kg"]
        }[form.id];
        const formatted = `${Number(metric[0]).toFixed(2)} ${metric[1]}`;
        const total = document.querySelector(".tracking-total strong");
        const insight = document.querySelector(".insight-panel strong");
        if (total) total.textContent = formatted;
        if (insight) insight.textContent = formatted;
    } catch (error) {
        message.textContent = error.message || "Unable to load account.";
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        message.textContent = "";
        const submit = form.querySelector('[type="submit"]');
        if (submit) submit.disabled = true;
        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
            });
            const result = await response.json();
            if (response.status === 401) return location.href = "login.html";
            if (!response.ok) throw new Error(result.message || "Could not save record.");
            message.textContent = "Record saved successfully.";
            form.reset();
            document.getElementById("summaryUnits")?.replaceChildren("0.00 kWh");
            document.getElementById("waterSummary")?.replaceChildren("0.0 L");
            document.getElementById("recyclingRate")?.replaceChildren("0%");
            const recyclingBar = document.getElementById("recyclingBar");
            if (recyclingBar) recyclingBar.style.width = "0%";
            document.getElementById("totalEmission")?.replaceChildren("0.00 kg CO₂");
        } catch (error) {
            message.textContent = error.message || "Could not save record.";
        } finally {
            if (submit) submit.disabled = false;
        }
    });
});
