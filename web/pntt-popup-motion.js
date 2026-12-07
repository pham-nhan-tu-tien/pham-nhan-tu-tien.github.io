/* Transitions for PNTT game surfaces; no event, focus or game-state changes. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const ease = "cubic-bezier(.22,.65,.28,1)";
  const surface = [
    ".hud-popup", ".hud-encounter", ".hud-noi", ".ui-modal", ".ui-popup",
    ".ui-side-popover-body", ".ui-hover-tip", ".ppl-card-pop", ".tran-pop",
    ".tui-tran", ".mod-pop", ".mod-kit-pop", ".nk-pop", ".dp-quy-pop", ".fam-apt-pop",
    ".qm-sheet", ".qm-chore-sheet", ".qm-fish-sheet", ".qm-kids-sheet", ".qm-skip-pop",
    ".qm-alert", ".realm-alert", ".hud-error-toast", ".cap-nhat-toast", ".fam-toast",
    ".vkt-heaven-note", ".pn-boot-error", ".mod-fab-menu", ".mod-panel", ".mod-dai-pop",
    ".hud-giua.tong-ket", ".hud-goi-y", ".hud-vung-pop", ".mo-dau-goc-bang",
    ".ung-ho-qr-khung", ".realm-intro", ".realm-opp-notice", ".realm-summary",
    ".realm-legend", ".ui-map-notes", ".km-hien-thi-pop", ".qm-cs-pop",
    ".ui-help-pop", ".ui-multi-select-pop", "[role=dialog]", "[role=alertdialog]",
    "dialog", "[popover]", ".ui-popup-backdrop", "#hud > .hud-man", ".lang-pick", ".mo-dau"
  ].join(",");
  const excluded = ".pn-ket-dan-film,.pn-tiger-film,.pntt-coronation,#pntt-royal-trial,.pn-popup-ghost";
  const story = ".hud-encounter";
  const text = (el) => el?.textContent?.trim() || "";
  const entries = new Map(), exits = new Set(), animation = new WeakMap();
  let pending = 0;
  const visible = (el) => el.isConnected && !el.hidden &&
    (!el.matches("dialog") || el.open) &&
    (!el.hasAttribute("popover") || el.matches(":popover-open")) &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  const ownsFrame = (el) => el.matches(surface) && !el.closest(excluded) &&
    !el.matches("dialog:has(> .vkt-heaven-note)") &&
    !el.parentElement?.closest(".ui-modal,.ui-popup,.ui-side-popover-body,.lang-pick,.mo-dau");
  const dimmer = (el) => el.matches(".ui-popup-backdrop,.hud-man");
  const mainSignature = (el) => el.matches(story)
    ? text(el.querySelector(":scope > p")) + "|" + text(el.querySelector(":scope > .hud-noi-dau > .ten")) +
      "|" + [...el.querySelectorAll(":scope > ol .lua-chon-nut button")].map(button => text(button).split(" · ")[0]).join("|")
    : text(el.querySelector(":scope > .ui-modal-head .ui-modal-title,:scope > .hud-popup-dau h2,:scope > h2,:scope > h3")) +
      "|" + text(el.querySelector("[role=tab][aria-selected=true]"));
  function animate(el, frames, duration) {
    if (reduce.matches || !el.animate) return;
    animation.get(el)?.cancel();
    const effect = el.animate(frames, { duration, easing:ease });
    animation.set(el, effect);
    effect.addEventListener("finish", () => {
      if (animation.get(el) === effect) animation.delete(el);
    }, {once:true});
    return effect;
  }
  function capture(el, state) {
    if (el.matches(".lang-pick,.mo-dau")) return;
    const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
    if (!rect.width || !rect.height) return;
    state.rect = rect;
    state.scroll = [el.scrollTop,el.scrollLeft];
    let layer = 110;
    for (let ancestor = el; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      layer = Math.max(layer, Number(getComputedStyle(ancestor).zIndex) || 0);
    }
    state.layer = layer;
    state.backdrop = dimmer(el) ? style.background : null;
    state.parent = el.parentElement;
  }
  function leave(el, state) {
    if (reduce.matches || !state.rect || exits.size >= 8) return;
    // Only a visual copy fades; the real popup and its focus handlers close normally.
    const copy = el.cloneNode(true), r = state.rect;
    copy.classList.add("pn-popup-ghost");
    copy.inert = true;
    copy.setAttribute("aria-hidden","true");
    copy.removeAttribute("popover");
    copy.removeAttribute("hidden");
    if (copy.matches("dialog")) copy.setAttribute("open","");
    copy.removeAttribute("id");
    for (const child of copy.querySelectorAll("[id],video,audio,iframe,script")) {
      if (child.matches("video,audio,iframe,script")) child.remove();
      else child.removeAttribute("id");
    }
    // Keep ancestry for theme and typography, but take the ghost out of the layout.
    const parent = state.parent?.isConnected && !state.parent.closest(excluded) ? state.parent : document.body;
    const props = {position:"fixed",inset:"auto",top:r.top+"px",left:r.left+"px",width:r.width+"px",
      height:r.height+"px",margin:"0",transform:"none",translate:"none",scale:"none",rotate:"none",
      "z-index":String(state.layer),"pointer-events":"none","box-sizing":"border-box",
      "max-width":"none","max-height":"none",visibility:"visible",display:dimmer(el)?"block":""};
    if (dimmer(el) && state.backdrop) props.background = state.backdrop;
    for (const [key,val] of Object.entries(props)) if (val) copy.style.setProperty(key,val,"important");
    parent.append(copy);
    copy.scrollTop = state.scroll[0];
    copy.scrollLeft = state.scroll[1];
    exits.add(copy);
    const done = () => { exits.delete(copy); copy.remove(); };
    animate(copy,[{opacity:.86},{opacity:0}],dimmer(el)?150:200)?.addEventListener("finish",done,{once:true});
    setTimeout(done,260);
  }
  function inspect(el) {
    const state = entries.get(el);
    if (!ownsFrame(el) || !visible(el)) {
      if (state) { entries.delete(el); leave(el,state); }
      return;
    }
    const signature = mainSignature(el);
    if (!state) {
      const state = {signature};
      entries.set(el,state);
      capture(el,state);
      if (el.matches(".lang-pick,.mo-dau")) {
        const panel=el.querySelector(".lang-pick-box,.mo-dau-noi-dung");
        // Keep the backdrop solid; otherwise the unready map shows through.
        if(panel)animate(panel,[{opacity:0},{opacity:1}],300);
        return;
      }
      const quiet = dimmer(el) || el.matches(".ui-hover-tip");
      animate(el,quiet?[{opacity:0},{opacity:1}]:
        [{opacity:0,translate:"0 5px"},{opacity:1,translate:"0 0"}],quiet?300:240);
      return;
    }
    if (signature !== state.signature) {
      const parts = el.matches(story)
        ? el.querySelectorAll(":scope > p,:scope > ol,:scope > .thoai")
        : [el.querySelector(":scope > .ui-modal-body,:scope > .hud-popup-than,[role=tabpanel]") || el];
      for (const part of parts) animate(part,[{opacity:.52,translate:"0 3px"},{opacity:1,translate:"0 0"}],220);
      state.signature = signature;
      capture(el,state);
    }
  }
  const dirty = new Set();
  function queue(el) {
    if (el && !el.closest(excluded)) dirty.add(el);
    if (!pending && dirty.size) pending = requestAnimationFrame(() => {
      pending = 0;
      for (const el of dirty) inspect(el);
      dirty.clear();
    });
  }
  function relevant(node) {
    if (node.nodeType !== 1 || node.closest(excluded)) return;
    if (node.matches(surface)) queue(node);
    for (const el of node.querySelectorAll(surface)) queue(el);
  }
  new MutationObserver(records => {
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (!target || target.closest(excluded)) continue;
      const panel = target.closest(surface);
      if (panel) queue(panel);
      if (record.type === "childList") {
        for (const node of record.addedNodes) relevant(node);
        for (const node of record.removedNodes) relevant(node);
      }
    }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:["open","hidden","class","aria-selected"]});
  document.addEventListener("toggle",event => {
    if (event.target instanceof Element && event.target.matches(surface)) queue(event.target);
  },true);
  function refresh() { for (const [el,state] of entries) if (el.isConnected) capture(el,state); }
  for (const event of ["pointerdown","keydown","resize"]) addEventListener(event,refresh,{capture:true,passive:true});
  reduce.addEventListener?.("change",() => {
    if (!reduce.matches) return;
    for (const el of exits) el.remove();
    exits.clear();
    for (const el of entries.keys()) animation.get(el)?.cancel();
  });
  relevant(document.body);
})();
