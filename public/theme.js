const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  let choice = "system";
  try {
    choice = localStorage.familyTheme || "system";
  } catch {}
  const root = document.documentElement;
  root.dataset.choice = choice;
  root.dataset.theme = ["light", "dark"].includes(choice)
    ? choice
    : systemTheme.matches
      ? "dark"
      : "light";
}
applyTheme();
systemTheme.addEventListener("change", applyTheme);
window.addEventListener("familytheme", applyTheme);
