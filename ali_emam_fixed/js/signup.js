import {
  auth,
  signUpWithEmail,
  signInWithGoogle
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

function redirectAfterSignup() {
  window.location.href = "profile.html";
}

function setFieldState(input, message = "") {
  const group = input?.closest(".form-group");
  const error = group?.querySelector(".form-error");
  if (!input || !error) return;
  input.classList.toggle("error", Boolean(message));
  error.textContent = message;
  error.classList.toggle("show", Boolean(message));
}

function evaluateStrength(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  const map = [
    { label: "Very weak", color: "#c0392b", width: "18%" },
    { label: "Weak", color: "#e67e22", width: "38%" },
    { label: "Medium", color: "#d4a017", width: "62%" },
    { label: "Strong", color: "#2d7a4f", width: "82%" },
    { label: "Very strong", color: "#1f8a5b", width: "100%" }
  ];

  return map[Math.min(score, map.length - 1)];
}

function parseAuthError(error) {
  const code = error?.code || "";
  if (code.includes("email-already-in-use")) return "This email already has an account.";
  if (code.includes("invalid-email")) return "Please enter a valid email address.";
  if (code.includes("weak-password")) return "Use a stronger password with at least 6 characters.";
  if (code.includes("popup-closed-by-user")) return "Google sign-up was cancelled.";
  return error?.message || "Sign up failed. Please try again.";
}

document.addEventListener("DOMContentLoaded", () => {
  if (auth.currentUser) {
    redirectAfterSignup();
    return;
  }

  const form = document.getElementById("signupForm");
  const passwordInput = document.getElementById("password");
  const confirmPasswordInput = document.getElementById("confirm-password");
  const strengthBar = document.getElementById("strength-bar");
  const strengthLabel = document.getElementById("strength-label");
  const googleBtn = document.getElementById("google-signup-btn");

  if (passwordInput && strengthBar && strengthLabel) {
    passwordInput.addEventListener("input", () => {
      const strength = evaluateStrength(passwordInput.value);
      strengthBar.style.width = passwordInput.value ? strength.width : "0%";
      strengthBar.style.background = strength.color;
      strengthLabel.textContent = passwordInput.value ? strength.label : "";
      strengthLabel.style.color = strength.color;
    });
  }

  if (googleBtn) {
    googleBtn.addEventListener("click", async () => {
      const previous = googleBtn.innerHTML;
      googleBtn.disabled = true;
      googleBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Connecting...';

      try {
        await signInWithGoogle();
        showToast("Google sign-up successful", "success");
        redirectAfterSignup();
      } catch (error) {
        console.error("Google sign-up failed:", error);
        showToast(parseAuthError(error), "warning");
      } finally {
        googleBtn.disabled = false;
        googleBtn.innerHTML = previous;
      }
    });
  }

  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const nameInput = document.getElementById("full-name");
    const emailInput = document.getElementById("email");
    const termsInput = document.getElementById("terms");
    const submitBtn = form.querySelector('button[type="submit"]');

    [nameInput, emailInput, passwordInput, confirmPasswordInput].forEach(input => setFieldState(input, ""));

    const name = nameInput?.value.trim() || "";
    const email = emailInput?.value.trim() || "";
    const password = passwordInput?.value || "";
    const confirmPassword = confirmPasswordInput?.value || "";
    let hasError = false;

    if (name.length < 3) {
      setFieldState(nameInput, "Please enter your full name.");
      hasError = true;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setFieldState(emailInput, "Please enter a valid email address.");
      hasError = true;
    }

    if (password.length < 6) {
      setFieldState(passwordInput, "Password must be at least 6 characters.");
      hasError = true;
    }

    if (password !== confirmPassword) {
      setFieldState(confirmPasswordInput, "Passwords do not match.");
      hasError = true;
    }

    if (!termsInput?.checked) {
      showToast("Please accept the terms to continue.", "warning");
      hasError = true;
    }

    if (hasError) return;

    const previous = submitBtn?.innerHTML || "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Creating account...';
    }

    try {
      await signUpWithEmail({ name, email, password });
      showToast("Account created successfully", "success");
      redirectAfterSignup();
    } catch (error) {
      console.error("Signup failed:", error);
      showToast(parseAuthError(error), "warning");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = previous;
      }
    }
  });
});
