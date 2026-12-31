// The HTML scheduler supplies a read-only-in-practice snapshot and writes the returned HTML.
// Add another TYPE=SCRIPT / PAGE entry in the HTML DFN to publish a new page.
const htmlPageConfig = {
    newsTitle: "World News",
    maxNewsEntries: 100,
    maxRankingEntries: 25,
    rankingsEnabled: true,
    // Optional manual calendar entries, independent of the automated Event Manager.
    // { name, description, start: "2027-01-01T18:00:00Z", end: "2027-01-01T20:00:00Z" }
    calendarEntries: []
};

function escapeHTML(value)
{
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function renderLegacyHTML(template, data, page)
{
    // Compile the original tokens in one pass. Never parse replacement values as tokens.
    const blocks = /%playerlist%([\s\S]*?)%playerlist%|%guildlist%([\s\S]*?)%guildlist%|%([a-z0-9_]+)/g;
    const fields = { ...data };
    const cycleTime = Number(fields.loopTime || 0);
    const cycles = data.online !== "true" ? "0" : cycleTime > 0 ? (1000 / cycleTime).toFixed(1) : "Greater than 10000";
    const performance = ["network", "timer", "auto", "loop"].map(key =>
        `${escapeHTML(key[0].toUpperCase() + key.slice(1))} code: ${escapeHTML(fields[key + "Time"] || 0)} msec [${escapeHTML(fields[key + "Count"] || 0)} samples]<br>`).join("");
    const simcycles = `Simulation Cycles: ${escapeHTML(cycles)} per sec<br>`;
    const privateFields = new Set(["playeraccount", "playerip", "playerx", "playery", "playerz"]);
    function scalar(token, key, row = fields)
    {
        if (privateFields.has(key)) return "";
        if (key === "webnavigation") return renderNavigation(page);
        if (key === "performance") return performance + simcycles;
        if (key === "simcycles") return simcycles;
        if (Object.prototype.hasOwnProperty.call(row, key) && typeof row[key] === "string") return escapeHTML(row[key]);
        if (row !== fields && Object.prototype.hasOwnProperty.call(fields, key) && typeof fields[key] === "string") return escapeHTML(fields[key]);
        return token;
    }
    function rowHTML(body, row)
    {
        return body.replace(/%([a-z0-9_]+)/g, (token, key) => scalar(token, key, row));
    }
    return template.replace(blocks, (token, playerBody, guildBody, key) => {
        if (playerBody !== undefined) return data.players.map(row => rowHTML(playerBody, row)).join("");
        if (guildBody !== undefined) return data.guilds.map(row => rowHTML(guildBody, row)).join("");
        return scalar(token, key);
    });
}

// All public pages share navigation, escaping and presentation; GM status stays unlinked.
const portalPages = [
    ["status", "serverstatus.html", "Status"], ["players", "player.html", "Players"],
    ["guilds", "guild.html", "Guilds"], ["news", "news.html", "News"],
    ["rankings", "rankings.html", "Rankings"], ["factions", "factions.html", "Factions"],
    ["champions", "champions.html", "Champions"], ["events", "events.html", "Events"],
    ["recruitment", "recruitment.html", "Recruitment"], ["updates", "updates.html", "Updates"]
];

function renderNavigation(page)
{
    return `<nav aria-label="Shard pages">${portalPages.map(([key, file, label]) =>
        `<a href="${file}"${key === page || (key === "status" && page === "offline") ? ' aria-current="page"' : ""}>${label}</a>`).join(" ")}</nav>`;
}

function renderPortalPage(page, title, data, content)
{
    const server = escapeHTML(data.servername);
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHTML(title)} - ${server}</title>
<style>
:root{color-scheme:light dark;font-family:Georgia,serif;background:#eee8d9;color:#30251d}body{margin:0}header,main,footer{max-width:960px;margin:auto;padding:24px}header{border-bottom:1px solid #b7a98f}h1{font-size:2.3rem;margin:12px 0}h2{font-size:1.4rem;margin:0 0 12px}nav{display:flex;flex-wrap:wrap;gap:14px;font:0.95rem system-ui,sans-serif}a{color:#76441d}nav [aria-current]{font-weight:bold}article,section{padding:20px 0;border-bottom:1px solid #b7a98f}.byline,footer,.detail{font:0.85rem system-ui,sans-serif;color:#665849}.body{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;font:0.95rem system-ui,sans-serif}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #b7a98f;overflow-wrap:anywhere}th{font-weight:600} @media(prefers-color-scheme:dark){:root{background:#231e19;color:#eee8d9}a{color:#edc48d}.byline,footer,.detail{color:#bdb0a0}}
</style></head><body><header><p>${server}</p><h1>${escapeHTML(title)}</h1>${renderNavigation(page)}</header>
<main>${content}</main><footer>Updated ${escapeHTML(formatUTC(Date.now()))}</footer></body></html>`;
}

function formatUTC(ms)
{
    const date = new Date(Number(ms));
    return Number.isFinite(date.getTime()) && Number(ms) > 0 ? date.toISOString().replace("T", " ").slice(0, 19) + " UTC" : "—";
}

function tableHTML(headers, rows, empty)
{
    if (!rows.length) return `<p>${escapeHTML(empty || "No records available.")}</p>`;
    return `<div class="table-wrap"><table><thead><tr>${headers.map(header => `<th scope="col">${escapeHTML(header)}</th>`).join("")}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${escapeHTML(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function noticesHTML(rows, empty)
{
    if (!Array.isArray(rows)) throw new Error("Public notice source unavailable");
    return rows.slice(0, htmlPageConfig.maxNewsEntries).map(row => `
        <article><h2>${escapeHTML(row[2])}</h2>
        <p class="byline">${escapeHTML(row[1])}${row[3] ? " &middot; " + escapeHTML(row[3]) : ""}</p>
        <p class="body">${escapeHTML(row[4])}</p></article>`).join("") || `<p>${escapeHTML(empty)}</p>`;
}

function renderNewsPage(data)
{
    return renderPortalPage("news", htmlPageConfig.newsTitle, data,
        noticesHTML(TriggerEvent(8036, "GetWebsiteNews"), "There are no world announcements at this time."));
}

// Iterate only when generating the applicable page; never retain wrapped objects.
// Mirror CSkills::AvailableSkillCount and avoid the write-only allskills sentinel.
const websiteSkillGroups = [
    ["uo", "alchemy anatomy animallore itemid armslore parrying begging blacksmithing bowcraft peacemaking camping carpentry cartography cooking detectinghidden enticement evaluatingintel healing fishing forensics herding hiding provocation inscription lockpicking magery magicresistance tactics snooping musicianship poisoning archery spiritspeak stealing tailoring taming tasteid tinkering tracking veterinary swordsmanship macefighting fencing wrestling lumberjacking mining meditation stealth removetrap"],
    ["aos", "necromancy focus chivalry"], ["se", "bushido ninjitsu"],
    ["ml", "spellweaving"], ["sa", "imbuing mysticism throwing"]
];

let websiteScan = null;
function scanWebsiteObjects(kind)
{
    if (websiteScan) throw new Error("Website scan already in progress");
    const era = kind === "rankings" ? EraStringToNum(GetServerSetting("CoreShardEra")) : 0;
    const skills = kind === "rankings" ? websiteSkillGroups.filter(([minimum]) => era >= EraStringToNum(minimum)).flatMap(([, names]) => names.split(" ")) : [];
    websiteScan = { kind, rows: [], skills };
    try
    {
        IterateOver(kind === "rankings" ? "CHARACTER" : "ITEM");
        return websiteScan.rows;
    }
    finally { websiteScan = null; }
}

function onIterate(object)
{
    if (!websiteScan || !ValidateObject(object)) return false;
    if (websiteScan.kind === "rankings")
    {
        if (!object.isChar || object.npc || object.isGM || object.isCounselor || Number(object.commandlevel) > 0) return false;
        const account = object.account;
        if (!account || account.id === 0 || account.id === 0xffff || account.isGM || account.isCounselor) return false;
        const base = object.baseskills;
        const skills = websiteScan.skills.reduce((total, name) => total + Number(base[name]), 0);
        const fame = Number(object.fame), karma = Number(object.karma);
        if (!Number.isFinite(skills) || !Number.isFinite(fame) || !Number.isFinite(karma)) return false;
        websiteScan.rows.push({ name: String(object.name), skills: skills / 10, fame, karma });
    }
    else if (object.isItem && object.HasScriptTrigger(7500) && object.instanceID === 0)
    {
        const stats = TriggerEvent(7500, "GetWebsiteChampionAltar", object);
        if (stats) websiteScan.rows.push(stats);
    }
    return false;
}

function renderRankingsPage(data)
{
    if (!htmlPageConfig.rankingsEnabled) return renderPortalPage("rankings", "Player Rankings", data, "<p>Player rankings are disabled.</p>");
    const players = scanWebsiteObjects("rankings");
    const nameChecks = new Map();
    function allowed(name)
    {
        if (!nameChecks.has(name)) nameChecks.set(name, TriggerEvent(8035, "WebsiteNewsAllowed", name, "", "") === true);
        return nameChecks.get(name);
    }
    const content = [["skills", "Total base skill points"], ["fame", "Fame"], ["karma", "Karma"]].map(([key, title]) => {
        const sorted = players.slice().sort((a,b) => b[key] - a[key] || a.name.localeCompare(b.name));
        const rows = [];
        for (const player of sorted)
        {
            if (!allowed(player.name)) continue;
            rows.push([rows.length + 1, player.name, key === "skills" ? player.skills.toFixed(1) : player[key]]);
            if (rows.length >= htmlPageConfig.maxRankingEntries) break;
        }
        return `<section><h2>${title}</h2>${tableHTML(["Rank", "Character", "Score"], rows, "No eligible characters.")}</section>`;
    }).join("");
    return renderPortalPage("rankings", "Player Rankings", data, '<p class="detail">Includes eligible online and offline player characters; staff are excluded.</p>' + content);
}

function renderFactionPage(data)
{
    const standings = TriggerEvent(7511, "GetWebsiteFactionStandings");
    if (!standings || !Array.isArray(standings.factions)) throw new Error("Faction data unavailable");
    if (!standings.enabled) return renderPortalPage("factions", "Faction Standings", data, "<p>Factions are disabled for this shard or era.</p>");
    const rows = standings.factions.slice().sort((a,b) => b.towns - a.towns || b.points - a.points || a.name.localeCompare(b.name));
    return renderPortalPage("factions", "Faction Standings", data,
        `<section><h2>Faction standings</h2><p class="detail">Ranked by towns controlled, then members’ total kill points.</p>${tableHTML(["Faction", "Towns", "Kill points", "Members", "Guilds"], rows.map(row => [row.name, row.towns, row.points, row.members, row.guilds]))}</section>
        <section><h2>Town control</h2>${tableHTML(["Town", "Controlling faction"], standings.towns.map(row => [row.name, row.faction]))}</section>`);
}

function renderChampionPage(data)
{
    if (EraStringToNum(GetServerSetting("CoreShardEra")) < EraStringToNum("lbr"))
        return renderPortalPage("champions", "Champion Statistics", data, "<p>Champion spawns are unavailable in this era.</p>");
    const byType = new Map();
    function record(type)
    {
        if (!byType.has(type)) byType.set(type, { type, Waves: 0, Boss: 0, Cooldown: 0, Dormant: 0, Disabled: 0, victories: 0, lastVictory: 0 });
        return byType.get(type);
    }
    for (const altar of scanWebsiteObjects("champions"))
    {
        if (altar.current) ++record(altar.current.type)[altar.current.status];
        for (const history of altar.history)
        {
            const row = record(history.type);
            row.victories += history.victories;
            row.lastVictory = Math.max(row.lastVictory, history.lastVictory);
        }
    }
    const rows = [...byType.values()].sort((a,b) => a.type.localeCompare(b.type));
    return renderPortalPage("champions", "Champion Statistics", data,
        `<p class="detail">Live encounters are grouped by champion type. Victory totals begin when tracking is installed; no player positions or altar locations are published.</p>
        ${tableHTML(["Type", "Waves", "Boss", "Cooldown", "Dormant", "Disabled", "Victories", "Last victory (UTC)"], rows.map(row => [row.type, row.Waves, row.Boss, row.Cooldown, row.Dormant, row.Disabled, row.victories, formatUTC(row.lastVictory)]), "No champion altars are placed for this era.")}`);
}

function renderEventsPage(data)
{
    const now = Date.now();
    const scheduled = TriggerEvent(5, "GetWebsiteEvents");
    if (!Array.isArray(scheduled)) throw new Error("Event calendar source unavailable");
    const rows = scheduled.map(event => ({ name: event.name, description: event.description, time: event.nextRun,
        state: event.running ? "In progress — ends" : "Scheduled — starts", recurrence: event.type === "RECURRING" ? "Recurring" : event.type === "INTERVAL" ? "Repeating" : "One time",
        end: !event.running && event.duration > 0 ? event.nextRun + event.duration : 0 }));
    for (const event of htmlPageConfig.calendarEntries)
    {
        const start = Date.parse(event.start), end = Date.parse(event.end || "");
        if (!event.name || !Number.isFinite(start) || (Number.isFinite(end) && end <= start) || (Number.isFinite(end) ? end < now : start < now)) continue;
        const running = start <= now;
        rows.push({ name: event.name, description: event.description || "", time: running ? end : start,
            state: running ? "In progress — ends" : "Scheduled — starts", recurrence: "One time", end: running ? 0 : end });
    }
    rows.sort((a,b) => a.time - b.time);
    const content = rows.map(event => `<article><h2>${escapeHTML(event.name)}</h2><p class="byline">${escapeHTML(event.state)} ${escapeHTML(formatUTC(event.time))} · ${escapeHTML(event.recurrence)}${event.end > 0 ? " · Expected end " + escapeHTML(formatUTC(event.end)) : ""}</p><p class="body">${escapeHTML(event.description)}</p></article>`).join("");
    return renderPortalPage("events", "Event Calendar", data, content || "<p>No public events are currently scheduled.</p>");
}

function renderRecruitmentPage(data)
{
    const result = TriggerEvent(8036, "GetWebsiteRecruitment");
    if (!result || !Array.isArray(result.rows)) throw new Error("Recruitment source unavailable");
    return renderPortalPage("recruitment", "Guild Recruitment", data, result.enabled ?
        noticesHTML(result.rows, "There are no active guild recruitment notices.") : "<p>Guild recruitment notices are unavailable for this shard or era.</p>");
}

function renderUpdatesPage(data)
{
    return renderPortalPage("updates", "Shard Updates", data,
        noticesHTML(TriggerEvent(8036, "GetWebsiteShardUpdates"), "There are no shard updates at this time."));
}

function onRenderHTMLPage(page, template, data)
{
    switch (page)
    {
        case "news": return renderNewsPage(data);
        case "rankings": return renderRankingsPage(data);
        case "factions": return renderFactionPage(data);
        case "champions": return renderChampionPage(data);
        case "events": return renderEventsPage(data);
        case "recruitment": return renderRecruitmentPage(data);
        case "updates": return renderUpdatesPage(data);
    }
    if (template) return renderLegacyHTML(template, data, page);
    throw new Error("No HTML renderer for page: " + page);
}
