// Native code validates packet structure, board identity, map, instance and range.
// These gameplay permissions can be adjusted without rebuilding Ember.
const messageBoardConfig = {
    localPostingLevel: 0,
    staffPostingLevel: "GM",
    removalLevel: "GM",
    allowDeadPosting: false,
    minimumAccountAgeDays: 7,
    staffExemptFromAge: true
};

// This is a word/phrase filter, not an attempt to understand every context.
// Add or remove entries as needed. Whole-word matching avoids blocking names
// like Assassin, Scunthorpe, and harmless parts of longer words.
const publicPostModeration = {
    enabled: true,
    warningExpiryDays: 30,
    warningsBeforeBan: 3,
    banDays: 7,
    // Prevent accidental administrative lockouts; staff posts are still rejected and warned.
    staffExemptFromAutoBan: true,
    banDisconnectDelayMs: 10000,
    logRejectedPosts: true,
    blockedTerms: {
        hate: ["nigger", "niggers", "nigga", "niggas", "niggah", "niglet", "coonass", "porch monkey", "jigaboo", "spic", "spics", "wetback", "wetbacks", "beaner", "beaners", "dirty chink", "gook", "gooks", "zipperhead", "kike", "kikes", "raghead", "ragheads", "towelhead", "sand nigger", "faggot", "faggots", "tranny", "trannies", "retard", "retards", "retarded", "white power", "heil hitler", "sieg heil", "gas the jews"],
        profanity: ["fuck", "fucks", "fucker", "fuckers", "fucked", "fucking", "fuckyou", "fuckoff", "motherfucker", "motherfuckers", "motherfucking", "shit", "shits", "shitty", "bullshit", "shithead", "shitheads", "asshole", "assholes", "bitch", "bitches", "bitching", "cunt", "cunts", "dickhead", "dickheads", "cock sucker", "cocksucker", "cocksuckers", "piss off", "dumbass", "you jackass", "twat", "slut", "sluts", "whore", "whores", "you bastard"],
        harassment: ["kill yourself", "go kill yourself", "kys", "i hope you die", "rape you", "i will rape you", "kill all jews", "kill all muslims", "kill all blacks", "kill all gays"]
    }
};

const publicPostConfusables = {
    "а":"a", "е":"e", "о":"o", "р":"p", "с":"c", "х":"x", "у":"y", "і":"i", "ј":"j", "к":"k", "м":"m", "т":"t", "в":"b", "ѕ":"s", "һ":"h", "ӏ":"l", "н":"h",
    "α":"a", "β":"b", "ε":"e", "ι":"i", "κ":"k", "ο":"o", "ρ":"p", "τ":"t", "υ":"y", "χ":"x"
};
const publicPostLeet = { "0":"o", "1":"i", "2":"z", "3":"e", "4":"a", "5":"s", "6":"g", "7":"t", "8":"b", "9":"g", "@":"a", "$":"s", "!":"i", "|":"i", "+":"t" };

function NormalizePublicPost(text)
{
    return String(text).normalize("NFKD").toLowerCase().replace(/[\p{M}\p{Cf}]/gu, "")
        .replace(/[\u0370-\u052f]/gu, character => publicPostConfusables[character] || character);
}

const publicPostPatterns = Object.entries(publicPostModeration.blockedTerms).map(([category, terms]) => {
    const alternatives = terms.map(term => Array.from(NormalizePublicPost(term).replace(/[^\p{L}\p{N}]/gu, ""))
        .join("[^\\p{L}\\p{N}]*")).filter(Boolean);
    return [category, alternatives.length ? new RegExp("(?<![\\p{L}\\p{N}])(?:" + alternatives.join("|") + ")(?![\\p{L}\\p{N}])", "u") : null];
});

function PublicPostViolation(subject, body)
{
    const text = NormalizePublicPost(String(subject) + "\n" + String(body));
    const leet = text.replace(/[0123456789@$!|+]/g, character => publicPostLeet[character]);
    const alternateLeet = text.replace(/[0123456789@$!|+]/g, character => character === "1" || character === "|" ? "l" : publicPostLeet[character]);
    const variants = [text, leet, alternateLeet, text.replace(/(\p{L})\1{2,}/gu, "$1$1"), leet.replace(/(\p{L})\1{2,}/gu, "$1$1")];
    for (const [category, pattern] of publicPostPatterns)
        if (pattern && variants.some(value => pattern.test(value))) return category;
    return "";
}

function WebsiteNewsAllowed(subject, body, author)
{
    return !PublicPostViolation(subject, body) && !PublicPostViolation(author, "");
}

function PublicPostAccount(player)
{
    return ValidateObject(player) && !player.npc && player.account && player.account.id !== 0xffff ? player.account : null;
}

function PublicPostNow()
{
    return Math.floor(Date.now() / 60000);
}

function PublicPostWarnings(account, now = PublicPostNow())
{
    const oldest = now - publicPostModeration.warningExpiryDays * 1440;
    const warnings = String(account.publicPostWarnings || "").split(",").map(Number)
        .filter(value => Number.isSafeInteger(value) && value > oldest && value <= now && value > 0).sort((a, b) => a - b);
    const serialized = warnings.join(",");
    if (String(account.publicPostWarnings || "") !== serialized) account.publicPostWarnings = serialized;
    return warnings;
}

function PrunePublicPostWarnings(player)
{
    const account = PublicPostAccount(player);
    if (account) PublicPostWarnings(account);
}

function GetPublicPostWarningSummary(player)
{
    const account = PublicPostAccount(player);
    if (!account) return "No valid account.";
    const warnings = PublicPostWarnings(account);
    return "Account #" + account.id + " has " + warnings.length + " active public posting warning(s)." +
        (warnings.length ? " Oldest expires: " + new Date((warnings[0] + publicPostModeration.warningExpiryDays * 1440) * 60000).toUTCString() + "." : "");
}

function ClearPublicPostWarnings(staff, target)
{
    if (!ValidateObject(staff) || staff.commandlevel < GetCommandLevelVal("GM")) return false;
    const account = PublicPostAccount(target);
    if (!account) return false;
    account.publicPostWarnings = "";
    Console.Log("Cleared public posting warnings: account=" + account.id + " gm=" + staff.serial, "public_post_moderation.log");
    return true;
}

function CanPublishPublicPost(player, notify = true)
{
    const account = PublicPostAccount(player);
    if (!account || !player.socket || account.isBanned || account.isSuspended) return false;
    if (messageBoardConfig.minimumAccountAgeDays <= 0 || (messageBoardConfig.staffExemptFromAge && (account.id === 0 || account.isGM || player.commandlevel >= GetCommandLevelVal("GM")))) return true;
    const age = PublicPostNow() - Number(account.firstLogin);
    const minimum = messageBoardConfig.minimumAccountAgeDays * 1440;
    if (account.firstLogin > 0 && age >= minimum) return true;
    if (notify) player.SysMessage("Your account must be at least " + messageBoardConfig.minimumAccountAgeDays + " days old to publish public posts.");
    return false;
}

function ShowPublicPostWarning(player, warnings, banned, staffExempt)
{
    if (!player.socket) return;
    const gump = new Gump();
    gump.AddPage(0);
    gump.AddBackground(0, 0, 440, 250, 5054);
    gump.AddText(25, 18, 1152, banned ? "Account banned" : "Public posting warning");
    const detail = "Your post was rejected because it contained prohibited language.<br><br>" +
        "Active account warnings: " + warnings.length + " of " + publicPostModeration.warningsBeforeBan + ".<br>" +
        "Each warning expires after " + publicPostModeration.warningExpiryDays + " days.<br><br>" +
        (banned ? "Your account has been banned for " + publicPostModeration.banDays + " days. You will be disconnected shortly." :
            staffExempt ? "Staff accounts are exempt from automatic bans. Your warning has been recorded." :
            "The next violation reaching the warning limit will result in a " + publicPostModeration.banDays + "-day ban.");
    gump.AddHTMLGump(25, 48, 390, 155, true, true, detail);
    gump.AddButton(25, 216, 4005, 4007, 1, 0, 1);
    gump.AddText(60, 216, 1152, "Acknowledge");
    gump.Send(player.socket);
    gump.Free();
}

function onMessageBoardContent(player, subject, body, source)
{
    if (!CanPublishPublicPost(player)) return false;
    if (!publicPostModeration.enabled) return true;
    const category = PublicPostViolation(subject, body);
    if (!category) return true;
    const account = PublicPostAccount(player);
    const now = PublicPostNow();
    const warnings = PublicPostWarnings(account, now);
    warnings.push(now);
    // Bound persistent storage; retaining the newest 64 is sufficient for the strike limit.
    if (warnings.length > 64) warnings.splice(0, warnings.length - 64);
    account.publicPostWarnings = warnings.join(",");
    const staffExempt = account.id === 0 || (publicPostModeration.staffExemptFromAutoBan && (account.isGM || player.commandlevel >= GetCommandLevelVal("GM")));
    const banned = !staffExempt && warnings.length >= publicPostModeration.warningsBeforeBan;
    if (banned)
    {
        account.timeban = publicPostModeration.banDays * 1440;
        account.isBanned = true;
        player.SetTempTag("PublicPostBanPending", "account:" + account.id);
        player.StartTimer(publicPostModeration.banDisconnectDelayMs, 1, 8035);
    }
    if (publicPostModeration.logRejectedPosts)
        Console.Log("Rejected public post: account=" + account.id + " serial=" + player.serial + " source=" + source +
            " category=" + category + " activeWarnings=" + warnings.length + " banned=" + banned, "public_post_moderation.log");
    player.SysMessage("Your post was rejected. An account warning has been recorded.");
    ShowPublicPostWarning(player, warnings, banned, staffExempt);
    return false;
}

function DisconnectModeratedAccount(player)
{
    const account = PublicPostAccount(player);
    if (!account || player.GetTempTag("PublicPostBanPending") !== "account:" + account.id) return;
    player.SetTempTag("PublicPostBanPending", null);
    if (account.isBanned && player.socket) player.socket.Disconnect();
}

function onTimer(player, timerID)
{
    if (timerID === 1 && ValidateObject(player)) DisconnectModeratedAccount(player);
}

function onGumpPress(socket, buttonID, gumpData)
{
    if (buttonID === 1 && ValidateObject(socket.currentChar)) DisconnectModeratedAccount(socket.currentChar);
}

function onMessageBoardAccess(player, board, action, scope)
{
    if (action === "open" || action === "read") return true;
    if (action === "post")
    {
        if (player.dead && !messageBoardConfig.allowDeadPosting) return false;
        if (scope !== 3 && player.commandlevel < GetCommandLevelVal(messageBoardConfig.staffPostingLevel))
        {
            player.socket.SysMessage(GetDictionaryEntry(9036, player.socket.language));
            return false;
        }
        return player.commandlevel >= Math.max(messageBoardConfig.localPostingLevel, Number(GetServerSetting("PostingLevel"))) && CanPublishPublicPost(player);
    }
    if (action === "remove")
    {
        if (player.commandlevel >= Math.max(GetCommandLevelVal(messageBoardConfig.removalLevel), Number(GetServerSetting("RemovalLevel")))) return true;
        player.socket.SysMessage(GetDictionaryEntry(9037, player.socket.language));
    }
    return false;
}
