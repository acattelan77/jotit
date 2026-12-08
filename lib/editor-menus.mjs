export function initializeMenus() {
  const menus = [...document.querySelectorAll(".action-menu")];
  const availableItems = menu => [...menu.querySelectorAll("button:not(:disabled), select:not(:disabled)")]
    .filter(item => item.offsetParent);
  const closeMenus = (except, focus = false) => {
    for (const menu of menus) if (menu !== except && menu.open) {
      menu.open = false;
      if (focus) menu.querySelector("summary").focus();
    }
  };
  document.addEventListener("click", event => {
    const menu = event.target.closest(".action-menu");
    closeMenus(menu);
    if (menu && event.target.closest(".menu-panel button")) closeMenus(null, true);
  }, true);
  document.addEventListener("keydown", event => {
    const menu = event.target.closest(".action-menu");
    if (event.key === "Escape" && menus.some(item => item.open)) {
      event.preventDefault(); closeMenus(null, true); return;
    }
    if (!menu || event.target.matches("select, input")) return;
    if (event.target.matches("summary") && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault(); closeMenus(menu); menu.open = true;
      const options = availableItems(menu);
      options[event.key === "ArrowUp" ? options.length - 1 : 0]?.focus(); return;
    }
    if (menu.open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      const options = availableItems(menu), index = options.indexOf(event.target);
      event.preventDefault();
      options[event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus();
    }
  });
  document.addEventListener("focusin", event => { if (!event.target.closest(".action-menu")) closeMenus(); });
}
