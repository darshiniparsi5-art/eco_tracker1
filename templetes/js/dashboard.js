document.addEventListener("DOMContentLoaded", async () => {
    try {
        const userResponse = await fetch("/api/me");
        if (userResponse.status === 401) return location.href = "login.html";
        const userResult = await userResponse.json();
        if (!userResponse.ok) throw new Error(userResult.message || "Unable to load account.");
        const userName = document.getElementById("userName");
        if (userName) userName.textContent = userResult.user.User_Name || "User";
        const adminLink = document.getElementById("adminLink");
        if (adminLink) adminLink.hidden = userResult.user.Role !== "admin";

        const response = await fetch("/api/dashboard");
        if (response.status === 401) return location.href = "login.html";
        const totals = await response.json();
        if (!response.ok) throw new Error(totals.message || "Unable to load dashboard.");
        const values = {
            totalCarbon: `${Number(totals.totalCarbon).toFixed(2)} kg CO₂`,
            totalElectricity: `${Number(totals.totalElectricity).toFixed(2)} kWh`,
            totalWater: `${Number(totals.totalWater).toFixed(2)} L`,
            totalWaste: `${Number(totals.totalWaste).toFixed(2)} kg`,
            totalRecycled: `${Number(totals.totalRecycled).toFixed(2)} kg recycled`
        };
        for (const [id, value] of Object.entries(values)) {
            const element = document.getElementById(id);
            if (element) element.textContent = value;
        }
    } catch (error) {
        console.error("Dashboard load error:", error);
    }
});
