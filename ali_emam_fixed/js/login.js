import {
  auth,
  signInWithEmail,
  signInWithGoogle,
  resetPassword
} from "./firebase-config.js";

function showToast(message, type = "success") {
  if (window.UI?.toast) {
    window.UI.toast(message, type);
  } else if (window.showToast) {
    window.showToast(message, type);
  } else {
    console[type === "error" ? "error" : "log"](message);
  }
}

function redirectAfterAuth() {
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get("redirect");
  window.location.href = redirect || "profile.html";
}

function setError(input, message) {
  const group = input?.closest(".form-group");
  const error = group?.querySelector(".form-error");
  if (!input || !error) return;
  input.classList.toggle("error", Boolean(message));
  error.textContent = message || "";
  error.classList.toggle("show", Boolean(message));
}

function clearErrors(form) {
  form.querySelectorAll(".form-input").forEach(input => input.classList.remove("error"));
  form.querySelectorAll(".form-error").forEach(error => {
    error.textContent = "";
    error.classList.remove("show");
  });
}

function parseAuthError(error) {
  const code = error?.code || "";
  if (code.includes("invalid-credential")) return "Incorrect email or password.";
  if (code.includes("user-not-found")) return "No account found with this email.";
  if (code.includes("wrong-password")) return "Incorrect password.";
  if (code.includes("too-many-requests")) return "Too many attempts. Please try again later.";
  if (code.includes("popup-closed-by-user")) return "Google sign-in was cancelled.";
  return error?.message || "Login failed. Please try again.";
}

document.addEventListener("DOMContentLoaded", () => {
  if (auth.currentUser) {
    redirectAfterAuth();
    return;
  }

  const form = document.getElementById("loginForm");
  const googleBtn = document.getElementById("google-login-btn");
  const forgotBtn = document.getElementById("forgot-password-link");

  if (googleBtn) {
    googleBtn.addEventListener("click", async () => {
      const previous = googleBtn.innerHTML;
      googleBtn.disabled = true;
      googleBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Connecting...';

      try {
        await signInWithGoogle();
        showToast("Google login successful", "success");
        redirectAfterAuth();
      } catch (error) {
        console.error("Google login failed:", error);
        showToast(parseAuthError(error), "warning");
      } finally {
        googleBtn.disabled = false;
        googleBtn.innerHTML = previous;
      }
    });
  }

  if (forgotBtn) {
    forgotBtn.addEventListener("click", async (event) => {
      event.preventDefault();
      const emailInput = document.getElementById("email");
      const email = emailInput?.value.trim();

      if (!email) {
        setError(emailInput, "Enter your email first to reset password.");
        return;
      }

      try {
        await resetPassword(email);
        showToast("Password reset email sent", "success");
      } catch (error) {
        console.error("Reset password failed:", error);
        showToast(parseAuthError(error), "warning");
      }
    });
  }

  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(form);

    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberInput = document.getElementById("remember");
    const submitBtn = form.querySelector('button[type="submit"]');

    const email = emailInput?.value.trim() || "";
    const password = passwordInput?.value || "";
    let hasError = false;

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError(emailInput, "Please enter a valid email address.");
      hasError = true;
    }

    if (password.length < 6) {
      setError(passwordInput, "Password must be at least 6 characters.");
      hasError = true;
    }

    if (hasError) return;

    const previous = submitBtn?.innerHTML || "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Signing in...';
    }

    try {
      await signInWithEmail({
        email,
        password,
        remember: Boolean(rememberInput?.checked)
      });
      showToast("Login successful", "success");
      redirectAfterAuth();
    } catch (error) {
      console.error("Email login failed:", error);
      showToast(parseAuthError(error), "warning");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = previous;
      }
    }
  });
});
