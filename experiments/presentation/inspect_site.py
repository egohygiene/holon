"""Serve production bytes only over loopback and exercise one real disclosure."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def inspect(page, origin, axe, *, forced_colors="none", **settings):
    page.emulate_media(forced_colors=forced_colors, **settings)
    page.goto(origin)
    button = page.get_by_role("button", name="Project details", exact=True)
    content = page.get_by_text("Your changes stay local.", exact=True)
    button.wait_for()
    check(not content.is_visible() and button.get_attribute("aria-expanded") == "false", "initial state")
    for _ in range(8):
        page.keyboard.press("Tab")
        if button.evaluate("el => document.activeElement === el"):
            break
    check(button.evaluate("el => el.matches(':focus-visible')"), "button missed in keyboard navigation")
    state = button.evaluate("""el => {
      const style = getComputedStyle(el);
      const host = el.closest("section");
      const token = (role) => getComputedStyle(host).getPropertyValue("--identity-color-" + role).trim();
      const normalize = (value) => {
        const span = document.createElement("span");
        host.append(span);
        span.style.color = value;
        const computed = getComputedStyle(span).color;
        span.remove();
        return computed;
      };
      return {
        focus: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
        color_match: style.color === normalize(token('accent-ink')) &&
          style.backgroundColor === normalize(token('accent')) &&
          getComputedStyle(host).backgroundColor === normalize(token('surface')),
        accent: style.backgroundColor,
        fits: document.documentElement.scrollWidth <= window.innerWidth &&
          el.getBoundingClientRect().height >= 44,
        motion: [style, getComputedStyle(host)].some(s => s.animationName !== 'none' ||
          s.transitionDuration.split(',').some(x => parseFloat(x) > 0))
      }
    }""")
    check(state["focus"] and state["fits"], f"focus or layout {state}")
    if forced_colors == "none":
        check(state["color_match"], f"palette mapping {state}")
    if settings["reduced_motion"] == "reduce":
        check(not state["motion"], "component motion under reduced motion")
    page.keyboard.press("Enter")
    content.wait_for()
    check(button.get_attribute("aria-expanded") == "true", "expanded state")
    check(button.evaluate("""el => {
      const panel = document.getElementById(el.getAttribute("aria-controls"));
      return panel && panel.textContent.includes("Your changes stay local.");
    }"""), "disclosure controls the wrong element")
    page.add_script_tag(path=str(axe))
    violations = page.evaluate("""async () => (await axe.run(document, {
      runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
    })).violations.map(rule => rule.id)""")
    check(not violations, f"axe violations {violations}")
    page.keyboard.press("Space")
    content.wait_for(state="hidden")
    check(button.get_attribute("aria-expanded") == "false", "collapse failed")
    if forced_colors == "none":
        # Change only the Identity input. The component must pick up the consumer value.
        page.add_style_tag(content=":root { --identity-color-accent: #27418a }")
        page.wait_for_function("""() => getComputedStyle(document.querySelector('button'))
          .backgroundColor === 'rgb(39, 65, 138)'""")
    return state["accent"]


def exercise(site, browser):
    axe = site / "node_modules/axe-core/axe.min.js"
    conditions = {
        "light": dict(color_scheme="light", reduced_motion="no-preference"),
        "dark": dict(color_scheme="dark", reduced_motion="reduce"),
        "high_contrast": dict(color_scheme="light", contrast="more", reduced_motion="reduce"),
        "forced_colors": dict(color_scheme="light", forced_colors="active", reduced_motion="reduce"),
    }
    handler = partial(QuietHandler, directory=str(site / "dist"))
    accents = {}
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05})
        thread.start()
        try:
            origin = f"http://127.0.0.1:{server.server_port}/"
            for mode, settings in conditions.items():
                width = 320 if mode in {"dark", "high_contrast"} else 1024
                page = browser.new_page(viewport={"width": width, "height": 780})
                try:
                    page.set_default_timeout(5000)
                    accents[mode] = inspect(page, origin, axe, **settings)
                finally:
                    page.close()
        finally:
            server.shutdown()
            thread.join()
    check(accents["dark"] != accents["light"], "scheme selection has no effect")
    return {"keyboard_and_focus": "passed", "axe_violations": 0, "accent_by_mode": accents}
