/* dc-lite: renders a Design-canvas component tree with Preact.
   Supports {{ holes }}, sc-if, sc-for, JSX-style event attributes, ref,
   and a React-style logic class (class Component extends DCLogic). */
(function () {
  var P = window.preact, h = P.h;

  function lookup(path, scope) {
    path = path.trim();
    if (path === "true") return true;
    if (path === "false") return false;
    if (path === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var v = scope, parts = path.split(".");
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/, ANY = /\{\{\s*([^}]+?)\s*\}\}/g;
  function str(v) { return v == null ? "" : String(v); }
  function value(raw, scope) {
    var m = raw.match(WHOLE);
    if (m) return lookup(m[1], scope);
    return raw.indexOf("{{") < 0 ? raw : raw.replace(ANY, function (_, p) { return str(lookup(p, scope)); });
  }

  var FORM = { input: 1, textarea: 1 };
  function build(node, scope, out) {
    if (typeof node === "string") {
      out.push(node.indexOf("{{") < 0 ? node : node.replace(ANY, function (_, p) { return str(lookup(p, scope)); }));
      return;
    }
    var tag = node[0], attrs = node[1], kids = node[2], i;
    if (tag === "sc-if") {
      if (value(attrs.value || "", scope)) for (i = 0; i < kids.length; i++) build(kids[i], scope, out);
      return;
    }
    if (tag === "sc-for") {
      var list = value(attrs.list || "", scope) || [], as = attrs.as || "item";
      for (var n = 0; n < list.length; n++) {
        var s = Object.create(scope); s[as] = list[n]; s.$index = n;
        for (i = 0; i < kids.length; i++) build(kids[i], s, out);
      }
      return;
    }
    if (tag === "dc-import") return;
    var props = {};
    for (var k in attrs) {
      if (k.indexOf("hint-") === 0) continue;
      var v = value(attrs[k], scope), name = k;
      if (/^on[A-Z]/.test(k)) {
        if (k === "onChange" && FORM[tag]) name = "onInput";
        if (typeof v !== "function") continue;
      }
      if (k === "class") name = "class";
      if (typeof v === "boolean" && /^(disabled|checked|selected|readonly|required|hidden|multiple)$/.test(k)) { props[name] = v; continue; }
      props[name] = v;
    }
    var children = [];
    for (i = 0; i < kids.length; i++) build(kids[i], scope, children);
    out.push(h.apply(null, [tag, props].concat(children)));
  }

  function DCLogic(props) { P.Component.call(this, props); }
  DCLogic.prototype = Object.create(P.Component.prototype);
  DCLogic.prototype.constructor = DCLogic;
  DCLogic.prototype.renderVals = function () { return {}; };
  DCLogic.prototype.render = function () {
    var out = [];
    build(window.__DC_TREE__, this.renderVals() || {}, out);
    return out[0];
  };

  var src = document.getElementById("dc-logic").textContent;
  var Component = new Function("DCLogic", src + "\n;return Component;")(DCLogic);
  P.render(h(Component, window.__DC_PROPS__ || {}), document.getElementById("app"));
})();
