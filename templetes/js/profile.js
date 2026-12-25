document.addEventListener("DOMContentLoaded", async () => {
    const form = document.getElementById("profileForm");
    const message = document.getElementById("profileMessage");
    const setValue = (name, value) => {
        const input = form?.querySelector(`[name="${name}"]`);
        if (input) input.value = value || "";
    };

    try {
        const response = await fetch("/api/me");
        if (response.status === 401) return location.href = "login.html";
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to load profile.");
        const user = result.user;
        setValue("name", user.User_Name);
        setValue("email", user.Email);
        setValue("phone", user.Phone_No);
        setValue("location", user.Location);
        document.getElementById("profileName").textContent = user.User_Name;
    } catch (error) {
        message.textContent = error.message;
    }

    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        message.textContent = "";
        const payload = Object.fromEntries(new FormData(form).entries());
        try {
            const response = await fetch("/api/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const result = await response.json();
            if (response.status === 401) return location.href = "login.html";
            if (!response.ok) throw new Error(result.message || "Unable to update profile.");
            message.textContent = "Profile updated successfully.";
            document.getElementById("profileName").textContent = payload.name;
        } catch (error) {
            message.textContent = error.message;
        }
    });
});
