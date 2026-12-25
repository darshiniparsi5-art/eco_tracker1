function showAuthMessage(message, isError = false) {
    let element = document.getElementById("formMessage");
    if (!element) {
        element = document.createElement("p");
        element.id = "formMessage";
        element.setAttribute("role", "status");
        document.querySelector(".auth-form")?.append(element);
    }
    element.textContent = message;
    element.style.color = isError ? "#b42318" : "#47734b";
}

function formValue(form, name) {
    return form.querySelector(`[name="${name}"]`)?.value.trim() || "";
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: formValue(loginForm, "email"),
                    password: loginForm.querySelector('[name="password"]').value
                })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Login failed.");
            location.href = result.user.Role === "admin" ? "admin_dashboard.html" : "dashboard.html";
        } catch (error) {
            showAuthMessage(error.message || "Unable to sign in.", true);
        }
    });
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const password = registerForm.querySelector('[name="password"]').value;
        if (password !== registerForm.querySelector('[name="confirmPassword"]').value) {
            showAuthMessage("Passwords do not match.", true);
            return;
        }
        try {
            const response = await fetch("/api/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formValue(registerForm, "name"),
                    email: formValue(registerForm, "email"),
                    password,
                    phone: formValue(registerForm, "phone"),
                    location: formValue(registerForm, "location")
                })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Registration failed.");
            showAuthMessage("Registered successfully. Redirecting to login.");
            setTimeout(() => { location.href = "login.html"; }, 700);
        } catch (error) {
            showAuthMessage(error.message || "Unable to register.", true);
        }
    });
}

document.getElementById("logoutButton")?.addEventListener("click", async (event) => {
    event.preventDefault();
    try {
        const response = await fetch("/api/logout", { method: "POST" });
        if (!response.ok) throw new Error("Unable to log out.");
        location.href = "login.html";
    } catch (error) {
        alert(error.message);
    }
});
