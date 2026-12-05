(function () {
    var box = document.querySelector(".welcome-box");
    var bar = document.querySelector(".sidebar");

    if (!box || !bar) {
        return;
    }

    var script = document.currentScript;
    var scriptURL = script ? script.src : location.href;
    var LOGIN_PAGE = new URL("../../Login.html", scriptURL).href;
    var NAME_KEY = "display-name";

    async function accountLogout() {
        try {
            if (window.db && window.db.auth) {
                var result = await window.db.auth.signOut();

                if (result && result.error) {
                    console.error("Logout error:", result.error);
                    alert("Logout failed. Please try again.");
                    return false;
                }
            }
        } catch (e) {
            console.error("Logout error:", e);
            alert("Unable to log out. Please try again.");
            return false;
        }

        try {
            sessionStorage.clear();
            localStorage.removeItem(NAME_KEY);
        } catch (e) {
            console.error("Storage error:", e);
        }

        window.location.replace(LOGIN_PAGE);
        return true;
    }

    function checkName(text) {
        text = String(text || "").trim();

        if (text === "") {
            return "Please type a display name.";
        }

        if (text.length > 30) {
            return "Keep it under 30 letters.";
        }

        return "";
    }

    var defaultName = "";
    var nameEls = document.querySelectorAll(".welcome-box .bold-text");

    if (nameEls.length) {
        defaultName = nameEls[0].textContent;
    }

    function getName() {
        try {
            return localStorage.getItem(NAME_KEY) || defaultName;
        } catch (e) {
            return defaultName;
        }
    }

    var menu = document.createElement("div");

    menu.className = "acct-menu";
    menu.id = "acct-menu";
    menu.hidden = true;
    menu.setAttribute("role", "menu");

    menu.innerHTML =
        "<div class='acct-head'>" +
            "<span class='acct-pic'></span>" +
            "<div>" +
                "<div class='acct-name'></div>" +
                "<div class='acct-sub'>Signed in</div>" +
            "</div>" +
        "</div>" +

        "<div class='acct-view' data-view='main'>" +
            "<button type='button' class='acct-item' data-go='name'>Edit display name</button>" +
            "<button type='button' class='acct-item danger' data-act='logout'>Log out</button>" +
        "</div>" +

        "<div class='acct-view' data-view='name' hidden>" +
            "<label class='acct-label' for='acct-name-input'>Display name</label>" +
            "<input type='text' id='acct-name-input' class='acct-input' maxlength='30' autocomplete='off'>" +
            "<p class='acct-msg' role='alert'></p>" +
            "<div class='acct-btns'>" +
                "<button type='button' class='acct-btn' data-go='main'>Back</button>" +
                "<button type='button' class='acct-btn primary' data-act='savename'>Save</button>" +
            "</div>" +
        "</div>";

    bar.appendChild(menu);

    function showName() {
        var name = getName();

        for (var i = 0; i < nameEls.length; i++) {
            nameEls[i].textContent = name;
        }

        var inMenu = menu.querySelector(".acct-name");

        if (inMenu) {
            inMenu.textContent = name;
        }
    }

    showName();

    function show(view) {
        var views = menu.querySelectorAll(".acct-view");

        for (var i = 0; i < views.length; i++) {
            views[i].hidden = views[i].dataset.view !== view;
        }

        var msgs = menu.querySelectorAll(".acct-msg");

        for (var m = 0; m < msgs.length; m++) {
            msgs[m].textContent = "";
            msgs[m].classList.remove("ok");
        }

        if (view === "name") {
            var first = document.getElementById("acct-name-input");
            first.value = getName();
            first.focus();
            first.select();
        }
    }

    function openMenu() {
        show("main");
        menu.hidden = false;
        box.setAttribute("aria-expanded", "true");
    }

    function closeMenu() {
        menu.hidden = true;
        box.setAttribute("aria-expanded", "false");
    }

    function say(view, text, good) {
        var msg = menu.querySelector(
            "[data-view='" + view + "'] .acct-msg"
        );

        if (msg) {
            msg.textContent = text;
            msg.classList.toggle("ok", !!good);
        }
    }

    box.setAttribute("role", "button");
    box.setAttribute("tabindex", "0");
    box.setAttribute("aria-haspopup", "menu");
    box.setAttribute("aria-expanded", "false");
    box.setAttribute("title", "Account");

    function toggle() {
        if (menu.hidden) {
            openMenu();
        } else {
            closeMenu();
        }
    }

    box.addEventListener("click", toggle);

    box.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
        }
    });

    document.addEventListener("click", function (e) {
        if (
            !menu.hidden &&
            !menu.contains(e.target) &&
            !box.contains(e.target)
        ) {
            closeMenu();
        }
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !menu.hidden) {
            closeMenu();
            box.focus();
        }
    });

    menu.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" || e.target.tagName !== "INPUT") {
            return;
        }

        var view = e.target.closest(".acct-view").dataset.view;

        var button = menu.querySelector(
            "[data-view='" + view + "'] .primary"
        );

        if (button) {
            button.click();
        }
    });

    menu.addEventListener("click", async function (e) {
        var btn = e.target.closest("button");

        if (!btn) {
            return;
        }

        if (btn.dataset.go) {
            show(btn.dataset.go);
            return;
        }

        if (btn.dataset.act === "logout") {
            btn.disabled = true;
            btn.textContent = "Logging out...";

            var success = await accountLogout();

            if (!success) {
                btn.disabled = false;
                btn.textContent = "Log out";
            }

            return;
        }

        if (btn.dataset.act === "savename") {
            var input = document.getElementById("acct-name-input");
            var problem = checkName(input.value);

            if (problem) {
                say("name", problem, false);
                return;
            }

            try {
                localStorage.setItem(NAME_KEY, input.value.trim());
            } catch (err) {
                say("name", "Unable to save the display name.", false);
                return;
            }

            showName();
            say("name", "Saved.", true);
        }
    });
})();