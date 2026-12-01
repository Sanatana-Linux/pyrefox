// Haxe port of firefox/JS/quick_tabs_search.uc.js (spike).
// Haxe has no async/await, so the async paths are written as Promise chains.
import js.Browser.window;
import js.Browser.document;
import js.lib.Promise;

typedef Opts = {enabled:Bool, key:String, modifiers:String, menuEnabled:Bool};

extern class PrefBranch {
	function getBoolPref(name:String, ?fallback:Bool):Bool;
	function getStringPref(name:String, ?fallback:String):String;
	function addObserver(domain:String, observer:Dynamic):Void;
	function removeObserver(domain:String, observer:Dynamic):Void;
}

@:native("Services") extern class Services {
	static var prefs:PrefBranch;
	static var scriptSecurityManager:Dynamic;
}

@:native("ChromeUtils") extern class ChromeUtils {
	static function defineESModuleGetters(target:Dynamic, modules:Dynamic):Void;
}

// Chrome-window globals (gBrowser, gContextMenu, the QuickTabs host).
@:native("window") extern class Win {
	static var gBrowser:Dynamic;
	static var gContextMenu:Dynamic;
	static var QuickTabs:Dynamic;
	static var QuickTabsSearch:Dynamic;
}

class QuickTabsSearch {
	static inline final MENU_ID = "qt-context-search-menuitem";
	static inline final KEY_ID = "qt-key-search-selection";
	static inline final PREF_ROOT = "userchrome.quicktabs.search.";

	static var lazy:Dynamic = {};
	static var currentKeyEl:Dynamic = null;
	static var prefObserver:Dynamic;

	static function readOpts():Opts {
		var o:Opts = {enabled: true, key: "S", modifiers: "accel alt", menuEnabled: true};
		try {
			o.enabled = Services.prefs.getBoolPref(PREF_ROOT + "enabled", o.enabled);
			o.key = Services.prefs.getStringPref(PREF_ROOT + "key", o.key);
			o.modifiers = Services.prefs.getStringPref(PREF_ROOT + "modifiers", o.modifiers);
			o.menuEnabled = Services.prefs.getBoolPref(PREF_ROOT + "menu", o.menuEnabled);
		} catch (e:Dynamic) {}
		return o;
	}

	static function getSelectedText():String {
		try {
			var cm:Dynamic = Win.gContextMenu;
			if (cm != null && cm.isTextSelected == true && cm.selectedText != null && cm.selectedText != "")
				return StringTools.trim(cm.selectedText);
			var browser:Dynamic = Win.gBrowser != null ? Win.gBrowser.selectedBrowser : null;
			if (browser == null || browser.isRemoteBrowser != true) {
				var global:Dynamic = browser != null && browser.documentGlobal != null ? browser.documentGlobal : window;
				var info:Dynamic = lazy.SelectionUtils.getSelectionDetails(global);
				var text:String = info != null && info.text != null ? StringTools.trim(info.text) : "";
				if (text != "")
					return text;
			}
		} catch (e:Dynamic) {}
		return "";
	}

	static function getSelectedTextRemote():Promise<String> {
		try {
			var actor:Dynamic = Win.gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor("ContextMenu");
			if (actor == null)
				return Promise.resolve("");
			var p:Promise<Dynamic> = actor.sendQuery("QT:GetSelection", {});
			return p.then(function(r:Dynamic):String return Std.isOfType(r, String) ? r : "", function(e:Dynamic):String return "");
		} catch (e:Dynamic) {
			return Promise.resolve("");
		}
	}

	static function searchUrlFor(text:String):Promise<Null<String>> {
		var none:Null<String> = null;
		try {
			var svc:Dynamic = lazy.SearchService;
			var ready:Promise<Dynamic> = svc.init();
			return ready.then(function(v:Dynamic):Null<String> {
				var engine:Dynamic = svc.defaultEngine;
				if (engine == null)
					return null;
				var sub:Dynamic = engine.getSubmission(text, null, "contextmenu");
				return sub != null && sub.uri != null ? sub.uri.spec : null;
			}, function(e:Dynamic):Null<String> return null);
		} catch (e:Dynamic) {
			return Promise.resolve(none);
		}
	}

	static function openSearchQuickTab(text:String, remoteFallback:Null<Void->Promise<String>>):Promise<Bool> {
		var query = text == null ? "" : StringTools.trim(text);
		var queryP:Promise<String> = query != "" || remoteFallback == null ? Promise.resolve(query) : remoteFallback();
		return queryP.then(function(q:String):Promise<Bool> {
			if (q == null || q == "")
				return Promise.resolve(false);
			return searchUrlFor(q).then(function(url:Null<String>):Bool {
				if (url == null)
					return false;
				var host:Dynamic = Win.QuickTabs;
				if (host == null || !Reflect.isFunction(host.open)) {
					Win.gBrowser.addTab(url, {triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal()});
					return true;
				}
				var title = q.length > 30 ? q.substr(0, 27) + "..." : q;
				return host.open(url, title) ? true : false;
			});
		});
	}

	static function addContextMenuItem():Void {
		var doc:Dynamic = document;
		var menu:Dynamic = doc.getElementById("contentAreaContextMenu");
		if (menu == null) {
			window.setTimeout(addContextMenuItem, 500);
			return;
		}
		if (doc.getElementById(MENU_ID) != null)
			return;

		var item:Dynamic = doc.createXULElement("menuitem");
		item.id = MENU_ID;
		item.setAttribute("label", "Search in Quick Tab");
		item.setAttribute("accesskey", "Q");
		item.setAttribute("hidden", "true");

		var anchor:Dynamic = doc.getElementById("context-searchselect");
		if (anchor == null)
			anchor = doc.getElementById("context-sep-selectall");
		if (anchor == null)
			anchor = menu.firstElementChild;
		if (anchor != null && anchor.parentNode != null)
			anchor.parentNode.insertBefore(item, anchor.nextSibling);
		else
			menu.appendChild(item);

		item.addEventListener("command", function(ev:Dynamic) {
			var cm:Dynamic = Win.gContextMenu;
			var text:String = cm != null && cm.selectedText != null && cm.selectedText != "" ? cm.selectedText : getSelectedText();
			openSearchQuickTab(text, getSelectedTextRemote);
		});

		menu.addEventListener("popupshowing", function(ev:Dynamic) {
			var mi:Dynamic = doc.getElementById(MENU_ID);
			if (mi == null)
				return;
			var o = readOpts();
			var cm:Dynamic = Win.gContextMenu;
			var hasSelection = cm != null && cm.isTextSelected == true;
			mi.hidden = !o.enabled || !o.menuEnabled || !hasSelection;
			if (mi.hidden != true && cm != null && cm.selectedText != null && cm.selectedText != "") {
				var t = StringTools.trim(cm.selectedText);
				mi.setAttribute("label", t.length > 20 ? 'Search in Quick Tab for "${t.substr(0, 17)}…"' : 'Search in Quick Tab for "$t"');
			}
		});
	}

	static function installHotkey(o:Opts):Void {
		if (currentKeyEl != null && currentKeyEl.parentNode != null)
			currentKeyEl.remove();
		currentKeyEl = null;
		if (!o.enabled)
			return;

		var doc:Dynamic = document;
		var keyset:Dynamic = doc.getElementById("mainKeyset");
		if (keyset == null)
			keyset = doc.querySelector("keyset");
		if (keyset == null)
			return;

		var keyEl:Dynamic = doc.createXULElement("key");
		keyEl.id = KEY_ID;
		keyEl.setAttribute("key", o.key);
		if (o.modifiers != "")
			keyEl.setAttribute("modifiers", o.modifiers);
		keyEl.addEventListener("command", function(ev:Dynamic) {
			if (readOpts().enabled)
				openSearchQuickTab(getSelectedText(), getSelectedTextRemote);
		});
		keyset.appendChild(keyEl);
		currentKeyEl = keyEl;
	}

	static function init():Void {
		addContextMenuItem();
		installHotkey(readOpts());
		try
			Services.prefs.addObserver(PREF_ROOT, prefObserver)
		catch (e:Dynamic) {}
	}

	static function main():Void {
		ChromeUtils.defineESModuleGetters(lazy, {
			SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs",
			SelectionUtils: "resource://gre/modules/SelectionUtils.sys.mjs",
		});

		prefObserver = {
			observe: function() {
				var o = readOpts();
				installHotkey(o);
				var mi:Dynamic = (document : Dynamic).getElementById(MENU_ID);
				if (mi != null && !o.enabled)
					mi.hidden = true;
			}
		};

		window.addEventListener("unload", function(ev:Dynamic) {
			try
				Services.prefs.removeObserver(PREF_ROOT, prefObserver)
			catch (e:Dynamic) {}
			if (currentKeyEl != null && currentKeyEl.parentNode != null)
				currentKeyEl.remove();
			var mi:Dynamic = (document : Dynamic).getElementById(MENU_ID);
			if (mi != null)
				mi.remove();
		});

		Win.QuickTabsSearch = {
			searchSelection: function() return openSearchQuickTab(getSelectedText(), getSelectedTextRemote),
			matches: function(text:String) return searchUrlFor(text)
		};

		if ((document : Dynamic).readyState == "loading")
			document.addEventListener("DOMContentLoaded", function(ev:Dynamic) init());
		else
			window.setTimeout(init, 100);
	}
}
