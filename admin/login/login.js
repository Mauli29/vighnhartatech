const loginForm = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");
const message = document.getElementById("message");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
const forgotPassword = document.getElementById("forgotPassword");

function showMessage(text, type) {
    message.textContent = text;
    message.dataset.type = type || "";
}

async function findActiveAdmin(userId) {
    const { data, error } = await supabaseClient
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .eq("is_active", true)
        .maybeSingle();

    return { admin: data, error };
}

(async function checkExistingSession() {
    try {
        const { data: { session }, error } =
            await supabaseClient.auth.getSession();
        if (error) throw error;
        if (!session) return;

        const { admin, error: adminError } =
            await findActiveAdmin(session.user.id);
        if (adminError) throw adminError;

        if (admin) {
            window.location.replace("../dashboard/dashboard.html");
            return;
        }
        await supabaseClient.auth.signOut();
    } catch (error) {
        console.error("Unable to verify the existing admin session:", error);
        showMessage("Unable to verify your session. Please try again.", "error");
    }
})();

loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    loginBtn.disabled = true;
    loginBtn.textContent = "Please wait...";
    showMessage("", "");

    try {
        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        const { admin, error: adminError } =
            await findActiveAdmin(data.user.id);
        if (adminError || !admin) {
            await supabaseClient.auth.signOut();
            throw adminError || new Error("This account is not authorized.");
        }

        showMessage("Login successful.", "success");
        window.location.replace("../dashboard/dashboard.html");
    } catch (error) {
        console.error("Admin login failed:", error);
        showMessage(
            error.message === "This account is not authorized."
                ? "This account is not authorized for admin access."
                : "Login failed. Check your credentials and try again.",
            "error"
        );
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Login to Dashboard";
    }
});

togglePassword.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    togglePassword.textContent = show ? "Hide" : "Show";
    togglePassword.setAttribute("aria-pressed", String(show));
});

forgotPassword.addEventListener("click", async () => {
    if (!emailInput.value.trim() || !emailInput.checkValidity()) {
        emailInput.focus();
        showMessage("Enter a valid email address to request a reset link.", "error");
        return;
    }

    forgotPassword.disabled = true;
    try {
        const redirectTo = new URL("reset-password.html", window.location.href).href;
        const { error } = await supabaseClient.auth.resetPasswordForEmail(
            emailInput.value.trim(),
            { redirectTo }
        );
        if (error) throw error;
        showMessage(
            "If the account is eligible, a password reset link will be sent.",
            "success"
        );
    } catch (error) {
        console.error("Password reset request failed:", error);
        showMessage("Unable to request a reset link. Try again later.", "error");
    } finally {
        forgotPassword.disabled = false;
    }
});