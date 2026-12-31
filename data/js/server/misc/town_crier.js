// Public news is backed by the native bulletin-board store, not copied into NPC tags.
const townCrierConfig = {
    enabled: true,
    minimumEra: "uo",
    interactionRange: 3,
    entriesPerPage: 1,
    speechCooldownMs: 5000,
    recruitmentEra: "tol",
    minimumGuildMembers: 20,
    cityNoticeEra: "tol",
    loginGreetingEra: "tol",
    publicNoticeLifetimeDays: 7,
    // Optional administrator-authored news and greetings, independent of player posts.
    // Each entry supports title, body, optional expires (ISO UTC date), and
    // optional loginGreeting: true with a unique revision string.
    announcements: []
};

function TownCrierEnabled()
{
    return townCrierConfig.enabled && EraStringToNum(GetServerSetting("CoreShardEra")) >= EraStringToNum(townCrierConfig.minimumEra);
}

function TownNewsAvailable(player, npc)
{
    return TownCrierEnabled() && ValidateObject(player) && !player.npc && !player.dead && player.socket &&
        ValidateObject(npc) && npc.npc && !npc.dead && player.worldnumber === npc.worldnumber &&
        player.instanceID === npc.instanceID && player.InRange(npc, townCrierConfig.interactionRange) && player.CanSee(npc);
}

function WorldNewsRows(npc = null)
{
    if (!TownCrierEnabled()) return [];
    const configured = townCrierConfig.announcements.filter(entry => entry.title && entry.body &&
        (!entry.expires || Date.parse(entry.expires) > Date.now()));
    return configured.map(entry => [5, "Administration", String(entry.title), "", String(entry.body)])
        .concat(GetTownNews(npc, 1).filter(entry => entry[0] === 5));
}

function GetWebsiteNews()
{
    return WorldNewsRows().filter(row => TriggerEvent(8035, "WebsiteNewsAllowed", row[2], row[4], row[1]) === true);
}

function GetWebsiteRecruitment()
{
    if (!TownCrierEnabled() || !TownNewsEraEnabled(townCrierConfig.recruitmentEra)) return { enabled: false, rows: [] };
    const rows = TriggerEvent(7510, "GetGuildRecruitmentNotices", townCrierConfig.minimumGuildMembers);
    return { enabled: true, rows: rows.filter(row => TriggerEvent(8035, "WebsiteNewsAllowed", row[2], row[4], row[1]) === true) };
}

// Staff use an [Update] or Update: headline on the existing world news board.
function GetWebsiteShardUpdates()
{
    const rows = GetWebsiteNews().filter(row => /^(?:\[update\]|update:)\s*/i.test(row[2]));
    return rows.map(row => [row[0], row[1], String(row[2]).replace(/^(?:\[update\]|update:)\s*/i, ""), row[3], row[4]]);
}

function TownNewsRows(npc, category)
{
    if (category === 0)
    {
        return WorldNewsRows(npc);
    }
    if (category === 3)
        return TownNewsEraEnabled(townCrierConfig.recruitmentEra) ?
            TriggerEvent(7510, "GetGuildRecruitmentNotices", townCrierConfig.minimumGuildMembers) || [] : [];
    const rows = GetTownNews(npc, 2).filter(entry => category === 1 ? entry[0] === 5 : entry[0] === 255);
    if (category === 1 && TownNewsEraEnabled(townCrierConfig.cityNoticeEra) && npc.region && ValidateObject(npc.region.mayor))
    {
        const mayor = npc.region.mayor;
        try
        {
            const notice = JSON.parse(decodeURIComponent(String(mayor.GetTag("TownCrierCityNotice" + npc.region.id) || "null")));
            if (notice && notice.expires > Date.now()) rows.unshift([5, npc.region.name, notice.subject, "", notice.body]);
        }
        catch (error) { /* Ignore malformed or obsolete notices. */ }
    }
    return rows;
}

function TownNewsEraEnabled(era)
{
    return EraStringToNum(GetServerSetting("CoreShardEra")) >= EraStringToNum(era);
}

function CanPublishRecruitment(player, npc)
{
    return TownNewsAvailable(player, npc) && TownNewsEraEnabled(townCrierConfig.recruitmentEra) &&
        TriggerEvent(8035, "CanPublishPublicPost", player, false) &&
        TriggerEvent(7510, "CanPublishGuildRecruitment", player, townCrierConfig.minimumGuildMembers);
}

function CanPublishCityNotice(player, npc)
{
    return TownNewsAvailable(player, npc) && TownNewsEraEnabled(townCrierConfig.cityNoticeEra) && npc.region &&
        TriggerEvent(8035, "CanPublishPublicPost", player, false) &&
        ValidateObject(npc.region.mayor) && npc.region.mayor.serial === player.serial;
}

function TownNewsEscape(value)
{
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
}

function ShowTownNewsGreeting(player)
{
    if (!TownCrierEnabled() || !TownNewsEraEnabled(townCrierConfig.loginGreetingEra) ||
        !ValidateObject(player) || player.npc || !player.socket) return false;
    const entry = townCrierConfig.announcements.find(notice => notice.loginGreeting && notice.title && notice.body &&
        typeof notice.revision === "string" && notice.revision.length > 0 && notice.revision.length <= 80 &&
        (!notice.expires || Date.parse(notice.expires) > Date.now()));
    if (!entry || String(player.GetTag("TownNewsGreetingSeen") || "") === entry.revision) return false;
    player.SetTempTag("TownNewsMode", "greeting");
    player.SetTempTag("TownNewsGreetingRevision", entry.revision);
    const gump = new Gump();
    gump.AddPage(0);
    gump.AddBackground(0, 0, 520, 300, 5054);
    gump.AddText(22, 15, 1152, "Town announcement");
    gump.AddHTMLGump(22, 45, 476, 200, true, true, "<b>" + TownNewsEscape(String(entry.title).slice(0, 160)) + "</b><br><br>" + TownNewsEscape(String(entry.body).slice(0, 4000)));
    TownNewsButton(gump, 22, 260, 15, "Do not show this announcement again");
    gump.Send(player.socket);
    gump.Free();
    return true;
}

function SpeakTownNews(player, npc)
{
    if (!TownNewsAvailable(player, npc)) return false;
    const now = Date.now();
    if (Number(player.GetTempTag("TownNewsSpeechUntil") || 0) > now) return true;
    player.SetTempTag("TownNewsSpeechUntil", String(now + townCrierConfig.speechCooldownMs));
    const rows = TownNewsRows(npc, 0).concat(TownNewsRows(npc, 1), TownNewsRows(npc, 2), TownNewsRows(npc, 3));
    let message = "I have no news to share today.";
    if (rows.length)
    {
        const news = rows[RandomNumber(0, rows.length - 1)];
        message = news[2].slice(0, 160);
        const firstLine = String(news[4] || "").split(/\r?\n/)[0];
        if (firstLine) message += " - " + firstLine.slice(0, Math.max(0, 220 - message.length));
    }
    npc.TextMessage(message, false, 0, 0, player.serial);
    return true;
}

function TownNewsButton(gump, x, y, id, label)
{
    gump.AddButton(x, y, 4005, 4007, 1, 0, id);
    gump.AddText(x + 35, y + 2, 1152, label);
}

function CanPublishTownNews(player, npc, scope)
{
    return TownNewsAvailable(player, npc) && player.commandlevel >= GetCommandLevelVal("GM") &&
        TriggerEvent(8035, "onMessageBoardAccess", player, null, "post", scope);
}

function OpenTownNewsEditor(player, npc)
{
    const staff = CanPublishTownNews(player, npc, 1);
    const guild = CanPublishRecruitment(player, npc);
    const city = CanPublishCityNotice(player, npc);
    if (!staff && !guild && !city) return;
    player.SetTempTag("TownNewsMode", "editor");
    const gump = new Gump();
    gump.AddPage(0);
    gump.AddBackground(0, 0, 520, 340, 5054);
    gump.AddText(22, 15, 1152, "Publish a public announcement");
    gump.AddText(22, 55, 1152, "Headline (80 characters)");
    gump.AddBackground(20, 79, 480, 24, 3000);
    gump.AddText(22, 118, 1152, "Message (240 characters)");
    gump.AddBackground(20, 142, 480, 72, 3000);
    let textIndex = 3;
    if (staff) { TownNewsButton(gump, 22, 230, 7, "World news"); TownNewsButton(gump, 190, 230, 8, "Regional post"); textIndex += 2; }
    if (guild) { TownNewsButton(gump, 22, 265, 10, "Guild recruitment"); TownNewsButton(gump, 260, 265, 12, "Remove guild ad"); textIndex += 2; }
    if (city) { TownNewsButton(gump, 22, 300, 11, "City notice"); TownNewsButton(gump, 260, 300, 13, "Remove city notice"); textIndex += 2; }
    TownNewsButton(gump, 380, 230, 9, "Cancel");
    ++textIndex;
    gump.AddTextEntryLimited(24, 81, 470, 20, 0, 1, textIndex++, " ", 80);
    gump.AddTextEntryLimited(24, 144, 470, 66, 0, 2, textIndex, " ", 240);
    gump.Send(player.socket);
    gump.Free();
}

function OpenTownNews(player, npc, category = 0, page = 0)
{
    if (!TownNewsAvailable(player, npc)) return false;
    const recruitment = TownNewsEraEnabled(townCrierConfig.recruitmentEra);
    category = Math.max(0, Math.min(recruitment ? 3 : 2, Number(category) || 0));
    const rows = TownNewsRows(npc, category);
    const lastPage = Math.max(0, Math.ceil(rows.length / townCrierConfig.entriesPerPage) - 1);
    page = Math.max(0, Math.min(lastPage, Number(page) || 0));
    player.SetTempTag("TownNewsNPC", npc.serial);
    player.SetTempTag("TownNewsCategory", category);
    player.SetTempTag("TownNewsPage", page);
    player.SetTempTag("TownNewsMode", "reader");

    const gump = new Gump();
    gump.AddPage(0);
    gump.AddBackground(0, 0, 520, 430, 5054);
    gump.AddText(22, 15, 1152, "Town News");
    TownNewsButton(gump, 22, 48, 1, "World news");
    TownNewsButton(gump, 145, 48, 2, "Town notices");
    TownNewsButton(gump, 280, 48, 3, "Escorts");
    if (recruitment) TownNewsButton(gump, 385, 48, 14, "Guilds");
    const titles = ["World news", "Town notices", "Escort notices", "Guild recruitment"];
    gump.AddText(22, 83, 1152, titles[category]);
    let article = "";
    for (const row of rows.slice(page * townCrierConfig.entriesPerPage, (page + 1) * townCrierConfig.entriesPerPage))
    {
        article += "<b>" + TownNewsEscape(row[2]) + "</b><br>" + TownNewsEscape(row[1]);
        if (row[3]) article += " - " + TownNewsEscape(row[3]);
        article += "<br>" + TownNewsEscape(String(row[4]).slice(0, 4000)) + "<br><br>";
    }
    gump.AddHTMLGump(22, 108, 476, 247, true, true, article || "There are no notices in this category.");
    if (page > 0) TownNewsButton(gump, 22, 365, 4, "Previous");
    if (page < lastPage) TownNewsButton(gump, 380, 365, 5, "Next");
    gump.AddText(215, 368, 1152, (page + 1) + " / " + (lastPage + 1));
    if (CanPublishTownNews(player, npc, 1) || CanPublishRecruitment(player, npc) || CanPublishCityNotice(player, npc))
        TownNewsButton(gump, 22, 398, 6, "Publish announcement");
    gump.Send(player.socket);
    gump.Free();
    return true;
}

function onGumpPress(socket, buttonID, gumpData)
{
    const player = socket.currentChar;
    if (!ValidateObject(player)) return;
    if (player.GetTempTag("TownNewsMode") === "greeting")
    {
        const revision = player.GetTempTag("TownNewsGreetingRevision");
        if (buttonID === 15 && revision) player.SetTag("TownNewsGreetingSeen", String(revision));
        player.SetTempTag("TownNewsGreetingRevision", null);
        player.SetTempTag("TownNewsMode", null);
        return;
    }
    const npc = CalcCharFromSer(Number(player.GetTempTag("TownNewsNPC") || 0));
    if (!TownNewsAvailable(player, npc) || buttonID === 0)
    {
        player.SetTempTag("TownNewsNPC", null);
        player.SetTempTag("TownNewsCategory", null);
        player.SetTempTag("TownNewsPage", null);
        player.SetTempTag("TownNewsMode", null);
        return;
    }
    const category = Number(player.GetTempTag("TownNewsCategory") || 0);
    const page = Number(player.GetTempTag("TownNewsPage") || 0);
    if (player.GetTempTag("TownNewsMode") === "editor")
    {
        player.SetTempTag("TownNewsMode", null);
        if (buttonID === 9) { OpenTownNews(player, npc, category, page); return; }
        if (buttonID === 12 && CanPublishRecruitment(player, npc))
        {
            TriggerEvent(7510, "PublishGuildRecruitment", player, townCrierConfig.minimumGuildMembers, "", "", 0);
            OpenTownNews(player, npc, 3);
            return;
        }
        if (buttonID === 13 && CanPublishCityNotice(player, npc))
        {
            player.SetTag("TownCrierCityNotice" + npc.region.id, null);
            OpenTownNews(player, npc, 1);
            return;
        }
        if (buttonID !== 7 && buttonID !== 8 && buttonID !== 10 && buttonID !== 11) return;
        const scope = buttonID === 7 ? 1 : 2;
        if (buttonID === 10 ? !CanPublishRecruitment(player, npc) : buttonID === 11 ? !CanPublishCityNotice(player, npc) : !CanPublishTownNews(player, npc, scope)) return;
        let subject = "", body = "";
        for (let i = 0; i < 2; ++i)
        {
            const id = gumpData.getID(i);
            if (id === 1) subject = String(gumpData.getEdit(i) || "").trim();
            if (id === 2) body = String(gumpData.getEdit(i) || "").trim();
        }
        let published = false;
        if (subject && subject.length <= 80 && body && body.length <= 240)
        {
            const origin = buttonID === 10 ? "guild recruitment" : buttonID === 11 ? "city notice" : "town crier";
            if (!TriggerEvent(8035, "onMessageBoardContent", player, subject, body, origin)) return;
            const expires = Date.now() + townCrierConfig.publicNoticeLifetimeDays * 86400000;
            if (buttonID === 10) published = TriggerEvent(7510, "PublishGuildRecruitment", player, townCrierConfig.minimumGuildMembers, subject, body, expires);
            else if (buttonID === 11)
            {
                player.SetTag("TownCrierCityNotice" + npc.region.id, encodeURIComponent(JSON.stringify({ subject, body, expires })));
                published = true;
            }
            else published = PublishTownNews(player, npc, scope, subject, body);
        }
        if (!published)
        {
            player.SysMessage("The notice could not be published. Check the headline and message lengths.");
            OpenTownNewsEditor(player, npc);
            return;
        }
        player.SysMessage(buttonID === 10 || buttonID === 11 ? "The announcement has been published to the town crier." : "The announcement has been published to the message boards.");
        OpenTownNews(player, npc, buttonID === 10 ? 3 : scope - 1);
        return;
    }
    if (player.GetTempTag("TownNewsMode") !== "reader") return;
    if (buttonID >= 1 && buttonID <= 3) OpenTownNews(player, npc, buttonID - 1, 0);
    else if (buttonID === 14 && TownNewsEraEnabled(townCrierConfig.recruitmentEra)) OpenTownNews(player, npc, 3, 0);
    else if (buttonID === 4 || buttonID === 5) OpenTownNews(player, npc, category, page + (buttonID === 4 ? -1 : 1));
    else if (buttonID === 6) OpenTownNewsEditor(player, npc);
}

function onCharDoubleClick(player, npc, nonMouseClickEvent)
{
    if (nonMouseClickEvent || !TownCrierEnabled()) return true;
    OpenTownNews(player, npc);
    return false;
}

function onSpeech(speech, player, npc)
{
    if (!TownNewsAvailable(player, npc)) return 0;
    const words = speech.trim().toLowerCase();
    if (words === "news" || words === npc.name.toLowerCase() + " news")
    {
        SpeakTownNews(player, npc);
        return 1;
    }
    if (words === "headlines" || words === npc.name.toLowerCase() + " headlines")
    {
        OpenTownNews(player, npc);
        return 1;
    }
    return 0;
}
