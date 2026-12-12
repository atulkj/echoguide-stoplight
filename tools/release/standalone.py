"""Standalone copies of the two pages, to open as local files with no web server (used by make_local.py).

    build(dest, version)  ->  writes dest/standalone/echoguide-<version>.html, echo-stoplight-<version>.html, privacy.html

Each file is the built page from dest/site with every script put inside the file, unchanged. The only differences:
  - links between the pages point at the files beside them, and the ASE images are loaded from ../site/images/
    (so the files work inside a downloaded copy of this repository; Echo Stoplight alone also works as a single file,
    without the ASE table pictures);
  - a Content-Security-Policy in the page: nothing can be loaded from, or sent to, any address (connect-src 'none',
    images only from local files), and only the scripts in the file can run (script-src lists each one's SHA-256);
  - the usage counter (src/count.js) is left out: the pages use it only where it is loaded;
  - with contact given, the feedback address shown is that one (for a copy hosted inside an organization).
"""
import base64, hashlib, os, re

# script-src lists the SHA-256 of each script in the file (Dec 9, 2026), so only those exact scripts can run: text that
# reached the page as HTML could not run as script. Styles stay 'unsafe-inline' (the pages use style attributes).
CSP = ("default-src 'none'; script-src %s; style-src 'unsafe-inline'; img-src file: data:; "
       "connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
def csp(html):
    scripts = re.findall(r"<script>(.*?)</script>", html, flags=re.S)
    assert scripts and len(scripts) == html.count("<script"), "a script tag with attributes"
    return CSP % " ".join("'sha256-%s'" % base64.b64encode(hashlib.sha256(x.encode("utf-8")).digest()).decode() for x in dict.fromkeys(scripts))

def page_of(site, path, first="", links=(), contact=None, data_fix=None):
    """The built page site/<path> with every script put inside it, links replaced, and its own CSP (first: extra
    markup put at the top of <head>, inside the CSP's hashes)."""
    html = open(os.path.join(site, path)).read()
    def inline(m):
        if m.group(1) == "/js/src/count.js":  # the usage counter is left out of the standalone pages (Dec 9, 2026)
            return ""
        js = open(os.path.join(site, m.group(1).lstrip("/"))).read()
        assert "</script" not in js.lower(), m.group(1)
        if data_fix: js = data_fix(m.group(1), js)
        return "<script>\n" + js + "\n</script>"
    html, n = re.subn(r'<script src="(/js/[^"?]+)\?h=[0-9a-f]+"></script>', inline, html)
    assert n and "<script src=" not in html, path
    for a, b in links:
        html = html.replace(a, b)
    if contact:
        assert "echoguide.feedback@gmail.com" in html, path
        html = html.replace("echoguide.feedback@gmail.com", contact)
    assert "EchoCount = " not in html and "/api/hit" not in html, path
    assert html.count("<head>") == 1
    html = html.replace("<head>", "<head>\n__CSP__" + first, 1)
    return html.replace("__CSP__", f'<meta http-equiv="Content-Security-Policy" content="{csp(html)}">', 1)

def build(dest, version, contact=None):
    site, out = os.path.join(dest, "site"), os.path.join(dest, "standalone")
    os.makedirs(out, exist_ok=True)
    tag = re.sub(r"[^a-z0-9]+", "-", version.lower()).strip("-")
    main, sl = f"echoguide-{tag}.html", f"echo-stoplight-{tag}.html"
    def fix(name, js):
        if name.endswith("/main-data.js"):
            assert '"images/' in js
            js = js.replace('"images/', '"../site/images/')
        return js
    links = (('href="/stoplight/privacy/"', 'href="privacy.html"'), ('href="/stoplight/"', f'href="{sl}"'), ('href="/"', f'href="{main}"'))
    page = lambda path, first="": page_of(site, path, first, links, contact, fix)
    local = '\n<script>window.EchoLocal = { home: "%s", images: "../site/images/" };</script>' % main
    open(os.path.join(out, main), "w").write(page("index.html"))
    open(os.path.join(out, sl), "w").write(page("stoplight/index.html", local))
    pv = page(os.path.join("stoplight", "privacy", "index.html"))  # its one script (the look switch) goes inside the file too
    open(os.path.join(out, "privacy.html"), "w").write(pv)
    return [main, sl, "privacy.html"]
