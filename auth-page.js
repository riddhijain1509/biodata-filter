import { normalizeMobileNumber } from "./auth-client.js?v=20261019-auth";
import { recordVisitor } from "./supabase-client.js";

const page = document.body.dataset.authPage;
const form = document.querySelector("#authForm");
const status = document.querySelector("#authStatus");
const submitButton = form?.querySelector('button[type="submit"]');
const VISITOR_ACCESS_KEY = "globalristey_visitor_access";

initialize();

function initialize() {}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setSubmitting(true);
  showStatus("", "");

  try {
    if (page === "signup") await signup();
  } catch (error) {
    showStatus(error.message || "Something went wrong. Please try again.", "error");
  } finally {
    setSubmitting(false);
  }
});

async function signup() {
  const fullName = fieldValue("fullName");
  const legacyFirstName = fieldValue("firstName");
  const legacyLastName = fieldValue("lastName");
  const countryCode = fieldValue("countryCode") || "+91";
  const phone = normalizeMobileNumber(`${countryCode}${fieldValue("mobileNumber")}`);

  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = fullName
    ? (nameParts.length > 1 ? nameParts.slice(0, -1).join(" ") : nameParts[0])
    : legacyFirstName;
  const lastName = fullName
    ? (nameParts.length > 1 ? nameParts[nameParts.length - 1] : nameParts[0])
    : legacyLastName;

  if (!firstName || !lastName) throw new Error("Enter your full name.");
  await recordVisitor({ firstName, lastName, phoneNumber: phone });
  window.localStorage.setItem(VISITOR_ACCESS_KEY, "true");
  form.reset();
  showStatus("Thank you. Opening profiles…", "success");
  window.setTimeout(() => window.location.replace(new URL("./search.html", window.location.href).href), 250);
}

function fieldValue(id) {
  return String(document.querySelector(`#${id}`)?.value || "").trim();
}

function setSubmitting(isSubmitting) {
  if (!submitButton) return;
  submitButton.disabled = isSubmitting;
  submitButton.dataset.originalText ||= submitButton.textContent;
  submitButton.textContent = isSubmitting
    ? "Please wait…"
    : submitButton.dataset.originalText;
}

function showStatus(message, type) {
  if (!status) return;
  status.textContent = message;
  status.className = `auth-status${type ? ` ${type}` : ""}`;
  status.hidden = !message;
}
