const resetForm = document.getElementById("resetForm");
const resetButton = document.getElementById("resetButton");
const resetMessage = document.getElementById("resetMessage");

(async function verifyRecoverySession() {
    try {
        const { data: { session }, error } =
            await supabaseClient.auth.getSession();
        if (error) throw error;
        if (!session) {
            resetButton.disabled = true;
            resetMessage.dataset.type = "error";
            resetMessage.textContent =
                "This reset link is invalid or expired. Request a new one.";
        }
    } catch (error) {
        console.error("Unable to verify password recovery session:", error);
        resetButton.disabled = true;
        resetMessage.dataset.type = "error";
        resetMessage.textContent =
            "Unable to verify this reset link. Request a new one.";
    }
})();

resetForm.addEventListener("submit", async event => {
    event.preventDefault();

    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    if (newPassword !== confirmPassword) {
        resetMessage.dataset.type = "error";
        resetMessage.textContent = "The passwords do not match.";
        return;
    }

    resetButton.disabled = true;
    resetButton.textContent = "Updating...";
    try {
        const { error } = await supabaseClient.auth.updateUser({
            password: newPassword
        });
        if (error) throw error;

        resetMessage.dataset.type = "success";
        resetMessage.textContent = "Password updated. Redirecting to login...";
        await supabaseClient.auth.signOut();
        window.setTimeout(() => {
            window.location.replace("login.html");
        }, 1000);
    } catch (error) {
        console.error("Password update failed:", error);
        resetMessage.dataset.type = "error";
        resetMessage.textContent =
            "Unable to update the password. Request a fresh reset link.";
        resetButton.disabled = false;
        resetButton.textContent = "Update password";
    }
});
