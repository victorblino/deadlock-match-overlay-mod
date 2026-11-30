"use strict";
// DL Match Overlay: tells the overlay backend which match this client is in, so it can find the
// streamer and start the broadcast without waiting for its next discovery pass.
// Panorama scripts cannot reach the network, so the hint is a page load in a hidden web view, and
// the backend's answer comes back as that page's title ("DLMO|<status>").
(function () {
    var HINT_URL = "https://dl-match-overlay-nest-api.vicli.dev/events/ingame-mod/match?match_id=";
    var POLL_SECONDS = 5;
    // The backend only spectates a match 2 minutes in, so a hint sent on entry finds the match but
    // waits; one more hint just past that mark starts it without waiting for the next cron pass.
    var SECOND_HINT_AFTER_SECONDS = 130;
    var RETRY_FAILED_SECONDS = 60;
    var ANSWER_TIMEOUT_SECONDS = 15;

    var root = $.GetContextPanel();
    var status = root.FindChildTraverse("DlmoStatus");
    // result: "" while waiting for an answer, else "failed" or the backend's status
    // ("known" = already followed or queued, "checking", "cooldown").
    var match = null, sendSeq = 0;

    function valid(p) { try { return !!(p && p.IsValid && p.IsValid()); } catch (e) { return false; } }

    // "" hides the indicator; otherwise "connecting", "ok" or "failed".
    function show(state) {
        if (!valid(status)) return;
        status.SetHasClass("DlmoShown", state !== "");
        status.SetHasClass("DlmoOk", state === "ok");
        status.SetHasClass("DlmoFailed", state === "failed");
    }

    // The client fills this label ("MATCH: <id>" bottom right) in every match; 0 is a local match
    // (sandbox, bots, hideout) that no broadcast exists for.
    function currentMatchId() {
        var label = root.FindChildTraverse("ClientServerDebugStats");
        if (!valid(label)) return "";
        var id = "";
        try { id = String($.Localize("{s:match_id}", label) || ""); } catch (e) {}
        if (!/^[1-9]\d*$/.test(id)) {
            var m = /MATCH:\s*(\d+)/.exec(String(label.text || ""));
            id = m && m[1] !== "0" ? m[1] : "";
        }
        return id;
    }

    function send(m) {
        var seq = ++sendSeq, answered = false, view = null;
        m.sentAt = Date.now() / 1000;
        m.result = "";
        function finish(result) {
            if (answered) return;
            answered = true;
            if (seq === sendSeq) {
                m.result = result;
                if (result !== "failed") m.answers++;
                show(result === "failed" ? "failed" : "ok");
            }
            $.Schedule(0, function () { if (valid(view)) view.DeleteAsync(0); });
        }
        try {
            view = $.CreatePanel("CitadelHTMLPanel", root, "");
            view.hittest = false;
            view.style.width = "1px";
            view.style.height = "1px";
            view.style.opacity = "0";
            $.RegisterEventHandler("HTMLTitle", view, function (panel, title) {
                var t = String(title);
                if (t.indexOf("DLMO|") === 0) finish(t.slice(5));
            });
            // An address the view cannot reach ends on "http://error/".
            $.RegisterEventHandler("HTMLURLChanged", view, function (panel, url) {
                if (String(url).indexOf("http://error/") === 0) finish("failed");
            });
            view.SetURL(HINT_URL + m.id);
        } catch (e) {
            finish("failed");
            return;
        }
        $.Schedule(ANSWER_TIMEOUT_SECONDS, function () { finish("failed"); });
    }

    // Send on entry, once more past the 2-minute mark unless the backend already follows the
    // match, and retry only after a failure.
    function due(m, now) {
        if (m.result === "failed") return now - m.sentAt >= RETRY_FAILED_SECONDS;
        if (m.result === "checking" || m.result === "cooldown") return m.answers < 2 && now - m.enteredAt >= SECOND_HINT_AFTER_SECONDS;
        return false;
    }

    function tick() {
        if (!valid(root)) return;
        var id = currentMatchId();
        var now = Date.now() / 1000;
        if (!id) {
            if (match) {
                match = null;
                sendSeq++;
                show("");
            }
        } else if (!match || match.id !== id) {
            match ={ id: id, enteredAt: now, sentAt: 0, answers: 0, result: "" };
            show("connecting");
            send(match);
        } else if (due(match, now)) {
            send(match);
        }
        $.Schedule(POLL_SECONDS, tick);
    }

    show("");
    $.Schedule(1, tick);
})();
