(function () {
	"use strict";

	/* ---------- On this page ---------- */
	var toc = document.querySelector(".toc");
	var heads = document.querySelectorAll("article h2[id], article h3[id]");
	if (heads.length > 1) {
		var title = document.createElement("p");
		title.className = "nav-title";
		title.textContent = "On this page";
		var list = document.createElement("ul");
		heads.forEach(function (head) {
			var item = document.createElement("li"), link = document.createElement("a");
			item.className = head.tagName.toLowerCase();
			link.href = "#" + head.id;
			link.textContent = head.textContent;
			item.appendChild(link);
			list.appendChild(item);
		});
		toc.append(title, list);
		toc.hidden = false;
	}

	/* ---------- Copy buttons ---------- */
	document.querySelectorAll("article pre").forEach(function (pre) {
		var text = pre.textContent.replace(/\n$/, ""), button = document.createElement("button");
		button.type = "button";
		button.className = "copy";
		button.textContent = "Copy";
		button.addEventListener("click", function () {
			navigator.clipboard.writeText(text).then(
				function () { button.textContent = "Copied"; },
				function () { button.textContent = "Copy failed"; }
			).then(function () {
				setTimeout(function () { button.textContent = "Copy"; }, 1500);
			});
		});
		var wrap = document.createElement("div");
		wrap.className = "code";
		pre.replaceWith(wrap);
		wrap.append(pre, button);
	});

	/* ---------- Tables scroll on small screens ---------- */
	document.querySelectorAll("article table").forEach(function (table) {
		var wrap = document.createElement("div");
		wrap.className = "table";
		table.replaceWith(wrap);
		wrap.appendChild(table);
	});

	/* ---------- Menu and theme ---------- */
	var menu = document.querySelector(".menu-button");
	menu.addEventListener("click", function () {
		var open = document.body.classList.toggle("menu-open");
		menu.setAttribute("aria-expanded", String(open));
	});
	var root = document.documentElement, choices = document.querySelectorAll("[data-set-theme]");
	function showTheme() {
		choices.forEach(function (choice) {
			choice.setAttribute("aria-pressed", String(choice.dataset.setTheme === root.dataset.theme));
		});
	}
	choices.forEach(function (choice) {
		choice.addEventListener("click", function () {
			root.dataset.theme = choice.dataset.setTheme;
			try { localStorage.setItem("ktr-theme", choice.dataset.setTheme); } catch (e) {}
		});
	});
	new MutationObserver(showTheme).observe(root, { attributeFilter: ["data-theme"] });
	showTheme();

	/* ---------- Search ---------- */
	var input = document.getElementById("search"), results = document.getElementById("results"), index;
	function load() {
		index = index || fetch(document.body.dataset.search).then(function (response) {
			if (!response.ok) throw new Error("Search index: " + response.status);
			return response.json();
		}).then(function (pages) {
			pages.forEach(function (page) {
				page.text = page.text
					.replace(/\{%[\s\S]*?%\}/g, " ")
					.replace(/\{:[^}]*\}/g, " ")
					.replace(/\]\([^)]*\)/g, "")
					.replace(/[#*`|[\]]|-{3,}/g, "")
					.replace(/\s+/g, " ");
			});
			return pages;
		});
		return index;
	}
	function message(text) {
		var item = document.createElement("li");
		item.className = "empty";
		item.textContent = text;
		results.replaceChildren(item);
		results.hidden = false;
	}
	input.addEventListener("focus", function () { load().catch(function () { index = null; }); });
	input.addEventListener("input", function () {
		var query = input.value.trim().toLowerCase();
		if (!query) { results.hidden = true; return; }
		var words = query.split(/\s+/);
		load().then(function (pages) {
			if (input.value.trim().toLowerCase() !== query) return;
			var hits = pages.map(function (page) {
				var name = page.title.toLowerCase(), text = page.text.toLowerCase(), score = 0;
				var all = words.every(function (word) {
					var inName = name.includes(word), count = text.split(word).length - 1;
					score += (inName ? 50 : 0) + Math.min(count, 20);
					return inName || count > 0;
				});
				return { page: page, score: all ? score : 0, at: text.indexOf(words[0]) };
			}).filter(function (hit) { return hit.score; })
				.sort(function (a, b) { return b.score - a.score; }).slice(0, 7);
			if (!hits.length) return message("No results");
			results.replaceChildren.apply(results, hits.map(function (hit) {
				var item = document.createElement("li"), link = document.createElement("a"), note = document.createElement("small");
				link.href = hit.page.url;
				link.textContent = hit.page.title;
				var start = Math.max(0, hit.at - 25);
				note.textContent = (start ? "…" : "") + hit.page.text.slice(start, start + 85) + "…";
				link.appendChild(note);
				item.appendChild(link);
				return item;
			}));
			results.hidden = false;
		}).catch(function () { index = null; message("Search is unavailable"); });
	});
	// Close when leaving the search, and show the results again on return.
	document.addEventListener("pointerdown", function (event) {
		if (!event.target.closest(".search")) results.hidden = true;
	});
	input.addEventListener("focus", function () {
		if (input.value.trim() && results.children.length) results.hidden = false;
	});
	document.addEventListener("keydown", function (event) {
		if (event.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
			event.preventDefault();
			if (menu.offsetParent && !document.body.classList.contains("menu-open")) menu.click();
			input.focus();
		} else if (event.key === "Escape" && document.activeElement.closest(".search")) {
			input.focus();
			input.value = "";
			results.hidden = true;
		}
	});
})();
